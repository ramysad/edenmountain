// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryStorage, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { StudioStateStore } from "@uxms/storybook-addon-studio";
import { BrandIconForm, PaletteForm, RegistrationList, ShapeForm } from "../src/admin.js";

afterEach(cleanup);

const ctx = createDefaultStudioContext({ has: hasIconAlias });
const admin = { id: "ada", role: "admin" as const };
const designer = { id: "dee", role: "designer" as const };

describe("registry administration forms", () => {
  it("keeps registration disabled for designers", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    render(<PaletteForm store={store} actor={designer} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Lagoon" } });
    expect((screen.getByRole("button", { name: "Register palette" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("previews the generated ramp with contrast and registers it", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    render(<PaletteForm store={store} actor={admin} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Deep Lagoon" } });
    fireEvent.change(screen.getByLabelText("Base colour (600)"), { target: { value: "#0e7490" } });
    expect(screen.getByRole("list", { name: "Generated ramp" }).children).toHaveLength(11);
    expect(screen.getByText(/White on 600/).textContent).toMatch(/meets 4.5:1/);
    fireEvent.click(screen.getByRole("button", { name: "Register palette" }));
    expect(store.ctx.choices.has("palette.deep-lagoon", "palette")).toBe(true);
  });

  it("registers a clipped shape and lists it for removal", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const { rerender } = render(<ShapeForm store={store} actor={admin} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ticket" } });
    fireEvent.change(screen.getByLabelText("Geometry"), { target: { value: "clip" } });
    fireEvent.click(screen.getByRole("button", { name: "Register shape" }));
    expect(store.ctx.choices.get("shape.ticket")?.tags).toContain("clipped");
    rerender(<RegistrationList store={store} actor={admin} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Ticket" }));
    expect(store.state.draft.registry).toBeUndefined();
  });

  it("blocks unsafe icon markup before it can be previewed or registered", () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const { container } = render(<BrandIconForm store={store} actor={admin} />);
    fireEvent.change(screen.getByLabelText("Alias"), { target: { value: "spark" } });
    fireEvent.change(screen.getByLabelText("SVG body"), { target: { value: '<path d="M0 0" onmouseover="alert(1)"/>' } });
    expect(container.querySelector(".icon-preview svg")).toBeNull();
    expect((screen.getByRole("button", { name: "Register icon" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("SVG body"), { target: { value: '<path fill="currentColor" d="M2 2h20v20H2z"/>' } });
    fireEvent.click(screen.getByRole("button", { name: "Register icon" }));
    expect(store.state.draft.registry?.icons?.[0]?.alias).toBe("brand.spark");
  });
});
