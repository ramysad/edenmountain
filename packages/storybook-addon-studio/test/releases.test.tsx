// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HttpReleaseStorage, MemoryReleaseStorage, MemoryStorage, compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { ReleaseManager, StudioStateStore, readStudioGlobals } from "@uxms/storybook-addon-studio";
import type { Actor } from "@uxms/token-registry";
import { PanelContext } from "../src/controls.js";
import { STUDIO_MODULES, type ModuleProps } from "../src/modules.js";

afterEach(cleanup);
const ctx = createDefaultStudioContext({ has: hasIconAlias });

function Release({ store, releases }: { store: StudioStateStore; releases: ReleaseManager }) {
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  const [actor, setActor] = React.useState<Actor>({ id: "designer", role: "designer" });
  React.useEffect(() => store.subscribe(() => force()), [store]);
  const g = readStudioGlobals({});
  const props: ModuleProps = {
    store, state: store.state, ctx: store.ctx, g,
    resolved: compileTheme({ themeId: g.theme, mode: g.mode, density: g.density }, store.state.draft, store.ctx),
    actor, setActor, componentId: "card", setComponentId: () => {}, availableComponents: store.ctx.components.list(),
    supportsProperty: () => true, visibleTokenSlots: store.ctx.slots, args: {}, params: {}, releases,
  };
  const Module = STUDIO_MODULES.find((m) => m.id === "release")!.render;
  return <PanelContext.Provider value={store.ctx}><Module {...props} /></PanelContext.Provider>;
}

const click = async (element: HTMLElement) => act(async () => { fireEvent.click(element); });

describe("Release Studio", () => {
  it("runs submit → approve → publish → rollback with roles and writes artifacts", async () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const storage = new MemoryReleaseStorage();
    const releases = new ReleaseManager(store, storage);
    await releases.init();
    store.setToken("accent-palette", "palette.violet");
    store.save();
    render(<Release store={store} releases={releases} />);
    expect(screen.getByTestId("uxms-release-backend").textContent).toBe("In memory");

    fireEvent.change(screen.getByLabelText("Release note"), { target: { value: "Violet rebrand" } });
    await click(screen.getByRole("button", { name: "Submit revision 1 for approval" }));
    expect(screen.getByText("Awaiting approval")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "admin" } });
    await click(screen.getByRole("button", { name: "Approve" }));
    await click(screen.getByRole("button", { name: "Publish" }));
    expect(storage.live).toBe("r001");
    expect((screen.getByRole("button", { name: "Revision 1 is live (r001)" }) as HTMLButtonElement).disabled).toBe(true);
    expect(storage.artifacts.get("r001")?.["tokens.css"]).toContain("violet");

    act(() => {
      store.setToken("accent-palette", "palette.teal");
      store.save();
    });
    await click(screen.getByRole("button", { name: "Submit revision 2 for approval" }));
    await click(screen.getByRole("button", { name: "Approve" }));
    await click(screen.getByRole("button", { name: "Publish" }));
    expect(storage.state.publishedId).toBe("r002");
    const row = screen.getByText("r002").closest("tr")!;
    expect(within(row).getByText(/1 settings · \d+ tokens · \d+ components/)).toBeTruthy();

    await click(screen.getByRole("button", { name: "Roll back to r001" }));
    expect(storage.state.publishedId).toBe("r001");
    expect(storage.live).toBe("r001");
    expect(storage.state.history.map((e) => `${e.action}:${e.by}`)).toEqual([
      "submit:designer", "approve:administrator", "publish:administrator",
      "submit:administrator", "approve:administrator", "publish:administrator", "rollback:administrator",
    ]);
  });

  it("blocks submitting unsaved drafts and requires a rejection reason", async () => {
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const releases = new ReleaseManager(store, new MemoryReleaseStorage());
    await releases.init();
    store.save();
    store.setToken("accent-palette", "palette.violet");
    render(<Release store={store} releases={releases} />);
    expect((screen.getByRole("button", { name: /Submit revision/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Save or discard draft changes first/)).toBeTruthy();
    act(() => {
      store.save();
    });
    await click(screen.getByRole("button", { name: /Submit revision 2/ }));
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "admin" } });
    expect((screen.getByRole("button", { name: "Reject" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Review note"), { target: { value: "Contrast fails on dark" } });
    await click(screen.getByRole("button", { name: "Reject" }));
    expect(screen.getByText("Rejected")).toBeTruthy();
  });
});

describe("ReleaseManager storage", () => {
  it("prefers the configuration server and mirrors saved revisions to it", async () => {
    const calls: string[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.endsWith("/releases") && !init?.method) return new Response(JSON.stringify({ schemaVersion: 1, releases: [], history: [] }));
      return new Response("{}");
    }) as typeof fetch;
    const store = new StudioStateStore(ctx, new MemoryStorage());
    const manager = new ReleaseManager(store, new MemoryReleaseStorage(), async () => new HttpReleaseStorage("http://127.0.0.1:6010", "studio", fakeFetch));
    await manager.init();
    expect(manager.view.backend).toBe("server");
    store.save();
    await Promise.resolve();
    expect(calls).toContain("PUT http://127.0.0.1:6010/api/studio/configuration");
  });

  it("falls back to browser storage when no server answers", async () => {
    // Simulate an unreachable server: a real config server may be listening on the default port on this machine.
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    try {
      const store = new StudioStateStore(ctx, new MemoryStorage());
      const manager = ReleaseManager.forBrowser(store, new MemoryStorage());
      await manager.init();
      expect(manager.view.backend).toBe("browser");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
