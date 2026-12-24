// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryReleaseStorage, MemoryStorage, compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { resolvedCssValue } from "@uxms/token-resolver";
import { ReleaseManager, StudioStateStore } from "@uxms/storybook-addon-studio";
import { ShapeEditorPanel } from "../src/shape-editor.js";
import { AddShapeAction } from "../src/custom-shape-action.js";
import { argTypeForProperty } from "../src/argtypes.js";
import {
  SHAPE_PRESETS, cornerGeometryPath, cornerGeometryPolygon, customShapeGeometry, customShapeRegistration, insetCornerGeometry, insertPoint, movePoint, parseShape, polygonCss, registeredShapes, removePoint, setCorner, shapeRegistration, shapeWarnings,
} from "../src/shape-geometry.js";

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

const ctx = createDefaultStudioContext({ has: hasIconAlias });
const admin = { id: "ada", role: "admin" as const };
const target = { themeId: "corporate", mode: "light", density: "comfortable" } as const;

describe("shape geometry", () => {
  it("draws independent radius and chamfer corners, including rounded diagonal joins", () => {
    expect(cornerGeometryPath(100, 60, { radius: [0, 0, 0, 0], chamfer: [0, 10, 0, 0] }))
      .toBe("M0,0 L90,0 L100,10 L100,60 L0,60 Z");
    const rounded = cornerGeometryPath(100, 60, { radius: [8, 0, 0, 0], chamfer: [0, 0, 0, 0] });
    expect(rounded).toContain("M0,8 A8,8 0 0 1 8,0");
    const combined = cornerGeometryPath(100, 60, { radius: [4, 0, 0, 0], chamfer: [12, 0, 0, 0] });
    expect(combined.match(/A4,4/g)).toHaveLength(2);
    expect(combined).not.toContain("NaN");
    for (const [width, height] of [[12, 12], [100, 20], [320, 200]]) {
      expect(cornerGeometryPath(width!, height!, { radius: [48, 48, 48, 48], chamfer: [48, 48, 48, 48] })).not.toMatch(/NaN|Infinity/);
    }
    expect(() => cornerGeometryPath(0, 40, { radius: [0, 0, 0, 0], chamfer: [0, 0, 0, 0] })).toThrow(RangeError);
  });

  it("preserves edge angles across heights and composes slant with chamfer and radius", () => {
    const shape = { radius: [0, 0, 0, 0] as Corners, chamfer: [0, 0, 0, 0] as Corners, slant: [30, 30] as [number, number] };
    const short = cornerGeometryPath(240, 32, shape);
    const tall = cornerGeometryPath(240, 48, shape);
    expect(short).toBe("M9.6,0 L240,0 L230.4,32 L0,32 Z");
    expect(tall).toBe("M14.4,0 L240,0 L225.6,48 L0,48 Z");
    const shortOffset = Number(/M([\d.]+),0/.exec(short)?.[1]);
    const tallOffset = Number(/M([\d.]+),0/.exec(tall)?.[1]);
    expect(Math.atan(shortOffset / 32)).toBeCloseTo(Math.atan(tallOffset / 48));

    const combined = cornerGeometryPath(240, 48, {
      radius: [4, 4, 4, 4],
      chamfer: [6, 6, 6, 6],
      slant: [30, 30],
    });
    expect(combined).toContain(" A");
    expect(combined).not.toMatch(/NaN|Infinity/);
    expect(insetCornerGeometry({ ...shape, chamfer: [10, 10, 10, 10] }, 4, [0, 2, 4, 8, 12, 16, 24]).slant).toEqual([30, 30]);
  });

  it("offsets nested diagonals geometrically and snaps each inner radius independently", () => {
    const nested = insetCornerGeometry({ radius: [24, 16, 8, 0], chamfer: [24, 12, 4, 0] }, 12, [0, 2, 4, 8, 12, 16, 24]);
    expect(nested.radius).toEqual([12, 4, 0, 0]);
    expect(nested.chamfer[0]).toBeCloseTo(16.97056);
    expect(nested.chamfer[1]).toBeCloseTo(4.97056);
    expect(nested.chamfer.slice(2)).toEqual([0, 0]);
    expect(() => insetCornerGeometry(nested, -1, [0, 4])).toThrow(RangeError);
  });

  it("round-trips polygons and corner radii through their CSS", () => {
    const tag = SHAPE_PRESETS.find(preset => preset.id === "tag")!.draft;
    expect(tag.kind).toBe("polygon");
    if (tag.kind !== "polygon") return;
    expect(polygonCss(tag.points)).toBe("polygon(0% 0%, 88% 0%, 100% 50%, 88% 100%, 0% 100%)");
    expect(parseShape(polygonCss(tag.points))).toEqual(tag);
    expect(parseShape("24px 0px 24px 0px")).toEqual({ kind: "corners", corners: [24, 0, 24, 0] });
    expect(parseShape("8px")).toEqual({ kind: "corners", corners: [8, 8, 8, 8] });
    expect(parseShape("2rem 1rem")).toBeUndefined();
    expect(parseShape("circle(50%)")).toBeUndefined();
  });

  it("edits vertices on a snapped grid, keeps at least three and never leaves the box", () => {
    const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    expect(movePoint(square, 1, 63, -12, true)[1]).toEqual({ x: 65, y: 0 });
    expect(movePoint(square, 1, 63.3, 12.2, false)[1]).toEqual({ x: 63.5, y: 12 });
    expect(insertPoint(square, 0)).toEqual([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
    expect(removePoint(square, 0)).toHaveLength(3);
    expect(setCorner([0, 4, 8, 12], 1, 99, false, 36)).toEqual([0, 36, 8, 12]);
    expect(setCorner([0, 4, 8, 12], 1, 10, true)).toEqual([10, 10, 10, 10]);
  });

  it("warns about crossing edges and tiny silhouettes without blocking them", () => {
    expect(shapeWarnings({ kind: "polygon", points: [{ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 100, y: 0 }, { x: 0, y: 100 }] })[0]).toMatch(/Edges cross/);
    expect(shapeWarnings({ kind: "polygon", points: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 20 }] })[0]).toMatch(/less than half/);
    expect(shapeWarnings(SHAPE_PRESETS[4]!.draft)).toEqual([]);
  });

  it("registers a drawn shape as a shape foundation every component can use", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    expect(store.registerShape(shapeRegistration("Ticket", SHAPE_PRESETS.find(preset => preset.id === "chevron")!.draft), admin)).toBe(true);
    expect(store.registerShape(shapeRegistration("Soft leaf", { kind: "corners", corners: [24, 0, 24, 0] }), admin)).toBe(true);
    expect(registeredShapes(store.state.draft.registry).map(shape => [shape.choiceId, shape.draft?.kind])).toEqual([["shape.ticket", "polygon"], ["shape.soft-leaf", "corners"]]);
    store.setToken("control-shape", "shape.ticket");
    const compiled = compileTheme(target, store.state.draft, store.baseCtx);
    expect(compiled.issues.filter(issue => issue.severity === "error")).toEqual([]);
    expect(resolvedCssValue(compiled, "component.button.clip")).toBe("polygon(0% 0%, 90% 0%, 100% 50%, 90% 100%, 0% 100%, 10% 50%)");
  });
});

