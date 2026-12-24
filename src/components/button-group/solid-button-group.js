import { LitElement, html, css, nothing } from "lit";
import "../button/solid-button.js";

export class SolidButtonGroup extends LitElement {
  static properties = { label: { type: String }, orientation: { type: String, reflect: true } };
  constructor() { super(); this.label = ""; this.orientation = "horizontal"; }
  static styles = css`
    :host { display: block; max-inline-size: 100%; }
    div { display: flex; flex-wrap: wrap; gap: var(--space-1x, .5rem); }
    :host([orientation="vertical"]) div { flex-direction: column; align-items: stretch; }
  `;
  render() { return html`<div role="group" aria-label=${this.label || nothing}><slot></slot></div>`; }
}
if (!customElements.get("solid-button-group")) customElements.define("solid-button-group", SolidButtonGroup);
