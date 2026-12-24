// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { computeAccessibleName } from "dom-accessibility-api";
import { createRef, useState } from "react";
import {
  FileUpload,
  HelperText,
  IconButton,
  Label,
  NumberInput,
  PRIMITIVES_FORMS_RENDERERS,
  Radio,
  RadioGroup,
  Slider,
  Switch,
  Textarea,
  ValidationMessage,
  formatFileSize,
  parseNumberInput,
} from "@uxms/components-react";
import { PRIMITIVES_FORMS } from "@uxms/component-registry";
import { createDefaultStudioContext, compileTheme } from "@uxms/configuration-compiler";
import { wcagContrast } from "@uxms/token-registry";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const describedText = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `#missing:${id}`)
    .join(" | ");

describe("primitives-forms registry", () => {
  const ctx = createDefaultStudioContext();
  it("registers every form primitive with a renderer and the new properties", () => {
    expect(PRIMITIVES_FORMS.map((d) => d.id)).toEqual(["textarea", "radio", "radio-group", "switch", "slider", "number-input", "file-upload", "label", "helper-text", "validation-message", "icon-button"]);
    for (const d of PRIMITIVES_FORMS) {
      expect(d.level, d.id).toBe(["radio-group", "file-upload"].includes(d.id) ? "composite" : "primitive");
      expect(PRIMITIVES_FORMS_RENDERERS[d.id], d.id).toBeTruthy();
    }
    for (const id of ["rows", "autoResize", "maxLength", "showCount", "multiple", "optional"]) expect(ctx.properties.get(id), id).toBeDefined();
    expect(ctx.components.require("icon-button").family).toBe("actions");
  });

  it("renders every component with only its registry defaults", async () => {
    for (const d of PRIMITIVES_FORMS) {
      const Comp = PRIMITIVES_FORMS_RENDERERS[d.id]!;
      const { container, unmount } = render(<Comp {...ctx.components.defaults(d.id)} />);
      expect(container.firstElementChild, d.id).not.toBeNull();
      expect(await axeViolations(container), d.id).toEqual([]);
      unmount();
    }
  });
});