describe("custom shapes from the shape factors", () => {
  const sharp = { radius: [0, 0, 0, 0] as Corners, chamfer: [0, 0, 0, 0] as Corners };

  it("anchors a slanted polygon to the box corners with the exact slant at the reference height", () => {
    expect(cornerGeometryPolygon(40, { ...sharp, slant: [30, 30] })).toBe("polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)");
    const rounded = cornerGeometryPolygon(40, { radius: [8, 8, 8, 8], chamfer: [0, 0, 0, 0] });
    expect(rounded).not.toMatch(/NaN|Infinity/);
    expect(rounded.split(",").length).toBeGreaterThan(16);
  });

  it("keeps radius-only shapes as border radii and clips chamfered or slanted ones", () => {
    expect(customShapeRegistration(" Soft ", { radius: [8, 8, 8, 8], chamfer: [0, 0, 0, 0], slant: [0, 0] }, 40))
      .toEqual({ id: "soft", label: "Soft", kind: "corners", corners: "8px", approximateRadius: "radius.md", custom: true });
    expect(customShapeRegistration("Date pill", { ...sharp, slant: [30, 0] }, 40))
      .toEqual({ id: "date-pill", label: "Date pill", kind: "clip", clip: "polygon(12px 0, 100% 0, 100% 100%, 0 100%)", custom: true });
  });

  it("reads the factor controls and their resolved values", () => {
    const argTypes = {
      topLeft: { studioCorner: "top-left" as const, studioOptionTokens: { md: "radius.md" } },
      cut: { studioCorner: "top-right" as const, studioOptionTokens: { sm: "chamfer.sm" } },
      left: { studioEdge: "left" as const, studioOptionTokens: { "2xl": "slant.2xl" } },
      label: {},
    };
    const values: Record<string, string> = { "radius.md": "8px", "chamfer.sm": "4px", "slant.2xl": "30%" };
    expect(customShapeGeometry(argTypes, { topLeft: "md", cut: "sm", left: "2xl", label: "x" }, path => values[path]))
      .toEqual({ radius: [8, 0, 0, 0], chamfer: [0, 4, 0, 0], slant: [30, 0] });
    expect(customShapeGeometry({ label: {} }, {}, () => "1px")).toBeUndefined();
    expect(customShapeGeometry(argTypes, { topLeft: "md" }, () => undefined)).toBeUndefined();
  });

  it("lets any role add a named custom shape that joins shape menus under Custom shapes", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const slanted = customShapeRegistration("Date pill", { ...sharp, slant: [30, 30] }, 40);
    expect(store.customShapeError({ ...slanted, id: "pill", label: "Pill" })).toMatch(/already/);
    expect(store.customShapeError({ ...slanted, label: " " })).toMatch(/Enter a name/);
    expect(store.addCustomShape(slanted, { save: true })).toBe(true);
    expect(store.state.dirty).toBe(false);
    expect(store.customShapeError(customShapeRegistration("date pill", sharp, 40))).toMatch(/already exists/);
    const choice = store.ctx.choices.get("shape.date-pill")!;
    expect(choice.tags).toContain("custom");
    const property = store.ctx.properties.list().find(entry => entry.id === "shape" && entry.kind === "choice")!;
    expect(argTypeForProperty(property, "shape.md", store.ctx).studioOptionGroups).toEqual({ "shape.date-pill": "Custom shapes" });
    store.setToken("control-shape", "shape.date-pill");
    const compiled = compileTheme(target, store.state.draft, store.baseCtx);
    expect(compiled.issues.filter(issue => issue.severity === "error")).toEqual([]);
    expect(resolvedCssValue(compiled, "component.button.clip")).toBe("polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)");
  });
});

