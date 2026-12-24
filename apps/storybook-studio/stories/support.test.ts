import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { playStoryPreset, renderStoryPreset } from "./support.js";

describe("story preset Controls", () => {
  it("uses preset defaults until a component Control changes from its default", () => {
    const render = vi.fn((args: Record<string, unknown>): ReactNode => args.mode as string);
    const presets = {
      Playground: {},
      States: { args: { mode: "preset" }, render },
    };
    const meta = { args: { mode: "default" } };
    const context = { globals: { dir: "ltr" } };

    expect(renderStoryPreset({ scenario: "States", mode: "default" }, context, presets, meta)).toBe("preset");
    expect(renderStoryPreset({ scenario: "States", mode: "custom" }, context, presets, meta)).toBe("custom");
    expect(render).toHaveBeenLastCalledWith({ mode: "custom" }, { globals: { dir: "ltr" } });
  });

  it("preserves selected story globals and play functions", async () => {
    const play = vi.fn();
    const presets = { Playground: {}, Arabic: { args: { label: "مرحبا" }, globals: { dir: "rtl" }, play } };
    const output = renderStoryPreset(
      { scenario: "Arabic", label: "مرحبا" },
      { globals: { dir: "ltr" } },
      presets,
      { render: (_args, context) => context as ReactNode },
    );

    expect(output).toEqual({ globals: { dir: "rtl" } });
    await playStoryPreset({ args: { scenario: "Arabic", label: "مرحبا" } }, presets);
    expect(play).toHaveBeenCalledWith({ args: { label: "مرحبا" } });
  });
});
