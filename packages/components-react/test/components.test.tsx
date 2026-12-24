// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import axe from "axe-core";
import { Button, Card, Icon, Input, StudioProvider, useStudioRuntime } from "@uxms/components-react";
import { createEmptyConfiguration } from "@uxms/validation-engine";

afterEach(cleanup);

function RuntimeSnapshot() {
  const { motion, contrast, variableModes } = useStudioRuntime();
  return <output>{JSON.stringify({ motion, contrast, variableModes })}</output>;
}

it("exposes source-preview preferences and variable modes through the runtime context", () => {
  const variableModes = { "color-system": "slate", "color-schema": "brand" };
  const { rerender } = render(<StudioProvider motion="reduce" contrast="more" variableModes={variableModes} injectCss={false}><RuntimeSnapshot /></StudioProvider>);
  expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({ motion: "reduce", contrast: "more", variableModes });
  rerender(<StudioProvider motion="no-preference" contrast="system" injectCss={false}><RuntimeSnapshot /></StudioProvider>);
  expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({ motion: "no-preference", contrast: "system" });
});

async function axeViolations(container: HTMLElement) {
  // color-contrast needs layout, which jsdom does not have; contrast is tested on resolved tokens instead.
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("Button", () => {
  it("recognizes leading and trailing Icon children in its content", () => {
    const { rerender } = render(<Button><Icon name="action.add" />Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.hasAttribute("data-icon-start")).toBe(true);
    expect(button.hasAttribute("data-icon-end")).toBe(false);
    rerender(<Button>Save<Icon name="action.arrow-forward" /></Button>);
    expect(button.hasAttribute("data-icon-start")).toBe(false);
    expect(button.hasAttribute("data-icon-end")).toBe(true);
  });
  it("tracks leading, trailing, dual and loading icons without applying an optical offset to icon-only controls", () => {
    const { rerender } = render(<Button label="Save" />);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.hasAttribute("data-icon-start")).toBe(false);
    expect(button.hasAttribute("data-icon-end")).toBe(false);
    rerender(<Button label="Save" iconStart="action.add" />);
    expect(button.hasAttribute("data-icon-start")).toBe(true);
    rerender(<Button label="Save" iconEnd="action.arrow-forward" />);
    expect(button.hasAttribute("data-icon-start")).toBe(false);
    expect(button.hasAttribute("data-icon-end")).toBe(true);
    rerender(<Button label="Save" iconStart="action.add" iconEnd="action.arrow-forward" />);
    expect(button.hasAttribute("data-icon-start")).toBe(true);
    expect(button.hasAttribute("data-icon-end")).toBe(true);
    rerender(<Button label="Save" loading />);
    expect(button.hasAttribute("data-icon-start")).toBe(false);
    rerender(<Button iconStart="action.add" iconOnly ariaLabel="Add" />);
    expect(button.hasAttribute("data-icon-only")).toBe(true);
  });

  it("intercepts raw custom padding, retains unrelated styles and reports the chosen optical token", () => {
    const onIssues = vi.fn();
    const { rerender } = render(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" iconStart="action.add" style={{ padding: "13px 15px", opacity: 0.8 }} /></StudioProvider>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.style.padding).toBe("");
    expect(button.style.paddingInlineStart).toBe("var(--uxms-semantic-padding-squish-icon-leading-inline-start)");
    expect(button.style.paddingInlineEnd).toBe("var(--uxms-semantic-padding-squish-icon-leading-inline-end)");
    expect(button.style.opacity).toBe("0.8");
    expect(onIssues).toHaveBeenCalledWith("button", [expect.objectContaining({ code: "padding-snap", severity: "warning", message: expect.stringContaining("semantic.padding.squish-icon-leading") })]);
    rerender(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" iconStart="action.add" style={{ padding: "13px 15px", opacity: 0.8 }} /></StudioProvider>);
    expect(onIssues).toHaveBeenCalledTimes(1);
    rerender(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" style={{ padding: 9 }} /></StudioProvider>);
    expect(button.style.paddingBlock).toBe("var(--uxms-semantic-padding-squish-md-block)");
    const padding = [button.style.paddingBlock, button.style.paddingInlineStart, button.style.paddingInlineEnd];
    rerender(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" loading style={{ padding: 9 }} /></StudioProvider>);
    expect([button.style.paddingBlock, button.style.paddingInlineStart, button.style.paddingInlineEnd]).toEqual(padding);
  });

  it("intercepts a raw Button radius and reserves circle for icon-only buttons", () => {
    const onIssues = vi.fn();
    const { rerender } = render(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" style={{ borderRadius: 13, opacity: 0.8 }} /></StudioProvider>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.style.borderRadius).toBe("var(--uxms-semantic-radius-lg)");
    expect(button.style.opacity).toBe("0.8");
    expect(button.style.paddingBlock).toBe("");
    expect(onIssues).toHaveBeenCalledWith("button", [expect.objectContaining({ code: "radius-snap", path: "style.border-radius", message: expect.stringContaining("semantic.radius.lg") })]);
    rerender(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Save" style={{ borderRadius: "50%" }} /></StudioProvider>);
    expect(button.style.borderRadius).toBe("var(--uxms-semantic-radius-pill)");
    rerender(<StudioProvider injectCss={false} onIssues={onIssues}><Button label="Search" iconStart="action.search" iconOnly ariaLabel="Search" style={{ borderRadius: "50%" }} /></StudioProvider>);
    expect(screen.getByRole("button", { name: "Search" }).style.borderRadius).toBe("var(--uxms-semantic-radius-circle)");
  });

  it.each([
    ["primary", "solid"], ["secondary", "outline"], ["tertiary", "ghost"],
  ] as const)("renders %s priority with independent intent and inherited reset", async (variant, appearance) => {
    const { container, rerender } = render(<Button variant={variant} intent="destructive" size="sm" label="Delete file" />);
    const button = screen.getByRole("button", { name: "Delete file" });
    expect(button.getAttribute("data-appearance")).toBe(appearance);
    expect(button.getAttribute("data-size")).toBe("sm");
    expect(button.style.getPropertyValue("--uxms-component-button-tone-bg")).toContain("danger");
    expect(button.hasAttribute("variant")).toBe(false);
    expect(button.hasAttribute("intent")).toBe(false);
    rerender(<Button appearance="outline" tone="tone.success" label="Delete file" />);
    expect(button.getAttribute("data-appearance")).toBe("outline");
    expect(button.style.getPropertyValue("--uxms-component-button-tone-bg")).toContain("success");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("applies breakpoint overrides when the Storybook preview viewport changes", () => {
    const widthDescriptor = Object.getOwnPropertyDescriptor(window, "innerWidth");
    const mediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
    const listeners = new Map<string, Set<() => void>>();
    const matches = new Map<string, boolean>();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 500 });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => {
        const minWidth = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
        matches.set(query, window.innerWidth >= minWidth);
        return {
          media: query,
          matches: matches.get(query),
          onchange: null,
          addEventListener: (_type: string, listener: () => void) => {
            const subscribers = listeners.get(query) ?? new Set();
            subscribers.add(listener);
            listeners.set(query, subscribers);
          },
          removeEventListener: (_type: string, listener: () => void) => listeners.get(query)?.delete(listener),
        } as MediaQueryList;
      },
    });
    try {
      const empty = createEmptyConfiguration();
      const configuration = {
        ...empty,
        properties: {
          ...empty.properties,
          breakpoints: { md: { components: { button: { size: "lg" } } } },
        },
      };
      render(
        <StudioProvider configuration={configuration} injectCss={false}>
          <Button label="Responsive action" />
        </StudioProvider>,
      );
      const button = screen.getByRole("button", { name: "Responsive action" });
      expect(button.getAttribute("data-size")).toBe("md");

      act(() => {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: 800 });
        for (const [query, subscribers] of listeners) {
          const minWidth = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
          const next = window.innerWidth >= minWidth;
          if (matches.get(query) !== next) {
            matches.set(query, next);
            subscribers.forEach((listener) => listener());
          }
        }
      });
      expect(button.getAttribute("data-size")).toBe("lg");

      act(() => {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: 1140 });
        for (const [query, subscribers] of listeners) {
          const minWidth = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
          const next = window.innerWidth >= minWidth;
          if (matches.get(query) !== next) {
            matches.set(query, next);
            subscribers.forEach((listener) => listener());
          }
        }
      });
      expect(button.getAttribute("data-size")).toBe("lg");

      act(() => {
        Object.defineProperty(window, "innerWidth", { configurable: true, value: 700 });
        for (const [query, subscribers] of listeners) {
          const minWidth = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
          const next = window.innerWidth >= minWidth;
          if (matches.get(query) !== next) {
            matches.set(query, next);
            subscribers.forEach((listener) => listener());
          }
        }
      });
      expect(button.getAttribute("data-size")).toBe("md");
    } finally {
      cleanup();
      if (widthDescriptor) Object.defineProperty(window, "innerWidth", widthDescriptor);
      if (mediaDescriptor) Object.defineProperty(window, "matchMedia", mediaDescriptor);
      else delete (window as Partial<Window>).matchMedia;
    }
  });

  it("keeps its accessible name while loading and blocks repeat activation", () => {
    const onClick = vi.fn();
    render(<Button label="Save draft" loading onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Save draft" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps the same label and icon layout while loading and defaults icon-only geometry to Circle", () => {
    const { rerender } = render(<Button label="Save draft" iconStart="action.add" iconEnd="action.arrow-forward" />);
    const button = screen.getByRole("button", { name: "Save draft" });
    const label = button.querySelector(".uxms-button__label");
    const icons = [...button.querySelectorAll(".uxms-icon")];
    rerender(<Button label="Save draft" iconStart="action.add" iconEnd="action.arrow-forward" loading />);
    expect(button.querySelector(".uxms-button__label")).toBe(label);
    expect([...button.querySelectorAll(".uxms-icon")]).toEqual(icons);
    expect(button.querySelector(".uxms-button__spinner")).toBeTruthy();
    rerender(<Button iconOnly iconStart="action.add" ariaLabel="Add" fullWidth size="lg" />);
    expect(screen.getByRole("button", { name: "Add" }).getAttribute("data-radius-inherited")).toBe("true");
    rerender(<Button iconOnly iconStart="action.add" ariaLabel="Add" shape="shape.sm" />);
    expect(screen.getByRole("button", { name: "Add" }).hasAttribute("data-radius-inherited")).toBe(false);
  });

  it("fires clicks normally and defaults to type=button", () => {
    const onClick = vi.fn();
    render(<Button label="Continue" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Continue" });
    expect(button.getAttribute("type")).toBe("button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disabled buttons are natively disabled", () => {
    render(<Button label="Continue" disabled />);
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
  });

  it("icon-only buttons use the provided accessible label and decorative icons", () => {
    const { container } = render(<Button iconOnly iconStart="action.settings" ariaLabel="Settings" />);
    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
    expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("applies instance tokens as var() references to approved choices", () => {
    render(<Button label="Delete" tone="tone.danger" shape="shape.pill" />);
    const style = screen.getByRole("button").getAttribute("style") ?? "";
    expect(style).toContain("--uxms-component-button-tone-bg: var(--uxms-semantic-color-danger-bg)");
    expect(style).toMatch(/--uxms-component-button-radius: var\(--uxms-/);
  });

  it("has no axe violations", async () => {
    const { container } = render(<Button label="Continue" iconEnd="action.arrow-forward" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Input", () => {
  it("supports an externally labelled search field with native attributes and a trailing focus action", async () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(<>
      <label id="search-label" htmlFor="shared-search">Find pages</label>
      <Input
        ref={ref}
        label="Find pages"
        labelHidden
        inputType="search"
        aria-labelledby="search-label"
        inputProps={{ id: "shared-search", style: { textAlign: "end" }, "aria-describedby": "search-help", "aria-invalid": true }}
        endAdornment={<button type="button" onClick={() => ref.current?.focus()}>Focus search</button>}
      />
      <p id="search-help">Search by page title.</p>
    </>);
    const field = screen.getByRole("searchbox", { name: "Find pages" }) as HTMLInputElement;
    expect(container.querySelector(".uxms-input__label")).toBeNull();
    expect(field.style.textAlign).toBe("end");
    expect(field.getAttribute("aria-describedby")).toBe("search-help");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    const action = screen.getByRole("button", { name: "Focus search" });
    expect(action.closest(".uxms-input__control")).toBe(field.closest(".uxms-input__control"));
    fireEvent.click(action);
    expect(document.activeElement).toBe(field);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("associates label, description and error message", () => {
    render(<Input label="Email address" description="Used for the demo only." status="error" message="Enter a valid email." inputType="email" />);
    const field = screen.getByLabelText("Email address");
    const describedBy = field.getAttribute("aria-describedby")!.split(" ");
    expect(describedBy.map((id) => document.getElementById(id)!.textContent)).toEqual(["Used for the demo only.", "Enter a valid email."]);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Enter a valid email.");
  });

  it("hides the leading icon when the switch is off", () => {
    const { container, rerender } = render(<Input label="Email" iconStart="object.mail" />);
    expect(container.querySelector(".uxms-input__icon")).toBeTruthy();
    rerender(<Input label="Email" iconStart="object.mail" leadingIcon={false} />);
    expect(container.querySelector(".uxms-input__icon")).toBeNull();
    expect(container.querySelector(".uxms-input")!.hasAttribute("data-icon-start")).toBe(false);
  });

  it("moves the description behind an info icon that still describes the field", () => {
    render(<Input label="Email" description="We never share it." descriptionPlacement="tooltip" />);
    const field = screen.getByLabelText("Email");
    const info = screen.getByRole("button", { name: "About Email" });
    const tip = document.getElementById(field.getAttribute("aria-describedby")!)!;
    expect(tip.textContent).toContain("We never share it.");
    expect(info.getAttribute("aria-describedby")).toContain(tip.id);
    expect(document.querySelector(".uxms-input__description")).toBeNull();
  });

  it("shows an error for a value the browser rejects and clears it once valid", () => {
    const onBlur = vi.fn();
    render(<Input label="Email" inputType="email" onBlur={onBlur} />);
    const field = screen.getByLabelText("Email") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "ada" } });
    fireEvent.blur(field);
    expect(onBlur).toHaveBeenCalled();
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("valid email");
    fireEvent.change(field, { target: { value: "ada@example.com" } });
    expect(field.hasAttribute("aria-invalid")).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uses status role for warning and success messages", () => {
    render(<Input label="Name" status="success" message="Looks good." />);
    expect(screen.getByRole("status").textContent).toContain("Looks good.");
    expect(screen.getByLabelText("Name").getAttribute("aria-invalid")).toBeNull();
  });

  it("keeps email, URL and phone values left-to-right inside RTL layouts", () => {
    render(
      <StudioProvider dir="rtl" lang="ar" injectCss={false}>
        <Input label="البريد الإلكتروني" inputType="email" />
        <Input label="الموقع" inputType="url" />
        <Input label="الهاتف" inputType="tel" />
        <Input label="الاسم" inputType="text" />
      </StudioProvider>,
    );
    expect(screen.getByLabelText("البريد الإلكتروني").getAttribute("dir")).toBe("ltr");
    expect(screen.getByLabelText("الموقع").getAttribute("dir")).toBe("ltr");
    expect(screen.getByLabelText("الهاتف").getAttribute("dir")).toBe("ltr");
    expect(screen.getByLabelText("الاسم").getAttribute("dir")).toBeNull();
    expect(screen.getByLabelText("الهاتف").getAttribute("inputmode")).toBe("tel");
  });

  it("supports read-only and disabled states", () => {
    render(
      <>
        <Input label="A" readOnly />
        <Input label="B" disabled />
      </>,
    );
    expect((screen.getByLabelText("A") as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText("B") as HTMLInputElement).disabled).toBe(true);
  });

  it("has no axe violations", async () => {
    const { container } = render(<Input label="Email" description="Help" status="warning" message="Shared mailbox" inputType="email" />);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows the message below with an optional icon", () => {
    const { container, rerender } = render(<Input label="Email" status="error" message="Enter a valid email." />);
    expect(container.querySelector(".uxms-input")!.getAttribute("data-message-placement")).toBe("below");
    expect(container.querySelector(".uxms-input__message .uxms-validation-message__icon")).not.toBeNull();
    rerender(<Input label="Email" status="error" message="Enter a valid email." messageIcon={false} />);
    expect(container.querySelector(".uxms-input__message .uxms-validation-message__icon")).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("Enter a valid email.");
  });

  it("moves the message into a status tooltip that stays linked to the field", () => {
    const { container, rerender } = render(<Input label="Email" status="error" message="Enter a valid email." messagePlacement="tooltip" />);
    const field = screen.getByLabelText("Email");
    const bubble = screen.getByRole("tooltip", { hidden: true });
    expect(container.querySelector(".uxms-input__message")).toBeNull();
    expect(field.getAttribute("aria-describedby")!.split(" ")).toContain(bubble.id);
    expect(bubble.hidden).toBe(true);
    expect(bubble.getAttribute("data-status")).toBe("error");
    expect(bubble.querySelector(".uxms-tooltip__icon")).not.toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("Enter a valid email.");
    fireEvent.focus(field);
    expect(bubble.hidden).toBe(false);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(bubble.hidden).toBe(true);
    rerender(<Input label="Email" status="error" message="Enter a valid email." messagePlacement="tooltip" messageIcon={false} />);
    expect(screen.getByRole("tooltip", { hidden: true }).querySelector(".uxms-tooltip__icon")).toBeNull();
  });

  it("renders a floating label inside the field, still associated with the input", () => {
    const { container } = render(<Input label="Full name" labelStyle="floating" description="As on your passport." />);
    const root = container.querySelector(".uxms-input")!;
    const field = screen.getByLabelText("Full name") as HTMLInputElement;
    expect(root.getAttribute("data-label-style")).toBe("floating");
    expect(container.querySelector(".uxms-input__float > .uxms-input__field + .uxms-input__label")).not.toBeNull();
    // A blank placeholder lets CSS read the empty state through :placeholder-shown.
    expect(field.placeholder).toBe(" ");
    expect(root.lastElementChild!.textContent).toBe("As on your passport.");
  });

  it("keeps the leading icon in the floating group so it rises with the label", () => {
    const { container } = render(<Input label="Email" labelStyle="floating" iconStart="object.mail" />);
    expect(container.querySelector(".uxms-input__float > .uxms-input__field ~ .uxms-input__icon")).not.toBeNull();
    expect(container.querySelector(".uxms-input__control > .uxms-input__icon")).toBeNull();
  });
});

describe("Card", () => {
  it("supports registered glass and image-overlay recipes without duplicating the component", () => {
    const { container, rerender } = render(<Card title="Glass" recipe="card.glass" />);
    expect(container.querySelector("article")!.getAttribute("data-surface")).toBe("surface.glass");

    rerender(<Card title="Overlay" recipe="card.image-overlay" />);
    const card = container.querySelector("article")!;
    expect(card.getAttribute("data-content-placement")).toBe("overlay");
    expect(card.querySelector(".uxms-card__media")).toBeTruthy();
  });

  it("renders the overlay opacity step as a token reference", () => {
    const { container } = render(<Card title="T" media overlayOpacity={40} />);
    const card = container.querySelector("article")!;
    expect(card.getAttribute("style")).toContain("--uxms-component-card-overlay-opacity: var(--uxms-opacity-40)");
    expect(container.querySelector(".uxms-card__media")!.getAttribute("data-overlay-opacity")).toBe("40");
  });

  it("linked cards use a single title link and drop nested actions with an issue", () => {
    const onIssues = vi.fn();
    render(
      <StudioProvider onIssues={onIssues} injectCss={false}>
        <Card title="Linked" interactive href="#x" actions={<Button label="Nested" />} />
      </StudioProvider>,
    );
    expect(screen.getByRole("link", { name: "Linked" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(onIssues).toHaveBeenCalledWith("card", [expect.objectContaining({ code: "nested-interactive" })]);
  });

  it("shows media actions only with media on an unlinked card and reports linked-card misuse", () => {
    const onIssues = vi.fn();
    const { container, rerender } = render(
      <Card title="Product" media mediaActions={<Button label="Save product" />} />,
    );
    expect(container.querySelector("article > .uxms-card__media-actions")?.textContent).toBe("Save product");
    rerender(<Card title="Product" media={false} mediaActions={<Button label="Save product" />} />);
    expect(screen.queryByRole("button", { name: "Save product" })).toBeNull();
    rerender(
      <StudioProvider onIssues={onIssues} injectCss={false}>
        <Card title="Product" media interactive href="/product" mediaActions={<Button label="Save product" />} />
      </StudioProvider>,
    );
    expect(screen.queryByRole("button", { name: "Save product" })).toBeNull();
    expect(screen.getByRole("link", { name: "Product" })).toBeTruthy();
    expect(onIssues).toHaveBeenCalledWith("card", [expect.objectContaining({ code: "nested-interactive" })]);
  });

  it("shows corner actions with or without media, but not on a linked card", () => {
    const onIssues = vi.fn();
    const { container, rerender } = render(<Card title="Person" cornerActions={<Button label="Share" />} />);
    expect(container.querySelector("article > .uxms-card__corner-actions")?.textContent).toBe("Share");
    expect(container.querySelector("article")?.hasAttribute("data-corner-actions")).toBe(true);
    rerender(
      <StudioProvider onIssues={onIssues} injectCss={false}>
        <Card title="Person" interactive href="/person" cornerActions={<Button label="Share" />} />
      </StudioProvider>,
    );
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    expect(onIssues).toHaveBeenCalledWith("card", [expect.objectContaining({ code: "nested-interactive" })]);
  });

  it("overlays the media only while content is placed over it", () => {
    const { container, rerender } = render(<Card title="Flow" media overlayType="solid" />);
    expect(container.querySelector(".uxms-media__overlay")).toBeNull();
    expect(container.querySelector(".uxms-media")!.hasAttribute("data-overlay")).toBe(false);
    rerender(<Card title="Over" media contentPlacement="overlay" />);
    expect(container.querySelector(".uxms-media")!.getAttribute("data-overlay")).toBe("solid");
    expect(container.querySelector(".uxms-media__overlay")).not.toBeNull();
  });

  it("draws a linked card's call to action as a decorative button or link face with its icons", () => {
    const { container, rerender } = render(<Card title="Linked" interactive href="#x" ctaVariant="primary" ctaLabel="Read" ctaIconStart="action.add" ctaIconEnd="none" />);
    const face = container.querySelector(".uxms-card__cta")!;
    expect(face.tagName).toBe("SPAN");
    expect(face.getAttribute("aria-hidden")).toBe("true");
    expect(face.getAttribute("data-appearance")).toBe("solid");
    expect(face.textContent).toBe("Read");
    expect(face.querySelectorAll("svg")).toHaveLength(1);
    expect(face.hasAttribute("data-icon-start")).toBe(true);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<Card title="Linked" interactive href="#x" ctaVariant="link" />);
    expect(container.querySelector(".uxms-card__cta")!.className).toContain("uxms-link");
    expect(container.querySelector(".uxms-card__cta")!.textContent).toBe("Learn more");
    expect(container.querySelectorAll(".uxms-card__cta svg")).toHaveLength(1);
    // Unlinked cards and None show no cue.
    rerender(<Card title="Plain" ctaVariant="secondary" />);
    expect(container.querySelector(".uxms-card__cta")).toBeNull();
    rerender(<Card title="Linked" interactive href="#x" />);
    expect(container.querySelector(".uxms-card__cta")).toBeNull();
  });

  it("uses the configured heading level", () => {
    render(<Card title="Heading" titleLevel="h2" />);
    expect(screen.getByRole("heading", { level: 2, name: "Heading" })).toBeTruthy();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Card title="Feature" eyebrow="Notes" media actions={<Button label="Open" />}>Body</Card>);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("StudioProvider", () => {
  it("scopes theme CSS and propagates a global token change to every component", () => {
    const config = { ...createEmptyConfiguration(), tokens: { "control-shape": "shape.pill" } };
    const { container } = render(
      <StudioProvider theme="luxury" mode="dark" dir="rtl" lang="ar" configuration={config}>
        <Button label="A" />
      </StudioProvider>,
    );
    const root = container.querySelector(".uxms-root")!;
    expect(root.getAttribute("data-uxms-theme")).toBe("luxury");
    expect(root.getAttribute("data-uxms-mode")).toBe("dark");
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(root.getAttribute("lang")).toBe("ar");
    const css = [...document.head.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    expect(css).toContain("--uxms-semantic-radius-control: var(--uxms-radius-pill)");
    expect(css).toContain("--uxms-component-button-radius: var(--uxms-semantic-radius-control)");
  });
});

describe("content-width components", () => {
  it("hug their content unless Full width is set", async () => {
    const { Breadcrumb, Checkbox, CodeBlock, Disclosure, Radio, Switch } = await import("@uxms/components-react");
    const roots = [
      [<Checkbox label="A" />, <Checkbox label="A" fullWidth />, ".uxms-checkbox"],
      [<Radio label="A" />, <Radio label="A" fullWidth />, ".uxms-radio"],
      [<Switch label="A" />, <Switch label="A" fullWidth />, ".uxms-switch"],
      [<Breadcrumb />, <Breadcrumb fullWidth />, ".uxms-breadcrumb"],
      [<CodeBlock code="x" />, <CodeBlock code="x" fullWidth />, ".uxms-code-block"],
      [<Disclosure label="A" />, <Disclosure label="A" fullWidth />, ".uxms-disclosure"],
    ] as const;
    for (const [hug, fill, selector] of roots) {
      const { container, rerender } = render(hug);
      expect(container.querySelector(selector)?.hasAttribute("data-full-width")).toBe(false);
      rerender(fill);
      expect(container.querySelector(selector)?.getAttribute("data-full-width")).toBe("true");
      cleanup();
    }
  });

  it("supports Hug Content and Fill Container for the remaining reviewed form and layout primitives", async () => {
    const {
      FileUpload,
      HelperText,
      NumberInput,
      Pagination,
      RadioGroup,
      Select,
      Table,
      SortControl,
      Tabs,
      Textarea,
      ValidationMessage,
      ProgressStepper,
    } = await import("@uxms/components-react");
    const cases = [
      [<Input label="Email" />, <Input label="Email" fullWidth />, ".uxms-input"],
      [<Select label="Country" />, <Select label="Country" fullWidth />, ".uxms-select"],
      [<Textarea label="Brief" />, <Textarea label="Brief" fullWidth />, ".uxms-textarea"],
      [<NumberInput label="Guests" />, <NumberInput label="Guests" fullWidth />, ".uxms-number-input"],
      [<FileUpload label="Attachments" />, <FileUpload label="Attachments" fullWidth />, ".uxms-file-upload"],
      [<HelperText description="Hint text" />, <HelperText description="Hint text" fullWidth />, ".uxms-helper-text"],
      [<ValidationMessage status="error" message="Required" />, <ValidationMessage status="error" message="Required" fullWidth />, ".uxms-validation-message"],
      [<RadioGroup label="Delivery" />, <RadioGroup label="Delivery" fullWidth />, ".uxms-radio-group"],
      [<Pagination page={2} pageCount={10} />, <Pagination page={2} pageCount={10} fullWidth />, ".uxms-pagination"],
      [<ProgressStepper />, <ProgressStepper fullWidth />, ".uxms-progress-stepper"],
      [<SortControl />, <SortControl fullWidth />, ".uxms-sort-control"],
      [<Table caption="Rows" />, <Table caption="Rows" fullWidth />, ".uxms-simple-table"],
      [
        <Tabs items={[{ id: "one", label: "One", content: "First" }, { id: "two", label: "Two", content: "Second" }]} />,
        <Tabs items={[{ id: "one", label: "One", content: "First" }, { id: "two", label: "Two", content: "Second" }]} fullWidth />,
        ".uxms-tabs",
      ],
    ] as const;
    for (const [hug, fill, selector] of cases) {
      const { container, rerender } = render(hug);
      expect(container.querySelector(selector)?.hasAttribute("data-full-width")).toBe(false);
      rerender(fill);
      expect(container.querySelector(selector)?.getAttribute("data-full-width")).toBe("true");
      cleanup();
    }
  });
});
