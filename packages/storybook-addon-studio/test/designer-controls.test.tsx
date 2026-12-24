// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import axe from "axe-core";
import { DesignerControls, DesignerInput, controlIsVisible, iconContextFor, sameCategory, type DesignerArgType } from "../src/designer-controls.js";
import { DesignerMediaContext, type DesignerMediaLibrary } from "../src/media-field.js";
import { accordionControlArgTypes, argTypesFromSchema, buttonControlArgTypes, iconChoiceArgType, primitiveControlArgTypes } from "../src/argtypes.js";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { semanticColorPresentation } from "../src/semantic-color-controls.js";
import { hasIconAlias } from "@uxms/icon-engine";
import { readStudioGlobals } from "../src/globals.js";
import { TYPOGRAPHY_WEIGHT_GLOBALS } from "../src/constants.js";
import { TYPOGRAPHY_ARG_TYPES, TYPOGRAPHY_DEFAULTS } from "../src/settings.js";
import { ToggleControl, DiscreteControl } from "../src/controls.js";
import { DesignerSurface } from "../src/designer-surface.js";
import { hasCollapsibleControls } from "../src/experience.js";
import { ButtonIcon, CategoryIcon, ControlsIcon, GridIcon, LinkIcon, PaintBrushIcon, PointerHandIcon, StackedIcon, TypeIcon } from "@storybook/icons";

afterEach(cleanup);
const theme = convert(themes.light);

const studio = createDefaultStudioContext({ has: hasIconAlias });

it("shows info glyphs for all three navigation behaviors and opens tooltips without changing switches", () => {
  const onChange = vi.fn();
  const fields = primitiveControlArgTypes("main-navigation", studio);
  render(<ThemeProvider theme={theme}><DesignerControls argTypes={{ transparent: fields.transparent!, sticky: fields.sticky!, hideOnScroll: fields.hideOnScroll! }} args={{ sticky: true }} initialArgs={{}} onChange={onChange} onReset={() => {}} /></ThemeProvider>);
  for (const [label, text] of [["transparent", "preview only"], ["sticky", "pinned"], ["hide on scroll", "400px"]]) {
    const info = screen.getByRole("button", { name: `About ${label}` });
    expect(info.querySelector("svg path")).not.toBeNull();
    fireEvent.click(info);
    expect(screen.getByRole("tooltip").textContent).toContain(text);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(info, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(info);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(info, { key: "Escape" });
  }
});

it("lists Media overlay opacity from the palette's live opacity scale", () => {
  const argTypes = { overlayOpacity: primitiveControlArgTypes("media", studio).overlayOpacity! };
  render(<ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={{}} initialArgs={{}} onChange={() => {}} onReset={() => {}}
    opacityScale={[90, 50, 40, 15]} /></ThemeProvider>);
  fireEvent.click(document.querySelector<HTMLElement>('[aria-controls$="-overlayOpacity-options"]')!);
  const listbox = document.querySelector<HTMLElement>('[id$="-overlayOpacity-options"]')!;
  const options = within(listbox).getAllByRole("option").map(option => option.textContent ?? "");
  expect(options.map(label => label.match(/^\d+%/)?.[0])).toEqual(["90%", "50%", "40%"]);
});

it("collapses categories from their heading, remembers the choice and reopens them while searching", () => {
  window.localStorage.removeItem("uxms.studio.controls.collapsed");
  const argTypes: Record<string, DesignerArgType> = {
    surfaceName: { name: "Surface name", control: "text", table: { category: "Card" } },
    caption: { name: "Caption", control: "text", table: { category: "Media" } },
  };
  const view = (collapsibleCategories: boolean, args: Record<string, unknown> = {}) => <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={{}}
    onChange={() => {}} onReset={() => {}} collapsibleCategories={collapsibleCategories} /></ThemeProvider>;
  const { rerender } = render(view(true));
  const toggle = screen.getByRole("button", { name: "Media" });
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const body = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(body.contains(screen.getByLabelText("Caption"))).toBe(true);
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(body.hidden).toBe(true);
  expect(screen.getByRole("button", { name: "Card" }).getAttribute("aria-expanded")).toBe("true");
  expect(JSON.parse(window.localStorage.getItem("uxms.studio.controls.collapsed")!)).toEqual(["media"]);
  // A collapsed category with an edit says so.
  rerender(view(true, { caption: "Edited" }));
  expect(screen.getByRole("button", { name: "Media, edited" })).toBeTruthy();
  // Search opens it without forgetting the choice.
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "caption" } });
  expect(screen.getByRole("button", { name: "Media" }).getAttribute("aria-expanded")).toBe("true");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  expect(screen.getByRole("button", { name: "Media, edited" }).getAttribute("aria-expanded")).toBe("false");
  // Primitives keep static headings.
  rerender(view(false));
  expect(screen.queryByRole("button", { name: /^Media/ })).toBeNull();
  expect(screen.getByLabelText("Caption")).toBeTruthy();
  window.localStorage.removeItem("uxms.studio.controls.collapsed");
});

it("collapses categories on Composites through Templates and on archived patterns only", () => {
  for (const title of ["Studio/3 Composites/Display/Card", "Studio/5 Patterns/Onboarding", "Studio/Archive/Patterns/Onboarding", "Studio/6 Templates/App shell"]) {
    expect(hasCollapsibleControls(title)).toBe(true);
  }
  for (const title of ["Studio/1 Foundations", "Studio/2 Primitives/Actions/Button", "Studio/Archive/Layout/Stack", undefined]) {
    expect(hasCollapsibleControls(title)).toBe(false);
  }
});

it("keeps a saved legacy Avatar shape visible without offering it as a new foundation choice", () => {
  function Panel() {
    const [args, setArgs] = useState<Record<string, unknown>>({ shape: "shape.organic" });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={{ shape: primitiveControlArgTypes("avatar", studio).shape! }}
      args={args} initialArgs={{}} onChange={setArgs} onReset={() => setArgs({})} /></ThemeProvider>;
  }
  render(<Panel />);
  const trigger = screen.getByRole("combobox", { name: "Shape" });
  expect(trigger.textContent).toBe("Organic");
  expect(trigger.querySelector(".designer-auto-value")).toBeNull();
  expect(trigger.querySelector<HTMLElement>(".designer-shape-glyph")!.style.borderRadius).toContain("42%");
  fireEvent.click(trigger);
  expect(screen.queryByRole("option", { name: /Organic/ })).toBeNull();
  expect(screen.getAllByRole("option")).toHaveLength(8);
  expect(screen.getByRole("option", { name: /^Md 8px/ }).querySelector(".designer-floating-option-value")!.textContent).toBe(" 8px");
  const circle = screen.getByRole("option", { name: /^Circle 50%/ });
  expect(circle.querySelector(".designer-shape-glyph")!.getAttribute("data-square")).toBe("true");
  fireEvent.keyDown(trigger, { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Reset shape" }));
  expect(trigger.textContent).toBe("Circle · 50%Inherit");
});

it("shows textual contrast ratings and danger intent without blocking a failing choice", () => {
  const change = vi.fn();
  const fail = { rating: "Fail" as const, ratio: 1.2, description: "Fail · 1.2:1; AA requires 4.5:1." };
  const pass = { rating: "AAA" as const, ratio: 12, description: "AAA · 12:1." };
  const aa = { rating: "AA" as const, ratio: 4.7, description: "AA · 4.7:1." };
  const type: DesignerArgType = {
    options: ["primary", "secondary", "inverse"], control: "select", studioFloatingDropdown: true,
    studioOptionContrast: { primary: pass, secondary: aa, inverse: fail }, studioSelectedContrast: pass,
  };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerInput id="text" label="Text Color" value="primary" type={type} onChange={change} /></ThemeProvider>);
  const trigger = screen.getByRole("combobox", { name: "Text Color" });
  fireEvent.click(trigger);
  expect(screen.getAllByRole("option").map(option => option.querySelector(".designer-contrast")?.textContent)).toEqual(["AAA", "AA", "Fail"]);
  expect(screen.getByText("Fail", { exact: true }).getAttribute("title")).toBe(fail.description);
  fireEvent.click(screen.getByRole("option", { name: /inverse/ }));
  expect(change).toHaveBeenLastCalledWith("inverse");
  rerender(<ThemeProvider theme={theme}><DesignerInput id="text" label="Text Color" value="inverse" type={{ ...type, studioSelectedContrast: fail }} onChange={change} /></ThemeProvider>);
  expect(trigger.getAttribute("data-intent")).toBe("danger");
  expect(trigger.getAttribute("aria-invalid")).toBe("true");
  expect(document.getElementById("text-contrast")?.textContent).toContain("4.5:1");
  rerender(<ThemeProvider theme={theme}><DesignerInput id="text" label="Text Color" value="primary" type={type} onChange={change} /></ThemeProvider>);
  expect(trigger.hasAttribute("data-intent")).toBe(false);
  expect(trigger.hasAttribute("aria-invalid")).toBe(false);
});

it("selects the truthful foundation entry without writing it, then restores it on reset", () => {
  const changes = vi.fn();
  function Panel() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    return <ThemeProvider theme={theme}><DesignerControls argTypes={{ style: {
      name: "Heading Style", options: ["h1", "h2"], control: { type: "select", labels: { h1: "H1", h2: "H2" } },
      studioFloatingDropdown: true, studioDefaultLabel: "Heading · 16px",
    } }} args={args} initialArgs={{}} onChange={patch => { changes(patch); setArgs(patch); }} onReset={() => setArgs({})} /></ThemeProvider>;
  }
  render(<Panel />);
  const trigger = screen.getByRole("combobox", { name: "Heading Style" });
  expect(trigger.textContent).toBe("Heading · 16pxAuto");
  expect(trigger.getAttribute("aria-describedby")?.split(" ")).toContain(trigger.querySelector(".designer-auto-value")!.id);
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const foundation = screen.getByRole("option", { selected: true });
  expect(foundation.textContent).toBe("Heading · 16px Auto");
  expect(screen.getByRole("option", { name: "H1" }).getAttribute("data-active")).toBeNull();
  expect(screen.getAllByRole("option", { name: /Auto/ })).toEqual([foundation]);
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(changes).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "H2" }));
  expect(changes).toHaveBeenLastCalledWith({ style: "h2" });
  expect(trigger.textContent).toBe("H2");
  expect(trigger.querySelector(".designer-auto-value")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset heading style" }));
  expect(trigger.textContent).toBe("Heading · 16pxAuto");
  expect(screen.queryByRole("button", { name: "Reset heading style" })).toBeNull();
});

it("removes the override when the option that stands for unset is chosen", () => {
  const changes = vi.fn();
  const reset = vi.fn();
  function Panel() {
    const [args, setArgs] = useState<Record<string, unknown>>({ tone: "tone.danger" });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={{ tone: {
      name: "Intent", options: ["system", "tone.danger"],
      control: { type: "select", labels: { system: "System", "tone.danger": "Danger" } },
      studioFloatingDropdown: true, studioDefaultValue: "system", studioUnsetOption: "system",
    } }} args={args} initialArgs={{}} onChange={patch => { changes(patch); setArgs(patch); }} onReset={keys => { reset(keys); setArgs({}); }} />
    </ThemeProvider>;
  }
  render(<Panel />);
  const intent = screen.getByRole("combobox", { name: "Intent" });
  expect(intent.textContent).toBe("Danger");
  fireEvent.click(intent);
  fireEvent.click(screen.getByRole("option", { name: /^System/ }));
  expect(changes).not.toHaveBeenCalled();
  expect(reset).toHaveBeenCalledTimes(1);
  expect(intent.textContent).toBe("System");
  expect(screen.queryByRole("button", { name: "Reset intent" })).toBeNull();
});

