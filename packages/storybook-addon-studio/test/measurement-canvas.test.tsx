// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { discoverParts, MeasurementCanvas, readBoxModel, readTextStyles, rulerTicks } from "../src/measurement-canvas.js";
import { CANVAS_GRID_KEY } from "../src/constants.js";
import { withStudio } from "../src/preview.js";
import { useCanvasGridPreference } from "../src/experience.js";

let onResize: () => void;
let subjectBox: DOMRect;
let subjectStyles: HTMLStyleElement;
const originalGetBBox = Object.getOwnPropertyDescriptor(SVGElement.prototype, "getBBox");

function setGridPreference(value: "on" | "off") {
  act(() => {
    localStorage.setItem(CANVAS_GRID_KEY, value);
    window.dispatchEvent(new StorageEvent("storage", { key: CANVAS_GRID_KEY, newValue: value }));
  });
}

beforeEach(() => {
  subjectBox = new DOMRect(132, 108, 96, 32);
  localStorage.clear();
  subjectStyles = document.createElement("style");
  subjectStyles.textContent = ".subject { padding: 0px; margin: 0px; border: 0px solid; }";
  document.head.append(subjectStyles);
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value(this: SVGElement) {
      const width = (this.textContent?.length ?? 0) * 6;
      return new DOMRect(-width / 2, -10, width, 12);
    },
  });
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { onResize = callback; }
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("subject") ? subjectBox : new DOMRect(28, 28, 304, 192);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  subjectStyles.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalGetBBox) Object.defineProperty(SVGElement.prototype, "getBBox", originalGetBBox);
  else Reflect.deleteProperty(SVGElement.prototype, "getBBox");
});

it("uses signed 8px ticks and 64px major coordinates relative to the component origin", () => {
  const ticks = rulerTicks(240, 90);
  expect(ticks[0]).toEqual({ value: -88, position: 2, major: false });
  expect(ticks.at(-1)).toEqual({ value: 144, position: 234, major: false });
  expect(ticks.filter(tick => tick.major)).toEqual([
    { value: -64, position: 26, major: true },
    { value: 0, position: 90, major: true },
    { value: 64, position: 154, major: true },
    { value: 128, position: 218, major: true },
  ]);
  expect(rulerTicks(140, 13.5).find(tick => tick.value === 0)?.position).toBe(13.5);
});

it("connects the native Grid global to saved canvas preferences only while measuring", () => {
  const { result, rerender } = renderHook(({ active }) => {
    const [enabled, setEnabled] = useState(false);
    const grid = useCanvasGridPreference(enabled, setEnabled, active);
    return { enabled, grid, setEnabled };
  }, { initialProps: { active: true } });
  expect(result.current.enabled).toBe(true);
  expect(result.current.grid).toBe("on");
  act(() => result.current.setEnabled(false));
  expect(result.current.grid).toBe("off");
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBe("off");
  act(() => {
    localStorage.setItem(CANVAS_GRID_KEY, "on");
    window.dispatchEvent(new StorageEvent("storage", { key: CANVAS_GRID_KEY, newValue: "on" }));
  });
  expect(result.current.enabled).toBe(true);
  rerender({ active: false });
  expect(result.current.enabled).toBe(false);
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBe("on");
  act(() => result.current.setEnabled(true));
  act(() => result.current.setEnabled(false));
  expect(result.current.grid).toBe("on");
  rerender({ active: true });
  expect(result.current.enabled).toBe(true);
});

it("waits for native Grid acknowledgements and restores its prior value when the canvas unmounts", () => {
  const onChange = vi.fn();
  const { rerender, unmount } = renderHook(({ enabled }) => useCanvasGridPreference(enabled, onChange, true), {
    initialProps: { enabled: false },
  });
  expect(onChange).toHaveBeenLastCalledWith(true);
  rerender({ enabled: false });
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBeNull();
  rerender({ enabled: true });
  expect(onChange).toHaveBeenCalledTimes(1);
  unmount();
  expect(onChange).toHaveBeenLastCalledWith(false);
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBeNull();
});

