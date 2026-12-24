// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { compileTheme } from "@uxms/configuration-compiler";
import { studio } from "../stories/support.js";

const config = vi.hoisted(() => ({ value: undefined as undefined | Record<string, unknown> }));
vi.mock("@uxms/storybook-addon-studio/preview", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useStudioConfiguration: () => config.value,
}));

import * as Coverage from "../stories/Coverage.stories.js";

afterEach(() => {
  cleanup();
  config.value = undefined;
});

function tokenMetric(globals: Record<string, unknown>) {
  const story = Coverage.RegistryAndThemeEvidence as unknown as { render: (args: object, context: { globals: Record<string, unknown> }) => ReactElement };
  render(story.render({}, { globals }));
  const metric = screen.getByText("Foundation tokens").closest("article")!;
  return { value: Number(metric.querySelector(".coverage__value")!.textContent), detail: metric.querySelector(".coverage__detail")!.textContent! };
}

const expected = (theme: string, mode: "light" | "dark", contrast: "standard" | "more" = "standard") =>
  compileTheme({ themeId: theme, mode, density: "comfortable", contrast }, undefined, studio).tokens.size;

describe("Quality > Coverage token count", () => {
  it("follows toolbar theme, mode and contrast; density comes from the active configuration", () => {
    const first = studio.themes[0]!.id;
    const last = studio.themes[studio.themes.length - 1]!;
    const base = tokenMetric({});
    expect(base.value).toBe(expected("corporate", "light"));
    expect(base.detail).toContain("Corporate · light");
    cleanup();
    const dark = tokenMetric({ uxmsMode: "dark", uxmsDensity: "compact", uxmsContrast: "more" });
    expect(dark.value).toBe(expected("corporate", "dark", "more"));
    expect(dark.detail).toContain("dark · more contrast");
    expect(dark.detail).not.toContain("compact");
    cleanup();
    const other = tokenMetric({ uxmsTheme: last.id });
    expect(other.value).toBe(expected(last.id, "light"));
    expect(other.detail).toContain(last.label);
    expect(first).toBeTruthy();
  });

  it("compiles with the active Studio configuration and says so", () => {
    config.value = { tokens: {} };
    const { detail, value } = tokenMetric({});
    expect(detail).toContain("active configuration");
    expect(value).toBe(compileTheme({ themeId: "corporate", mode: "light", density: "comfortable", contrast: "standard" }, config.value as never, studio).tokens.size);
  });
});
