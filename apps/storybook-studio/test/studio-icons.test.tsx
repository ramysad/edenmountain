// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { themes } from "storybook/theming";
import { ThemeProvider, convert } from "storybook/theming/emotion";
import axe from "axe-core";
import { ADAPTERS, ICON_PACKS } from "@uxms/icon-engine";
import { DesignerControls, controlIsVisible } from "../../../packages/storybook-addon-studio/src/designer-controls.js";
import { IconGallery, iconGalleryArgs, iconGalleryArgTypes } from "../stories/studio-icons.js";
import { loadIconCatalog } from "../stories/icon-catalog.js";

vi.mock("../stories/icon-catalog.js", async importOriginal => {
  const actual = await importOriginal<typeof import("../stories/icon-catalog.js")>();
  return { ...actual, loadIconCatalog: vi.fn(async (pack: typeof ICON_PACKS[number]) => actual.createIconCatalog(pack, {
    prefix: pack, width: 24, height: 24,
    icons: { star: { body: '<path d="M1 1h2"/>' }, "star-filled": { body: '<path d="M1 1h3"/>' } },
    aliases: { "native-only": { parent: "star" } },
  })) };
});

afterEach(cleanup);

it("shows only the selected library's supported weight control", () => {
  for (const library of ICON_PACKS) {
    const visible = Object.entries(iconGalleryArgTypes).filter(([, type]) => controlIsVisible(type, { library }, {}));
    const weights = visible.filter(([key]) => key.endsWith("Weight"));
    expect(weights).toHaveLength(1);
    expect(weights[0]?.[0]).toBe(`${library}Weight`);
    expect(weights[0]?.[1].options).toEqual(ADAPTERS[library].weights);
  }
});

it("renders native glyphs and aliases beyond the shared semantic subset for each library", async () => {
  for (const library of ICON_PACKS) {
    const { container, unmount } = render(<IconGallery {...iconGalleryArgs} library={library} />);
    await waitFor(() => expect(container.querySelector(".icon-gallery__grid")?.children).toHaveLength(3));
    const packs = new Set([...container.querySelectorAll("svg.uxms-icon")].map(svg => svg.getAttribute("data-icon-pack")));
    expect([...packs]).toEqual([library]);
    const grid = container.querySelector(".icon-gallery__grid")!;
    for (const cell of grid.children) {
      expect(cell.classList.contains("typeface-card__face")).toBe(true);
      const name = cell.getAttribute("data-catalog-icon");
      expect(cell.querySelector("svg")?.getAttribute("data-icon-glyph")).toBe(name);
      expect(cell.querySelector("typography-token")?.getAttribute("token")).toBe(`${library}:${name}`);
    }
    expect(container.querySelector(".icon-gallery")?.firstElementChild?.className).toBe("icon-gallery__preview");
    expect(within(screen.getByRole("list", { name: "Icon sizes" })).getAllByRole("listitem")).toHaveLength(7);
    unmount();
  }
});

it("uses the shared token-copy label for the selected icon and every named size", async () => {
  const { container } = render(<IconGallery {...iconGalleryArgs} />);
  expect(container.querySelector(".icon-gallery__preview .icon-gallery__label typography-token")?.getAttribute("token")).toBe("object.star");
  expect([...container.querySelectorAll(".icon-gallery__sizes typography-token")].map(label => label.getAttribute("token")))
    .toEqual(["xs", "sm", "md", "lg", "xl", "2xl", "3xl"].map(size => `size.icon.${size}`));
  expect(container.querySelector(".icon-gallery__grid code")).toBeNull();
  await screen.findByText("Library icons · 3 / 3");
});

it("filters native styles and previews an icon outside the semantic registry", async () => {
  const select = vi.fn();
  const { container, rerender } = render(<IconGallery {...iconGalleryArgs} onSelect={select} />);
  fireEvent.click(await screen.findByRole("button", { name: "Preview lucide:native-only" }));
  expect(select).toHaveBeenCalledWith("native-only");
  rerender(<IconGallery {...iconGalleryArgs} lucideIcon="native-only" onSelect={select} />);
  expect(container.querySelector(".icon-gallery__preview svg")?.getAttribute("data-icon")).toBe("lucide:native-only");
  rerender(<IconGallery {...iconGalleryArgs} library="tabler" tablerCatalogStyle="fill" />);
  await waitFor(() => expect(container.querySelector(".icon-gallery__grid")?.children).toHaveLength(1));
  expect(container.querySelector(".icon-gallery__grid li")?.getAttribute("data-catalog-icon")).toBe("star-filled");
});