it("restores native Grid even if measurement stops before its enable request is acknowledged", () => {
  const onChange = vi.fn();
  const { rerender } = renderHook(({ active }) => useCanvasGridPreference(false, onChange, active), {
    initialProps: { active: true },
  });
  expect(onChange).toHaveBeenLastCalledWith(true);
  rerender({ active: false });
  expect(onChange).toHaveBeenLastCalledWith(false);
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBeNull();
});

it("restores an enabled native grid without changing the saved disabled canvas grid", () => {
  setGridPreference("off");
  const onChange = vi.fn();
  const { rerender, unmount } = renderHook(({ enabled }) => useCanvasGridPreference(enabled, onChange, true), {
    initialProps: { enabled: true },
  });
  expect(onChange).toHaveBeenLastCalledWith(false);
  rerender({ enabled: false });
  unmount();
  expect(onChange).toHaveBeenLastCalledWith(true);
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBe("off");
});

it("measures the actual border box and keeps the same focused component as it resizes", async () => {
  const fixture = (label: string) => <MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <button className="subject">{label}</button>
  </div></MeasurementCanvas>;
  const { container, rerender } = render(fixture("Continue"));
  const button = screen.getByRole("button", { name: "Continue" });
  button.focus();
  const range = container.querySelector('[data-inspect-range="x-content"]')!;
  expect(range.getAttribute("x")).toBe("104");
  expect(range.getAttribute("width")).toBe("96");
  expect(container.querySelector('[data-inspect-range="y-content"]')?.getAttribute("y")).toBe("80");
  expect(screen.getByRole("region", { name: "Component preview" }).getAttribute("tabindex")).toBeNull();
  expect(screen.getByText(/Width 96 px; height 32 px/)).toBeTruthy();
  subjectBox = new DOMRect(116, 102, 128, 44);
  rerender(fixture("Longer action"));
  act(() => onResize());
  await waitFor(() => expect(range.getAttribute("width")).toBe("128"));
  expect(range.getAttribute("x")).toBe("88");
  expect(container.querySelector('[data-inspect-range="y-content"]')?.getAttribute("height")).toBe("44");
  expect(screen.getByRole("button", { name: "Longer action" })).toBe(button);
  expect(document.activeElement).toBe(button);
  expect(container.querySelectorAll('.uxms-measurement-ruler[aria-hidden="true"][focusable="false"]')).toHaveLength(2);
  subjectBox = new DOMRect(92, 76, 128, 44);
  fireEvent.scroll(screen.getByRole("region", { name: "Component preview" }));
  await waitFor(() => expect(range.getAttribute("x")).toBe("64"));
  expect(container.querySelector('[data-inspect-range="y-content"]')?.getAttribute("y")).toBe("48");
});

it("leaves comparison and wrapped specimens unmeasured and restores measurement for a single root", async () => {
  const { container, rerender } = render(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <button className="subject">One</button><button className="subject">Two</button>
  </div></MeasurementCanvas>);
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0);
  rerender(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <section><button className="subject">Wrapped specimen</button></section>
  </div></MeasurementCanvas>);
  await waitFor(() => expect(screen.getByRole("button").textContent).toBe("Wrapped specimen"));
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0);
  rerender(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame"><button className="subject">Single</button></div></MeasurementCanvas>);
  await waitFor(() => expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(2));
  rerender(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <h2>Specimen heading</h2><button className="subject">Action</button>
  </div></MeasurementCanvas>);
  await waitFor(() => expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0));
  // A plain sizing wrapper around the only component is transparent; a classed or semantic wrapper is a specimen.
  rerender(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <div style={{ maxInlineSize: "40rem" }}><div><button className="subject">Sized</button></div></div>
  </div></MeasurementCanvas>);
  await waitFor(() => expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(2));
  rerender(<MeasurementCanvas target=".subject"><div className="uxms-motion-frame">
    <div className="showcase-specimen"><button className="subject">Specimen</button></div>
  </div></MeasurementCanvas>);
  await waitFor(() => expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0));
});

