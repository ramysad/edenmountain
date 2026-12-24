// File: src/components/theme-builder/theme-architecture-doc.js
import { LitElement, html, css } from "lit";

export class ThemeArchitectureDoc extends LitElement {
  static styles = css`
    :host {
      display: block;
      padding: 48px;
      max-width: 800px;
      font-family: var(--font-family-informative, system-ui, sans-serif);
      color: var(--neutral-text-primary, #0f172a);
      background-color: var(--neutral-surface-primary, #ffffff);
      line-height: 1.6;
    }
    h1 {
      font-size: 32px;
      font-weight: 700;
      margin-bottom: 16px;
      border-bottom: 2px solid var(--neutral-border-primary, #e2e8f0);
      padding-bottom: 12px;
    }
    h2 {
      font-size: 20px;
      font-weight: 600;
      margin-top: 32px;
      margin-bottom: 12px;
      color: var(--action-primary-bg-default, #2563eb);
    }
    p {
      margin-bottom: 16px;
      color: var(--neutral-text-secondary, #475569);
    }
    ul {
      margin-bottom: 16px;
      padding-left: 24px;
    }
    li {
      margin-bottom: 8px;
    }
    code {
      background: var(--neutral-surface-primary, #f1f5f9);
      border: 1px solid var(--neutral-border-primary);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 13px;
    }
  `;

  render() {
    return html`
      <h1>Design System Architecture</h1>
      <p>
        Our design system uses a decoupled, three-tier token architecture. This
        supports contrast validation and switching between contexts
        and modes (Light/Dark).
      </p>

      <h2>1. The Primitive Layer</h2>
      <p>
        Primitives are raw, context-agnostic hex codes mapped from
        <code>50</code> to <code>1000</code>.
      </p>
      <ul>
        <li>
          <strong>Solid Scales:</strong> Dynamically calculated 11-step scales
          generated using base color lightness and CSS <code>color-mix()</code>.
        </li>
        <li>
          <strong>Alpha Scales:</strong> True Black and True White mixed with
          transparency for glassmorphism and scrim overlays.
        </li>
      </ul>

      <h2>2. The Semantic Layer</h2>
      <p>Semantic tokens describe intent rather than raw color values:</p>
      <ul>
        <li>
          <code>--neutral-surface-primary</code> - Surface & container
          backgrounds
        </li>
        <li>
          <code>--neutral-text-primary</code> - High contrast body text (>7:1
          WCAG ratio)
        </li>
        <li>
          <code>--neutral-border-primary</code> - Structural outlines and
          dividers
        </li>
      </ul>

      <h2>3. Light / Dark Mode Parsing</h2>
      <p>
        Our runtime engine (<code>theme-parser.js</code>) flattens
        <code>color.json</code> and injects variables into document root. Dark
        Mode swaps semantic token pointers instantly without modifying
        individual web component styles.
      </p>
    `;
  }
}
customElements.define("theme-architecture-doc", ThemeArchitectureDoc);