it("highlights the inherited shape by its option label, preserving explicit equal choices and live reset", () => {
  const changes = vi.fn();
  function Panel() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    const [selection, setSelection] = useState("shape.md");
    return <ThemeProvider theme={theme}><DesignerControls argTypes={{ shape: {
      name: "Corner Radius", options: ["shape.none", "shape.md", "shape.lg"],
      control: { type: "select", labels: { "shape.none": "Sharp", "shape.md": "Md", "shape.lg": "Lg" } },
      studioFloatingDropdown: true, studioInheritOption: true, studioDefaultValue: "inherit",
      studioDefaultSelection: selection, studioDefaultLabel: "8px",
    } }} args={args} initialArgs={{}} onChange={patch => { changes(patch); setArgs(patch); }} onReset={() => setArgs({})} />
      <button onClick={() => setSelection("shape.lg")}>Change foundation</button>
    </ThemeProvider>;
  }
  render(<Panel />);
  const radius = screen.getByRole("combobox", { name: "Corner Radius" });
  expect(radius.textContent).toBe("MdInherit");
  fireEvent.click(radius);
  expect(screen.getByRole("option", { name: "Md Inherit", selected: true })).toBeTruthy();
  expect(screen.getAllByRole("option", { name: /Inherit/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole("option", { name: "Md Inherit" }));
  expect(changes).toHaveBeenLastCalledWith({ shape: "shape.md" });
  expect(radius.textContent).toBe("Md");
  fireEvent.click(screen.getByRole("button", { name: "Change foundation" }));
  expect(radius.textContent).toBe("Md");
  fireEvent.click(screen.getByRole("button", { name: "Reset corner radius" }));
  expect(radius.textContent).toBe("LgInherit");
  fireEvent.click(radius);
  expect(screen.getByRole("option", { name: "Lg Inherit", selected: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("option", { name: "Sharp" }));
  expect(radius.textContent).toBe("Sharp");
  expect(radius.querySelector(".designer-auto-value")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset corner radius" }));
  expect(radius.textContent).toBe("LgInherit");
  fireEvent.click(radius);
  fireEvent.keyDown(radius, { key: "Escape" });
  expect(document.activeElement).toBe(radius);
  expect(screen.queryByRole("button", { name: "Reset corner radius" })).toBeNull();
});

it("keeps token names inline without visible HEX and searches them while preserving keyboard selection", () => {
  const change = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerInput id="border" label="Border Color" value="default"
    type={{ options: ["default", "strong"], control: { type: "select", labels: { default: "Default", strong: "Strong" } },
      studioFloatingDropdown: true, studioSearchableDropdown: true,
      studioOptionDescriptions: { default: "semantic.color.border.default · #d3dae8", strong: "semantic.color.border.strong · #929eb2" },
      studioOptionTokenNames: { default: "semantic.color.border.default", strong: "semantic.color.border.strong" } }}
    onChange={change} /></ThemeProvider>);
  const trigger = screen.getByRole("combobox", { name: "Border Color" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const option = screen.getByRole("option", { name: "Default semantic.color.border.default" });
  expect(option.textContent).not.toContain("#");
  expect(option.querySelector(".designer-floating-option-description")).toBeNull();
  expect(option.querySelector(".designer-floating-option-token")?.textContent).toBe("semantic.color.border.default");
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Border Color" }), { target: { value: "border.strong" } });
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.keyDown(trigger, { key: "Enter" });
  expect(change).toHaveBeenLastCalledWith("strong");
});

it("resets a semantic color to its current design choice without storing a copied default", () => {
  const change = vi.fn();
  const reset = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls argTypes={{ fill: {
    name: "Fill", options: ["none", "semantic.color.surface.page"], control: "select", studioFloatingDropdown: true,
    studioDefaultValue: "none", studioSemanticColor: { scope: "surface", token: "component.accordion.header-bg", defaultToken: "none", allowNoFill: true },
  } }} args={{ fill: "semantic.color.surface.page" }} initialArgs={{}} onChange={change} onReset={reset} /></ThemeProvider>);
  fireEvent.click(screen.getByRole("combobox", { name: "Fill" }));
  fireEvent.click(screen.getByRole("option", { name: /^none\b/ }));
  expect(reset).toHaveBeenCalledWith(["fill"]);
  expect(change).not.toHaveBeenCalled();
});

it("shows a saved out-of-intent color honestly while filtering choices and resetting to the active intent", () => {
  const reset = vi.fn();
  const change = vi.fn();
  const binding = accordionControlArgTypes(studio).borderShade!.studioSemanticColor!;
  const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, studio);
  const saved = "semantic.color.accent.border";
  render(<ThemeProvider theme={theme}><DesignerControls argTypes={{ borderShade: {
    name: "Border Color", control: "select", studioSemanticColor: binding,
    ...semanticColorPresentation(binding, resolved, { colorIntent: "success" }, saved),
  } }} args={{ borderShade: saved }} initialArgs={{}} onChange={change} onReset={reset} /></ThemeProvider>);
  const trigger = screen.getByRole("combobox", { name: "Border Color" });
  expect(trigger.textContent).toBe("Brand");
  expect(trigger.querySelector(".designer-auto-value")).toBeNull();
  expect(trigger.title).toContain(saved);
  expect(screen.getByRole("button", { name: "Reset border color" })).toBeTruthy();
  fireEvent.click(trigger);
  expect(screen.queryByRole("option", { name: /^Brand\b/ })).toBeNull();
  fireEvent.click(screen.getByRole("option", { name: /^Success(?! border subtle)\b/ }));
  expect(reset).toHaveBeenCalledWith(["borderShade"]);
  expect(change).not.toHaveBeenCalled();
});

it("shows inline corner glyphs and calculated numbers with independent edits, keyboard steps and reset", () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const corners = [["Top left", "top-left"], ["Top right", "top-right"], ["Bottom left", "bottom-left"], ["Bottom right", "bottom-right"]] as const;
  const argTypes = Object.fromEntries(corners.map(([name, studioCorner], i) => [`corner${i}`, {
    name, control: { type: "select", labels: { none: "Sharp - 0px", sm: "Sm - 4px", md: "Md - 8px" } },
    options: ["none", "sm", "md"], studioCorner, studioFloatingDropdown: true, studioStepOrder: ["none", "sm", "md"],
    studioOptionTriggerLabels: { none: "0 · Sharp", sm: "4 · Sm", md: "8 · Md" },
    table: { category: "Radius" },
  }]));
  render(<ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={{ corner0: "sm", corner1: "none", corner2: "none", corner3: "none" }}
    initialArgs={{ corner0: "none", corner1: "none", corner2: "none", corner3: "none" }} onChange={onChange} onReset={onReset} /></ThemeProvider>);
  const grid = screen.getByRole("region", { name: "Radius controls" });
  expect(grid.getAttribute("data-corners")).toBe("true");
  expect(within(grid).getAllByRole("combobox").map(field => field.getAttribute("aria-label"))).toEqual(["Top left", "Top right", "Bottom left", "Bottom right"]);
  for (const [name, position] of corners) {
    const field = within(grid).getByRole("combobox", { name });
    const row = field.closest(".designer-field")!;
    expect(field.querySelector(`svg[data-glyph="corner-${position}"]`)).toBeTruthy();
    expect(row.getAttribute("data-corner")).toBe(position);
    expect(getComputedStyle(row.querySelector(".designer-label")!).position).toBe("absolute");
    expect(parseFloat(getComputedStyle(row.querySelector(".designer-input")!).marginInlineStart)).toBe(0);
    expect(getComputedStyle(row.querySelector(".designer-editor")!).gridTemplateColumns).toBe("minmax(0, 1fr)");
  }
  const topLeft = within(grid).getByRole("combobox", { name: "Top left" });
  const editedStepper = topLeft.closest(".designer-field")!.querySelector(".designer-stepper")!;
  const uneditedStepper = within(grid).getByRole("combobox", { name: "Top right" }).closest(".designer-field")!.querySelector(".designer-stepper")!;
  expect(getComputedStyle(editedStepper).insetInlineEnd).toBe(getComputedStyle(uneditedStepper).insetInlineEnd);
  expect(topLeft.textContent).toBe("4 · Sm");
  expect(within(grid).getByRole("combobox", { name: "Bottom right" }).textContent).toBe("0 · Sharp");
  fireEvent.keyDown(topLeft, { key: "ArrowUp" });
  expect(onChange).toHaveBeenLastCalledWith({ corner0: "md" });
  fireEvent.click(screen.getByRole("button", { name: "Reset top left" }));
  expect(onReset).toHaveBeenCalledWith(["corner0"]);
  fireEvent.click(within(grid).getByRole("combobox", { name: "Bottom right" }));
  fireEvent.click(screen.getByRole("option", { name: "Md - 8px" }));
  expect(onChange).toHaveBeenLastCalledWith({ corner3: "md" });
});

it("links all corners through the header, including filtered edits and resets, without exposing a boolean row", () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  let echoArgs = true;
  const positions = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
  const argTypes: Record<string, DesignerArgType> = {
    linked: { control: "boolean" },
    ...Object.fromEntries(positions.map((studioCorner, i) => [`c${i}`, {
      name: studioCorner, studioCorner, studioCornerLink: "linked", studioStepOrder: ["none", "sm", "md"],
      options: ["none", "sm", "md"], control: "select", studioFloatingDropdown: true, table: { category: "Radius" },
    }])),
  };
  function Example() {
    const [args, setArgs] = React.useState<Record<string, unknown>>({ linked: false, c0: "sm", c1: "none", c2: "md", c3: "none" });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={{ c0: "none", c1: "none", c2: "none", c3: "none", linked: false }}
      onChange={patch => { onChange(patch); if (echoArgs) setArgs(current => ({ ...current, ...patch })); }} onReset={onReset} /></ThemeProvider>;
  }
  render(<Example />);
  expect(screen.queryByRole("switch")).toBeNull();
  const link = screen.getByRole("button", { name: "Link Radius corners" });
  expect(link.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(link);
  expect(onChange).toHaveBeenLastCalledWith({ linked: true, c0: "sm", c1: "sm", c2: "sm", c3: "sm" });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bottom-right" } });
  fireEvent.keyDown(screen.getByRole("combobox", { name: "bottom-right" }), { key: "ArrowUp" });
  expect(onChange).toHaveBeenLastCalledWith({ c0: "md", c1: "md", c2: "md", c3: "md" });
  fireEvent.click(screen.getByRole("button", { name: "Reset bottom-right" }));
  expect(onReset).toHaveBeenLastCalledWith(["c0", "c1", "c2", "c3"]);
  echoArgs = false;
  fireEvent.click(link);
  expect(onChange).toHaveBeenLastCalledWith({ linked: false });
  fireEvent.click(screen.getByRole("combobox", { name: "bottom-right" }));
  fireEvent.click(screen.getByRole("option", { name: /^none\b/ }));
  expect(onChange).toHaveBeenLastCalledWith({ c3: "none" });
});

it("links Slant edges only through the header lock beside its slanted-edge category glyph", () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const initialArgs = { slantLeft: "none", slantRight: "none", slantLinked: false };
  const argTypes: Record<string, DesignerArgType> = {
    slantLinked: { name: "Link slant edges", control: "boolean", table: { category: "Slant" } },
    ...Object.fromEntries((["left", "right"] as const).map(edge => [`slant${edge === "left" ? "Left" : "Right"}`, {
      name: `${edge === "left" ? "Left" : "Right"} edge`, studioEdge: edge, studioEdgeLink: "slantLinked",
      options: ["none", "sm", "md"], studioStepOrder: ["none", "sm", "md"],
      control: "select", studioFloatingDropdown: true, table: { category: "Slant" },
    }])),
  };
  function Example() {
    const [args, setArgs] = useState<Record<string, unknown>>(initialArgs);
    return <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={initialArgs}
      onChange={patch => { onChange(patch); setArgs(current => ({ ...current, ...patch })); }} onReset={onReset} /></ThemeProvider>;
  }
  render(<Example />);
  const region = screen.getByRole("region", { name: "Slant controls" });
  const heading = within(region).getByRole("heading", { name: "Slant" });
  const link = within(region).getByRole("button", { name: "Link Slant edges" });
  expect(region.getAttribute("data-edges")).toBe("true");
  expect(heading.querySelector('svg[data-glyph="slant"]')).toBeTruthy();
  expect(heading.hasAttribute("data-icon")).toBe(false);
  expect(link.parentElement).toBe(heading.parentElement);
  expect(link.classList.contains("designer-corner-link")).toBe(true);
  expect(link.querySelector("svg")).toBeTruthy();
  expect(screen.queryByRole("switch")).toBeNull();
  expect(link.getAttribute("aria-pressed")).toBe("false");
  fireEvent.keyDown(within(region).getByRole("combobox", { name: "Left edge" }), { key: "ArrowUp" });
  expect(onChange).toHaveBeenLastCalledWith({ slantLeft: "sm" });
  fireEvent.click(link);
  expect(link.getAttribute("aria-pressed")).toBe("true");
  expect(onChange).toHaveBeenLastCalledWith({ slantLinked: true, slantLeft: "sm", slantRight: "sm" });
  fireEvent.keyDown(within(region).getByRole("combobox", { name: "Right edge" }), { key: "ArrowUp" });
  expect(onChange).toHaveBeenLastCalledWith({ slantLeft: "md", slantRight: "md" });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Right edge" } });
  fireEvent.click(within(region).getByRole("button", { name: "Reset right edge" }));
  expect(onReset).toHaveBeenLastCalledWith(["slantLeft", "slantRight"]);
  fireEvent.click(link);
  expect(onChange).toHaveBeenLastCalledWith({ slantLinked: false });
  fireEvent.keyDown(within(region).getByRole("combobox", { name: "Right edge" }), { key: "ArrowDown" });
  expect(onChange).toHaveBeenLastCalledWith({ slantRight: "sm" });
});

it("renders restricted Button segments, conditional Lucide selectors and reset-based radius inheritance", () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const props = { argTypes: Object.fromEntries(Object.entries(buttonControlArgTypes(studio)).reverse()), initialArgs: { label: "Continue" }, onChange, onReset };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ label: "Continue", shape: "shape.md" }} /></ThemeProvider>);
  expect(screen.getByRole("combobox", { name: "Intent" }).textContent).toBe("Brand");
  expect(screen.getByRole("radiogroup", { name: "Variant" })).toBeTruthy();
  expect(screen.getByRole("radiogroup", { name: "Width Behavior" }).closest(".designer-field")!.hasAttribute("data-full-row")).toBe(false);
  expect(screen.queryByRole("radiogroup", { name: "Preview", exact: true })).toBeNull();
  expect(within(screen.getByRole("radiogroup", { name: "States", exact: true })).getAllByRole("radio")).toHaveLength(6);
  expect((screen.getByRole("radio", { name: "Default", exact: true }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByRole("textbox", { name: "Label" })).toBeTruthy();
  expect([...document.querySelectorAll(".designer-label")].map(node => node.textContent)).toEqual(["Intent", "Variant", "Size", "Width Behavior", "Label", "Leading Icon", "Trailing Icon", "Icon Only", "Corner Radius", "Default", "Hover", "Pressed", "Focus", "Disabled", "Loading"]);
  expect(screen.queryByRole("combobox", { name: "Leading Icon Selector" })).toBeNull();
  fireEvent.click(screen.getByRole("combobox", { name: "Corner Radius" }));
  expect(screen.queryByRole("option", { name: "Inherit" })).toBeNull();
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Corner Radius" }), { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Reset corner radius" }));
  expect(onReset).toHaveBeenCalledWith(["shape"]);
  expect(onChange).not.toHaveBeenCalled();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ label: "Continue", leadingIcon: true }} iconContext={{ pack: "material", weight: "regular" }} /></ThemeProvider>);
  const selector = screen.getByRole("combobox", { name: "Leading Icon Selector" });
  expect(selector.closest(".designer-field")).toBe(screen.getByRole("switch", { name: "Leading Icon", exact: true }).closest(".designer-field"));
  expect([...document.querySelectorAll(".designer-label")].some(node => node.textContent === "Leading Icon Selector")).toBe(false);
  expect(selector.querySelector('[data-icon-pack="lucide"]')).toBeTruthy();
  fireEvent.click(selector);
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Leading Icon Selector" }), { target: { value: "alarm-clock" } });
  fireEvent.click(screen.getByRole("option", { name: "Alarm Clock lucide:alarm-clock", exact: true }));
  expect(onChange).toHaveBeenCalledWith({ iconStart: "lucide:alarm-clock" });
  expect(document.activeElement).toBe(selector);
  fireEvent.change(screen.getByRole("searchbox", { name: "Find a design property" }), { target: { value: "Leading Icon Selector" } });
  expect(screen.getByRole("switch", { name: "Leading Icon", exact: true })).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Leading Icon Selector" })).toBeTruthy();
});

it("selects preview states independently of shade edits, resets and restored args", async () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  const props = { argTypes: buttonControlArgTypes(studio), initialArgs: {}, onChange, onReset };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ statePreview: "loading", hoverShade: 500 }} /></ThemeProvider>);
  expect((screen.getByRole("radio", { name: "Loading", exact: true }) as HTMLInputElement).checked).toBe(true);
  const hover = screen.getByRole("radio", { name: "Hover", exact: true });
  fireEvent.click(hover);
  expect(onChange).toHaveBeenLastCalledWith({ statePreview: "hover" });
  expect(onReset).not.toHaveBeenCalled();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ statePreview: "hover", hoverShade: 500 }} /></ThemeProvider>);
  expect((hover as HTMLInputElement).checked).toBe(true);
  expect((screen.getByRole("radio", { name: "Loading", exact: true }) as HTMLInputElement).checked).toBe(false);
  const hoverField = screen.getByRole("combobox", { name: "Hover", exact: true }).closest(".designer-field")!;
  fireEvent.click(hoverField.querySelector(".designer-label")!);
  expect(onChange).toHaveBeenLastCalledWith({ statePreview: "hover" });
  fireEvent.click(screen.getByRole("option", { name: /^Brand active/ }));
  expect(onChange).toHaveBeenLastCalledWith({ hoverShade: "semantic.color.accent.bg-active" });
  expect((hover as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset hover", exact: true }));
  expect(onReset).toHaveBeenLastCalledWith(["hoverShade"]);
  expect((hover as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByRole("radio", { name: "No state", exact: true })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Default", exact: true }));
  expect(onChange).toHaveBeenLastCalledWith({ statePreview: "default" });
  onChange.mockClear();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ statePreview: "none" }} /></ThemeProvider>);
  expect((screen.getByRole("radio", { name: "Default", exact: true }) as HTMLInputElement).checked).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{}} /></ThemeProvider>);
  expect((screen.getByRole("radio", { name: "Default", exact: true }) as HTMLInputElement).checked).toBe(true);
  const result = await axe.run(screen.getByRole("radiogroup", { name: "States", exact: true }), { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(result.violations).toEqual([]);
});