it("projects actual asymmetric padding/borders and signed margins without inventing auto-margin distances", async () => {
  const { container } = render(<MeasurementCanvas target=".subject" annotations><div className="uxms-motion-frame">
    <button className="subject" style={{ padding: "4px 20px 6px 12.5px", borderWidth: 1, margin: "2px auto 0px -3px" }}>Action</button>
  </div></MeasurementCanvas>);
  const button = screen.getByRole("button", { name: "Action" });
  expect(readBoxModel(button)).toEqual({
    padding: { top: 4, right: 20, bottom: 6, left: 12.5 },
    border: { top: 1, right: 1, bottom: 1, left: 1 },
    margin: { top: 2, right: "auto", bottom: 0, left: -3 },
  });
  const left = container.querySelector('.uxms-measurement-ruler--x [data-spacing="padding"][data-side="left"]')!;
  expect([left.getAttribute("x"), left.getAttribute("width")]).toEqual(["105", "12.5"]);
  const right = container.querySelector('.uxms-measurement-ruler--x [data-spacing="padding"][data-side="right"]')!;
  expect([right.getAttribute("x"), right.getAttribute("width")]).toEqual(["179", "20"]);
  expect(container.querySelector('[data-spacing="margin"][data-side="left"]')?.getAttribute("data-size")).toBe("-3");
  expect(container.querySelector('[data-spacing="margin"][data-side="right"]')).toBeNull();
  expect(container.querySelector('[data-annotation="margin-right"]')).toBeNull();
  const annotation = container.querySelector('[data-annotation="padding-left"]')!;
  expect([annotation.getAttribute("x"), annotation.getAttribute("y"), annotation.getAttribute("width"), annotation.getAttribute("height")])
    .toEqual(["105", "85", "12.5", "20"]);
  expect(container.querySelector('[data-annotation="component"]')).toBeNull();
  expect([...container.querySelectorAll(".uxms-measurement-annotations rect")].every(rect =>
    /^(padding|margin)-/.test(rect.getAttribute("data-annotation")!))).toBe(true);
  expect(container.querySelector('[data-padding-value="right"]')?.textContent).toBe("20 px");
  for (const axis of ["x", "y"]) {
    const bands = [...container.querySelectorAll(`[data-axis="${axis}"] rect`)].map(rect => ({
      kind: rect.getAttribute("data-kind"),
      start: Number(rect.getAttribute(axis)),
      size: Number(rect.getAttribute(axis === "x" ? "width" : "height")),
    }));
    for (const blue of bands.filter(band => band.kind === "component")) {
      for (const green of bands.filter(band => band.kind === "padding")) {
        expect(Math.min(blue.start + blue.size, green.start + green.size) - Math.max(blue.start, green.start)).toBeLessThanOrEqual(0);
      }
    }
    expect(bands.reduce((sum, band) => sum + band.size, 0)).toBe(axis === "x" ? 96 : 32);
  }
  expect(container.querySelector('[data-dimension="x"]')?.textContent).toBe("96");
  expect(container.querySelector('[data-dimension="y"]')?.textContent).toBe("32");
  button.style.paddingLeft = "18px";
  await waitFor(() => expect(left.getAttribute("width")).toBe("18"));
  expect(container.querySelector('[data-dimension="x"]')?.textContent).toBe("96");
});

it("marks flex gaps between children in pink on the rulers, annotations and legend", () => {
  const boxes: Record<string, DOMRect> = { icon: new DOMRect(144, 116, 16, 16), label: new DOMRect(168, 112, 48, 24) };
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("subject") ? subjectBox : boxes[this.dataset.box ?? ""] ?? new DOMRect(28, 28, 304, 192);
  });
  const { container } = render(<MeasurementCanvas target=".subject" annotations><div className="uxms-motion-frame">
    <div className="subject" style={{ display: "inline-flex", columnGap: "8px", rowGap: "4px" }}>
      <span data-box="icon" /><span data-box="label">Save</span><span data-box="hidden" style={{ position: "absolute" }} />
    </div>
  </div></MeasurementCanvas>);
  const band = container.querySelector('.uxms-measurement-ruler--x [data-spacing="gap"]')!;
  expect(band.getAttribute("class")).toBe("uxms-measurement-gap-range");
  expect([band.getAttribute("x"), band.getAttribute("width")]).toEqual(["132", "8"]);
  expect(container.querySelector('.uxms-measurement-ruler--y [data-spacing="gap"]')).toBeNull();
  const region = container.querySelector('[data-annotation="gap-x-0"]')!;
  expect([region.getAttribute("x"), region.getAttribute("y"), region.getAttribute("width"), region.getAttribute("height")]).toEqual(["132", "84", "8", "24"]);
  expect(container.querySelector('[data-gap-value="x"]')?.textContent).toBe("8 px");
  expect(container.querySelector(".uxms-measurement-legend .uxms-measurement-gap-label")?.textContent).toBe("Gap: 8 px");
  expect(container.querySelector(".uxms-measurement-description")?.textContent).toContain("Gap: 8 px.");
});

