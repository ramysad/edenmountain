// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactElement } from "react";
import { loadCsf } from "storybook/internal/csf-tools";
import { composeStories, type Meta, type StoryObj } from "@storybook/react";
import { execFileSync } from "node:child_process";
import { presetPlayground } from "../stories/preset-playground.js";
import migrations from "../stories/story-id-migrations.json";
import { storyHref, storyId } from "../stories/archive/patterns/pattern-guide.js";
import * as SearchAndFilter from "../stories/archive/patterns/SearchAndFilter.stories.js";
import * as BulkActions from "../stories/archive/patterns/BulkActions.stories.js";
import * as CreateAndEdit from "../stories/archive/patterns/CreateAndEdit.stories.js";
import * as DestructiveConfirmation from "../stories/archive/patterns/DestructiveConfirmation.stories.js";
import * as DataStates from "../stories/archive/patterns/DataStates.stories.js";
import * as Notifications from "../stories/archive/patterns/Notifications.stories.js";
import * as Navigation from "../stories/archive/patterns/Navigation.stories.js";
import * as Onboarding from "../stories/archive/patterns/Onboarding.stories.js";
import * as Settings from "../stories/archive/patterns/Settings.stories.js";
import * as DateEntry from "../stories/archive/patterns/DateEntry.stories.js";
import * as Overlays from "../stories/archive/patterns/Overlays.stories.js";
import * as PatternsOverview from "../stories/5-patterns/Overview.stories.js";
import * as Avatar from "../stories/2-primitives/Avatar.stories.js";
import * as Badge from "../stories/2-primitives/Badge.stories.js";
import * as SuccessConfirmation from "../stories/3-composites/SuccessConfirmation.stories.js";

afterEach(cleanup);

type StoryModule = { default: { title?: string; parameters?: Record<string, unknown>; args?: Record<string, unknown> } } & Record<string, unknown>;

/** Patterns whose example choices live in the Controls panel (as args) instead of inside the canvas. */
const PATTERNS_WITH_CONTROLS = new Set(["Empty, loading and error states", "Notifications and feedback", "Onboarding"]);

const PATTERNS: Array<[string, StoryModule, string]> = [
  ["Search and filter", SearchAndFilter as StoryModule, "SearchAndFilter"],
  ["Bulk actions", BulkActions as StoryModule, "BulkActions"],
  ["Create and edit", CreateAndEdit as StoryModule, "CreateAndEdit"],
  ["Destructive confirmation", DestructiveConfirmation as StoryModule, "DestructiveConfirmation"],
  ["Empty, loading and error states", DataStates as StoryModule, "DataStates"],
  ["Notifications and feedback", Notifications as StoryModule, "NotificationsAndFeedback"],
  ["Navigation", Navigation as StoryModule, "Navigation"],
  ["Onboarding", Onboarding as StoryModule, "Onboarding"],
  ["Settings", Settings as StoryModule, "Settings"],
  ["Data entry with dates", DateEntry as StoryModule, "DataEntryWithDates"],
  ["Overlays", Overlays as StoryModule, "Overlays"],
];

function renderStory(module: StoryModule, exportName: string, args: Record<string, unknown> = {}) {
  const story = module[exportName] as { render: (args: Record<string, unknown>) => ReactElement };
  return render(story.render({ ...(module.default.args ?? {}), ...args }));
}