it("resets a state shade to its live default without writing a copied override", () => {
  const onChange = vi.fn();
  const onReset = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls args={{ hoverShade: "semantic.color.accent.bg" }} initialArgs={{}}
    argTypes={buttonControlArgTypes(studio)} onChange={onChange} onReset={onReset} /></ThemeProvider>);
  const control = screen.getByRole("combobox", { name: "Hover", exact: true });
  fireEvent.click(control);
  const argType = buttonControlArgTypes(studio).hoverShade!;
  const defaultLabel = (argType.control as { labels: Record<string, string> }).labels[String(argType.studioDefaultValue)];
  fireEvent.click(screen.getByRole("option", { name: new RegExp(`^${defaultLabel}`) }));
  expect(onReset).toHaveBeenCalledWith(["hoverShade"]);
  expect(onChange).not.toHaveBeenCalled();
});
it("honors Storybook-normalized disabled controls while keeping independent intent editable", () => {
  render(<ThemeProvider theme={theme}><DesignerControls
    args={{ variant: "primary", intent: "default" }} initialArgs={{ variant: "primary", intent: "default" }}
    argTypes={{
      variant: { name: "Variant", control: { type: "inline-radio", disable: true }, options: ["primary", "secondary", "tertiary"] },
      intent: { name: "Intent", control: "inline-radio", options: ["default", "destructive"] },
    }} onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  expect(screen.queryByRole("radiogroup", { name: "Variant" })).toBeNull();
  expect(screen.getByRole("radiogroup", { name: "Intent" })).toBeTruthy();
});

it("lays out every field label-left/value-right and keeps hints in a tooltip and accessible description for designers", () => {
  render(<ThemeProvider theme={theme}><DesignerControls
    args={{ name: "Example", weight: "regular" }} initialArgs={{ name: "Example", weight: "regular" }}
    tokenHints={{ name: "component.example.name · Example" }}
    argTypes={{
      name: { name: "Name", control: "text", description: "Supporting text for the name.", table: { category: "Library" } },
      weight: { name: "Weight", options: ["light", "regular", "bold"], control: "inline-radio", table: { category: "Library" } },
    }} onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const input = screen.getByRole("textbox", { name: "Name" });
  const row = input.closest(".designer-field")!;
  expect(row.querySelector(":scope > .designer-hint")).toBeNull();
  const description = document.getElementById(input.getAttribute("aria-describedby")!)!;
  expect(description.textContent).toBe("Supporting text for the name. component.example.name · Example");
  expect(description.className).toBe("designer-visually-hidden");
  expect(getComputedStyle(description).position).toBe("absolute");
  expect(row.getAttribute("title")).toBe("Supporting text for the name.\ncomponent.example.name · Example");
  expect(row.querySelector(".designer-label")!.getAttribute("title")).toBe("Name\nSupporting text for the name.\ncomponent.example.name · Example");
  expect(getComputedStyle(row).gridTemplateColumns).toBe("minmax(72px, min(34%, 152px)) minmax(0, 1fr)");
  expect(getComputedStyle(row).alignItems).toBe("center");
  expect(getComputedStyle(row.querySelector(".designer-label")!).fontWeight).toBe("400");
  const heading = screen.getByRole("heading", { name: "Library" });
  expect(getComputedStyle(heading).alignItems).toBe("center");
  expect(getComputedStyle(heading).lineHeight).toBe("14px");
  const segments = screen.getByRole("radiogroup", { name: "Weight" });
  expect(getComputedStyle(segments).minHeight).toBe("var(--studio-input-height)");
  expect(getComputedStyle(segments).flexWrap).toBe("nowrap");
  expect(getComputedStyle(screen.getByRole("radio", { name: "light" }).parentElement!).whiteSpace).toBe("nowrap");
});

it.each(["developer", "admin"] as const)("shows the token line under the field for the %s role", role => {
  render(<ThemeProvider theme={theme}><DesignerControls role={role} args={{ name: "Example" }} initialArgs={{ name: "Example" }}
    tokenHints={{ name: "component.example.name · Example" }}
    argTypes={{ name: { name: "Name", control: "text", description: "Supporting text for the name.", table: { category: "Library" } } }}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const hint = screen.getByText("component.example.name · Example");
  expect(hint.tagName).toBe("P");
  expect(hint.className).toBe("designer-hint");
  expect(hint.parentElement?.className).toBe("designer-field");
  expect(getComputedStyle(hint).gridColumn.replaceAll(" ", "")).toBe("1/-1");
  expect(getComputedStyle(hint).color).toBe("var(--studio-secondary-ink)");
  const describedBy = screen.getByRole("textbox", { name: "Name" }).getAttribute("aria-describedby")!.split(" ");
  expect(describedBy).toContain(hint.id);
  expect(document.getElementById(describedBy[0]!)!.textContent).toBe("Supporting text for the name.");
});

it("keeps labels beside controls at 300px and stacks only below a 300px panel", () => {
  render(<ThemeProvider theme={theme}><DesignerSurface /></ThemeProvider>);
  const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules].map(rule => rule.cssText)).join("\n")
    + [...document.querySelectorAll("style")].map(style => style.textContent).join("\n");
  expect(rules).toMatch(/@container \(max-width: ?251px\)\s*\{[^}]*\.designer-field\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
  expect(rules).not.toMatch(/@container \(max-width: ?175px\)/);
  expect(rules).not.toMatch(/@container \(max-width: ?440px\)/);
  expect(rules).not.toMatch(/designer-controls-(compact|inspector|typography)/);
});

it("renders schema properties with the control their data calls for and shows real design values", () => {
  const argTypes = { ...argTypesFromSchema("switch", studio), ...argTypesFromSchema("button", studio, { exclude: ["tone", "shape", "size", "label", "disabled", "selected"] }) };
  const { container } = render(<ThemeProvider theme={theme}><DesignerControls args={{ label: "Email" }} initialArgs={{ label: "Email" }} argTypes={argTypes}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const tone = screen.getByRole("combobox", { name: "Tone" });
  expect(tone.textContent).toBe("Accent");
  expect(tone.querySelector(".designer-floating-option-swatch")).toBeTruthy();
  expect(tone.getAttribute("title")).toMatch(/^Accent · semantic\.color\.accent\.bg · #/);
  const shape = screen.getByRole("combobox", { name: "Shape" });
  expect(shape.textContent).toBe("Pill · 9999pxAuto");
  expect(shape.getAttribute("title")).toBe("Design value · component.switch.radius · 9999px");
  expect(shape.querySelector<HTMLElement>(".designer-shape-glyph")!.style.borderRadius).toBe("999px");
  expect((screen.getByRole("radio", { name: "Medium" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByRole("radio", { name: "Medium" }).parentElement!.textContent).toBe("M");
  expect(screen.getByRole("switch", { name: "Selected" }).getAttribute("aria-checked")).toBe("false");
  expect(screen.getByRole("combobox", { name: "Leading icon" }).textContent).toBe("None");
  expect(screen.getByRole("radiogroup", { name: "Component style" })).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Label" })).toBeTruthy();
  const visible = container.textContent ?? "";
  expect(visible.replace(/[^\n]*designer-visually-hidden[^\n]*/g, "")).not.toMatch(/inherit|design value|Default ·/i);
  for (const node of container.querySelectorAll(":not(.designer-visually-hidden) > *:not(.designer-visually-hidden)")) {
    if (node.children.length === 0) expect(node.textContent ?? "").not.toMatch(/inherit|design value|Default ·/i);
  }
  fireEvent.click(shape);
  expect(screen.getByRole("searchbox", { name: "Find Shape" })).toBeTruthy();
  const pill = screen.getByRole("option", { name: /Pill/ });
  expect(pill.querySelector(".designer-shape-glyph")).toBeTruthy();
  expect(pill.querySelector(".designer-floating-option-token")?.textContent).toBe("radius.pill");
  expect(pill.querySelector(".designer-floating-option-value")?.textContent).toBe(" 9999px");
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Shape" }), { target: { value: "geometry.clip" } });
  expect(screen.getAllByRole("option").map(option => option.querySelector(".designer-floating-option-label")?.textContent)).toEqual(["Circle 50%", "Cut corner", "Notched", "Polygon"]);
  fireEvent.keyDown(screen.getByRole("searchbox", { name: "Find Shape" }), { key: "Escape" });
  expect(document.activeElement).toBe(shape);
  fireEvent.click(tone);
  expect(screen.getByRole("option", { name: /Danger/ }).querySelector(".designer-floating-option-swatch")).toBeTruthy();
  expect(screen.getByRole("option", { name: /Accent/ }).getAttribute("aria-selected")).toBe("true");
  expect(screen.queryByRole("searchbox", { name: "Find Tone" })).toBeNull();
});

it("creates an override on edit and reset removes it to reveal the design value again", () => {
  const argTypes = argTypesFromSchema("switch", studio);
  function Panel() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={{}} argTypes={argTypes}
      onChange={next => setArgs(current => ({ ...current, ...next }))}
      onReset={keys => setArgs(current => Object.fromEntries(Object.entries(current).filter(([key]) => !keys?.includes(key))))} /></ThemeProvider>;
  }
  render(<Panel />);
  const tone = screen.getByRole("combobox", { name: "Tone" });
  expect(screen.queryByRole("button", { name: "Reset tone" })).toBeNull();
  fireEvent.click(tone);
  fireEvent.click(screen.getByRole("option", { name: /Danger/ }));
  expect(tone.textContent).toBe("Danger");
  fireEvent.click(screen.getByRole("button", { name: "Reset tone" }));
  expect(tone.textContent).toBe("Accent");
  expect(screen.queryByRole("button", { name: "Reset tone" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Large" }));
  fireEvent.click(screen.getByRole("button", { name: "Reset size" }));
  expect((screen.getByRole("radio", { name: "Medium" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("switch", { name: "Selected" }));
  expect(screen.getByRole("switch", { name: "Selected" }).getAttribute("aria-checked")).toBe("true");
  // The reset borrows label space, so only edited rows are marked and their (truncatable) label keeps its full name as a tooltip.
  const selectedRow = screen.getByRole("switch", { name: "Selected" }).closest(".designer-field")!;
  expect(selectedRow.getAttribute("data-resettable")).toBe("true");
  expect(selectedRow.querySelector(".designer-label")?.getAttribute("title")?.split("\n")[0]).toBe("Selected");
  expect(tone.closest(".designer-field")?.hasAttribute("data-resettable")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Reset selected" }));
  expect(screen.getByRole("switch", { name: "Selected" }).getAttribute("aria-checked")).toBe("false");
  expect(selectedRow.hasAttribute("data-resettable")).toBe(false);
});

it("treats a stored inherit as unedited and shows the design value", () => {
  const argTypes = argTypesFromSchema("switch", studio);
  render(<ThemeProvider theme={theme}><DesignerControls args={{ tone: "inherit", size: "inherit" }} initialArgs={{}} argTypes={argTypes}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  expect(screen.getByRole("combobox", { name: "Tone" }).textContent).toBe("Accent");
  expect((screen.getByRole("radio", { name: "Medium" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByRole("button", { name: "Reset tone" })).toBeNull();
});

it("matches Content case-insensitively so schema content fields leave Controls for the Content panel", () => {
  expect(sameCategory("content", "Content")).toBe(true);
  expect(sameCategory(undefined, "Content")).toBe(false);
  const argTypes = argTypesFromSchema("switch", studio);
  const { unmount } = render(<ThemeProvider theme={theme}><DesignerControls args={{ label: "Email" }} initialArgs={{}} argTypes={argTypes} excludeCategory="Content"
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  expect(screen.queryByRole("textbox", { name: "Label" })).toBeNull();
  expect(screen.getByRole("combobox", { name: "Tone" })).toBeTruthy();
  unmount();
  const reset = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls category="Content" title="Content" hideCategoryHeadings resetLabel="Reset content" args={{ label: "Email" }} initialArgs={{}} argTypes={argTypes}
    onChange={() => {}} onReset={reset} /></ThemeProvider>);
  expect(screen.getByRole("textbox", { name: "Label" })).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Description" })).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Tone" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset content" }));
  expect(reset).toHaveBeenCalledWith(["label", "description"]);
});

it("uses a component's icon library and weight for alias glyphs, else the active pack", () => {
  expect(iconContextFor({ library: "phosphor", phosphorWeight: "bold" })).toEqual({ pack: "phosphor", weight: "bold" });
  expect(iconContextFor({ iconPack: "tabler", iconWeight: "inherit" }, { pack: "lucide", weight: "light" })).toEqual({ pack: "tabler", weight: "light" });
  expect(iconContextFor({}, { pack: "carbon", weight: "regular" })).toEqual({ pack: "carbon", weight: "regular" });
});

it("shows only the selected icon glyph in the trigger but keeps its name in the menu and accessible description", () => {
  const onChange = vi.fn();
  const type = iconChoiceArgType({ name: "Highlight icon" }, true);
  const props = { id: "highlight-icon", label: "Highlight icon", type, onChange, iconContext: { pack: "lucide", weight: "regular" } as const };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerSurface>
    <DesignerInput {...props} value="object.dashboard" />
  </DesignerSurface></ThemeProvider>);
  const trigger = screen.getByRole("combobox", { name: "Highlight icon" });
  expect(trigger.querySelector(".uxms-icon")).not.toBeNull();
  expect(trigger.querySelector(".designer-floating-select-value")).toBeNull();
  expect(trigger.title).toContain("Dashboard");
  expect(document.getElementById(trigger.getAttribute("aria-describedby")!)?.textContent).toBe("Dashboard");
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const menu = screen.getByRole("listbox", { name: "Highlight icon options" });
  const dashboard = within(menu).getByRole("option", { name: /Dashboard/ });
  expect(dashboard.querySelector(".designer-floating-option-label")?.textContent).toBe("Dashboard");
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Highlight icon" }), { target: { value: "object.folder" } });
  fireEvent.click(within(menu).getByRole("option", { name: /Folder/ }));
  expect(onChange).toHaveBeenLastCalledWith("object.folder");
  expect(document.activeElement).toBe(trigger);
  rerender(<ThemeProvider theme={theme}><DesignerSurface>
    <DesignerInput {...props} value="none" />
  </DesignerSurface></ThemeProvider>);
  expect(trigger.querySelector(".designer-floating-select-value")?.textContent).toBe("None");
  expect(trigger.querySelector(".uxms-icon")).toBeNull();
});

it("pads color rows and opens their value editor from the row background", () => {
  render(<ThemeProvider theme={theme}><DesignerControls args={{ seed: "#3986eb", seed_label: "Primary" }} initialArgs={{}}
    argTypes={{ seed: { name: "Primary", control: "color", description: "Main brand color.", studioDefaultToken: "brand.primary", studioColorLabelKey: "seed_label", table: { category: "Brand colors" } } }}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const hex = screen.getByRole("textbox", { name: "Primary HEX" });
  const row = hex.closest(".designer-field")!;
  expect(row.getAttribute("title")).toBe("Main brand color.\nbrand.primary");
  expect(getComputedStyle(row).paddingInline).toBe("8px");
  expect(getComputedStyle(row).marginInline).toBe("-8px");
  fireEvent.click(row);
  expect(document.activeElement).toBe(hex);
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it.each([themes.light, themes.dark])("focuses the input from the divider-free row in $base mode", managerTheme => {
  render(<ThemeProvider theme={convert(managerTheme)}><DesignerControls
    args={{ title: "Example" }} initialArgs={{ title: "Example" }}
    argTypes={{ title: { name: "Title", control: "text" } }}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const label = screen.getByText("Title", { selector: ".designer-label" });
  const style = getComputedStyle(label);
  expect(style.borderBottomStyle).not.toBe("solid");
  expect(getComputedStyle(label.parentElement!).borderBottomWidth).toBe("0px");
  expect(getComputedStyle(label.parentElement!).paddingInline).toBe("8px");
  expect(getComputedStyle(label.parentElement!).marginInline).toBe("-8px");
  fireEvent.click(label.parentElement!);
  expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Title" }));
});

it("activates a row switch once and leaves direct controls and reset buttons alone", () => {
  const change = vi.fn(), reset = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls args={{ enabled: false }} initialArgs={{ enabled: true }}
    argTypes={{ enabled: { name: "Enabled", control: "boolean" } }} onChange={change} onReset={reset} /></ThemeProvider>);
  const input = screen.getByRole("switch", { name: "Enabled" });
  fireEvent.click(input.closest(".designer-field")!);
  expect(change).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenLastCalledWith({ enabled: true });
  fireEvent.click(input);
  expect(change).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Reset enabled" }));
  expect(change).toHaveBeenCalledTimes(2);
  expect(reset).toHaveBeenCalledWith(["enabled"]);
});

it.each([{ label: "Baseline font", start: 16, step: 1, next: 17, unit: "px" }, { label: "Ratio", start: 1.2, step: 0.05, next: 1.25, unit: undefined }])(
  "uses shared numeric chevrons with the configured $step increment", ({ label, start, step, next, unit }) => {
    function Field() {
      const [value, setValue] = useState(start);
      return <ThemeProvider theme={theme}><DesignerSurface><DesignerInput id="numeric" label={label} value={value}
        type={{ control: { type: "number", min: 0, max: next, step }, studioUnit: unit }} onChange={value => setValue(Number(value))} /></DesignerSurface></ThemeProvider>;
    }
    render(<Field />);
    const name = label.charAt(0).toLowerCase() + label.slice(1);
    fireEvent.click(screen.getByRole("button", { name: `Increase ${name}` }));
    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe(String(next));
    expect((screen.getByRole("button", { name: `Increase ${name}` }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "ArrowDown" });
    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe(String(start));
  },
);

it.each(["ltr", "rtl"])("right-aligns numeric inputs without changing text inputs in %s", direction => {
  render(<ThemeProvider theme={theme}><DesignerSurface dir={direction}>
    <input type="number" aria-label="Numeric value" defaultValue={42} />
    <input type="text" aria-label="Text value" defaultValue="Example" />
  </DesignerSurface></ThemeProvider>);
  expect(getComputedStyle(screen.getByRole("spinbutton", { name: "Numeric value" })).textAlign).toBe("right");
  expect(getComputedStyle(screen.getByRole("textbox", { name: "Text value" })).textAlign).not.toBe("right");
});

it("edits opacity percentages, validates values, adds steps, deletes a selection and resets", () => {
  function Scale() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={{}}
      argTypes={{ color_opacity_scale: { control: "text", studioOpacityScale: true, table: { category: "Opacity scale" } } }}
      onChange={next => setArgs(current => ({ ...current, ...next }))} onReset={() => setArgs({})} /></ThemeProvider>;
  }
  render(<Scale />);
  expect(screen.getAllByRole("spinbutton")).toHaveLength(6);
  expect(getComputedStyle(screen.getByRole("button", { name: "Delete an opacity step" })).color)
    .toBe(getComputedStyle(screen.getByRole("button", { name: "+ Add step" })).color);
  expect(getComputedStyle(screen.getByRole("button", { name: "Delete an opacity step" })).paddingInline).toBe("8px");
  const chip = getComputedStyle(document.querySelector(".designer-opacity-chip")!);
  expect(chip.borderTopWidth).toBe("1px");
  expect(chip.borderTopStyle).toBe("solid");
  expect(chip.boxSizing).toBe("border-box");
  const first = screen.getByRole("spinbutton", { name: "Opacity step 1" });
  const row = first.closest(".designer-opacity-row")!;
  expect(getComputedStyle(row).paddingInline).toBe("8px");
  expect(getComputedStyle(row).marginInline).toBe("0");
  fireEvent.click(row);
  expect(document.activeElement).toBe(first);
  expect((first as HTMLInputElement).value).toBe("100");
  expect((screen.getByRole("button", { name: "Increase opacity step 1" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Decrease opacity step 1" }));
  expect((first as HTMLInputElement).value).toBe("95");
  fireEvent.keyDown(first, { key: "ArrowUp" });
  expect((first as HTMLInputElement).value).toBe("100");
  for (const invalid of ["80", "-1", "101", "12.5", ""]) {
    fireEvent.change(first, { target: { value: invalid } });
    fireEvent.blur(first);
    expect(screen.getByRole("alert")).toBeTruthy();
  }
  fireEvent.change(first, { target: { value: "75" } });
  fireEvent.keyDown(first, { key: "Enter" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "Reset opacity step 2" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset opacity step 1" }));
  expect((first as HTMLInputElement).value).toBe("100");
  expect(screen.queryByRole("button", { name: "Reset opacity step 1" })).toBeNull();
  fireEvent.change(first, { target: { value: "75" } });
  fireEvent.keyDown(first, { key: "Enter" });
  fireEvent.click(screen.getByRole("button", { name: "+ Add step" }));
  expect(screen.getAllByRole("spinbutton")).toHaveLength(7);
  fireEvent.click(screen.getByRole("button", { name: "Delete an opacity step" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getAllByRole("spinbutton")).toHaveLength(7);
  fireEvent.click(screen.getByRole("button", { name: "Delete an opacity step" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete 80% opacity" }));
  expect(screen.getAllByRole("spinbutton")).toHaveLength(6);
  fireEvent.click(screen.getByRole("button", { name: "Reset opacity scale" }));
  expect((screen.getByRole("spinbutton", { name: "Opacity step 1" }) as HTMLInputElement).value).toBe("100");
  for (let count = 6; count > 1; count--) {
    fireEvent.click(screen.getByRole("button", { name: "Delete an opacity step" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^Delete \d+% opacity$/ })[0]!);
    expect(screen.getAllByRole("spinbutton")).toHaveLength(count - 1);
  }
  expect(screen.queryByRole("button", { name: "Delete an opacity step" })).toBeNull();
});

it("protects the last opacity step and reports malformed imported scales", () => {
  const props = { initialArgs: {}, argTypes: { color_opacity_scale: { control: "text", studioOpacityScale: true } }, onChange: vi.fn(), onReset: vi.fn() };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ color_opacity_scale: "[0]" }} /></ThemeProvider>);
  expect(screen.queryByRole("button", { name: "Delete an opacity step" })).toBeNull();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ color_opacity_scale: "[5,5]" }} /></ThemeProvider>);
  expect(screen.getByRole("alert").textContent).toContain("unique whole percentage");
  expect((screen.getByRole("button", { name: "+ Add step" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset opacity scale" }));
  expect(props.onReset).toHaveBeenCalledWith(["color_opacity_scale"]);
});

it("keeps rapid opacity additions through stale Storybook echoes and stops at 101 values", () => {
  const onChange = vi.fn();
  const props = { initialArgs: {}, argTypes: { color_opacity_scale: { control: "text", studioOpacityScale: true } }, onChange, onReset: vi.fn() };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{}} /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "+ Add step" }));
  const firstPatch = onChange.mock.calls[0]![0];
  fireEvent.click(screen.getByRole("button", { name: "+ Add step" }));
  const latest = onChange.mock.calls.at(-1)![0];
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={firstPatch} /></ThemeProvider>);
  expect(screen.getAllByRole("spinbutton")).toHaveLength(8);
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={latest} /></ThemeProvider>);
  expect(screen.getAllByRole("spinbutton")).toHaveLength(8);
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ color_opacity_scale: JSON.stringify(Array.from({ length: 101 }, (_, i) => i)) }} /></ThemeProvider>);
  expect((screen.getByRole("button", { name: "+ Add step" }) as HTMLButtonElement).disabled).toBe(true);
});

it("adds brand colors and deletes a selected row only after entering delete mode", () => {
  function Colors() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={{}}
      argTypes={{
        seed: { name: "Primary brand", control: "color", studioDefaultValue: "#3986eb", studioColorLabelKey: "seed_label", table: { category: "Brand colors" } },
        seed_label: { control: "text", studioColorLabel: true, table: { category: "Brand colors" } },
        color_brand_collection: { control: "text", studioColorCollection: true, table: { category: "Brand colors" } },
      }} onChange={next => setArgs(current => ({ ...current, ...next }))} onReset={() => setArgs({})} /></ThemeProvider>;
  }
  render(<Colors />);
  expect(screen.queryByRole("button", { name: "Delete a brand color" })).toBeNull();
  const add = screen.getByRole("button", { name: "+ Add color" });
  const heading = screen.getByRole("heading", { name: "Brand colors", exact: true });
  expect(getComputedStyle(heading).marginTop).toBe("0px");
  expect(getComputedStyle(heading).marginBottom).toBe("0px");
  expect(getComputedStyle(heading.parentElement!).alignItems).toBe("center");
  expect(getComputedStyle(heading.parentElement!).marginBlock).toBe("28px 8px");
  expect(getComputedStyle(heading).minHeight).toBe("28px");
  expect(add.querySelector("svg circle")).toBeTruthy();
  expect(getComputedStyle(add).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  expect(getComputedStyle(add).paddingInline).toBe("8px");
  expect(getComputedStyle(add).color).toBe("var(--studio-secondary-ink)");
  expect(getComputedStyle(document.querySelector(".designer-field")!).paddingBlock).toBe("var(--studio-field-padding)");
  expect(document.querySelector(".designer-color-action-divider")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "+ Add color" }));
  expect(document.querySelector(".designer-color-action-divider")).toBeTruthy();
  expect(screen.getAllByRole("combobox")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Delete a brand color" }));
  expect(screen.getByRole("button", { name: "Delete Primary brand", exact: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getAllByRole("combobox")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Delete a brand color" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete Primary brand", exact: true }));
  expect(screen.getAllByRole("combobox")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Delete a brand color" })).toBeNull();
  expect(screen.getByRole("textbox", { name: "Brand color 2 label" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reset playground" }));
  expect(screen.getByRole("textbox", { name: "Primary brand label" })).toBeTruthy();
});

it("preserves rapid added-color edits while earlier Storybook updates are still in flight", () => {
  const change = vi.fn();
  const props = {
    initialArgs: {},
    argTypes: {
      seed: { name: "Primary brand", control: "color", studioDefaultValue: "#3986eb", studioColorLabelKey: "seed_label", table: { category: "Brand colors" } },
      color_brand_collection: { control: "text", studioColorCollection: true, table: { category: "Brand colors" } },
    },
    onChange: change, onReset: vi.fn(),
  };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{}} /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "+ Add color" }));
  const firstPatch = change.mock.calls[0]![0];
  fireEvent.change(screen.getByRole("textbox", { name: "Brand color 2 label" }), { target: { value: "Ocean" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Ocean HEX" }), { target: { value: "#123456" } });
  const latestPatch = change.mock.calls.at(-1)![0];
  expect(JSON.parse(latestPatch.color_brand_collection).added[0]).toMatchObject({ name: "Ocean", value: "#123456" });
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={firstPatch} /></ThemeProvider>);
  expect((screen.getByRole("textbox", { name: "Ocean HEX" }) as HTMLInputElement).value).toBe("#123456");
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={latestPatch} /></ThemeProvider>);
  expect((screen.getByRole("textbox", { name: "Ocean HEX" }) as HTMLInputElement).value).toBe("#123456");
});

it.each([themes.light, themes.dark])("uses one continuous Controls panel background in $base mode", managerTheme => {
  render(<ThemeProvider theme={convert(managerTheme)}>
    <DesignerSurface className="designer-controls-panel" data-testid="designer-controls-panel">
      <div className="designer-controls-scroll">
        <DesignerControls args={{}} initialArgs={{}} argTypes={{ value: { control: "text" } }}
          onChange={() => {}} onReset={() => {}} />
      </div>
    </DesignerSurface>
  </ThemeProvider>);
  const surface = getComputedStyle(screen.getByTestId("designer-controls"));
  expect(surface.backgroundColor).toBe("rgba(0, 0, 0, 0)");
});

it.each([
  ["Button", ButtonIcon],
  ["States", PointerHandIcon],
  ["Brand colors", PaintBrushIcon],
  ["System colors", PaintBrushIcon],
  ["Basic colors", PaintBrushIcon],
  ["Typography", TypeIcon],
  ["Fonts", TypeIcon],
  ["Type scale", GridIcon],
  ["Style weights", ControlsIcon],
  ["Utility links", LinkIcon],
  ["Utility actions", ButtonIcon],
  ["Utility bar", StackedIcon],
  ["Custom category", CategoryIcon],
] as const)("uses a relevant decorative icon for %s", (category, Icon) => {
  render(<ThemeProvider theme={theme}>
    <DesignerControls args={{}} initialArgs={{}} argTypes={{ value: { control: "text", table: { category } } }}
      onChange={() => {}} onReset={() => {}} />
    <Icon data-testid="expected-category-icon" />
  </ThemeProvider>);
  const icon = screen.getByRole("heading", { name: category }).querySelector("svg");
  expect(icon?.innerHTML).toBe(screen.getByTestId("expected-category-icon").innerHTML);
  expect(icon?.getAttribute("aria-hidden")).toBe("true");
  expect(icon?.getAttribute("focusable")).toBe("false");
});

it("edits Main navigation utility actions as a list of named icon rows with Add, delete and reset", async () => {
  const fields = primitiveControlArgTypes("main-navigation", studio);
  const argTypes = { utilityActionItems: fields.utilityActionItems! };
  const onReset = vi.fn();
  const writes: unknown[] = [];
  function Harness() {
    const [args, setArgs] = useState<Record<string, unknown>>({ showUtilityActions: true });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={{}}
      onChange={change => { writes.push(change.utilityActionItems); setArgs(current => ({ ...current, ...change })); }}
      onReset={keys => { onReset(keys); setArgs({ showUtilityActions: true }); }} /></ThemeProvider>;
  }
  const { container } = render(<Harness />);
  const list = screen.getByRole("list", { name: "Actions" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByRole("textbox", { name: "Action name 1" })).toHaveProperty("value", "Cart");
  expect(screen.queryByRole("button", { name: "Reset actions" })).toBeNull();

  fireEvent.change(screen.getByRole("textbox", { name: "Action name 1" }), { target: { value: "Basket" } });
  expect(JSON.parse(String(writes.at(-1)))[0]).toMatchObject({ id: "cart", label: "Basket", icon: "object.cart" });

  const add = screen.getByRole("button", { name: "+ Add action" });
  fireEvent.click(add);
  fireEvent.click(add);
  fireEvent.click(add);
  expect(within(list).getAllByRole("listitem")).toHaveLength(6);
  expect(JSON.parse(String(writes.at(-1))).slice(3).map((item: { id: string; label: string; icon: string }) => [item.id, item.label, item.icon]))
    .toEqual([["item-4", "Action 4", "object.star"], ["item-5", "Action 5", "object.star"], ["item-6", "Action 6", "object.star"]]);
  expect(add).toHaveProperty("disabled", true);

  const name = screen.getByRole("textbox", { name: "Action name 2" });
  fireEvent.change(name, { target: { value: " " } });
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(document.getElementById(name.getAttribute("aria-describedby")!)?.textContent).toMatch(/Enter a name/);
  expect((await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } })).violations).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Delete Action 2" }));
  expect(JSON.parse(String(writes.at(-1))).map((item: { id: string }) => item.id)).toEqual(["cart", "account", "item-4", "item-5", "item-6"]);
  expect(add).toHaveProperty("disabled", false);

  fireEvent.click(screen.getByRole("button", { name: "Reset actions" }));
  expect(onReset).toHaveBeenCalledWith(["utilityActionItems"]);
  expect(within(screen.getByRole("list", { name: "Actions" })).getAllByRole("listitem")).toHaveLength(3);
});

it("edits Footer social links as platform and URL rows; Add picks an unused platform", () => {
  const fields = primitiveControlArgTypes("footer", studio);
  const argTypes = { socialLinkItems: fields.socialLinkItems! };
  const writes: unknown[] = [];
  function Harness() {
    const [args, setArgs] = useState<Record<string, unknown>>({ showSocialLinks: true });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={{}}
      onChange={change => { writes.push(change.socialLinkItems); setArgs(current => ({ ...current, ...change })); }}
      onReset={() => setArgs({ showSocialLinks: true })} /></ThemeProvider>;
  }
  render(<Harness />);
  const list = screen.getByRole("list", { name: "Links" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(4);
  const url = screen.getByRole("textbox", { name: "Instagram URL" });
  expect(url).toHaveProperty("value", "https://www.instagram.com/");
  expect(within(list).getAllByRole("listitem")[0]!.querySelector(".designer-option-path")).toBeTruthy();

  fireEvent.change(url, { target: { value: "" } });
  expect(url.getAttribute("aria-invalid")).toBe("true");
  expect(document.getElementById(url.getAttribute("aria-describedby")!)?.textContent).toMatch(/Enter a URL/);

  const add = screen.getByRole("button", { name: "+ Add link" });
  fireEvent.click(add);
  expect(JSON.parse(String(writes.at(-1))).at(-1)).toMatchObject({ platform: "youtube", href: "https://www.youtube.com/" });
  expect(add).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "Delete Facebook" }));
  expect(JSON.parse(String(writes.at(-1))).map((item: { platform: string }) => item.platform)).toEqual(["x", "instagram", "linkedin", "youtube"]);
  expect(add).toHaveProperty("disabled", false);
});

it("edits User card stats as value and label rows; Add fills a value", () => {
  const fields = primitiveControlArgTypes("user-card", studio);
  const argTypes = { userStats: fields.userStats! };
  const writes: unknown[] = [];
  function Harness() {
    const [args, setArgs] = useState<Record<string, unknown>>({ showUserStats: true });
    return <ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={args} initialArgs={{}}
      onChange={change => { writes.push(change.userStats); setArgs(current => ({ ...current, ...change })); }}
      onReset={() => setArgs({ showUserStats: true })} /></ThemeProvider>;
  }
  render(<Harness />);
  const list = screen.getByRole("list", { name: "Stats" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(3);
  expect(within(list).getAllByRole("listitem")[0]!.getAttribute("data-value")).toBe("true");
  const value = screen.getByRole("textbox", { name: "Stat 1 value" });
  expect(value).toHaveProperty("value", "4.8");
  expect(screen.getByRole("textbox", { name: "Stat 1" })).toHaveProperty("value", "Rating");
  fireEvent.change(value, { target: { value: "4.9" } });
  expect(JSON.parse(String(writes.at(-1)))[0]).toEqual({ id: "rating", value: "4.9", label: "Rating", icon: "object.star" });
  expect(screen.queryByRole("button", { name: /Rating icon/ })).toBeNull();
  const add = screen.getByRole("button", { name: "+ Add stat" });
  fireEvent.click(add);
  expect(JSON.parse(String(writes.at(-1))).at(-1)).toEqual({ id: "item-4", value: "0", label: "Stat 4", icon: "none" });
  expect(add).toHaveProperty("disabled", true);
});

it("shows a stat icon field per row only while Show icons is on", () => {
  const fields = primitiveControlArgTypes("user-card", studio);
  const argTypes = { userStats: fields.userStats! };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={{ showUserStats: true }} initialArgs={{}} onChange={vi.fn()} onReset={vi.fn()} /></ThemeProvider>);
  expect(screen.getByRole("list", { name: "Stats" }).querySelector("[data-icon]")).toBeNull();
  rerender(<ThemeProvider theme={theme}><DesignerControls argTypes={argTypes} args={{ showUserStats: true, showUserStatIcons: true }} initialArgs={{}} onChange={vi.fn()} onReset={vi.fn()} /></ThemeProvider>);
  const rows = within(screen.getByRole("list", { name: "Stats" })).getAllByRole("listitem");
  expect(rows[0]!.getAttribute("data-icon")).toBe("true");
  expect(rows[0]!.querySelector(".designer-item-icon")).not.toBeNull();
});

it("keeps inline reset icons but leaves aggregate actions to the panel", () => {
  const reset = vi.fn();
  const initialArgs = { title: "Initial", subtitle: "Supporting", color: "blue" };
  const props = {
    initialArgs, onChange: vi.fn(), onReset: reset, hideResetAction: true,
    argTypes: {
      title: { name: "Title", control: "text", table: { category: "Content" } },
      subtitle: { name: "Subtitle", control: "text", table: { category: "Content" } },
      color: { name: "Color", control: "text", table: { category: "Appearance" } },
    },
  };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={initialArgs} /></ThemeProvider>);
  expect(screen.queryByRole("button", { name: "Save content" })).toBeNull();
  const edited = { ...initialArgs, title: "Edited" };
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={edited} /></ThemeProvider>);
  const inlineReset = screen.getByRole("button", { name: "Reset title" });
  expect(inlineReset.textContent).toBe("");
  expect(inlineReset.querySelector("svg")).toBeTruthy();
  expect(inlineReset.closest(".designer-editor")?.querySelector("input")).toBe(screen.getByRole("textbox", { name: "Title" }));
  expect(screen.queryByRole("button", { name: "Save appearance" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Reset playground" })).toBeNull();
  fireEvent.change(screen.getByRole("searchbox", { name: "Find a design property" }), { target: { value: "Title" } });
  fireEvent.click(inlineReset);
  expect(reset).toHaveBeenCalledWith(["title"]);
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={edited} /></ThemeProvider>);
  expect(screen.queryByRole("button", { name: "Save content" })).toBeNull();
  expect(screen.getByRole("button", { name: "Reset title" })).toBeTruthy();
});

it("starts Controls with a full-width pill search and no introductory header", () => {
  render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}}
    argTypes={{ size: { name: "Size", control: "text" }, color: { name: "Color", control: "text" } }}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const search = screen.getByRole("searchbox", { name: "Find a design property" });
  expect(screen.queryByText("Design properties")).toBeNull();
  expect(screen.queryByText(/Explore states, tokens and content/)).toBeNull();
  expect(screen.getByTestId("designer-controls").firstElementChild).toBe(search.parentElement);
  expect(search.parentElement?.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  expect(getComputedStyle(search).width).toBe("100%");
  expect(getComputedStyle(search).borderRadius).toBe("9999px");
  fireEvent.change(search, { target: { value: "size" } });
  expect(screen.getByRole("textbox", { name: "Size" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Color" })).toBeNull();
});

it("does not show an empty-results message until a property search is entered", () => {
  render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}} argTypes={{}}
    onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  expect(screen.queryByText("No properties match this search.")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox", { name: "Find a design property" }), { target: { value: "missing" } });
  expect(screen.getByText("No properties match this search.")).toBeTruthy();
});

it("shows the baseline unit beside its numeric value", () => {
  render(<DesignerInput id="baseline" label="Baseline font size" value={16}
    type={{ control: { type: "number", min: 12, max: 32, step: 1 }, studioUnit: "px" }} onChange={() => {}} />);
  expect((screen.getByRole("spinbutton", { name: "Baseline font size" }) as HTMLInputElement).value).toBe("16");
  expect(screen.getByText("px")).toBeTruthy();
});

it("declares what 0 means for Rows per page and shows it in the field, slider and unfocused value", () => {
  const types = argTypesFromSchema("table", studio);
  expect(types.pageSize).toMatchObject({ name: "Rows per page", studioZeroLabel: "All rows" });
  expect(types.pageSize!.description).toContain("0 means no pagination");
  const { container, rerender } = render(<DesignerInput id="rows" label="Rows per page" value={0}
    type={{ control: { type: "range", min: 0, max: 100, step: 5 }, studioZeroLabel: "All rows" }} onChange={() => {}} />);
  const field = container.querySelector(".designer-numeric-input")!;
  expect(field.getAttribute("data-zero")).toBe("true");
  expect(field.querySelector(".designer-numeric-zero")!.textContent).toBe("All rows");
  expect(screen.getByRole("spinbutton", { name: "Rows per page" }).getAttribute("aria-valuetext")).toBe("All rows");
  expect(screen.getByRole("slider", { name: "Rows per page slider" }).getAttribute("aria-valuetext")).toBe("All rows");
  rerender(<DesignerInput id="rows" label="Rows per page" value={10}
    type={{ control: { type: "range", min: 0, max: 100, step: 5 }, studioZeroLabel: "All rows" }} onChange={() => {}} />);
  expect(container.querySelector(".designer-numeric-zero")).toBeNull();
  expect((screen.getByRole("spinbutton", { name: "Rows per page" }) as HTMLInputElement).value).toBe("10");
});

it("shows No limit for a zero Textarea character limit", () => {
  const type = argTypesFromSchema("textarea", studio).maxLength!;
  expect(type.studioZeroLabel).toBe("No limit");
  render(<DesignerInput id="maxLength" label="Character limit" value={0} type={type} onChange={() => {}} />);
  expect(screen.getByRole("spinbutton", { name: "Character limit" }).getAttribute("aria-valuetext")).toBe("No limit");
});

it("shows a palette conflict as a non-blocking warning on the affected color row, tied to its color field", () => {
  const onChange = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}}
    argTypes={{
      seed: { name: "Accent", control: "color", studioDefaultValue: "#123456", studioColorLabelKey: "seed_label", table: { category: "Brand colors" } },
      other: { name: "Slate", control: "color", studioDefaultValue: "#445566", studioColorLabelKey: "other_label", table: { category: "System colors" } },
    }}
    fieldWarnings={{ seed: "The brand.accent.500 seed replaces the \"accent.indigo\" accent palette choice in every theme; clear one of them." }}
    onChange={onChange} onReset={vi.fn()} /></ThemeProvider>);
  const warning = screen.getByRole("status");
  expect(warning.textContent).toContain("replaces the \"accent.indigo\" accent palette choice");
  expect(warning.classList.contains("designer-warning")).toBe(true);
  const row = warning.closest(".designer-field")!;
  expect(row.querySelector(".designer-color-chip")).toBeTruthy();
  const hex = screen.getByRole("textbox", { name: "Accent HEX" });
  expect(hex.getAttribute("aria-describedby")).toBe(warning.id);
  expect(screen.getByRole("textbox", { name: "Slate HEX" }).getAttribute("aria-describedby")).toBeNull();
  expect(screen.getAllByRole("status")).toHaveLength(1);
  // Non-blocking: the field stays editable.
  fireEvent.change(hex, { target: { value: "#abcdef" } });
  expect(onChange).toHaveBeenCalledWith({ seed: "#abcdef" });
});

it.each(["Recipe", "Defaults", "Preview", "Behaviour"])("gives the %s category a meaningful icon instead of the generic one", category => {
  const { container } = render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}}
    argTypes={{ field: { name: "Field", control: "text", table: { category } } }} onChange={() => {}} onReset={() => {}} /></ThemeProvider>);
  const heading = container.querySelector("h3.designer-category")!;
  expect(heading.textContent).toBe(category);
  expect(heading.getAttribute("data-icon")).toBeNull();
  expect(heading.querySelector("svg")).toBeTruthy();
});

it.each(["Brand colors", "System colors"])("opens the %s picker from its swatch and restores focus on dismissal", category => {
  render(<ThemeProvider theme={theme}><DesignerControls args={{}} initialArgs={{}}
    argTypes={{ seed: { name: "Test color", control: "color", studioDefaultValue: "#123456", studioColorLabelKey: "seed_label", table: { category } } }}
    onChange={vi.fn()} onReset={vi.fn()} /></ThemeProvider>);
  const swatch = screen.getByRole("button", { name: "Test color swatch: #123456" });
  const swatchStyle = getComputedStyle(swatch);
  expect(swatchStyle.width).toBe("24px");
  expect(swatchStyle.height).toBe("24px");
  expect(swatchStyle.minHeight).toBe("24px");
  expect(swatchStyle.borderRadius).toBe("5px");
  swatch.focus();
  fireEvent.click(swatch);
  expect(swatch.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("dialog", { name: "Test color color picker" }).id).toBe(swatch.getAttribute("aria-controls"));
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(swatch);
  fireEvent.click(swatch);
  fireEvent.keyDown(screen.getByRole("slider", { name: "Hue" }), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(swatch);
});

it("edits palette labels and shares one inline HEX editor with a floating spectrum", () => {
  const reset = vi.fn();
  function Colors() {
    const [args, setArgs] = useState<Record<string, unknown>>({});
    return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={{}}
      argTypes={{
        seed: { name: "Primary brand", control: "color", studioDefaultValue: "#3986eb", studioColorLabelKey: "seed_label", table: { category: "Brand colors" } },
        seed_label: { name: "Primary brand label", control: "text", studioColorLabel: true, table: { category: "Brand colors" } },
      }} onChange={next => setArgs(current => ({ ...current, ...next }))} onReset={reset} /></ThemeProvider>;
  }
  render(<Colors />);
  expect(screen.getAllByRole("textbox")).toHaveLength(2);
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand label" }), { target: { value: "Ocean blue" } });
  const labelReset = screen.getByRole("button", { name: "Reset primary brand label" });
  expect(labelReset.parentElement?.querySelector("input")).toBe(screen.getByRole("textbox", { name: "Primary brand label" }));
  fireEvent.click(labelReset);
  expect(reset).toHaveBeenLastCalledWith(["seed_label"]);
  fireEvent.change(screen.getByRole("textbox", { name: "Primary brand label" }), { target: { value: "" } });
  expect(screen.getByRole("alert").textContent).toContain("Enter a color label");
  fireEvent.blur(screen.getByRole("textbox", { name: "Primary brand label" }));
  expect((screen.getByRole("textbox", { name: "Primary brand label" }) as HTMLInputElement).value).toBe("Ocean blue");
  const hex = screen.getByRole("textbox", { name: "Primary brand HEX" });
  fireEvent.click(hex);
  expect(screen.getAllByRole("textbox", { name: "Primary brand HEX" })).toHaveLength(1);
  expect(screen.getByRole("dialog").querySelector("input")).toBeNull();
  expect(screen.getByRole("dialog").getAttribute("popover")).toBe("auto");
  expect(screen.getAllByRole("slider")).toHaveLength(2);
  fireEvent.change(hex, { target: { value: "#xyz" } });
  expect(screen.getByRole("alert").textContent).toContain("six-digit HEX");
  expect(screen.getByRole("button", { name: "Primary brand swatch: #3986eb" })).toBeTruthy();
  fireEvent.change(hex, { target: { value: "#123456" } });
  expect(screen.queryByRole("alert")).toBeNull();
  const format = screen.getByRole("combobox", { name: "Primary brand color format" });
  fireEvent.change(format, { target: { value: "RGB" } });
  expect((hex as HTMLInputElement).value).toBe("(18,52,86)");
  expect(document.activeElement).toBe(hex);
  fireEvent.change(hex, { target: { value: "(255,0,0)" } });
  expect(screen.getByRole("button", { name: "Primary brand swatch: #ff0000" })).toBeTruthy();
  fireEvent.change(hex, { target: { value: "(256,0,0)" } });
  expect(screen.getByRole("alert").textContent).toContain("0 to 255");
  fireEvent.change(format, { target: { value: "HSL" } });
  expect((hex as HTMLInputElement).value).toBe("(0,100,50)");
  fireEvent.change(hex, { target: { value: "(120,100,50)" } });
  expect(screen.getByRole("button", { name: "Primary brand swatch: #00ff00" })).toBeTruthy();
  fireEvent.change(format, { target: { value: "HEX" } });
  expect((hex as HTMLInputElement).value).toBe("#00ff00");
  fireEvent.change(hex, { target: { value: "#123456" } });
  fireEvent.keyDown(screen.getByRole("slider", { name: "Hue" }), { key: "ArrowRight", keyCode: 39 });
  expect((hex as HTMLInputElement).value).not.toBe("#123456");
  fireEvent.keyDown(hex, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(hex);
  fireEvent.click(screen.getByRole("button", { name: "Reset primary brand" }));
  expect(reset).toHaveBeenCalledWith(["seed"]);
});

it("shows resolved theme color defaults without authoring overrides and resets edits to inheritance", () => {
  const change = vi.fn();
  const reset = vi.fn();
  const props = {
    initialArgs: {},
    argTypes: { seed: { name: "Primary brand", control: "color", studioDefaultValue: "#ae7e1c" } },
    onChange: change, onReset: reset,
  };
  const { rerender } = render(<ThemeProvider theme={theme}><DesignerControls {...props} args={{}} /></ThemeProvider>);
  expect((screen.getByLabelText("Primary brand") as HTMLInputElement).value).toBe("#ae7e1c");
  expect(change).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Reset primary brand" })).toBeNull();
  rerender(<ThemeProvider theme={theme}><DesignerControls {...props} args={{ seed: "#123456" }} /></ThemeProvider>);
  expect((screen.getByLabelText("Primary brand") as HTMLInputElement).value).toBe("#123456");
  fireEvent.click(screen.getByRole("button", { name: "Reset primary brand" }));
  expect(reset).toHaveBeenCalledWith(["seed"]);
});

it("groups interleaved categories once while preserving property order within each group", () => {
  render(<ThemeProvider theme={theme}>
    <DesignerControls args={{}} initialArgs={{}} argTypes={{
      size: { name: "Size", control: "text", table: { category: "Layout" } },
      disabled: { name: "Disabled", control: "boolean", table: { category: "State" } },
      fullWidth: { name: "Full width", control: "boolean", table: { category: "Layout" } },
      selected: { name: "Selected", control: "boolean", table: { category: "State" } },
    }} onChange={() => {}} onReset={() => {}} />
  </ThemeProvider>);
  expect(screen.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent)).toEqual(["Layout", "State"]);
  expect(screen.getAllByRole("switch").map(control => control.getAttribute("aria-label"))).toEqual(["Full width", "Disabled", "Selected"]);
});

it("shows bounded multiline Content with a live character count", () => {
  function ContentEditor() {
    const [value, setValue] = useState("Headline");
    return <ThemeProvider theme={theme}><DesignerControls args={{ headline: value }} initialArgs={{ headline: "Headline" }}
      argTypes={{ headline: { name: "Title · Headline", control: { type: "text", maxLength: 12, multiline: true }, table: { category: "Content" } } }}
      onChange={next => setValue(next.headline as string)} onReset={() => setValue("Headline")} /></ThemeProvider>;
  }
  render(<ContentEditor />);
  expect(screen.getByRole("heading", { level: 3, name: "Content" })).toBeTruthy();
  const input = screen.getByRole("textbox", { name: "Title · Headline" }) as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: `${"🙂".repeat(12)}x` } });
  expect(Array.from(input.value)).toHaveLength(12);
  expect(screen.getByText("12 / 12 characters")).toBeTruthy();
});

it("isolates Content fields and resets only values in that section", () => {
  const reset = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls title="Content" caption="" category="Content" hideCategoryHeadings
    resetLabel="Reset content" args={{ copy: "Edited", appearance: "dark" }} initialArgs={{ copy: "Source", appearance: "light" }}
    argTypes={{ copy: { name: "Title", control: "text", table: { category: "Content" } }, appearance: { name: "Appearance", control: "text", table: { category: "Preview" } } }}
    onChange={() => {}} onReset={reset} /></ThemeProvider>);
  expect(screen.getByRole("heading", { level: 2, name: "Content" })).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Title" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Appearance" })).toBeNull();
  expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reset content" }));
  expect(reset).toHaveBeenCalledWith(["copy"]);
});

it("calculates a read-only T-shirt display-style range from the selected baseline and scale", () => {
  function TypographyControls() {
    const [args, setArgs] = useState({ baselineFont: 16, typeScale: 1.25 });
    return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={args}
      argTypes={{
        baselineFont: { name: "Baseline font", control: { type: "number", min: 12, max: 32, step: 1 }, table: { category: "Type scale" } },
        typeScale: { name: "Typescale", control: "select", options: [1.25, 1.333, 1.414, 1.5, 1.618], table: { category: "Type scale" } },
        displayStyleCount: { name: "Number of Display Styles", studioComputed: "displayStyleCount", table: { category: "Type scale" } },
      }} onChange={next => setArgs(current => ({ ...current, ...next }))} onReset={() => {}} /></ThemeProvider>;
  }
  render(<TypographyControls />);

  expect(screen.getByRole("status", { name: "Number of Display Styles" }).textContent).toBe("9 styles · XS–5XL");
  fireEvent.click(screen.getByRole("combobox", { name: "Typescale" }));
  fireEvent.click(screen.getByRole("option", { name: "1.5" }));
  expect(screen.getByRole("status", { name: "Number of Display Styles" }).textContent).toBe("5 styles · XS–XL");
});

it("uses actual Default/On/Off values without dropdowns for inherited booleans", () => {
  const change = vi.fn();
  const { rerender } = render(<ToggleControl id="enabled" label="Enabled" value={undefined} onChange={change} unsetLabel="Theme on" />);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect((screen.getByRole("radio", { name: "Default" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "On" }));
  expect(change).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole("radio", { name: "Off" }));
  expect(change).toHaveBeenLastCalledWith(false);
  rerender(<ToggleControl id="enabled" label="Enabled" value={false} onChange={change} unsetLabel="Theme on" />);
  fireEvent.click(screen.getByRole("radio", { name: "Default" }));
  expect(change).toHaveBeenLastCalledWith(undefined);
});

it("uses a switch for explicit booleans, segments for short choices and precise range controls", () => {
  const change = vi.fn();
  const { rerender } = render(<DesignerInput id="flag" label="Disabled" value={false} type={{ control: "boolean" }} onChange={change} />);
  fireEvent.click(screen.getByRole("switch", { name: "Disabled" }));
  expect(change).toHaveBeenLastCalledWith(true);
  rerender(<DesignerInput id="size" label="Size" value="sm" type={{ options: ["sm", "lg"], control: { type: "select", labels: { sm: "Small", lg: "Large" } } }} onChange={change} />);
  fireEvent.click(screen.getByRole("radio", { name: "Large" }));
  expect(change).toHaveBeenLastCalledWith("lg");
  expect(screen.queryByRole("combobox")).toBeNull();
  rerender(<DesignerInput id="space" label="Space" value={8} type={{ control: { type: "range", min: 0, max: 24, step: 4 } }} onChange={change} />);
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "16" } });
  expect(change).toHaveBeenLastCalledWith(16);
  fireEvent.change(screen.getByRole("slider"), { target: { value: "20" } });
  expect(change).toHaveBeenLastCalledWith(20);
});

it("shows the design default selected when a property has no authored argument, without a Default option", () => {
  const type = { options: ["round", "square"], control: { type: "inline-radio", labels: { round: "Round", square: "Square" } }, studioDefaultValue: "round" };
  const { rerender } = render(<DesignerInput id="shape" label="Shape" value={undefined} type={type} onChange={() => {}} />);
  expect((screen.getByRole("radio", { name: "Round" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByRole("radio", { name: /Default/ })).toBeNull();
  rerender(<DesignerInput id="shape" label="Shape" value="inherit" type={type} onChange={() => {}} />);
  expect((screen.getByRole("radio", { name: "Round" }) as HTMLInputElement).checked).toBe(true);
});

it("moves segments that would not fit one row into a dropdown", () => {
  render(<DesignerInput id="status" label="Status" value="info" type={{ options: ["info", "success", "warning", "error"], control: { type: "inline-radio", labels: { info: "Info", success: "Success", warning: "Warning", error: "Error" } } }} onChange={() => {}} />);
  expect(screen.queryByRole("radiogroup")).toBeNull();
  expect(screen.getByRole("combobox", { name: "Status" }).textContent).toBe("Info");
});

it("searches long choice lists inside the floating dropdown, not a permanent search field", () => {
  const change = vi.fn();
  const options = Array.from({ length: 10 }, (_, index) => `space.${index}`);
  const labels = Object.fromEntries(options.map(option => [option, `${option} · 16px`]));
  render(<DesignerInput id="token" label="Spacing" value="space.2" type={{ options, control: { type: "select", labels } }} onChange={change} />);
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(document.querySelector("select")).toBeNull();
  const trigger = screen.getByRole("combobox", { name: "Spacing" });
  expect(trigger.textContent).toBe("space.2 · 16px");
  fireEvent.click(trigger);
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Spacing" }), { target: { value: "space.9" } });
  expect(screen.getAllByRole("option").map(option => option.textContent)).toEqual(["space.9 · 16px"]);
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Spacing" }), { target: { value: "missing" } });
  expect(screen.getByRole("status").textContent).toBe("No matching options.");
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Spacing" }), { target: { value: "space.9" } });
  fireEvent.keyDown(screen.getByRole("searchbox", { name: "Find Spacing" }), { key: "Enter" });
  expect(change).toHaveBeenLastCalledWith("space.9");
  expect(document.activeElement).toBe(trigger);
});

it("anchors a scrollable dropdown using its rendered height, not its full content height", () => {
  const bounds = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("designer-floating-options")
      ? new DOMRect(0, 0, 220, 360)
      : new DOMRect(600, 400, 220, 36);
  });
  const scrollHeight = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(2000);
  try {
    render(<DesignerInput id="shape" label="Shape" value="round" type={{
      options: ["round", "square"], control: "select", studioFloatingDropdown: true,
    }} onChange={() => {}} />);
    fireEvent.click(screen.getByRole("combobox", { name: "Shape" }));
    const popup = screen.getByRole("listbox").parentElement!;
    expect(popup.style.top).toBe("34px");
    expect(popup.style.left).toBe("600px");
  } finally {
    bounds.mockRestore();
    scrollHeight.mockRestore();
  }
});

it("keeps explicitly marked font dropdowns free of a nested search field", () => {
  render(<DesignerInput id="font" label="Expressive font" value="auto" type={{
    options: ["auto", "Playfair Display", "System Sans", "System Serif", "Inter", "Manrope", "Cairo", "Tajawal"],
    control: { type: "select", labels: { auto: "System default" } }, studioDropdown: true,
  }} onChange={() => {}} />);
  fireEvent.click(screen.getByRole("combobox", { name: "Expressive font" }));
  expect(screen.getByRole("listbox", { name: "Expressive font options" })).toBeTruthy();
  expect(screen.queryByRole("searchbox", { name: "Find Expressive font" })).toBeNull();
});

it("parses valid per-style weight globals and ignores invalid values", () => {
  expect(readStudioGlobals({
    [TYPOGRAPHY_WEIGHT_GLOBALS.h1]: 600,
    [TYPOGRAPHY_WEIGHT_GLOBALS.body]: 900,
    [TYPOGRAPHY_WEIGHT_GLOBALS.code]: "auto",
    [TYPOGRAPHY_WEIGHT_GLOBALS.label]: 1200,
  }).fontWeights).toEqual({ h1: 600, body: 900 });
});

it("keeps baseline font size numeric and defaults it to 16px", () => {
  expect(TYPOGRAPHY_DEFAULTS.uxmsBaselineFont).toBe(16);
  expect(TYPOGRAPHY_ARG_TYPES.baselineFont.control).toMatchObject({ type: "number", min: 12, max: 32, step: 1 });
});

it("shows and highlights a style’s effective default weight when its override is automatic", () => {
  render(<DesignerInput id="h1-weight" label="H1" value="auto" type={{
    options: [300, 400, 700], control: { type: "select", labels: { "300": "Light · 300", "400": "Regular · 400", "700": "Bold · 700" } },
    studioDefaultValue: 700, studioDropdown: true, studioFloatingDropdown: true,
  }} onChange={() => {}} />);
  const control = screen.getByRole("combobox", { name: "H1" });
  expect(control.textContent).toContain("Bold · 700");
  fireEvent.click(control);
  expect(screen.getByRole("option", { name: "Bold · 700 Auto" }).getAttribute("aria-selected")).toBe("true");
});

it("shows and highlights the resolved font name when a font remains on system default", () => {
  render(<DesignerInput id="informative-font" label="Informative font" value="auto" type={{
    options: ["auto", "Inter", "System Sans"], control: { type: "select", labels: { auto: "System default" } },
    studioDefaultValue: "Inter", studioDropdown: true, studioFloatingDropdown: true,
  }} onChange={() => {}} />);
  const control = screen.getByRole("combobox", { name: "Informative font" });
  expect(control.textContent).toContain("Inter");
  fireEvent.click(control);
  expect(screen.getByRole("option", { name: "Inter Auto" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("option", { name: "System default" }).getAttribute("aria-selected")).toBe("false");
});

it("preserves multi-choice arrays and date timestamps", () => {
  const change = vi.fn();
  const { rerender } = render(<DesignerInput id="features" label="Features" value={["one"]} type={{ control: "check", options: ["one", "two"] }} onChange={change} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "two" }));
  expect(change).toHaveBeenLastCalledWith(["one", "two"]);
  rerender(<DesignerInput id="date" label="Date" value={Date.UTC(2026, 10, 2)} type={{ control: "date" }} onChange={change} />);
  fireEvent.change(document.getElementById("date")!, { target: { value: "2026-11-03" } });
  expect(change).toHaveBeenLastCalledWith(Date.UTC(2026, 10, 3));
});

it("reads explicit file controls as portable data URLs", async () => {
  const change = vi.fn();
  const { container } = render(<DesignerInput id="image" label="Image" value={[]} type={{ control: { type: "file", accept: "image/svg+xml" } }} onChange={change} />);
  const input = container.querySelector("input")!;
  fireEvent.change(input, { target: { files: [new File(["<svg/>"], "icon.svg", { type: "image/svg+xml" })] } });
  await waitFor(() => expect(change).toHaveBeenCalledWith([expect.stringMatching(/^data:image\/svg\+xml;base64,/)]));
});

it("announces rejected numeric values rather than saving invalid range overrides", () => {
  const change = vi.fn();
  render(<DesignerInput id="space" label="Space" value={8} type={{ control: { type: "range", min: 0, max: 24, step: 4 } }} onChange={change} />);
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "27" } });
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toBeTruthy();
  const spin = screen.getByRole("spinbutton") as HTMLInputElement;
  expect(spin.value).toBe("27");
  expect(spin.getAttribute("aria-invalid")).toBe("true");
  fireEvent.change(spin, { target: { value: "12" } });
  expect(change).toHaveBeenCalledWith(12);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("keeps JSON editing focus and explicitly reports invalid content", () => {
  function Editor() {
    const [value, setValue] = useState<unknown>({ label: "Initial" });
    return <DesignerInput id="json" label="Items" value={value} type={{ control: "object" }} onChange={setValue} />;
  }
  render(<Editor />);
  const input = screen.getByRole("textbox");
  input.focus();
  fireEvent.change(input, { target: { value: '{"label":"Changed"}' } });
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: "{" } });
  expect(screen.getByRole("alert").textContent).toBeTruthy();
  expect(input.getAttribute("aria-invalid")).toBe("true");
});

