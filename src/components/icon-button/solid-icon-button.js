import { css } from "lit";
import { SolidButton } from "../button/solid-button.js";

export class SolidIconButton extends SolidButton {
  static properties = { ...SolidButton.properties, label: { type: String }, icon: { type: String } };
  constructor() { super(); this.label = ""; this.icon = ""; this.variant = "ghost"; }
  static styles = [SolidButton.styles, css`button { padding-inline: var(--_block); min-inline-size: var(--_height); }`];
  get buttonLabel() { return this.label; }
  get leadingIconName() { return this.icon; }

}
if (!customElements.get("solid-icon-button")) customElements.define("solid-icon-button", SolidIconButton);
