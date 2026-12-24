// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { App } from "../src/App.js";
import { buildTokens, sourceConfiguration } from "../scripts/prepare-tokens.mjs";

afterEach(cleanup);
const require = createRequire(resolve(process.cwd(), "package.json"));
const { configuration } = sourceConfiguration();
const tokens = buildTokens(configuration);

describe("independent React app", () => {
  it("declares every custom property the components reference in the exported CSS", () => {
    const componentCss = readFileSync(require.resolve("@uxms/components-react/styles.css"), "utf8");
    const appCss = readFileSync(resolve(process.cwd(), "apps/react-demo/src/app.css"), "utf8");
    const referenced = new Set([...`${componentCss}\n${appCss}`.matchAll(/var\((--uxms-[a-z0-9-]+)/g)].map((m) => m[1]!));
    const declared = new Set([...tokens.matchAll(/(--uxms-[a-z0-9-]+)\s*:/g)].map((m) => m[1]!));
    expect([...referenced].filter((name) => !declared.has(name))).toEqual([]);
  });

  it("carries the configuration's tokens, themes and fonts in the exported CSS", () => {
    expect(tokens).toContain("--uxms-brand-accent-600: var(--uxms-color-teal-600)");
    expect(tokens).toContain('[data-uxms-theme="luxury"][data-uxms-mode="dark"]');
    expect(tokens).toContain('font-family: "Manrope";');
  });

  it("renders without Storybook and without injecting token CSS at runtime", () => {
    const before = document.head.querySelectorAll("style").length;
    const { container } = render(<App configuration={configuration} />);
    expect(document.head.querySelectorAll("style").length).toBe(before);
    const root = container.querySelector(".uxms-root") as HTMLElement;
    expect(root.dataset["uxmsTheme"]).toBe("corporate");
    fireEvent.change(screen.getByRole("combobox", { name: "Theme" }), { target: { value: "luxury" } });
    expect(root.dataset["uxmsTheme"]).toBe("luxury");
    fireEvent.change(screen.getByRole("combobox", { name: "Direction" }), { target: { value: "rtl" } });
    expect(root.getAttribute("dir")).toBe("rtl");
    expect(screen.getByRole("table", { name: "Plans and pricing" })).toBeTruthy();
  });
});