it("annotates the padding and gaps of every visible declared part, labelling the first and skipping hidden ones", () => {
  subjectBox = new DOMRect(28, 60, 300, 120);
  const boxes: Record<string, DOMRect> = {
    header: new DOMRect(28, 60, 300, 56), header2: new DOMRect(28, 116, 300, 56), title: new DOMRect(44, 76, 252, 24), icon: new DOMRect(308, 80, 16, 16), panel: new DOMRect(0, 0, 0, 0),
  };
  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("subject") ? subjectBox : boxes[this.dataset.box ?? ""] ?? new DOMRect(28, 28, 304, 192);
  });
  const { container } = render(<MeasurementCanvas target=".subject" annotations parts={[{ selector: ".header", label: "Header" }, { selector: ".panel", label: "Panel" }]}>
    <div className="uxms-motion-frame"><div className="subject">
      <button className="header" data-box="header" style={{ display: "flex", columnGap: "12px", padding: "16px", border: "0px solid", margin: "0px" }}>
        <span data-box="title" /><span data-box="icon" />
      </button>
      <button className="header" data-box="header2" style={{ display: "flex", columnGap: "12px", padding: "16px", border: "0px solid", margin: "0px" }} />
      <div className="panel" data-box="panel" style={{ padding: "16px", border: "0px solid", margin: "0px" }} />
    </div></div>
  </MeasurementCanvas>);
  const top = container.querySelector('[data-annotation="part-0-padding-top"]')!;
  expect([top.getAttribute("x"), top.getAttribute("y"), top.getAttribute("width"), top.getAttribute("height")]).toEqual(["0", "32", "300", "16"]);
  expect(container.querySelector('[data-annotation-label="part-0-padding-left"]')?.textContent).toBe("16 px");
  expect(container.querySelector('[data-annotation-label="part-0-gap-x-0"]')?.textContent).toBe("12 px");
  expect(container.querySelector('[data-annotation="part-0-gap-x-0"]')?.getAttribute("x")).toBe("268");
  const second = container.querySelector('[data-annotation="part-0-r1-padding-top"]')!;
  expect([second.getAttribute("y"), second.getAttribute("height")]).toEqual(["88", "16"]);
  expect(container.querySelectorAll('[data-annotation-label^="part-0-r1-"]')).toHaveLength(0);
  expect(container.querySelectorAll('.uxms-measurement-legend [data-part="part-0"]')).toHaveLength(2);
  expect(container.querySelector('[data-part="part-1"]')).toBeNull();
  expect(container.querySelector('[data-annotation="padding-top"]')).toBeNull();
  expect(container.querySelector(".uxms-measurement-legend")?.textContent).toContain("Header padding: top 16 px, right 16 px, bottom 16 px, left 16 px");
  expect(container.querySelector(".uxms-measurement-legend")?.textContent).toContain("Header gap: 12 px");
  expect(container.querySelector(".uxms-measurement-legend")?.textContent).not.toMatch(/^Padding:/);
  expect(container.querySelector(".uxms-measurement-description")?.textContent).toContain("Header gap: 12 px.");

  const spans = (axis: "x" | "y") => [...container.querySelectorAll(`.uxms-measurement-ruler--${axis} [data-inspect-range]`)]
    .map(band => [band.getAttribute("data-kind"), Number(band.getAttribute(axis)), Number(band.getAttribute(axis === "x" ? "width" : "height"))] as const)
    .sort((a, b) => a[1] - b[1]);
  expect(spans("x").map(([kind, start, size]) => `${kind}:${start}:${size}`))
    .toEqual(["padding:0:16", "component:16:252", "gap:268:12", "component:280:4", "padding:284:16"]);
  expect(spans("y").map(([kind, start, size]) => `${kind}:${start}:${size}`))
    .toEqual(["padding:32:16", "component:48:24", "padding:72:16", "padding:88:16", "component:104:24", "padding:128:16", "component:144:8"]);
  expect(container.querySelector('[data-dimension="x"]')?.textContent).toBe("300");
  const content = container.querySelector('[data-annotation="part-0-r1-content"]')!;
  expect([content.getAttribute("x"), content.getAttribute("y"), content.getAttribute("width"), content.getAttribute("height")]).toEqual(["16", "104", "268", "24"]);
  expect(container.querySelector('[data-annotation="content"]')).toBeNull();
  fireEvent.mouseEnter(container.querySelector('[data-inspect-range="y-part-0-r1-padding-top"]')!);
  const guide = container.querySelector('[data-guide="y-part-0-r1-padding-top"] rect')!;
  expect([guide.getAttribute("y"), guide.getAttribute("height")]).toEqual(["88", "16"]);
});