describe("Add new shape action", () => {
  it("names the shape, reports errors beside the field and restores focus on Escape", () => {
    const added: string[] = [];
    render(<AddShapeAction onAdd={label => label === "Sharp" ? "A built-in shape already uses this name." : (added.push(label), undefined)} />);
    expect(screen.queryByRole("button", { name: "About add new shape" })).toBeNull();
    const toggle = screen.getByRole("button", { name: "Add new shape" });
    fireEvent.click(toggle);
    const input = screen.getByRole("textbox", { name: "New shape name" });
    expect(document.activeElement).toBe(input);
    expect((screen.getByRole("button", { name: "Add" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "Sharp" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toMatch(/built-in/);
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add new shape" }));
    fireEvent.click(screen.getByRole("button", { name: "Add new shape" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New shape name" }), { target: { value: "Date pill" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(added).toEqual(["Date pill"]);
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("Shape editor panel", () => {
  it("asks designers to switch role before adding a foundation", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    render(<ShapeEditorPanel store={store} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ticket" } });
    expect((screen.getByRole("button", { name: "Add shape" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Switch to Administrator" }));
    expect((screen.getByRole("button", { name: "Add shape" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("edits vertices with the keyboard, adds the shape, saves, publishes and re-edits it", async () => {
    window.localStorage.setItem("uxms.studio.role", "admin");
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const releases = new ReleaseManager(store, new MemoryReleaseStorage());
    render(<ShapeEditorPanel store={store} releases={releases} />);
    fireEvent.click(screen.getByRole("button", { name: /^Tag/ }));
    const vertex = screen.getByRole("button", { name: /^Vertex 3 of 5/ });
    vertex.focus();
    fireEvent.keyDown(vertex, { key: "ArrowLeft" });
    expect(screen.getByRole("button", { name: /^Vertex 3 of 5: 95% across, 50% down/ })).toBe(document.activeElement);
    fireEvent.click(screen.getByRole("button", { name: "Add a vertex after vertex 1" }));
    expect(screen.getByRole("button", { name: /^Vertex 2 of 6: 44% across, 0% down/ })).toBe(document.activeElement);
    fireEvent.keyDown(document.activeElement!, { key: "Delete" });
    expect(screen.getAllByRole("button", { name: /^Vertex \d of 5/ })).toHaveLength(5);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Arrow tag" } });
    fireEvent.click(screen.getByRole("button", { name: "Add shape" }));
    expect(store.ctx.choices.get("shape.arrow-tag")?.tags).toContain("clipped");
    expect(screen.getByRole("heading", { name: "Edit shape · Arrow tag" })).toBeTruthy();

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Publish" })); await new Promise(resolve => setTimeout(resolve, 0)); });
    expect(store.state.dirty).toBe(false);
    expect(releases.view.state.publishedId).toBe("r001");
    expect(releases.view.state.releases[0]?.configuration.registry?.choices?.some(choice => choice.id === "shape.arrow-tag")).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: "Corners" }));
    fireEvent.change(screen.getByLabelText("Top left"), { target: { value: "20" } });
    fireEvent.keyDown(screen.getByLabelText("Top left"), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Update shape" }));
    const shape = registeredShapes(store.state.draft.registry);
    expect(shape).toHaveLength(1);
    expect(shape[0]?.draft).toEqual({ kind: "corners", corners: [20, 12, 12, 12] });
    expect(JSON.stringify(store.state.draft.registry?.tokens)).not.toContain("clip");
  });

  it("keeps an out-of-range radius visible with an error instead of applying it", () => {
    window.localStorage.setItem("uxms.studio.role", "admin");
    const store = new StudioStateStore(ctx, new MemoryStorage());
    render(<ShapeEditorPanel store={store} />);
    fireEvent.click(screen.getByRole("button", { name: /^Rounded/ }));
    const field = screen.getByLabelText("Top right") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "90" } });
    fireEvent.blur(field);
    expect(field.value).toBe("90");
    expect(screen.getByRole("alert").textContent).toMatch(/Top right: enter 0–36px/);
    expect(field.getAttribute("aria-invalid")).toBe("true");
  });
});
