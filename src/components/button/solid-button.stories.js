import { html } from "lit";
import { buttonVariants, buttonSizes } from "./solid-button.js";
import "../solid-input/solid-input.js";

export default {
  title: "Core Components/Button", component: "solid-button", tags: ["autodocs"],
  args: { label: "Save changes", variant: "primary", size: "medium", density: "comfortable", disabled: false, loading: false, leadingIcon: "", trailingIcon: "", iconWeight: "" },
  argTypes: {
    label: { control: "text" }, variant: { control: "select", options: buttonVariants },
    size: { control: "select", options: buttonSizes }, density: { control: "radio", options: ["compact", "comfortable"] },
    disabled: { control: "boolean" }, loading: { control: "boolean" }, leadingIcon: { control: "text" }, trailingIcon: { control: "text" }, iconWeight: { control: "text" },
  },
  render: (args) => html`<solid-button variant=${args.variant} size=${args.size} density=${args.density} ?disabled=${args.disabled} ?loading=${args.loading} leading-icon=${args.leadingIcon} trailing-icon=${args.trailingIcon} icon-weight=${args.iconWeight}>${args.label}</solid-button>`,
};
export const Primary = {};
export const Variants = { render: () => html`<div class="solid-cluster">${buttonVariants.map((variant) => html`<solid-button variant=${variant}>${variant}</solid-button>`)}</div>` };
export const SizesAndDensity = { render: () => html`<div class="solid-stack">${["compact", "comfortable"].map((density) => html`<div class="solid-cluster">${buttonSizes.map((size) => html`<solid-button size=${size} density=${density}>${size} / ${density}</solid-button>`)}</div>`)}</div>` };
export const IconPositions = { render: () => html`<div class="solid-cluster"><solid-button>Label only</solid-button><solid-button leading-icon="plus">Leading icon</solid-button><solid-button trailing-icon="check">Trailing icon</solid-button><solid-button leading-icon="plus" trailing-icon="check">Both icons</solid-button></div>` };
export const States = { render: () => html`<div class="solid-cluster"><solid-button>Ready</solid-button><solid-button disabled>Unavailable</solid-button><solid-button loading>Save changes</solid-button></div><p>Use Tab, Space and Enter to inspect focus and activation. Hover/pressed are real interaction states.</p>` };
export const AsyncSuccessAndError = {
  render: () => html`<div><solid-button @click=${async (event) => {
    const button = event.currentTarget;
    if (button.loading) return;
    button.loading = true;
    const status = button.nextElementSibling;
    status.textContent = "Saving changes…";
    await new Promise((resolve) => setTimeout(resolve, 800));
    button.loading = false; status.textContent = "Demo complete. Changes saved.";
  }}>Save changes</solid-button><p role="status"></p></div>`,
};
export const FormIntegration = {
  render: () => html`<form class="solid-stack" style="max-width:28rem" @submit=${(event) => { event.preventDefault(); event.currentTarget.querySelector('[role="status"]').textContent = `Received ${new FormData(event.currentTarget).get("email")}`; }}>
    <solid-input label="Email address" type="email" name="email" required autocomplete="email"></solid-input>
    <div class="solid-cluster"><solid-button type="submit" name="intent" value="save">Submit</solid-button><solid-button type="reset" variant="tertiary">Reset</solid-button><solid-button type="button" variant="ghost">No submit</solid-button></div><p role="status"></p>
  </form>`,
};
export const RTLAndLongLabels = { render: () => html`<div lang="ar" dir="rtl" style="max-width:20rem"><solid-button trailing-icon="arrow-left">حفظ التغييرات وإرسال الطلب للمراجعة والمتابعة</solid-button></div>` };