it("keeps the preview free of controls and responds independently to annotations and shared Grid preferences", async () => {
  const fixture = (annotations = false) => <MeasurementCanvas target=".subject" annotations={annotations}>
    <div className="uxms-motion-frame"><button className="subject">Action</button></div>
  </MeasurementCanvas>;
  const { container, rerender, unmount } = render(fixture());
  expect(container.querySelector(".uxms-measurement-tools")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  const action = screen.getByRole("button", { name: "Action" });
  action.focus();
  setGridPreference("off");
  rerender(fixture(true));
  expect(container.querySelector(".uxms-measurement-annotations")).toBeTruthy();
  expect(container.querySelector(".uxms-measurement-plot")?.getAttribute("data-grid")).toBe("off");
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0);
  expect(container.querySelector(".uxms-measurement-corner")).toBeNull();
  expect(document.activeElement).toBe(action);
  unmount();
  render(fixture());
  expect(document.querySelector(".uxms-measurement-plot")?.getAttribute("data-grid")).toBe("off");
  setGridPreference("on");
  await waitFor(() => expect(document.querySelector(".uxms-measurement-plot")?.getAttribute("data-grid")).toBe("on"));
  expect(document.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(2);
});

it("lets a locally owned Grid state decide the rulers without changing the shared Grid preference", () => {
  const onGridChange = vi.fn();
  const fixture = (grid: "on" | "off") => <MeasurementCanvas target=".subject" grid={grid} gridEnabled onGridChange={onGridChange}>
    <div className="uxms-motion-frame"><button className="subject">Action</button></div>
  </MeasurementCanvas>;
  const { container, rerender } = render(fixture("off"));
  expect(container.querySelector(".uxms-measurement-plot")?.getAttribute("data-grid")).toBe("off");
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(0);
  rerender(fixture("on"));
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(2);
  expect(localStorage.getItem(CANVAS_GRID_KEY)).toBeNull();
  expect(onGridChange).not.toHaveBeenCalled();
});

it("connects hovered ruler bands to their current box-model regions without changing focus or annotation preference", async () => {
  const { container } = render(<MeasurementCanvas target=".subject">
    <div className="uxms-motion-frame">
      <button className="subject" style={{ padding: "4px 20px 6px 12.5px", borderWidth: 1 }}>Action</button>
    </div>
  </MeasurementCanvas>);
  const action = screen.getByRole("button", { name: "Action" });
  action.focus();
  const left = container.querySelector('[data-inspect-range="x-padding-left"]')!;
  fireEvent.mouseEnter(left);
  expect(container.querySelector('[data-guide="x-padding-left"] path')?.getAttribute("d")).toBe("M 105 0 V 105 M 117.5 0 V 105");
  expect(container.querySelector('[data-guide="x-padding-left"]')?.getAttribute("data-kind")).toBe("padding");
  fireEvent.mouseLeave(left);
  expect(container.querySelector("[data-guide]")).toBeNull();
  const top = container.querySelector('[data-inspect-range="y-padding-top"]')!;
  fireEvent.mouseEnter(top);
  expect(container.querySelector('[data-guide="y-padding-top"] path')?.getAttribute("d")).toBe("M 0 81 H 199 M 0 85 H 199");
  fireEvent.mouseLeave(top);
  const content = container.querySelector('[data-inspect-range="x-content"]')!;
  fireEvent.mouseEnter(content);
  expect(container.querySelector('[data-guide="x-content"]')?.getAttribute("data-kind")).toBe("component");
  subjectBox = new DOMRect(116, 102, 128, 44);
  act(() => onResize());
  await waitFor(() => expect(container.querySelector('[data-guide="x-content"] rect')?.getAttribute("x")).toBe("88"));
  expect(container.querySelector('[data-guide="x-content"] rect')?.getAttribute("width")).toBe("128");
  expect(container.querySelector('[data-guide="x-content"] path')?.getAttribute("d")).toBe("M 88 0 V 118 M 216 0 V 118");
  fireEvent.mouseLeave(content);
  for (const id of ["x-border-left", "x-border-right", "y-content", "y-border-top", "y-border-bottom"]) {
    const band = container.querySelector(`[data-inspect-range="${id}"]`)!;
    fireEvent.mouseEnter(band);
    const rectangle = container.querySelector(`[data-guide="${id}"] rect`)!;
    expect(["x", "y", "width", "height"].map(attribute => rectangle.getAttribute(attribute))).toEqual(["88", "74", "128", "44"]);
    expect(container.querySelector(`[data-guide="${id}"] path`)?.getAttribute("d")).toBe(id.startsWith("x")
      ? "M 88 0 V 118 M 216 0 V 118" : "M 0 74 H 216 M 0 118 H 216");
    fireEvent.mouseLeave(band);
  }
  expect(document.activeElement).toBe(action);
  expect(container.querySelector(".uxms-measurement-annotations")).toBeNull();
  fireEvent.keyDown(action, { key: "Escape" });
  expect(container.querySelector("[data-guide]")).toBeNull();
  fireEvent.mouseLeave(content);
  fireEvent.mouseEnter(content);
  setGridPreference("off");
  expect(container.querySelector("[data-guide]")).toBeNull();
  setGridPreference("on");
  expect(container.querySelectorAll(".uxms-measurement-ruler")).toHaveLength(2);
  expect(container.querySelector("[data-guide]")).toBeNull();
});

it("moves padding dimensions outside and packs blue dimensions beyond measured green labels", async () => {
  const { container, rerender } = render(<MeasurementCanvas target=".subject" annotations>
    <div className="uxms-motion-frame"><button className="subject" style={{ padding: "0.5px 16px 1px 0.25px", borderWidth: 1 }}>Action</button></div>
  </MeasurementCanvas>);
  function boxes() {
    return [...container.querySelectorAll<SVGTextElement>("[data-annotation-label]")].map(label => {
      const transform = label.getAttribute("transform")!;
      const [, tx, ty] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(transform)!;
      const glyph = label.getBBox();
      const rotated = transform.includes("rotate");
      return {
        id: label.dataset.annotationLabel,
        x: Number(tx) + (rotated ? glyph.y : glyph.x),
        y: Number(ty) + (rotated ? -glyph.x - glyph.width : glyph.y),
        width: rotated ? glyph.height : glyph.width, height: rotated ? glyph.width : glyph.height,
      };
    });
  }
  const labels = boxes();
  expect(labels).toHaveLength(6);
  expect(container.querySelector('[data-padding-value="top"]')?.textContent).toBe("0.5 px");
  expect(container.querySelector('[data-padding-value="left"]')?.textContent).toBe("0.25 px");
  for (const [index, a] of labels.entries()) {
    expect(a.y + a.height <= 80 || a.x + a.width <= 104).toBe(true);
    for (const b of labels.slice(index + 1)) {
      expect(a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y).toBe(false);
    }
  }
  expect(labels.find(box => box.id === "width")!.y).toBeLessThan(Math.min(...labels.filter(box => box.id?.startsWith("padding")).map(box => box.y)));
  rerender(<MeasurementCanvas target=".subject" annotations>
    <div className="uxms-motion-frame"><button className="subject">Action</button></div>
  </MeasurementCanvas>);
  await waitFor(() => expect(container.querySelectorAll("[data-padding-value]")).toHaveLength(0));
  expect(boxes()).toHaveLength(2);
  expect(boxes().find(box => box.id === "width")!.y).toBeGreaterThan(labels.find(box => box.id === "width")!.y);
});

it("uses exterior callouts instead of clipping vertical labels in narrow full-width preview gutters", () => {
  subjectBox = new DOMRect(52, 108, 256, 40);
  const { container } = render(<MeasurementCanvas target=".subject" annotations>
    <div className="uxms-motion-frame"><button className="subject" style={{ padding: "1px 16px", borderWidth: 1 }}>Action</button></div>
  </MeasurementCanvas>);
  for (const label of container.querySelectorAll<SVGTextElement>("[data-annotation-label]")) {
    expect(label.getAttribute("transform")).not.toContain("rotate");
    const [, tx] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(label.getAttribute("transform")!)!;
    const glyph = label.getBBox();
    expect(Number(tx) + glyph.x).toBeGreaterThanOrEqual(0);
    expect(Number(tx) + glyph.x + glyph.width).toBeLessThanOrEqual(304);
  }
  expect(container.querySelectorAll("[data-padding-value]")).toHaveLength(4);
});

it("opts in only standalone Studio stories, not Docs, Foundations or native previews", () => {
  const Story = () => <button className="subject">Action</button>;
  const context = { globals: {}, args: {}, viewMode: "story", parameters: { uxms: { measurementCanvas: { target: ".subject" } } } };
  expect(withStudio(Story, context)).toMatchObject({ props: { measurementTarget: ".subject" } });
  expect(withStudio(Story, { ...context, viewMode: "docs" })).toMatchObject({ props: { measurementTarget: undefined } });
  expect(withStudio(Story, { ...context, parameters: {} })).toMatchObject({ props: { measurementTarget: undefined } });
  expect(withStudio(Story, { ...context, parameters: { uxms: { ...context.parameters.uxms, system: "solid" } } })).toMatchObject({ props: { measurementTarget: undefined } });
  // Every Studio component story measures its own root unless it opts out.
  expect(withStudio(Story, { ...context, parameters: { uxms: { component: "badge" } } })).toMatchObject({ props: { measurementTarget: ".uxms-badge" } });
  expect(withStudio(Story, { ...context, parameters: { uxms: { component: "badge", measurementCanvas: false } } })).toMatchObject({ props: { measurementTarget: undefined } });
  expect(withStudio(Story, { ...context, parameters: { uxms: { component: "badge", system: "custom" } } })).toMatchObject({ props: { measurementTarget: undefined } });
});

it("discovers a component's own padded or gapped elements and nested components, without icons or empty wrappers", () => {
  const host = document.createElement("div");
  host.innerHTML = `<label class="uxms-check uxms-check--md">
    <span class="uxms-check__row" style="padding: 4px 0"><span class="uxms-icon" style="padding: 2px"></span></span>
    <span class="uxms-check__label">Label</span>
    <button class="uxms-button" style="padding: 8px 16px">Go</button>
  </label>`;
  const box = document.createElement("style");
  box.textContent = ".uxms-check, .uxms-check * { padding: 0px; margin: 0px; border: 0px solid; }";
  document.head.append(box);
  document.body.append(host);
  expect(discoverParts(host.firstElementChild!).map(part => part.label)).toEqual(["Row", "Button"]);
  host.remove();
  box.remove();
});

it("names each distinct text run by its Typography foundation step, never the nearest one", () => {
  const rect = vi.fn(() => [new DOMRect(10, 20, 80, 18)]);
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: rect });
  const host = document.createElement("div");
  host.innerHTML = `<div class="uxms-field" style="--font-size-p: 16px; --font-size-small: 12.8px">
    <span class="a" style="font-size: 16px; font-weight: 400; line-height: 24px">Body copy</span>
    <span class="b" style="font-size: 12.8px; font-weight: 600; line-height: 19.2px">Label</span>
    <span class="b" style="font-size: 12.8px; font-weight: 600; line-height: 19.2px">Repeated label</span>
    <span class="c" style="font-size: 24px; font-weight: 700; line-height: 36px">Custom</span>
  </div>`;
  document.body.append(host);
  const marks = readTextStyles(host.firstElementChild!, { left: 0, top: 0 });
  expect(marks.map(mark => `${mark.style} ${mark.detail}`)).toEqual(["Body 16/24 · 400", "Label 12.8/19.2 · 600", "Custom 24/36 · 700"]);
  expect(marks[0]).toMatchObject({ x: 10, y: 20, width: 80, height: 18 });
  host.remove();
  Reflect.deleteProperty(Range.prototype, "getClientRects");
});
