/** One observer lifecycle for reveal components, including reconnection/preferences. */
export class RevealController {
  constructor(host, modeKey, activeKey, threshold = 0.15) {
    this.host = host; this.modeKey = modeKey; this.activeKey = activeKey; this.threshold = threshold;
    this.preference = matchMedia("(prefers-reduced-motion: reduce)");
    this.onPreference = () => this.start(true);
    this.onFocus = () => this.show();
    host.addController(this);
  }
  hostConnected() {
    this.mode = undefined;
    this.preference.addEventListener("change", this.onPreference);
    this.host.addEventListener("focusin", this.onFocus);
    this.host.updateComplete.then(() => { if (this.host.isConnected) this.start(); });
  }
  hostUpdated() { this.start(); }
  hostDisconnected() {
    this.stop();
    this.preference.removeEventListener("change", this.onPreference);
    this.host.removeEventListener("focusin", this.onFocus);
  }
  stop() { this.observer?.disconnect(); cancelAnimationFrame(this.frame); }
  show() { this.host[this.activeKey] = true; this.stop(); }
  start(force = false) {
    const mode = this.host[this.modeKey];
    if (!this.host.isConnected || (!force && mode === this.mode)) return;
    this.mode = mode; this.stop();
    if (!mode || mode === "false" || this.preference.matches || !("IntersectionObserver" in window)) { this.show(); return; }
    this.host[this.activeKey] = false;
    if (mode === "mount") { this.frame = requestAnimationFrame(() => this.show()); return; }
    this.observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) this.show(); }, { threshold: this.threshold });
    this.observer.observe(this.host);
  }
}