async function axeViolations(root: HTMLElement = document.body) {
  const result = await axe.run(root, { rules: { "color-contrast": { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const LONG = { timeout: 4000 };

/** Story ids of every story file, computed the way Storybook does (title + export name). */
function allStoryIds(): Set<string> {
  const dir = resolve(process.cwd(), "apps/storybook-studio/stories");
  const files = (readdirSync(dir, { recursive: true }) as string[]).filter((file) => file.endsWith(".stories.tsx"));
  const ids = new Set<string>();
  for (const file of files) {
    const source = readFileSync(resolve(dir, file), "utf8");
    const csf = loadCsf(source, { fileName: file, makeTitle: (title) => title }).parse();
    for (const story of csf.indexInputs) if (story.type === "story" && story.__id) ids.add(story.__id);
  }
  return ids;
}

describe("consolidated component catalog", () => {
  it("keeps every migration aimed at an existing Playground and preserves anatomy fixture choices", () => {
    const ids = allStoryIds();
    for (const migration of Object.values(migrations)) expect(ids.has(migration.storyId)).toBe(true);
    const href = new URLSearchParams(storyHref("ConfirmDialog", "DeleteProject").slice(1));
    expect(href.get("path")).toBe("/story/studio-4-complex-components-confirm-dialog--playground");
    expect(href.get("args")).toBe("scenario:delete-project-open");
  });

  it("is idempotent and keeps accumulated story migrations", () => {
    const root = resolve(process.cwd(), "apps/storybook-studio/stories");
    const paths = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => file.endsWith(".stories.tsx") && readFileSync(resolve(root, file), "utf8").includes("// Studio catalog:"))
      .map((file) => resolve(root, file));
    paths.push(resolve(root, "story-id-migrations.json"));
    const before = paths.map((file) => readFileSync(file, "utf8"));
    expect(execFileSync(process.execPath, [resolve(root, "consolidate-component-stories.mjs")], { encoding: "utf8" }))
      .toContain("Consolidated 0 component catalogs.");
    expect(paths.map((file) => readFileSync(file, "utf8"))).toEqual(before);
    for (const [index, text] of before.slice(0, -1).entries()) {
      const csf = loadCsf(text, { fileName: paths[index], makeTitle: (title) => title }).parse();
      expect(csf.indexInputs.filter((story) => story.type === "story").map((story) => story.exportName)).toEqual(["Playground"]);
      expect(text).not.toMatch(/\bas (any|never)\b/);
    }
  });

  it.each([
    ["Avatar", Avatar],
    ["Badge", Badge],
    ["Success confirmation", SuccessConfirmation],
  ] as const)("%s renders a fixture without its own render function without recursing", (_name, module) => {
    const { Playground } = composeStories(module);
    const { container } = render(<Playground />);
    expect(container.children.length).toBeGreaterThan(0);
  });

  it("preserves original meta render, fixture args, globals, decorators, play, and explicit Controls", async () => {
    type ExampleArgs = { label: string; count: number };
    const meta = {
      title: "Test/Consolidation",
      args: { label: "Meta default", count: 1 },
      render: (args, { globals }) => <button>{args.label}:{args.count}:{String(globals.locale)}</button>,
    } satisfies Meta<ExampleArgs>;
    const play = vi.fn();
    const fixtures = {
      Playground: { args: { label: "Initial fixture" } },
      Arabic: {
        args: { label: "مرحبا", count: 3 },
        globals: { locale: "ar" },
        decorators: [(Story) => <section aria-label="Fixture wrapper"><Story /></section>],
        play,
      },
    } satisfies Record<string, StoryObj<ExampleArgs>>;
    const { Playground } = composeStories({ default: meta, Playground: presetPlayground<ExampleArgs>(meta, fixtures) });
    const initial = render(<Playground />);
    expect(screen.getByRole("button").textContent).toBe("Initial fixture:1:undefined");
    initial.unmount();
    const arabic = render(<Playground scenario="Arabic" />);
    expect(within(screen.getByRole("region", { name: "Fixture wrapper" })).getByRole("button").textContent).toBe("مرحبا:3:ar");
    arabic.unmount();
    render(<Playground scenario="Arabic" label="Control override" count={5} />);
    expect(screen.getByRole("button").textContent).toBe("Control override:5:ar");
    await Playground.play({ args: { ...Playground.args, scenario: "Arabic" }, canvasElement: document.body });
    expect(play).toHaveBeenCalledWith(expect.objectContaining({
      args: { label: "مرحبا", count: 3 }, globals: expect.objectContaining({ locale: "ar" }),
    }));
    expect(meta.render).toBeTypeOf("function");
  });

  it("publishes each example's control list as a serializable parameter for the Controls panel", () => {
    type ExampleArgs = { label: string; count: number };
    const meta = { args: { label: "x", count: 1 } } satisfies Meta<ExampleArgs>;
    const playground = presetPlayground<ExampleArgs>(meta, {
      Playground: {},
      "Few controls": { parameters: { controls: { include: ["label"] } } },
      "No controls": { parameters: { controls: { include: [] } } },
    });
    expect(playground.parameters?.["studioExamples"]).toEqual({ "few-controls": ["label"], "no-controls": [] });
    expect(JSON.parse(JSON.stringify(playground.parameters))).toEqual(playground.parameters);
  });
});

describe("Archived Level 5 pattern stories", () => {
  const ids = allStoryIds();

  it.each(PATTERNS)(
    "%s: Level 5 frame, guidance, linked anatomy and no axe violations",
    async (name, module, exportName) => {
      expect(module.default.title).toBe(`Studio/Archive/Patterns/${name}`);
      expect(module.default.parameters).toEqual({ controls: { disable: !PATTERNS_WITH_CONTROLS.has(name) } });
      expect(ids.has(storyId(`Studio/Archive/Patterns/${name}`, exportName))).toBe(true);
      const { container } = renderStory(module, exportName);
      expect(screen.getByText("Level 5 · Patterns")).toBeTruthy();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(name);
      expect(document.querySelectorAll("main")).toHaveLength(1);
      const guide = screen.getByRole("region", { name: "Guidance" });
      for (const heading of ["When to use", "Anatomy", "Behaviour", "Accessibility", "Do and don’t"]) {
        expect(within(guide).getByRole("heading", { level: 3, name: heading })).toBeTruthy();
      }
      expect(within(guide).getByRole("heading", { level: 4, name: "Do" })).toBeTruthy();
      expect(within(guide).getByRole("heading", { level: 4, name: "Don’t" })).toBeTruthy();
      const links = Array.from(container.querySelectorAll<HTMLAnchorElement>("a.pattern-guide__component"));
      expect(links.length).toBeGreaterThan(2);
      for (const link of links) {
        const href = link.getAttribute("href") ?? "";
        const query = new URLSearchParams(href.slice(1));
        expect(query.get("path")).toMatch(/^\/story\/[a-z0-9-]+--[a-z0-9-]+$/);
        expect(link.getAttribute("target")).toBe("_top");
        expect(ids.has(query.get("path")!.replace("/story/", "")), `${link.textContent} → ${href}`).toBe(true);
      }
      expect(container.querySelector(".pattern-demo-controls")).toBeNull();
      expect(screen.queryByRole("group", { name: /Example controls/ })).toBeNull();
      expect(await axeViolations()).toEqual([]);
    },
    30000,
  );
});

describe("5 Patterns", () => {
  it("stays empty apart from an accessible placeholder until new patterns are added", async () => {
    renderStory(PatternsOverview as StoryModule, "Overview");
    expect(screen.getByText("Level 5 · Patterns")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "No patterns yet" })).toBeTruthy();
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(await axeViolations()).toEqual([]);
  });

  it("renders the library Builder published, with each component variant, using the system's values", async () => {
    const button = { id: "c-action", type: "component", component: "button", props: { label: "Choose plan", variant: "secondary" }, slots: {} };
    const library = {
      format: "uxms.builder.library",
      formatVersion: 1,
      systemId: "studio",
      version: 4,
      publishedAt: "2026-11-24T10:00:00.000Z",
      note: "Plans",
      items: [{
        id: "builder-plan",
        name: "Plan card",
        description: "A plan with one action.",
        category: "Cards",
        kind: "component",
        nodes: [button],
        api: { props: [{ id: "actionStyle", label: "Action style", binds: [{ nodeId: "c-action", target: "prop", property: "variant" }] }], slots: [], variants: [{ id: "highlighted", name: "Highlighted", values: { actionStyle: "primary" } }] },
      }],
    };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(library), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      renderStory(PatternsOverview as StoryModule, "Overview");
      expect(await screen.findByRole("heading", { level: 3, name: "Plan card" }, LONG)).toBeTruthy();
      expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/api\/[a-z0-9-]+\/builder\/library$/);
      expect(screen.getByText(/Published from Builder as v4/)).toBeTruthy();
      expect(screen.getAllByRole("button", { name: "Choose plan" })).toHaveLength(2);
      expect(screen.getByText("Highlighted")).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "No patterns yet" })).toBeNull();
      expect(await axeViolations()).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("Search and filter", () => {
  it("submits a search, shows no results with a way back, and filters the table", async () => {
    renderStory(SearchAndFilter as StoryModule, "SearchAndFilter");
    expect(screen.getByText("4 articles match “billing”")).toBeTruthy();
    const field = screen.getByRole("searchbox", { name: "Search help articles" });
    fireEvent.change(field, { target: { value: "zebra" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("No articles match “zebra”", undefined, LONG)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show all articles" }));
    expect(screen.getByText("8 articles")).toBeTruthy();
    expect(document.activeElement).toBe(field);

    const projects = screen.getByRole("searchbox", { name: "Search projects" });
    expect(screen.getByText("3 results")).toBeTruthy();
    fireEvent.change(projects, { target: { value: "zebra" } });
    expect(screen.getByText("No projects match “zebra”")).toBeTruthy();
    expect(screen.getByText("0 results")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(document.activeElement).toBe(projects);
    expect(screen.getByText("14 results")).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Help centre refresh" })).toBeTruthy();
  }, 15000);
});

describe("Bulk actions", () => {
  it("confirms a destructive bulk removal, reports it and returns focus to Select all", async () => {
    const { container } = renderStory(BulkActions as StoryModule, "BulkActions");
    const toolbar = screen.getByRole("toolbar", { name: "Member actions" });
    expect(within(toolbar).getByText("2 selected")).toBeTruthy();
    fireEvent.click(within(toolbar).getByRole("button", { name: "Resend invitation" }));
    expect(await screen.findByText("Invitations resent")).toBeTruthy();
    fireEvent.click(within(toolbar).getByRole("button", { name: "Remove" }));
    const dialog = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    expect(within(dialog).getByRole("heading", { name: "Remove 2 members?" })).toBeTruthy();
    expect(within(dialog).getByText("Lina Saab and Karim Nassar")).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove 2 members" }));
    });
    expect(await screen.findByText("2 members removed", undefined, LONG)).toBeTruthy();
    expect(screen.queryByRole("rowheader", { name: "Lina Saab" })).toBeNull();
    expect(screen.queryByRole("toolbar", { name: "Member actions" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(container.querySelector('thead input[type="checkbox"]')));
  }, 15000);
});

describe("Create and edit", () => {
  it("summarises problems on submit, saves with a busy state and confirms create and edit differently", async () => {
    renderStory(CreateAndEdit as StoryModule, "CreateAndEdit");
    fireEvent.click(screen.getByRole("button", { name: "Add customer" }));
    const summary = document.getElementById("pattern-customer-form-summary")!;
    expect(summary.getAttribute("role")).toBe("alert");
    expect(summary.textContent).toContain("There are 3 problems");
    expect(within(summary).getAllByRole("link")).toHaveLength(3);
    expect(document.activeElement).toBe(summary);
    fireEvent.change(screen.getByRole("textbox", { name: /Company name/ }), { target: { value: "Harbor Clinic" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Billing email/ }), { target: { value: "accounts@harbor.example" } });
    fireEvent.change(screen.getByRole("combobox", { name: /Billing country/ }), { target: { value: "fr" } });
    const submit = screen.getByRole("button", { name: "Add customer" });
    await act(async () => {
      fireEvent.click(submit);
    });
    expect(submit.getAttribute("aria-busy")).toBe("true");
    const heading = await screen.findByRole("heading", { name: "Customer added" }, LONG);
    expect(document.activeElement).toBe(heading);
    expect(screen.getByText("accounts@harbor.example")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit this customer" }));
    expect(screen.getByRole("heading", { name: "Edit customer" })).toBeTruthy();
    expect((screen.getByRole("textbox", { name: /Company name/ }) as HTMLInputElement).value).toBe("Harbor Clinic");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    });
    expect(await screen.findByText("Changes saved", undefined, LONG)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Edit customer" })).toBeTruthy();
  }, 15000);
});

describe("Destructive confirmation", () => {
  it("confirms, types to confirm and undoes, keeping focus in a sensible place", async () => {
    const { container } = renderStory(DestructiveConfirmation as StoryModule, "DestructiveConfirmation");
    fireEvent.click(screen.getByRole("button", { name: "Delete draft INV-2049" }));
    let dialog = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    expect(within(dialog).getByRole("heading", { name: "Delete draft INV-2049?" })).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete draft" }));
    });
    expect(await screen.findByText("Draft INV-2049 deleted", undefined, LONG)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete draft INV-2050" })));

    fireEvent.click(screen.getByRole("button", { name: "Delete workspace…" }));
    dialog = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    const confirm = within(dialog).getByRole("button", { name: "Delete workspace" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Type northwind-studio to confirm" }), { target: { value: "northwind-studio" } });
    expect(confirm.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(await screen.findByText("Northwind Studio was deleted.", undefined, LONG)).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Reset the example" })));

    fireEvent.click(screen.getByRole("button", { name: "Archive conversation with Cedar Health" }));
    expect(screen.queryByRole("button", { name: "Archive conversation with Cedar Health" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Archive conversation with Atlas Logistics" }));
    expect(await screen.findByText("Conversation with Cedar Health archived")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Archive conversation with Cedar Health" })));
  }, 20000);
});

describe("Empty, loading and error states", () => {
  it("declares its choices as inspector args with real labels and no in-canvas controls", () => {
    const meta = (DataStates as StoryModule).default as unknown as { args: Record<string, unknown>; argTypes: Record<string, { name: string; options?: string[]; control: { labels?: Record<string, string> }; studioUnit?: string; table: { category: string } }> };
    expect(meta.args).toEqual({ show: "all", loadingTime: 1200 });
    expect(meta.argTypes.show).toMatchObject({ name: "Show", table: { category: "Preview" } });
    expect(meta.argTypes.show!.options).toEqual(["all", "loading", "first-use", "no-results", "error", "ready"]);
    expect(meta.argTypes.show!.control.labels).toMatchObject({ all: "All four states", ready: "Loaded" });
    expect(meta.argTypes.loadingTime).toMatchObject({ name: "Loading time", studioUnit: "ms" });
    renderStory(DataStates as StoryModule, "DataStates");
    expect(screen.queryByRole("button", { name: /Finish loading|Back to the/ })).toBeNull();
  });

  it("moves each state on to the loaded table", async () => {
    renderStory(DataStates as StoryModule, "DataStates", { loadingTime: 200 });
    const loading = screen.getByRole("region", { name: "Loading" });
    expect(loading.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(within(loading).getByText("Loading invoices…")).toBeTruthy();
    // The loading panel stays loading (there is no in-canvas "Finish loading"); "Loaded" in Controls shows the result.
    expect(within(loading).queryByRole("button")).toBeNull();
    expect(within(loading).queryByRole("table")).toBeNull();

    const firstUse = screen.getByRole("region", { name: "First use" });
    expect(within(firstUse).getByRole("heading", { level: 4, name: "No invoices yet" })).toBeTruthy();
    fireEvent.click(within(firstUse).getByRole("button", { name: "Create invoice" }));
    expect(within(firstUse).getByRole("rowheader", { name: "INV-2045" })).toBeTruthy();

    const noResults = screen.getByRole("region", { name: "No results" });
    expect(within(noResults).getAllByText("No invoices match “Zebra Corp”").length).toBeGreaterThan(0);
    fireEvent.click(within(noResults).getByRole("button", { name: "Clear filters" }));
    expect(within(noResults).getAllByRole("row")).toHaveLength(5);

    const error = screen.getByRole("region", { name: "Error" });
    fireEvent.click(within(error).getByRole("button", { name: "Try again" }));
    expect(await within(error).findByRole("table", undefined, LONG)).toBeTruthy();
  }, 15000);

  it("shows only the chosen state, and the loaded table, from the Show control", () => {
    const { unmount } = renderStory(DataStates as StoryModule, "DataStates", { show: "error" });
    expect(screen.getByRole("region", { name: "Error" })).toBeTruthy();
    for (const other of ["Loading", "First use", "No results"]) expect(screen.queryByRole("region", { name: other })).toBeNull();
    unmount();
    renderStory(DataStates as StoryModule, "DataStates", { show: "ready" });
    const loaded = screen.getByRole("region", { name: "Loaded" });
    expect(within(loaded).getByRole("table")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Loading" })).toBeNull();
  });
});

describe("Notifications and feedback", () => {
  it("shows field messages, a resolvable alert, a dismissible banner and a toast", async () => {
    renderStory(Notifications as StoryModule, "NotificationsAndFeedback");
    expect(screen.getByRole("region", { name: "Scheduled maintenance on Saturday 31 October" })).toBeTruthy();
    const name = screen.getByRole("textbox", { name: /Display name/ });
    fireEvent.change(name, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByText("Enter your display name")).toBeTruthy();
    expect(document.activeElement).toBe(name);
    fireEvent.change(name, { target: { value: "Layla Haddad" } });
    const username = screen.getByRole("textbox", { name: /Username/ });
    fireEvent.blur(username);
    expect(screen.getByText("“layla” is taken. Try “layla-haddad”.")).toBeTruthy();
    fireEvent.change(username, { target: { value: "layla-h" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Postal code/ }), { target: { value: "75011" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    });
    expect(await screen.findByText("Profile saved", undefined, LONG)).toBeTruthy();
    expect(screen.queryByText("Your billing address is incomplete")).toBeNull();
    fireEvent.click(within(screen.getByRole("region", { name: "Scheduled maintenance on Saturday 31 October" })).getByRole("button", { name: /Dismiss/ }));
    expect(screen.queryByRole("region", { name: "Scheduled maintenance on Saturday 31 October" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show the banner again" })).toBeNull();
  }, 15000);

  it("takes the banner, the address warning and a failing save from Controls args", async () => {
    const meta = (Notifications as StoryModule).default as unknown as { args: Record<string, unknown>; argTypes: Record<string, { name: string; table: { category: string } }> };
    expect(meta.args).toEqual({ showBanner: true, addressComplete: false, saveFails: false });
    expect(Object.values(meta.argTypes).map((type) => type.name)).toEqual(["Maintenance banner", "Billing address complete", "Saving fails"]);
    expect(screen.queryByRole("group", { name: /Example controls/ })).toBeNull();
    const first = renderStory(Notifications as StoryModule, "NotificationsAndFeedback", { showBanner: false, addressComplete: true });
    expect(screen.queryByRole("region", { name: "Scheduled maintenance on Saturday 31 October" })).toBeNull();
    expect(screen.queryByText("Your billing address is incomplete")).toBeNull();
    first.unmount();
    renderStory(Notifications as StoryModule, "NotificationsAndFeedback", { saveFails: true });
    fireEvent.change(screen.getByRole("textbox", { name: /Username/ }), { target: { value: "layla-h" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    });
    expect(await screen.findByText("We couldn’t save your profile", undefined, LONG)).toBeTruthy();
    expect(screen.queryByText("Profile saved")).toBeNull();
  }, 15000);
});

describe("Navigation", () => {
  it("marks the current location everywhere, names every landmark and moves focus to the new page", () => {
    renderStory(Navigation as StoryModule, "Navigation");
    const navs = Array.from(document.querySelectorAll("nav")).map((nav) => nav.getAttribute("aria-label"));
    expect(navs).toEqual(expect.arrayContaining(["Primary", "Projects and workspace", "Breadcrumb", "Task pages"]));
    expect(new Set(navs).size).toBe(navs.length);
    const side = screen.getByRole("navigation", { name: "Projects and workspace" });
    fireEvent.click(within(side).getByRole("link", { name: "Design tokens v3" }));
    const heading = screen.getByRole("heading", { level: 3, name: "Design tokens v3" });
    expect(document.activeElement).toBe(heading);
    expect(within(side).getByRole("link", { name: "Design tokens v3" }).getAttribute("aria-current")).toBe("page");
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByText("Design tokens v3").getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("tab", { name: "Tasks" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(within(screen.getByRole("navigation", { name: "Task pages" })).getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("list", { name: "Tasks, page 2 of 4" })).toBeTruthy();
    fireEvent.click(within(crumbs).getByRole("link", { name: "Projects" }));
    expect(screen.getByRole("heading", { level: 3, name: "All projects" })).toBeTruthy();
    expect(within(side).getByRole("link", { name: "All projects" }).getAttribute("aria-current")).toBe("page");
  });
});

describe("Onboarding", () => {
  it("validates the current step, moves focus to the next step heading and reports saved progress", () => {
    renderStory(Onboarding as StoryModule, "Onboarding");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter your store name and choose a country");
    fireEvent.change(screen.getByRole("textbox", { name: /Store name/ }), { target: { value: "Cedar & Salt" } });
    fireEvent.change(screen.getByRole("combobox", { name: /Country/ }), { target: { value: "lb" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 4, name: "Payments" }));
    expect(screen.getByText("Progress saved. You can leave and continue from step 2 of 4.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter an IBAN");
  });

  it("starts from the Controls args: sample answers, payout schedule and pickup", () => {
    const meta = (Onboarding as StoryModule).default as unknown as { args: Record<string, unknown>; argTypes: Record<string, { name: string }> };
    expect(meta.args).toEqual({ prefilled: false, payout: "weekly", pickup: true });
    expect(Object.values(meta.argTypes).map((type) => type.name)).toEqual(["Sample answers", "Payout schedule", "Local pickup"]);
    renderStory(Onboarding as StoryModule, "Onboarding", { prefilled: true, payout: "monthly", pickup: false });
    expect((screen.getByRole("textbox", { name: /Store name/ }) as HTMLInputElement).value).toBe("Cedar & Salt");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect((screen.getByRole("textbox", { name: /IBAN/ }) as HTMLInputElement).value).toBe("LB62 0999 0000 0001 0019 0122 9114");
    expect((screen.getByRole("radio", { name: /Monthly/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("switch", { name: /Offer free local pickup/ }).getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
  });
});

describe("Settings", () => {
  it("applies appearance changes at once and saves notifications explicitly", async () => {
    renderStory(Settings as StoryModule, "Settings");
    const appearance = screen.getByRole("region", { name: "Appearance" });
    fireEvent.click(within(appearance).getByRole("radio", { name: "Dark" }));
    expect(screen.getByText("Theme set to Dark.")).toBeTruthy();
    expect(within(appearance).queryByRole("button", { name: /Save/ })).toBeNull();
    const email = screen.getByRole("region", { name: "Email notifications" });
    expect(within(email).queryByRole("button", { name: "Save notifications" })).toBeNull();
    fireEvent.click(within(email).getByRole("switch", { name: "Product news" }));
    expect(within(email).getByText("You have unsaved changes")).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(email).getByRole("button", { name: "Save notifications" }));
    });
    expect(await within(email).findByText("Changes saved", undefined, LONG)).toBeTruthy();
  }, 10000);
});

describe("Data entry with dates", () => {
  it("accepts typed dates, explains rejected ones and confirms in full", async () => {
    renderStory(DateEntry as StoryModule, "DataEntryWithDates");
    const date = screen.getByRole("textbox", { name: /Appointment date/ });
    fireEvent.change(date, { target: { value: "31/02/2026" } });
    fireEvent.blur(date);
    expect(screen.getByText(/Enter a real date in the format DD\/MM\/YYYY/)).toBeTruthy();
    fireEvent.change(date, { target: { value: "07/11/2026" } });
    fireEvent.blur(date);
    fireEvent.change(screen.getByRole("combobox", { name: /Time/ }), { target: { value: "10:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText("We’re closed at weekends. Choose a weekday.")).toBeTruthy();
    expect(document.activeElement).toBe(date);
    fireEvent.change(date, { target: { value: "05/11/2026" } });
    fireEvent.blur(date);
    fireEvent.click(screen.getByRole("button", { name: "Book appointment" }));
    expect(screen.getByText(/Thursday, 5 November 2026 at 10:30/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Export report" }));
    expect(await screen.findByText("Your report is being prepared")).toBeTruthy();
  }, 10000);
});

describe("Overlays", () => {
  it("opens each overlay and returns focus to its trigger", async () => {
    const { container } = renderStory(Overlays as StoryModule, "Overlays");
    const download = screen.getByRole("button", { name: "Download invoice" });
    fireEvent.focus(download);
    expect(screen.getByRole("tooltip").textContent).toContain("Download INV-2041 as a PDF");

    const popoverTrigger = screen.getByRole("button", { name: "When will it arrive?" });
    fireEvent.click(popoverTrigger);
    const popover = screen.getByRole("dialog", { name: "Delivery estimate" });
    fireEvent.keyDown(popover, { key: "Escape" });
    expect(document.activeElement).toBe(popoverTrigger);

    const menuButton = screen.getByRole("button", { name: "Project actions" });
    fireEvent.click(menuButton);
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    expect(screen.getByText("Chose “Duplicate” from Project actions.")).toBeTruthy();
    expect(document.activeElement).toBe(menuButton);

    fireEvent.click(screen.getByRole("button", { name: "Rename project" }));
    const rename = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    fireEvent.change(within(rename).getByRole("textbox", { name: "Project name" }), { target: { value: "Checkout 2.0" } });
    fireEvent.click(within(rename).getByRole("button", { name: "Save name" }));
    expect(screen.getByText("Project renamed to “Checkout 2.0”.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const drawer = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    fireEvent.click(within(drawer).getByRole("radio", { name: "Overdue" }));
    fireEvent.click(within(drawer).getByRole("button", { name: "Show results" }));
    expect(screen.getByText("Filters applied: Overdue.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Search commands" }));
    const palette = container.querySelector<HTMLDialogElement>("dialog[open]")!;
    const search = within(palette).getByRole("combobox");
    fireEvent.change(search, { target: { value: "create project" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByText("Ran “Create project”.")).toBeTruthy();
  }, 10000);
});
