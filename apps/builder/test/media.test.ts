import { createComponentNode, findNode, isUnsafeUrl, renderNodes, resolveUrl, walkNodes, type EditorNode, type PatternNode } from "@uxms/builder-runtime";
import { StudioProvider } from "@uxms/components-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { compileTheme } from "@uxms/configuration-compiler";
import { readStudioGlobals } from "@uxms/storybook-addon-studio/inspector";
import { pageToJsx } from "../src/model/codegen.js";
import { componentFieldSet, type ControlsEnv } from "../src/model/controls.js";
import { createMediaLibrary, mediaFileProblem, mediaKindOf, parseAssets, type StoredAsset } from "../src/model/media.js";
import type { ConfigServerClient } from "../src/model/persistence.js";
import { defaultThemeId, systemContext } from "../src/model/profiles.js";
import { emptySystemConfiguration } from "../src/model/system-config.js";
import { createStarterWorkspace, starterId, type Workspace } from "../src/model/workspace.js";
import { layerAncestors } from "../src/editor/panels.js";
import type { Selection } from "../src/protocol.js";

const ctx = systemContext("studio");
const configuration = emptySystemConfiguration("studio", "Studio");
const themeId = defaultThemeId(ctx);
const compiled = compileTheme({ themeId, mode: "light", density: "comfortable" }, configuration, ctx);
const FILE = "0123456789abcdef01234567";
const BASE = "http://127.0.0.1:6010/api/studio/builder/assets/";

function withPage(nodes: EditorNode[]): Workspace {
  const workspace = createStarterWorkspace("studio");
  return { ...workspace, pages: [{ ...workspace.pages[0]!, nodes }, ...workspace.pages.slice(1)] };
}
function env(workspace: Workspace, selection: Selection): ControlsEnv {
  return { ctx, themeId, configuration, compiled, globals: readStudioGlobals({}), workspace, doc: { kind: "page", id: workspace.pages[0]!.id }, selection };
}
const stored = (file: string, kind: StoredAsset["kind"], name: string): StoredAsset => ({ file, name, kind, type: "", size: 2048, uploadedAt: "" });

describe("uploaded media references", () => {
  it("accepts only well-formed asset references and resolves them against the server's asset address", () => {
    expect(isUnsafeUrl(`asset:${FILE}.png`)).toBe(false);
    expect(isUnsafeUrl("asset:../configuration.json")).toBe(true);
    expect(isUnsafeUrl(`asset:${FILE}.svg`)).toBe(true);
    expect(resolveUrl(`asset:${FILE}.mp4`, BASE)).toBe(`${BASE}${FILE}.mp4`);
    // Without a server the media shows its fallback instead of a broken address.
    expect(resolveUrl(`asset:${FILE}.mp4`, undefined, "")).toBe("");
    expect(resolveUrl("javascript:alert(1)", BASE, "")).toBe("");
    expect(resolveUrl("https://example.com/a.jpg", BASE, "")).toBe("https://example.com/a.jpg");
  });

  it("renders uploaded images and videos from the asset address", () => {
    const media = createComponentNode("media", { mediaSrc: `asset:${FILE}.jpg`, videoSrc: `asset:${FILE}.mp4`, mediaAlt: "Harbour" });
    const html = renderToStaticMarkup(createElement(StudioProvider, { context: ctx, injectCss: false }, renderNodes([media], { ctx, patterns: [], assetBase: BASE })));
    expect(html).toContain(`src="${BASE}${FILE}.mp4"`);
    expect(html).toContain(`poster="${BASE}${FILE}.jpg"`);
    const offline = renderToStaticMarkup(createElement(StudioProvider, { context: ctx, injectCss: false }, renderNodes([media], { ctx, patterns: [] })));
    expect(offline).not.toContain("asset:");
  });

  it("exports uploaded media as files the app serves from /assets/", () => {
    const media = createComponentNode("media", { mediaSrc: `asset:${FILE}.jpg` });
    const code = pageToJsx({ ctx, name: "Home", nodes: [media], patterns: [], themeId, systemLabel: "Studio" });
    expect(code).toContain(`mediaSrc="/assets/${FILE}.jpg"`);
    expect(code).toContain(`copy ${FILE}.jpg from configurations/studio/builder/assets/`);
    expect(code).not.toContain("asset:");
  });
});

