// File: src/components/theme-builder/theme-architecture-doc.js
import { LitElement, html, css } from "lit";

export class ThemeArchitectureDoc extends LitElement {
  static styles = css`
    :host {
      display: block;
      padding: var(--space-6, 24px);
      max-width: 880px;
      font-family: var(--font-family-informative, system-ui, sans-serif);
      color: var(--color-text-base, #0f172a);
      background-color: var(--color-surface-base, #ffffff);
      line-height: 1.6;
    }

    h1 {
      font-size: var(--font-size-h3);
      font-weight: 700;
      margin: 0 0 var(--space-4, 16px);
      padding-bottom: var(--space-3, 12px);
      border-bottom: var(--border-width-thick, 2px) solid
        var(--color-border-base, #e2e8f0);
    }

    h2 {
      font-size: var(--font-size-h6);
      font-weight: 700;
      margin: var(--space-8, 32px) 0 var(--space-3, 12px);
      color: var(--brand-1-500, #3b82f6);
    }

    p {
      margin: 0 0 var(--space-4, 16px);
      color: var(--color-text-secondary, #475569);
    }

    ul {
      margin: 0 0 var(--space-4, 16px);
      padding-inline-start: var(--space-6, 24px);
    }

    li {
      margin-bottom: var(--space-2, 8px);
    }

    code {
      display: inline-block;
      max-width: 100%;
      padding: 2px 6px;
      border-radius: var(--radius-sm, 4px);
      background: var(--color-surface-subtle, #f1f5f9);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.875em;
      overflow-wrap: anywhere;
      vertical-align: baseline;
    }
  `;

  render() {
    return html`
      <h1>Design System Architecture</h1>
      <p>
        Solid uses a layered token model so brand guidelines, mode changes, and
        component states can move independently without rewriting component CSS.
      </p>

      <h2>1. Primitive Layer</h2>
      <p>
        Raw palette, spacing, radius, border, effect, motion, opacity, and
        z-index values live in <code>tokens/*.json</code>. These values should
        not be consumed directly by components unless no semantic alias exists.
      </p>

      <h2>2. Semantic Layer</h2>
      <p>
        Semantic variables describe purpose: surfaces, text, borders, disabled
        state, focus, and system feedback. Examples include
        <code>--color-surface-disabled</code>,
        <code>--color-text-disabled</code>, and
        <code>--focus-ring-color</code>.
      </p>

      <h2>3. Context Bridge</h2>
      <p>
        Components inherit palette from a parent <code>data-context</code>.
        Variants define structure; context defines color. A primary button in
        <code>data-context="brand"</code> and
        <code>data-context="danger"</code> is still the same primary variant.
      </p>
      <ul>
        <li><code>--color-context-base</code> drives filled containers.</li>
        <li><code>--color-context-on-base</code> drives text on filled color.</li>
        <li>
          <code>--color-context-subtle</code> and
          <code>--color-context-muted</code> drive quiet states.
        </li>
      </ul>

      <h2>4. Component Contract</h2>
      <p>
        Components must use semantic component tokens for padding:
        <code>--component-padding-text-*</code> for text sides and
        <code>--component-padding-icon-*</code> for icon sides. Icon sides stay
        optically tighter than text-only sides.
      </p>
    `;
  }
}

customElements.define("theme-architecture-doc", ThemeArchitectureDoc);
