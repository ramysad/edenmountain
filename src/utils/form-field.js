/** Shared form participation for native inputs rendered inside Lit shadow roots. */
export const FormFieldMixin = (Base) => class extends Base {
  static formAssociated = true;
  static properties = {
    name: { type: String }, required: { type: Boolean, reflect: true },
    readonly: { type: Boolean, reflect: true }, autocomplete: { type: String },
    formId: { type: String, attribute: "form" }, fieldsetDisabled: { state: true, attribute: false },
  };
  constructor() {
    super();
    this.internals = this.attachInternals();
    this.name = ""; this.required = false; this.readonly = false; this.autocomplete = "";
    this.formId = ""; this.fieldsetDisabled = false;
  }
  connectedCallback() {
    super.connectedCallback();
    if (this._defaultValue === undefined) this._defaultValue = this.getAttribute("value") ?? this.value ?? "";
  }
  get form() { return this.internals.form; }
  get validity() { return this.internals.validity; }
  get validationMessage() { return this.internals.validationMessage; }
  get willValidate() { return this.internals.willValidate; }
  checkValidity() { this._syncField(); return this.internals.checkValidity(); }
  reportValidity() { this._syncField(); return this.internals.reportValidity(); }
  focus(options) { this.renderRoot.querySelector("input")?.focus(options); }
  formDisabledCallback(disabled) { this.fieldsetDisabled = disabled; this.requestUpdate(); }
  formResetCallback() {
    this.value = this._defaultValue;
    const input = this.renderRoot.querySelector("input");
    if (input) input.value = this.value;
    this._syncField();
  }
  formStateRestoreCallback(state) { this.value = typeof state === "string" ? state : ""; }
  updated(changed) { super.updated?.(changed); this._syncField(); }
  _syncField() {
    const input = this.renderRoot.querySelector("input");
    if (!input) return;
    const error = this.error || (this.state === "error" ? this.helperText || "Please check this value." : "");
    input.setCustomValidity(error);
    this.internals.setFormValue(this.disabled || this.fieldsetDisabled ? null : String(this.value ?? ""));
    this.internals.setValidity(input.validity, input.validationMessage, input);
  }
  _handleFieldInput(event) {
    this.value = event.currentTarget.value;
    this._syncField();
    this.dispatchEvent(new CustomEvent("solid-input-change", { detail: { value: this.value }, bubbles: true, composed: true }));
  }
  _handleFieldKeydown(event) {
    if (event.key !== "Enter" || event.isComposing || !this.form || this.disabled || this.fieldsetDisabled) return;
    event.preventDefault();
    const submitter = [...this.form.elements].find((element) => (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) && element.type === "submit");
    if (submitter) { if (!submitter.disabled) submitter.click(); }
    else HTMLFormElement.prototype.requestSubmit.call(this.form);
  }
};
