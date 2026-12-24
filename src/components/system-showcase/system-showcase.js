import { LitElement, html, css, nothing } from 'lit';
import { getSystem, normalizeSettings } from '../../showcase/systems.js';
import { foundationPalette, foundationValues, sanitizeOverrides } from '../../showcase/foundations.js';
import { paletteControlErrors } from '../../showcase/palette-controls.js';

/** Registry isolation only. Storybook owns all navigation, arguments and controls. */
export class SystemShowcase extends LitElement {
  static properties = {
    systemId: { type: String, attribute: 'system-id' },
    previewPath: { type: String, attribute: 'preview-path' },
    storySettings: { attribute: false }, initialView: { attribute: false }, tokenOverrides: { attribute: false }, paletteArgs: { attribute: false },
    frameReady: { state: true }, frameHeight: { state: true }, frameError: { state: true }, contrast: { state: true },
  };
  constructor() {
    super();
    this.systemId = 'solid'; this.previewPath = 'src/showcase/preview.html'; this.storySettings = {}; this.initialView = {}; this.tokenOverrides = {}; this.paletteArgs = {};
    this.frameReady = false; this.frameHeight = 650; this.frameError = ''; this.contrast = null; this.sequence = 0;
    this._onMessage = this._onMessage.bind(this);
  }
  connectedCallback() { super.connectedCallback(); window.addEventListener('message', this._onMessage); }
  disconnectedCallback() { window.removeEventListener('message', this._onMessage); clearTimeout(this._timeout); super.disconnectedCallback(); }
  get system() { return getSystem(this.systemId); }
  get settings() { return normalizeSettings(this.storySettings); }
  get section() { return this.initialView?.section || 'Overview'; }
  get category() { return this.initialView?.category || 'Colors'; }
  updated(changed) {
    if (changed.has('systemId') || changed.has('previewPath')) { this.frameReady = false; this.frameError = ''; this.contrast = null; }
    if (['systemId','previewPath','storySettings','initialView','tokenOverrides','paletteArgs','frameReady'].some(key=>changed.has(key))) this._send();
  }
  _onMessage(event) {
    const frame = this.renderRoot.querySelector('iframe');
    if (event.origin !== location.origin || event.source !== frame?.contentWindow || event.data?.system !== this.system.id) return;
    const data = event.data;
    if (data.type === 'ds-showcase:ready') { this.frameReady = true; clearTimeout(this._timeout); this._send(); }
    if (data.type === 'ds-showcase:applied' && data.sequence === this.sequence) {
      this.contrast = Number(data.contrast); this.frameError = '';
      this.frameHeight = Math.max(300, Math.min(14000, Number(data.height) || 650));
    }
    if (data.type === 'ds-showcase:resize') this.frameHeight = Math.max(300, Math.min(14000, Number(data.height) || 650));
    if (data.type === 'ds-showcase:error') this.frameError = `Preview could not render: ${String(data.message).slice(0,180)}`;
  }
  _send() {
    if (!this.frameReady) return;
    const colors = foundationPalette(this.systemId, foundationValues(this.systemId));
    const errors = paletteControlErrors(colors, this.paletteArgs);
    if (errors.length) { this.frameError = errors.join(' '); return; }
    this.sequence++;
    this.renderRoot.querySelector('iframe')?.contentWindow.postMessage({
      type:'ds-showcase:update', system:this.system.id, settings:this.settings,
      section:this.section, category:this.category, variant:this.initialView?.variant || '',
      overrides:sanitizeOverrides(this.system.id,this.tokenOverrides,CSS.supports), sequence:this.sequence,
      paletteArgs: this.paletteArgs,
    }, location.origin);
  }
  _loaded() {
    this.frameReady = false;
    clearTimeout(this._timeout);
    this._timeout = setTimeout(()=>{if(!this.frameReady)this.frameError='The preview did not load. Reload it to try again.';},12000);
    this.renderRoot.querySelector('iframe')?.contentWindow.postMessage({type:'ds-showcase:ping',system:this.system.id},location.origin);
  }
  render() {
    const url = new URL(this.previewPath || 'src/showcase/preview.html',new URL('.',location.href));
    url.searchParams.set('system',this.system.id);
    return html`${this.frameError ? html`<p role="alert">${this.frameError} <button @click=${()=>{this.frameError='';this.renderRoot.querySelector('iframe').src=url.href;}}>Reload preview</button></p>` : nothing}
      <iframe src=${url.href} title=${`${this.system.title} native preview`} style=${`height:${this.frameHeight}px`} @load=${this._loaded}></iframe>`;
  }
  static styles = css`
    :host { display:block; min-width:0; }
    iframe { display:block; width:100%; border:0; }
    p { padding:1rem; color:#9b1c1c; font:14px/1.5 system-ui,sans-serif; }
    button { font:inherit; cursor:pointer; }
    button:focus-visible { outline:2px solid #1d4ed8; outline-offset:3px; }
  `;
}
if (!customElements.get('system-showcase')) customElements.define('system-showcase',SystemShowcase);