it("switches floating library and size selectors, remembers weights and resets the playground", () => {
  function Playground() {
    const [args, setArgs] = useState(iconGalleryArgs);
    return <ThemeProvider theme={convert(themes.light)}>
      <DesignerControls args={args} initialArgs={iconGalleryArgs} argTypes={iconGalleryArgTypes}
        onChange={next => setArgs(current => ({ ...current, ...next }))} onReset={() => setArgs(iconGalleryArgs)} />
      <IconGallery {...args} />
    </ThemeProvider>;
  }
  render(<Playground />);
  const library = screen.getByRole("combobox", { name: "Library" });
  expect(screen.queryByRole("radiogroup", { name: "Library" })).toBeNull();
  expect(screen.queryByRole("searchbox", { name: "Find Library" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Bold", exact: true }));
  fireEvent.click(library);
  fireEvent.click(screen.getByRole("option", { name: "Material Symbols" }));
  expect(screen.queryByRole("radio", { name: "Bold", exact: true })).toBeNull();
  expect(screen.getByRole("radio", { name: "Filled", exact: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: "Filled", exact: true }));
  fireEvent.click(library);
  fireEvent.click(screen.getByRole("option", { name: "Lucide" }));
  expect((screen.getByRole("radio", { name: "Bold", exact: true }) as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("combobox", { name: "Size" }));
  fireEvent.click(screen.getByRole("option", { name: /3XL.*48px/ }));
  expect(screen.getByRole("region", { name: "Icon component preview" }).textContent).toContain("3XL");
  fireEvent.click(screen.getByRole("button", { name: "Reset playground" }));
  expect(library.textContent).toBe("Lucide");
  expect((screen.getByRole("radio", { name: "Regular", exact: true }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByRole("region", { name: "Icon component preview" }).textContent).toContain("M");
});

it("keeps icon controls concise while exposing full names, dimensions, and glyphs on hover or open", () => {
  render(<ThemeProvider theme={convert(themes.light)}>
    <DesignerControls args={iconGalleryArgs} initialArgs={iconGalleryArgs}
      argTypes={iconGalleryArgTypes} onChange={() => {}} onReset={() => {}} />
  </ThemeProvider>);

  const light = screen.getByRole("radio", { name: "Light" });
  expect(light.closest("label")?.textContent?.trim()).toBe("L");
  expect(light.closest("label")?.getAttribute("title")).toBe("Light");

  const alias = screen.getByRole("combobox", { name: "Icon alias" });
  expect(alias.textContent?.trim()).toBe("Star");
  expect(alias.getAttribute("title")).toBe("Star · object.star");
  expect(alias.querySelector("svg.uxms-icon")?.getAttribute("data-icon-pack")).toBe("lucide");
  fireEvent.click(alias);
  const starOption = screen.getByRole("option", { name: /Star · object\.star/ });
  expect(starOption.querySelector("svg.uxms-icon")).toBeTruthy();

  const size = screen.getByRole("combobox", { name: "Size" });
  expect(size.textContent?.trim()).toBe("M");
  expect(size.getAttribute("title")).toBe("Medium · 20px");
  fireEvent.click(size);
  expect(screen.getByRole("option", { name: /M Medium · 20px/ })).toBeTruthy();
});

it("groups library and preview settings and searches semantic aliases inside the floating selector", () => {
  const change = vi.fn();
  render(<ThemeProvider theme={convert(themes.dark)}>
    <DesignerControls args={iconGalleryArgs} initialArgs={iconGalleryArgs}
      argTypes={iconGalleryArgTypes} onChange={change} onReset={() => {}} />
  </ThemeProvider>);
  expect(screen.getByRole("region", { name: "Library controls" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Icon preview controls" })).toBeTruthy();
  expect(screen.queryByRole("searchbox", { name: "Find Icon alias" })).toBeNull();
  const trigger = screen.getByRole("combobox", { name: "Icon alias" });
  fireEvent.click(trigger);
  const search = screen.getByRole("searchbox", { name: "Find Icon alias" });
  fireEvent.change(search, { target: { value: "object.heart" } });
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.keyDown(search, { key: "Enter" });
  expect(change).toHaveBeenLastCalledWith({ alias: "object.heart" });
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  fireEvent.change(screen.getByRole("searchbox", { name: "Find Icon alias" }), { target: { value: "no-such-alias" } });
  expect(screen.getByRole("status").textContent).toBe("No matching options.");
  fireEvent.keyDown(screen.getByRole("searchbox", { name: "Find Icon alias" }), { key: "Escape" });
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
});

it("reports invalid saved arguments rather than silently selecting a different library or weight", () => {
  const { rerender } = render(<IconGallery {...iconGalleryArgs} lucideWeight="fill" />);
  expect(screen.getByRole("alert").textContent).toContain("supported style");
  rerender(<IconGallery {...iconGalleryArgs} alias="missing.alias" />);
  expect(screen.getByRole("alert").textContent).toContain("available icon alias");
});

it("reports catalog loading failures explicitly", async () => {
  vi.mocked(loadIconCatalog).mockRejectedValueOnce(new Error("Catalog unavailable"));
  render(<IconGallery {...iconGalleryArgs} />);
  expect((await screen.findByRole("alert")).textContent).toContain("Unable to load Lucide: Catalog unavailable");
});

it("reports unknown native names and invalid library filters", async () => {
  const { rerender } = render(<IconGallery {...iconGalleryArgs} lucideIcon="not-in-the-library" />);
  expect((await screen.findByRole("alert")).textContent).toContain("Unknown library icon");
  rerender(<IconGallery {...iconGalleryArgs} lucideCatalogStyle="unknown-style" />);
  expect(screen.getByRole("alert").textContent).toContain("available library style");
});

it("has accessible gallery structure", async () => {
  const { container } = render(<main><h1>Icons</h1><IconGallery {...iconGalleryArgs} /></main>);
  await screen.findByText("Library icons · 3 / 3");
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map(violation => violation.id)).toEqual([]);
});