it("filters conditional properties and resets only the requested override", async () => {
  expect(controlIsVisible({ if: { arg: "disabled", eq: true } }, { disabled: false }, {})).toBe(false);
  expect(controlIsVisible({ if: { global: "mode", neq: "dark" } }, {}, { mode: "light" })).toBe(true);
  // An unset arg is read as the design value the field shows.
  const types = { status: { studioDefaultValue: "default" }, leadingIcon: { studioDefaultValue: true } } as Record<string, DesignerArgType>;
  expect(controlIsVisible({ if: { arg: "status", neq: "default" } }, {}, {}, types)).toBe(false);
  expect(controlIsVisible({ if: { arg: "status", neq: "default" } }, { status: "error" }, {}, types)).toBe(true);
  expect(controlIsVisible({ if: { arg: "leadingIcon", truthy: true } }, {}, {}, types)).toBe(true);
  expect(controlIsVisible({ if: { arg: "leadingIcon", truthy: true } }, { leadingIcon: false }, {}, types)).toBe(false);
  // A field whose source field is hidden is hidden too, even when its own condition matches.
  const chain = { media: {}, overlayType: { studioDefaultValue: "solid", if: { arg: "media", truthy: true } } } as Record<string, DesignerArgType>;
  expect(controlIsVisible({ if: { arg: "overlayType", eq: "solid" } }, { media: true }, {}, chain)).toBe(true);
  expect(controlIsVisible({ if: { arg: "overlayType", eq: "solid" } }, { media: false }, {}, chain)).toBe(false);
  const reset = vi.fn();
  const { container } = render(<ThemeProvider theme={theme}>
    <DesignerControls args={{ label: "Edited", disabled: false }} initialArgs={{ label: "Initial", disabled: false }}
      argTypes={{ label: { name: "Label", control: "text" }, disabled: { name: "Disabled", control: "boolean" } }}
      tokenHints={{ label: "semantic.content.label · Initial" }} onChange={() => {}} onReset={reset} />
  </ThemeProvider>);
  expect(screen.getByText("semantic.content.label · Initial")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reset label" }));
  expect(reset).toHaveBeenCalledWith(["label"]);
  fireEvent.click(screen.getByRole("button", { name: "Reset playground" }));
  expect(reset).toHaveBeenLastCalledWith();
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  expect(result.violations).toEqual([]);
});

it("steps only through approved scale ratios and restores inheritance", () => {
  const change = vi.fn();
  render(<DiscreteControl id="ratio" label="Scale ratio" value={undefined} current={1.25} options={[1.125, 1.2, 1.25, 1.333]} unit="" onChange={change} />);
  fireEvent.change(screen.getByRole("slider"), { target: { value: "3" } });
  expect(change).toHaveBeenLastCalledWith(1.333);
  fireEvent.click(screen.getByRole("button", { name: "Default" }));
  expect(change).toHaveBeenLastCalledWith(undefined);
});

it("hides the duplicate property search and explains typescale options in a keyboard dropdown", () => {
  const change = vi.fn();
  render(<ThemeProvider theme={theme}><DesignerControls hideSearch args={{ typeScale: 1.25 }} initialArgs={{ typeScale: 1.25 }}
    argTypes={{ typeScale: { name: "Typescale", options: [1.25, 1.333], studioDropdown: true, studioFloatingDropdown: true,
      control: { type: "select", labels: { "1.25": "Major Third · 1.25", "1.333": "Perfect Fourth · 1.333" } },
      studioOptionDescriptions: { "1.25": "Compact and balanced for everyday interfaces.", "1.333": "A clearer hierarchy for editorial and long-form reading." }, table: { category: "Type scale" } } }}
    onChange={change} onReset={() => {}} /></ThemeProvider>);
  expect(screen.queryByRole("searchbox", { name: "Find a design property" })).toBeNull();
  const ratio = screen.getByRole("combobox", { name: "Typescale" });
  fireEvent.click(ratio);
  expect(screen.getByRole("listbox", { name: "Typescale options" })).toBeTruthy();
  expect(screen.getByText("A clearer hierarchy for editorial and long-form reading.")).toBeTruthy();
  fireEvent.keyDown(ratio, { key: "ArrowDown" });
  fireEvent.keyDown(ratio, { key: "Enter" });
  expect(change).toHaveBeenLastCalledWith({ typeScale: 1.333 });
  fireEvent.click(ratio);
  const majorThird = screen.getByRole("option", { name: /Major Third/ });
  fireEvent.mouseDown(majorThird);
  fireEvent.click(majorThird);
  expect(change).toHaveBeenLastCalledWith({ typeScale: 1.25 });
});

/* Figma-style layout icons (Phase 5c) ------------------------------------------------------------ */

function Stateful({ argTypes, initial = {}, globals = {} }: { argTypes: Record<string, any>; initial?: Record<string, unknown>; globals?: Record<string, unknown> }) {
  const [args, setArgs] = useState<Record<string, unknown>>(initial);
  return <ThemeProvider theme={theme}><DesignerControls args={args} initialArgs={initial} argTypes={argTypes} globals={globals} hideSearch
    onChange={next => setArgs(current => ({ ...current, ...next }))}
    onReset={keys => setArgs(current => Object.fromEntries(Object.entries(current).filter(([key]) => !keys?.includes(key))))} /></ThemeProvider>;
}

const glyphs = (group: HTMLElement) => [...group.querySelectorAll("svg.designer-glyph")].map(svg => svg.getAttribute("data-glyph"));

it("renders icon-only segments with a glyph, the full name as accessible name and tooltip, and radio semantics", () => {
  const stack = argTypesFromSchema("stack", studio);
  render(<Stateful argTypes={{ align: stack.align }} />);
  const group = screen.getByRole("radiogroup", { name: "Align" });
  expect(glyphs(group)).toEqual(["align-x-start", "align-x-center", "align-x-end", "align-x-stretch"]);
  const names = ["Align left", "Align horizontal center", "Align right", "Stretch width"];
  names.forEach(name => {
    const radio = screen.getByRole("radio", { name }) as HTMLInputElement;
    expect(radio.closest("label")!.getAttribute("title")).toBe(name);
    expect(radio.closest("label")!.textContent).toBe("");
    expect(radio.closest("svg, label")!.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });
  expect((screen.getByRole("radio", { name: "Stretch width" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Align horizontal center" }));
  expect((screen.getByRole("radio", { name: "Align horizontal center" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset align" }));
  expect((screen.getByRole("radio", { name: "Stretch width" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByRole("button", { name: "Reset align" })).toBeNull();
});

it("clicking a segments row's empty space focuses the selected option and never picks one", () => {
  const stack = argTypesFromSchema("stack", studio);
  render(<Stateful argTypes={{ align: stack.align }} />);
  fireEvent.click(screen.getByText("Align", { selector: "span.designer-label" }));
  expect((screen.getByRole("radio", { name: "Stretch width" }) as HTMLInputElement).checked).toBe(true);
  expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Stretch width" }));
});

it("swaps align and justify glyph sets with the item axis and updates live when Direction changes", () => {
  const types = { axis: { ...argTypesFromSchema("toolbar", studio).axis! }, align: { ...argTypesFromSchema("stack", studio).align!, studioIconAxis: { role: "cross" as const, arg: "axis", default: "vertical" as const } },
    justify: { ...argTypesFromSchema("inline", studio).justify!, studioIconAxis: { role: "main" as const, arg: "axis", default: "vertical" as const } } };
  render(<Stateful argTypes={types} initial={{ axis: "vertical" }} />);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Align" }))).toEqual(["align-x-start", "align-x-center", "align-x-end", "align-x-stretch"]);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Justify" }))).toEqual(["justify-y-start", "justify-y-center", "justify-y-end", "justify-y-between"]);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Direction" }))).toEqual(["direction-vertical", "direction-horizontal"]);
  fireEvent.click(screen.getByRole("radio", { name: "Horizontal direction" }));
  expect(glyphs(screen.getByRole("radiogroup", { name: "Align" }))).toEqual(["align-y-start", "align-y-center", "align-y-end", "align-y-stretch"]);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Justify" }))).toEqual(["justify-x-start", "justify-x-center", "justify-x-end", "justify-x-between"]);
  expect(screen.getByRole("radio", { name: "Align top" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Space between" })).toBeTruthy();
});

it("uses the component's default axis when it has no axis control", () => {
  const inline = argTypesFromSchema("inline", studio);
  render(<Stateful argTypes={{ align: inline.align!, justify: inline.justify! }} />);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Align" }))[0]).toBe("align-y-start");
  expect(glyphs(screen.getByRole("radiogroup", { name: "Justify" }))[0]).toBe("justify-x-start");
});

it("mirrors start and end glyphs and swaps their names in right-to-left, and leaves neutral glyphs alone", () => {
  const inline = argTypesFromSchema("inline", studio);
  const stack = argTypesFromSchema("stack", studio);
  const { rerender } = render(<Stateful argTypes={{ align: stack.align!, justify: inline.justify!, wrap: inline.wrap! }} globals={{ uxmsDir: "ltr" }} />);
  const svg = (glyph: string) => document.querySelector(`svg[data-glyph="${glyph}"]`) as SVGElement;
  expect(svg("align-x-start").style.transform).toBe("");
  expect(screen.getByRole("radio", { name: "Align left" })).toBeTruthy();
  cleanup();
  render(<Stateful argTypes={{ align: stack.align!, justify: inline.justify!, wrap: inline.wrap! }} globals={{ uxmsDir: "rtl" }} />);
  expect(svg("align-x-start").style.transform).toBe("scaleX(-1)");
  expect(svg("align-x-start").getAttribute("data-mirrored")).toBe("true");
  expect(svg("align-x-center").style.transform).toBe("");
  expect(svg("align-x-stretch").style.transform).toBe("");
  expect(svg("wrap-on").style.transform).toBe("scaleX(-1)");
  expect(screen.getByRole("radio", { name: "Align right" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Align left" })).toBeTruthy();
  void rerender;
});

it("writes real booleans from hug/fill and wrap icon segments and resets to the design value", () => {
  const types = argTypesFromSchema("button", studio);
  const wrap = argTypesFromSchema("inline", studio).wrap!;
  render(<Stateful argTypes={{ fullWidth: types.fullWidth!, wrap }} />);
  expect(screen.queryByRole("switch")).toBeNull();
  expect((screen.getByRole("radio", { name: "Hug contents" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Fill container" }));
  expect((screen.getByRole("radio", { name: "Fill container" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset full width" }));
  expect((screen.getByRole("radio", { name: "Hug contents" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByRole("button", { name: "Reset full width" })).toBeNull();
  expect((screen.getByRole("radio", { name: "Wrap" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "No wrap" }));
  expect((screen.getByRole("radio", { name: "No wrap" }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset wrap" }));
  expect((screen.getByRole("radio", { name: "Wrap" }) as HTMLInputElement).checked).toBe(true);
});

it("shows placement, side and menu alignment as position icons with full names", () => {
  const placement = argTypesFromSchema("tooltip", studio).placement!;
  const side = argTypesFromSchema("drawer", studio).side!;
  const menu = argTypesFromSchema("dropdown-menu", studio).menuAlign!;
  render(<Stateful argTypes={{ placement, side, menuAlign: menu }} />);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Placement" }))).toEqual(["place-top", "place-bottom", "place-start", "place-end"]);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Side" }))).toEqual(["place-start", "place-end", "place-bottom"]);
  expect(glyphs(screen.getByRole("radiogroup", { name: "Menu alignment" }))).toEqual(["align-x-start", "align-x-end"]);
  expect(screen.getByRole("radio", { name: "Place above" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Align to end" })).toBeTruthy();
});

it("steps gap and padding through approved tokens ordered by pixels, shows px first then the token, and resets", () => {
  const stack = argTypesFromSchema("stack", studio);
  render(<Stateful argTypes={{ gap: stack.gap! }} />);
  const gap = screen.getByRole("combobox", { name: "Gap" });
  expect(gap.querySelector("svg[data-glyph='gap']")).toBeTruthy();
  expect(gap.textContent).toMatch(/^\d+ · inset\.md$/);
  const up = screen.getByRole("button", { name: "Increase gap" }) as HTMLButtonElement;
  const down = screen.getByRole("button", { name: "Decrease gap" }) as HTMLButtonElement;
  fireEvent.click(up);
  expect(gap.textContent).toMatch(/^\d+ · inset\.lg$/);
  expect(up.disabled).toBe(true);
  fireEvent.keyDown(gap, { key: "ArrowDown" });
  expect(gap.textContent).toMatch(/^\d+ · inset\.md$/);
  fireEvent.keyDown(gap, { key: "ArrowDown" });
  expect(gap.textContent).toMatch(/^\d+ · inset\.sm$/);
  fireEvent.click(down); fireEvent.click(down);
  expect(gap.textContent).toMatch(/^0 · space\.0$/);
  expect(down.disabled).toBe(true);
  const px = (text: string) => Number(text.split(" · ")[0]);
  fireEvent.keyDown(gap, { key: "ArrowUp" });
  const first = px(gap.textContent!);
  fireEvent.keyDown(gap, { key: "ArrowUp" });
  expect(px(gap.textContent!)).toBeGreaterThan(first);
  fireEvent.click(screen.getByRole("button", { name: "Reset gap" }));
  expect(gap.textContent).toMatch(/inset\.md$/);
  expect(screen.queryByRole("button", { name: "Reset gap" })).toBeNull();
  // The dropdown still opens for picking.
  fireEvent.click(gap);
  expect(screen.getByRole("listbox", { name: "Gap options" })).toBeTruthy();
  fireEvent.keyDown(gap, { key: "ArrowDown" });
  fireEvent.keyDown(gap, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("steps padding from its token-only design value in either direction and resets", () => {
  render(<Stateful argTypes={{ padding: argTypesFromSchema("card", studio).padding! }} />);
  const padding = screen.getByRole("combobox", { name: "Padding" });
  expect(padding.querySelector("svg[data-glyph='padding']")).toBeTruthy();
  expect(padding.textContent).toBe("Inset LG · 24pxAuto");
  fireEvent.keyDown(padding, { key: "ArrowUp" });
  expect(padding.textContent).toBe("32 · inset.lg");
  fireEvent.click(screen.getByRole("button", { name: "Reset padding" }));
  expect(padding.textContent).toBe("Inset LG · 24pxAuto");
  fireEvent.keyDown(padding, { key: "ArrowDown" });
  expect(padding.textContent).toBe("20 · inset.md");
});

it("puts a leading glyph in columns (with 0 shown as Auto) and in the max-width dropdown", () => {
  const grid = argTypesFromSchema("grid", studio);
  render(<Stateful argTypes={{ columns: grid.columns!, containerWidth: argTypesFromSchema("container", studio).containerWidth! }} />);
  const columns = screen.getByRole("spinbutton", { name: "Columns" });
  expect(columns.closest(".designer-numeric-input")!.querySelector("svg[data-glyph='columns']")).toBeTruthy();
  expect(columns.closest(".designer-numeric-input")!.querySelector(".designer-numeric-zero")!.textContent).toBe("Auto");
  expect(screen.getByRole("combobox", { name: "Max width" }).querySelector("svg[data-glyph='max-width']")).toBeTruthy();
});

it("adds leading glyphs to editable foundation rows by family; read-only values and segments carry none", async () => {
  const { foundationArgTypes } = await import("../src/foundation-controls.js");
  const radius = foundationArgTypes("radius", studio);
  const spacing = foundationArgTypes("spacing", studio);
  const sizes = foundationArgTypes("size", studio);
  const glyphs = (types: typeof radius, editable: boolean) => new Set(Object.values(types).filter(type => !type.studioReadOnly === editable).map(type => type.studioFieldIcon));
  expect(glyphs(radius, true)).toEqual(new Set(["radius"])); // the base radius
  expect(glyphs(radius, false)).toEqual(new Set([undefined])); // derived steps
  expect(glyphs(sizes, true).size).toBe(1);
  expect(glyphs(sizes, true).has(undefined)).toBe(false);
  // The spacing unit is a 4 | 8 segment, so it has no numeric glyph; derived steps are read-only. Density padding
  // overrides become Space dropdowns in the panel.
  expect(new Set(Object.values(spacing).filter(type => !type.studioToken?.startsWith("grid.density-padding.")).map(type => type.studioFieldIcon))).toEqual(new Set([undefined]));
  for (const family of ["border", "opacity", "motion"] as const) expect(Object.values(foundationArgTypes(family, studio)).every(type => type.studioFieldIcon === undefined), family).toBe(true);
  render(<Stateful argTypes={radius} initial={Object.fromEntries(Object.entries(radius).map(([key, type]) => [key, type.studioDefaultValue]))} />);
  expect(document.querySelectorAll(".designer-numeric-input > svg[data-glyph='radius']").length).toBe(1);
});

it("keeps icon segment focus visible and every glyph decorative", () => {
  const stack = argTypesFromSchema("stack", studio);
  render(<Stateful argTypes={{ align: stack.align! }} />);
  const label = screen.getByRole("radio", { name: "Align left" }).closest("label")!;
  expect(getComputedStyle(label).whiteSpace).toBe("nowrap");
  const svg = label.querySelector("svg")!;
  expect(svg.getAttribute("aria-hidden")).toBe("true");
  expect(svg.getAttribute("focusable")).toBe("false");
  expect(svg.getAttribute("stroke")).toBe("currentColor");
  expect(svg.getAttribute("width")).toBe("16");
});

it("hides a field's visible label and moves its reset beside the category heading, resetting hidden fields too", () => {
  const category = { table: { category: "UI density" } };
  const argTypes = {
    density: { ...category, name: "Global UI Density", options: [-1, 0, 1], control: { type: "inline-radio", labels: { "-1": "Compact", "0": "Default", "1": "Relaxed" } }, studioDefaultValue: 0, studioSegments: true, studioHideLabel: true, studioCategoryReset: true },
    relaxedHeight: { ...category, name: "Medium height", control: { type: "number" }, if: { arg: "density", eq: 1 } },
  };
  render(<Stateful argTypes={argTypes} />);
  const group = screen.getByRole("radiogroup", { name: "Global UI Density" });
  expect(group.closest(".designer-field")!.querySelector(".designer-label")!.className).toContain("designer-visually-hidden");
  expect(screen.queryByRole("button", { name: "Reset ui density" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Relaxed" }));
  fireEvent.change(screen.getByLabelText("Medium height"), { target: { value: "48" } });
  fireEvent.blur(screen.getByLabelText("Medium height"));
  expect(screen.queryByRole("button", { name: "Reset global ui density" })).toBeNull();
  const reset = screen.getByRole("button", { name: "Reset ui density" });
  expect(reset.closest(".designer-category-header")).not.toBeNull();
  fireEvent.click(reset);
  expect((screen.getByRole("radio", { name: "Default" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByLabelText("Medium height")).toBeNull();
  expect(screen.queryByRole("button", { name: "Reset ui density" })).toBeNull();
});

it("renders a paired row: one visible label, two named cells with 'Set …' tooltips and one reset for both", () => {
  const category = { table: { category: "UI density" } };
  const choice = (name: string, title: string) => ({ ...category, name, options: [12, 16], control: { type: "select", labels: { 12: "Space 3 · 12px", 16: "Space 4 · 16px" } }, studioFloatingDropdown: true, studioDropdown: true, studioDefaultLabel: "Auto · 8px", studioDefaultTitle: "Auto rule", studioControlTitle: title });
  const argTypes = {
    padding: { ...choice("Small padding", "Set padding"), studioRowLabel: "Small", studioInlineControl: "height" },
    height: choice("Small height", "Set height"),
  };
  const { container } = render(<Stateful argTypes={argTypes} />);
  expect(container.querySelectorAll(".designer-field")).toHaveLength(1);
  expect(container.querySelector(".designer-label")!.textContent).toBe("Small");
  const padding = screen.getByRole("combobox", { name: "Small padding" });
  const height = screen.getByRole("combobox", { name: "Small height" });
  expect(padding.getAttribute("title")).toBe("Set padding\nAuto rule");
  expect(height.getAttribute("title")).toBe("Set height\nAuto rule");
  expect(screen.queryByRole("button", { name: "Reset small" })).toBeNull();
  fireEvent.click(height); fireEvent.click(screen.getByRole("option", { name: /Space 4/ }));
  fireEvent.click(screen.getByRole("button", { name: "Reset small" }));
  expect(screen.getByRole("combobox", { name: "Small height" }).textContent).toContain("Auto · 8px");
  expect(screen.queryByRole("button", { name: "Reset small" })).toBeNull();
});

it("pairs Card overlay color and opacity in one row; the opacity cell keeps its stepper without the slider", () => {
  const card = argTypesFromSchema("card", studio);
  render(<Stateful argTypes={{ overlay: card.overlay, overlayOpacity: card.overlayOpacity }} initial={{ media: true }} />);
  expect(screen.getByText("Overlay", { selector: ".designer-label" })).toBeTruthy();
  expect(screen.queryByText("Overlay opacity", { selector: ".designer-label" })).toBeNull();
  expect(screen.getByRole("combobox", { name: "Overlay color" })).toBeTruthy();
  const opacity = screen.getByRole("spinbutton", { name: "Overlay opacity" }) as HTMLInputElement;
  expect(screen.queryByRole("slider", { name: "Overlay opacity slider" })).toBeNull();
  expect(opacity.closest(".designer-paired-value")!.getAttribute("title")).toBe("Set opacity");
  expect(opacity.closest(".designer-paired-value")!.querySelector('[data-glyph="opacity"]')).not.toBeNull();
  fireEvent.change(opacity, { target: { value: "60" } });
  fireEvent.blur(opacity);
  fireEvent.click(screen.getByRole("button", { name: "Reset overlay" }));
  expect(screen.queryByRole("button", { name: "Reset overlay" })).toBeNull();
});

it("renders a gradient Direction as the inward-arrow grid showing its default, writing and resetting an override", () => {
  const card = primitiveControlArgTypes("card", studio);
  render(<Stateful argTypes={{ gradientDirection: card.gradientDirection }} initial={{ media: true, overlayType: "gradient" }} />);
  const grid = screen.getByRole("radiogroup", { name: "Direction" });
  expect(grid.querySelectorAll("[role=radio]")).toHaveLength(9);
  expect(screen.getByRole("radio", { name: "Point up" }).getAttribute("aria-checked")).toBe("true");
  expect(screen.queryByRole("button", { name: "Reset direction" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Point down-left" }));
  expect(screen.getByRole("radio", { name: "Point down-left" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("radio", { name: "Radial from center" }));
  expect(screen.getByRole("radio", { name: "Radial from center" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Reset direction" }));
  expect(screen.getByRole("radio", { name: "Point up" }).getAttribute("aria-checked")).toBe("true");
});

it("edits a media address with a preview and a link, and uploads or picks files where the host keeps them", async () => {
  const media = primitiveControlArgTypes("media", studio);
  const { unmount } = render(<Stateful argTypes={{ mediaSrc: media.mediaSrc }} />);
  // Without a host library: a link field and a preview of web addresses only.
  expect(screen.getByText("No image")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Upload image" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Image link" }), { target: { value: "https://example.com/hero.jpg" } });
  expect(document.querySelector(".designer-media-preview img")?.getAttribute("src")).toBe("https://example.com/hero.jpg");
  fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
  expect(screen.getByText("No image")).toBeTruthy();
  unmount();

  const upload = vi.fn(async (file: File) => ({ value: "asset:0123456789abcdef01234567.png", url: "https://cdn.test/hero.png", name: file.name, kind: "image" as const, size: file.size }));
  const library: DesignerMediaLibrary = {
    resolve: value => value.startsWith("asset:") ? "https://cdn.test/hero.png" : undefined,
    label: value => value.startsWith("asset:") ? "Hero.png" : undefined,
    upload,
    list: async () => [{ value: "asset:fedcba9876543210fedcba98.jpg", url: "https://cdn.test/dusk.jpg", name: "Dusk.jpg", kind: "image", size: 2048 }],
  };
  render(<DesignerMediaContext.Provider value={library}><Stateful argTypes={{ mediaSrc: media.mediaSrc }} /></DesignerMediaContext.Provider>);
  const input = document.querySelector<HTMLInputElement>(".designer-media input[type=file]")!;
  fireEvent.change(input, { target: { files: [new File([new Uint8Array([1, 2])], "Hero.png", { type: "image/png" })] } });
  await waitFor(() => expect(screen.getByText("Hero.png", { selector: ".designer-media-name" })).toBeTruthy());
  expect(upload).toHaveBeenCalledWith(expect.any(File), "image");
  expect(screen.getByRole("status").textContent).toBe("Uploaded Hero.png.");
  expect((screen.getByRole("textbox", { name: "Image link" }) as HTMLInputElement).value).toBe("");
  expect(screen.getByRole("button", { name: "Reset image" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Image library" }));
  fireEvent.click(await screen.findByRole("button", { name: "Dusk.jpg" }));
  expect(screen.queryByRole("group", { name: "Uploaded images" })).toBeNull();
  expect(document.querySelector(".designer-media-preview img")?.getAttribute("src")).toBe("https://cdn.test/hero.png");
});