describe("the media library", () => {
  it("keeps only valid stored files and checks files before uploading", () => {
    expect(parseAssets({ assets: [stored(`${FILE}.png`, "image", "Hero.png"), { file: "../x.png", kind: "image" }, { file: `${FILE}.svg`, kind: "image" }] }).map((entry) => entry.name)).toEqual(["Hero.png"]);
    expect(mediaKindOf({ name: "clip.MP4", type: "" })).toBe("video");
    expect(mediaKindOf({ name: "notes.pdf", type: "application/pdf" })).toBeUndefined();
    expect(mediaFileProblem({ name: "logo.svg", type: "image/svg+xml", size: 10 }, "image")).toMatch(/not a PNG, JPEG/);
    expect(mediaFileProblem({ name: "big.mp4", type: "video/mp4", size: 80 * 1024 * 1024 }, "video")).toMatch(/at most 50\.0 MB/);
    expect(mediaFileProblem({ name: "hero.webp", type: "image/webp", size: 1000 }, "image")).toBeUndefined();
  });

  it("previews, names and uploads files through the config server, and says why uploads are off", async () => {
    const uploadAsset = vi.fn(async () => stored(`${FILE}.png`, "image", "Hero.png"));
    const client = { assetBase: () => BASE, uploadAsset, listAssets: async () => [stored(`${FILE}.mp4`, "video", "Loop.mp4")] } as unknown as ConfigServerClient;
    const onStored = vi.fn();
    const onListed = vi.fn();
    const library = createMediaLibrary({ client, systemId: "studio", link: "live", assets: [stored(`${FILE}.png`, "image", "Hero.png")], onStored, onListed });
    expect(library.resolve(`asset:${FILE}.png`)).toBe(`${BASE}${FILE}.png`);
    expect(library.resolve("javascript:alert(1)")).toBeUndefined();
    expect(library.label?.(`asset:${FILE}.png`)).toBe("Hero.png");
    const file = new File([new Uint8Array([1])], "Hero.png", { type: "image/png" });
    expect(await library.upload!(file, "image")).toMatchObject({ value: `asset:${FILE}.png`, url: `${BASE}${FILE}.png`, name: "Hero.png" });
    expect(onStored).toHaveBeenCalled();
    await expect(library.upload!(file, "video")).rejects.toThrow(/not an MP4 or WebM video/);
    expect((await library.list!("video")).map((asset) => asset.name)).toEqual(["Loop.mp4"]);
    expect(onListed).toHaveBeenCalled();
    const offline = createMediaLibrary({ client, systemId: "studio", link: "offline", assets: [], onStored, onListed });
    expect(offline.upload).toBeUndefined();
    expect(offline.unavailable).toMatch(/npm run config-server/);
  });
});

describe("media and background fields", () => {
  it("shows Media's image, video, playback and captions in Content, with media pickers", () => {
    const media = createComponentNode("media", { videoSrc: `asset:${FILE}.mp4` });
    const { fields } = componentFieldSet(env(withPage([media]), { nodeId: media.id }), { node: media });
    expect(fields["mediaSrc"]?.type).toMatchObject({ name: "Image", studioMedia: "image", table: { category: "Content" } });
    expect(fields["videoSrc"]?.type).toMatchObject({ name: "Video", studioMedia: "video", table: { category: "Content" } });
    expect(fields["videoPlayback"]?.type.table?.category).toBe("Content");
    expect(fields["captionsSrc"]?.type.studioMedia).toBe("captions");
    expect(fields["mediaSrc"]?.validate?.("data:image/png;base64,AAAA")).toMatch(/uploaded file/);
    expect(fields["mediaSrc"]?.validate?.(`asset:${FILE}.png`)).toBeUndefined();
  });

  it("gives Card an image and video, and a marketing section a background with a scrim", () => {
    const card = createComponentNode("card", {}, {}, { slotText: { title: "Story" } });
    const cardFields = componentFieldSet(env(withPage([card]), { nodeId: card.id }), { node: card }).fields;
    expect(cardFields["videoSrc"]?.type.studioMedia).toBe("video");
    const section = createComponentNode("marketing-section", { backgroundMedia: "video" });
    const { fields } = componentFieldSet(env(withPage([section]), { nodeId: section.id }), { node: section });
    expect(fields["backgroundMedia"]?.type.options).toEqual(["none", "image", "video"]);
    expect(fields["backgroundSrc"]?.type.studioMedia).toBe("image");
    expect(fields["backgroundVideoSrc"]?.type.studioMedia).toBe("video");
    expect(fields["backgroundScrim"]?.value).toBe(60);
  });
});

describe("Layers follows the selection", () => {
  it("names the rows that must open to show a layer, inside sections too", () => {
    const workspace = createStarterWorkspace("studio");
    const page = workspace.pages[0]!;
    let hero: PatternNode | undefined;
    walkNodes(page.nodes, (node) => {
      if (!hero && node.type === "pattern" && node.patternId === starterId("hero")) hero = node;
    });
    const chain = (id: string): string[] => {
      const parent = findNode(page.nodes, id)?.location.parentId;
      return parent ? [...chain(parent), parent] : [];
    };
    expect(chain(hero!.id).length).toBeGreaterThan(0);
    expect(layerAncestors(page.nodes, workspace.patterns, { nodeId: hero!.id })).toEqual(chain(hero!.id));
    const inner = workspace.patterns.find((item) => item.id === hero!.patternId)!.nodes[0]!;
    expect(layerAncestors(page.nodes, workspace.patterns, { nodeId: hero!.id, innerId: inner.id })).toEqual([...chain(hero!.id), hero!.id]);
    expect(layerAncestors(page.nodes, workspace.patterns, { nodeId: "missing" })).toBeUndefined();
  });
});