describe("Textarea", () => {
  it("is a labelled multi-line field with linked help, required state and rows", () => {
    render(<Textarea label="Project brief" description="Goals and deadlines" required rows={6} />);
    const field = screen.getByRole("textbox", { name: "Project brief" }) as HTMLTextAreaElement;
    expect(field.tagName).toBe("TEXTAREA");
    expect(field.required).toBe(true);
    expect(field.rows).toBe(6);
    expect(describedText(field)).toBe("Goals and deadlines");
  });

  it("links and announces an error, and honours read-only and disabled", () => {
    render(<Textarea label="Brief" status="error" message="Add at least 20 characters." />);
    const field = screen.getByRole("textbox", { name: "Brief" });
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Add at least 20 characters.");
    expect(describedText(field)).toContain("Add at least 20 characters.");
    cleanup();
    render(<Textarea label="Notes" readOnly defaultValue="Locked" />);
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).readOnly).toBe(true);
    cleanup();
    render(<Textarea label="Notes" disabled />);
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).disabled).toBe(true);
  });

  it("counts characters, links the counter and announces politely only near or over the limit", () => {
    vi.useFakeTimers();
    const { container } = render(<Textarea label="Bio" showCount maxLength={20} />);
    const field = screen.getByRole("textbox", { name: "Bio" });
    const live = container.querySelector("[aria-live='polite']")!;
    expect(describedText(field)).toBe("20 characters left");
    fireEvent.change(field, { target: { value: "Hello" } });
    act(() => vi.advanceTimersByTime(1000));
    expect(describedText(field)).toBe("15 characters left");
    expect(live.textContent).toBe("");
    fireEvent.change(field, { target: { value: "x".repeat(19) } });
    act(() => vi.advanceTimersByTime(1000));
    expect(live.textContent).toBe("1 character left");
    fireEvent.change(field, { target: { value: "x".repeat(23) } });
    act(() => vi.advanceTimersByTime(1000));
    expect(live.textContent).toBe("3 characters too many");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect((field as HTMLTextAreaElement).value).toHaveLength(23);
  });

  it("grows with its content when auto-resizing", () => {
    render(<Textarea label="Comment" autoResize rows={2} />);
    const field = screen.getByRole("textbox", { name: "Comment" }) as HTMLTextAreaElement;
    Object.defineProperty(field, "scrollHeight", { configurable: true, get: () => 180 });
    fireEvent.change(field, { target: { value: "line\n".repeat(8) } });
    const { borderTopWidth, borderBottomWidth } = getComputedStyle(field);
    expect(field.style.blockSize).toBe(`${180 + (parseFloat(borderTopWidth) || 0) + (parseFloat(borderBottomWidth) || 0)}px`);
    expect(field.closest(".uxms-textarea")?.hasAttribute("data-auto-resize")).toBe(true);
  });

  it("has no axe violations", async () => {
    const { container } = render(<Textarea label="Brief" description="Help" showCount maxLength={100} status="warning" message="Shared mailbox" required />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Radio and RadioGroup", () => {
  it("renders a labelled native radio with a linked description", async () => {
    const { container } = render(<Radio label="Express" description="Next working day" selected name="speed" />);
    const radio = screen.getByRole("radio", { name: "Express" }) as HTMLInputElement;
    expect(radio.checked).toBe(true);
    expect(describedText(radio)).toBe("Next working day");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("groups radios in a named fieldset with shared name and selection", () => {
    const onValueChange = vi.fn();
    render(<RadioGroup label="Delivery speed" description="Prices include tax" onValueChange={onValueChange} />);
    const group = screen.getByRole("radiogroup", { name: "Delivery speed" });
    expect(group.tagName).toBe("FIELDSET");
    expect(describedText(group)).toBe("Prices include tax");
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios).toHaveLength(3);
    expect(new Set(radios.map((r) => r.name)).size).toBe(1);
    fireEvent.click(screen.getByRole("radio", { name: "Express" }));
    expect(onValueChange).toHaveBeenCalledWith("express");
    expect((screen.getByRole("radio", { name: "Express" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "Standard" }) as HTMLInputElement).checked).toBe(false);
  });

  it("supports controlled values, disabled options, required and a linked group status", async () => {
    function Harness() {
      const [value, setValue] = useState("b");
      return (
        <RadioGroup
          label="Plan"
          value={value}
          onValueChange={setValue}
          required
          status="error"
          message="Choose a plan."
          options={[
            { value: "a", label: "Starter" },
            { value: "b", label: "Team" },
            { value: "c", label: "Enterprise", disabled: true },
          ]}
        />
      );
    }
    const { container } = render(<Harness />);
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    expect(group.getAttribute("aria-required")).toBe("true");
    expect(group.getAttribute("aria-invalid")).toBe("true");
    expect(describedText(group)).toContain("Choose a plan.");
    expect(screen.getByRole("alert").textContent).toContain("Choose a plan.");
    expect((screen.getByRole("radio", { name: "Team" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "Enterprise" }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("radio", { name: "Starter" }) as HTMLInputElement).required).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Starter" }));
    expect((screen.getByRole("radio", { name: "Starter" }) as HTMLInputElement).checked).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("disables the whole group and lays options out horizontally", () => {
    render(<RadioGroup label="Contact" disabled axis="horizontal" />);
    const group = screen.getByRole("radiogroup", { name: "Contact" }) as HTMLFieldSetElement;
    expect(group.disabled).toBe(true);
    expect(group.dataset["axis"]).toBe("horizontal");
    for (const radio of screen.getAllByRole("radio") as HTMLInputElement[]) expect(radio.disabled).toBe(true);
  });
});

describe("Switch", () => {
  it("is a named switch that toggles with click, label click, Space and Enter", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch label="Email notifications" description="Once a day" onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole("switch", { name: "Email notifications" });
    expect(control.tagName).toBe("BUTTON");
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(describedText(control)).toBe("Once a day");
    await user.click(control);
    expect(control.getAttribute("aria-checked")).toBe("true");
    await user.click(screen.getByText("Email notifications"));
    expect(control.getAttribute("aria-checked")).toBe("false");
    control.focus();
    await user.keyboard(" ");
    expect(control.getAttribute("aria-checked")).toBe("true");
    await user.keyboard("{Enter}");
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(onCheckedChange.mock.calls.map(([v]) => v)).toEqual([true, false, true, false]);
  });

  it("starts from `selected`, supports control and disabled", async () => {
    render(<Switch label="Auto-save" selected />);
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    cleanup();
    render(<Switch label="Locked" checked={false} onCheckedChange={() => {}} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
    cleanup();
    const { container } = render(<Switch label="Beta" disabled name="beta" />);
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Slider", () => {
  it("is a labelled range with formatted value text and a linked output", () => {
    const onValueChange = vi.fn();
    const { container } = render(<Slider label="Volume" min={0} max={200} step={5} defaultValue={50} formatValue={(v) => `${v}%`} onValueChange={onValueChange} />);
    const slider = screen.getByRole("slider", { name: "Volume" }) as HTMLInputElement;
    expect(slider.type).toBe("range");
    expect([slider.min, slider.max, slider.step, slider.value]).toEqual(["0", "200", "5", "50"]);
    expect(slider.getAttribute("aria-valuetext")).toBe("50%");
    const output = container.querySelector("output")!;
    expect(output.getAttribute("for")).toBe(slider.id);
    expect(output.textContent).toBe("50%");
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--_fill")).toBe("25%");
    fireEvent.change(slider, { target: { value: "150" } });
    expect(onValueChange).toHaveBeenCalledWith(150);
    expect(output.textContent).toBe("150%");
    expect(slider.getAttribute("aria-valuetext")).toBe("150%");
  });

  it("uses the Studio value, hides the output on request and disables", async () => {
    const { container } = render(<Slider label="Brightness" value={70} showValue={false} disabled />);
    const slider = screen.getByRole("slider", { name: "Brightness" }) as HTMLInputElement;
    expect(slider.value).toBe("70");
    expect(slider.disabled).toBe(true);
    expect(container.querySelector("output")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("NumberInput", () => {
  it("is a spin button with value, limits and keyboard stepping", () => {
    const onValueChange = vi.fn();
    render(<NumberInput label="Guests" min={1} max={12} defaultValue={2} onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton", { name: "Guests" }) as HTMLInputElement;
    expect(field.getAttribute("inputmode")).toBe("decimal");
    expect([field.getAttribute("aria-valuenow"), field.getAttribute("aria-valuemin"), field.getAttribute("aria-valuemax")]).toEqual(["2", "1", "12"]);
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(field.value).toBe("3");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field.value).toBe("1");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field.value).toBe("1");
    fireEvent.keyDown(field, { key: "PageUp" });
    expect(field.value).toBe("11");
    fireEvent.keyDown(field, { key: "PageUp" });
    expect(field.value).toBe("12");
    fireEvent.keyDown(field, { key: "Home" });
    expect(field.value).toBe("1");
    fireEvent.keyDown(field, { key: "End" });
    expect(field.value).toBe("12");
    expect(field.getAttribute("aria-valuenow")).toBe("12");
    expect(onValueChange).toHaveBeenLastCalledWith(12);
  });

  it("clamps typed values on blur and keeps precision for decimal steps", () => {
    render(<NumberInput label="Weight" min={0} max={30} step={0.1} defaultValue={0.1} />);
    const field = screen.getByRole("spinbutton", { name: "Weight" }) as HTMLInputElement;
    fireEvent.keyDown(field, { key: "ArrowUp" });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(field.value).toBe("0.3");
    fireEvent.change(field, { target: { value: "45" } });
    expect(field.value).toBe("45");
    fireEvent.blur(field);
    expect(field.value).toBe("30");
    fireEvent.change(field, { target: { value: "abc" } });
    expect(field.getAttribute("aria-invalid")).toBe("true");
    fireEvent.blur(field);
    expect(field.value).toBe("30");
    expect(parseNumberInput("٣٫٥")).toBe(3.5);
    expect(parseNumberInput("2,5")).toBe(2.5);
    expect(parseNumberInput("")).toBeNull();
  });

  it("has out-of-tab-order Decrease/Increase buttons that respect limits", async () => {
    const { container } = render(<NumberInput label="Seats" min={0} max={2} defaultValue={1} description="Per table" />);
    const field = screen.getByRole("spinbutton", { name: "Seats" }) as HTMLInputElement;
    const increase = screen.getByRole("button", { name: "Increase" }) as HTMLButtonElement;
    const decrease = screen.getByRole("button", { name: "Decrease" }) as HTMLButtonElement;
    expect([increase.tabIndex, decrease.tabIndex]).toEqual([-1, -1]);
    expect(increase.getAttribute("aria-controls")).toBe(field.id);
    fireEvent.click(increase);
    expect(field.value).toBe("2");
    expect(increase.disabled).toBe(true);
    fireEvent.click(decrease);
    fireEvent.click(decrease);
    expect(field.value).toBe("0");
    expect(decrease.disabled).toBe(true);
    expect(describedText(field)).toBe("Per table");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("places the label beside the control by default and can stack it or move the description into an info tooltip", async () => {
    const { container, rerender } = render(<NumberInput label="Guests" description="Up to 12 people." defaultValue={2} />);
    const root = container.querySelector(".uxms-number-input")!;
    expect(root.getAttribute("data-label-position")).toBe("side");
    expect(container.querySelector(".uxms-number-input__text")!.nextElementSibling!.className).toBe("uxms-number-input__stepper");
    expect(container.querySelector(".uxms-number-input__frame > .uxms-number-input__control")).not.toBeNull();
    const control = screen.getByRole("spinbutton", { name: "Guests" }).parentElement!;
    expect(control.className).toBe("uxms-number-input__control");
    expect(control.querySelector("button")).toBeNull();
    for (const button of screen.getAllByRole("button")) {
      expect(button.parentElement?.className).toBe("uxms-number-input__stepper");
      expect(button.closest(".uxms-number-input__frame")).toBeNull();
    }
    rerender(<NumberInput label="Guests" description="Up to 12 people." defaultValue={2} labelPosition="top" />);
    expect(root.getAttribute("data-label-position")).toBe("top");

    rerender(<NumberInput label="Guests" description="Up to 12 people." defaultValue={2} descriptionPlacement="tooltip" />);
    expect(container.querySelector(".uxms-number-input__description")).toBeNull();
    const info = screen.getByRole("button", { name: "About Guests" });
    expect(info.closest(".uxms-number-input__label-row")).not.toBeNull();
    expect(describedText(screen.getByRole("spinbutton", { name: "Guests" }))).toBe("Up to 12 people.");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("backs every Number input stylesheet variable, including the label and description gaps, with a compiled token", () => {
    const css = readFileSync(resolve("packages/components-react/src/styles/primitives-forms.css"), "utf8");
    const used = new Set(css.match(/--uxms-component-number-input-[\w-]+/g));
    const { tokens } = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, createDefaultStudioContext({ has: () => true }));
    const defined = new Set([...tokens.keys()].map(path => `--uxms-${path.replace(/\./g, "-")}`));
    expect(used).toContain("--uxms-component-number-input-label-gap-md");
    expect([...used].filter(name => !defined.has(name))).toEqual([]);
  });

  it("sizes the field to the longest value its range or placeholder allows", () => {
    const chars = (props: Parameters<typeof NumberInput>[0]) => {
      const { container, unmount } = render(<NumberInput label="Amount" {...props} />);
      const value = (container.querySelector(".uxms-number-input__field") as HTMLInputElement).style.getPropertyValue("--_chars");
      unmount();
      return value;
    };
    expect(chars({ min: 1, max: 12 })).toBe("2");
    expect(chars({ min: -100, max: 5, step: 0.5 })).toBe("6");
    expect(chars({ min: 1, max: 40, placeholder: "1–40" })).toBe("4");
    expect(chars({})).toBe("6");
  });

  it("rests text-entry fields on the soft field border while choice controls keep the stronger input border", () => {
    const { tokens } = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, createDefaultStudioContext({ has: () => true }));
    const alias = (path: string) => tokens.get(path)!.aliasChain[1];
    for (const field of ["input", "select", "textarea", "number-input", "file-upload", "search-input", "combobox"])
      expect(alias(`component.${field}.border-color`), field).toBe("semantic.color.border.field");
    expect(alias("component.number-input.stepper-fg")).toBe("semantic.color.text.secondary");
    for (const choice of ["checkbox", "radio"])
      expect(alias(`component.${choice}.border-color`), choice).toBe("semantic.color.border.input");
  });

  // Owner decision: the resting field border is subtle; hover keeps 3:1, and High contrast restores 3:1 at rest.
  it("keeps hovered field borders at 3:1 everywhere and resting ones at 3:1 in High contrast", () => {
    const ctx = createDefaultStudioContext({ has: () => true });
    const hex = (value: unknown) => (typeof value === "string" ? value : (value as { hex: string }).hex);
    for (const themeId of ["corporate", "luxury", "playful"])
      for (const mode of ["light", "dark"] as const)
        for (const contrast of ["standard", "more"] as const) {
          const { tokens } = compileTheme({ themeId, mode, density: "comfortable", contrast }, undefined, ctx);
          const color = (path: string) => hex(tokens.get(path)!.value);
          for (const border of contrast === "more" ? ["field", "field-hover"] : ["field-hover"])
            for (const surface of ["page", "raised", "sunken"])
              expect(wcagContrast(color(`semantic.color.border.${border}`), color(`semantic.color.surface.${surface}`)), `${themeId} ${mode} ${contrast} ${border}/${surface}`).toBeGreaterThanOrEqual(3);
        }
  });

  it("keeps field placeholders at 4.5:1 on every field fill, at rest and on hover", () => {
    const ctx = createDefaultStudioContext({ has: () => true });
    const hex = (value: unknown) => (typeof value === "string" ? value : (value as { hex: string }).hex).slice(0, 7);
    const fills = ["surface.sunken", "surface.sunken-hover", ...["danger", "warning", "success"].flatMap(intent => [`${intent}.subtle`, `${intent}.subtle-hover`])];
    for (const themeId of ["corporate", "luxury", "playful"])
      for (const mode of ["light", "dark"] as const)
        for (const contrast of ["standard", "more"] as const) {
          const { tokens } = compileTheme({ themeId, mode, density: "comfortable", contrast }, undefined, ctx);
          const color = (path: string) => hex(tokens.get(path)!.value);
          for (const field of ["input", "textarea", "number-input"]) {
            expect(color(`component.${field}.placeholder`), field).toBe(color("semantic.color.text.placeholder"));
          }
          for (const fill of fills)
            expect(wcagContrast(color("semantic.color.text.placeholder"), color(`semantic.color.${fill}`)), `${themeId} ${mode} ${contrast} placeholder/${fill}`).toBeGreaterThanOrEqual(4.5);
        }
  });

  it("ignores stepping when read-only and links status messages", () => {
    render(<NumberInput label="Rooms" readOnly defaultValue={4} status="error" message="Choose 1 to 3 rooms." />);
    const field = screen.getByRole("spinbutton", { name: "Rooms" }) as HTMLInputElement;
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(field.value).toBe("4");
    expect(field.readOnly).toBe(true);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(describedText(field)).toContain("Choose 1 to 3 rooms.");
    expect((screen.getByRole("button", { name: "Increase" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("FileUpload", () => {
  const file = (name: string, size: number, type: string) => new File([new Uint8Array(size)], name, { type });

  it("labels the native input, lists added files and announces additions and removals", async () => {
    const onFilesChange = vi.fn();
    const { container } = render(<FileUpload label="Attachments" description="PDF up to 1 MB" onFilesChange={onFilesChange} />);
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    expect(computeAccessibleName(input)).toBe("Attachments Choose files");
    expect(input.multiple).toBe(true);
    expect(describedText(input)).toBe("PDF up to 1 MB");
    const live = container.querySelector("[aria-live='polite']")!;
    fireEvent.change(input, { target: { files: [file("report.pdf", 2048, "application/pdf"), file("photo.png", 500, "image/png")] } });
    expect(onFilesChange).toHaveBeenLastCalledWith([expect.objectContaining({ name: "report.pdf" }), expect.objectContaining({ name: "photo.png" })]);
    expect(screen.getByRole("list", { name: "Attachments: 2 selected" })).toBeTruthy();
    expect(screen.getByText("2 KB")).toBeTruthy();
    expect(live.textContent).toBe("Added 2 files.");
    fireEvent.click(screen.getByRole("button", { name: "Remove report.pdf" }));
    expect(live.textContent).toBe("Removed report.pdf.");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove photo.png" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove photo.png" }));
    expect(screen.queryByRole("list")).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("validates size and type, including dropped files, and shows the drag state", () => {
    const { container } = render(<FileUpload label="Proof" accept=".pdf,image/*" maxSize={1024} />);
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file("big.pdf", 4096, "application/pdf")] } });
    expect(screen.getByRole("alert").textContent).toContain("big.pdf is larger than 1 KB.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const zone = container.querySelector(".uxms-file-upload__dropzone") as HTMLElement;
    fireEvent.dragEnter(zone, { dataTransfer: { files: [], dropEffect: "none" } });
    expect(zone.hasAttribute("data-dragging")).toBe(true);
    fireEvent.drop(zone, { dataTransfer: { files: [file("notes.txt", 10, "text/plain"), file("scan.png", 100, "image/png")] } });
    expect(zone.hasAttribute("data-dragging")).toBe(false);
    expect(screen.getByRole("alert").textContent).toContain("notes.txt isn't an accepted file type.");
    expect(screen.getByRole("button", { name: "Remove scan.png" })).toBeTruthy();
  });

  it("keeps a single file when multiple is off and respects disabled", () => {
    const { container } = render(<FileUpload label="Avatar" multiple={false} />);
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    expect(input.multiple).toBe(false);
    expect(computeAccessibleName(input)).toBe("Avatar Choose a file");
    fireEvent.change(input, { target: { files: [file("a.png", 10, "image/png")] } });
    fireEvent.change(input, { target: { files: [file("b.png", 10, "image/png")] } });
    expect(screen.queryByText("a.png")).toBeNull();
    expect(screen.getByText("b.png")).toBeTruthy();
    cleanup();
    const disabled = render(<FileUpload label="Contract" disabled />);
    expect((disabled.container.querySelector("input[type=file]") as HTMLInputElement).disabled).toBe(true);
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5 MB");
  });
});

describe("Label, HelperText and ValidationMessage", () => {
  it("labels a field with spoken required and visible optional markers", async () => {
    const { container } = render(
      <>
        <Label htmlFor="name" label="Full name" required />
        <input id="name" />
        <Label htmlFor="company" label="Company" optional />
        <input id="company" />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Full name (required)" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Company (optional)" })).toBeTruthy();
    expect(container.querySelector(".uxms-label__required")?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("describes a field with helper text and validation messages", async () => {
    const { container } = render(
      <>
        <label htmlFor="pc">Postcode</label>
        <input id="pc" aria-describedby="pc-hint pc-error" />
        <HelperText id="pc-hint" iconStart="status.info" description="For example SW1A 1AA." />
        <ValidationMessage id="pc-error" status="error" message="Enter a full postcode." />
      </>,
    );
    const input = screen.getByRole("textbox", { name: "Postcode" });
    expect(describedText(input)).toBe("For example SW1A 1AA. | Enter a full postcode.");
    expect(container.querySelector("#pc-hint svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("alert").id).toBe("pc-error");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses status roles and renders nothing for the default status", () => {
    const { container, rerender } = render(<ValidationMessage status="warning" message="Shared mailbox" />);
    expect(screen.getByRole("status").textContent).toContain("Shared mailbox");
    rerender(<ValidationMessage status="success" message="Looks right" />);
    expect(screen.getByRole("status").dataset["status"]).toBe("success");
    rerender(<ValidationMessage status="default" message="Hidden" />);
    expect(container.innerHTML).toBe("");
  });
});

describe("IconButton", () => {
  it("is a native button named by its label", async () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { container } = render(<IconButton ref={ref} label="Settings" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Settings" });
    expect(ref.current).toBe(button);
    expect(button.getAttribute("type")).toBe("button");
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("toggles aria-pressed and supports a controlled pressed state", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(<IconButton label="Favourite" iconStart="object.star" toggle onPressedChange={onPressedChange} />);
    const button = screen.getByRole("button", { name: "Favourite" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    await user.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    button.focus();
    await user.keyboard("{Enter}");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(onPressedChange.mock.calls.map(([v]) => v)).toEqual([true, false]);
    cleanup();
    render(<IconButton label="Bold" toggle pressed onPressedChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(screen.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps its name while loading and blocks activation; disables", () => {
    const onClick = vi.fn();
    render(<IconButton label="Download" iconStart="action.download" loading onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Download" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    cleanup();
    render(<IconButton label="Delete" disabled />);
    expect((screen.getByRole("button", { name: "Delete" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
