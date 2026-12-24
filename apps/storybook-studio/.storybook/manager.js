// Plain JS on purpose: Storybook locates this file with require.resolve, which does not resolve .ts here.
import React from "react";
import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";
import "@uxms/storybook-addon-studio/manager";

/** One line per level so the sidebar explains itself on hover. */
const DESCRIPTIONS = {
  Studio: "The token-driven reference design system and its seven levels",
  Overview: "Start here: the vertical slice and how the Studio works",
  "1 Foundations": "Level 1 · Tokens: colour, type, spacing, shape, motion",
  "2 Primitives": "Level 2 · Single-purpose building blocks",
  "3 Composites": "Level 3 · Small groups of primitives that work as one",
  "4 Complex components": "Level 4 · Data-heavy, stateful components",
  "5 Patterns": "Level 5 · Reusable solutions to common user tasks",
  "6 Templates": "Level 6 · Page layouts without real content",
  "7 Pages": "Level 7 · Templates filled with realistic content",
  Quality: "Coverage, accessibility and regression checks",
  Archive: "Retired from the catalog and kept until confirmed unused; the components still work in code",
  Actions: "Primitives that trigger an action or navigate",
  "Form controls": "Primitives that capture a value",
  "Form text": "Labels, hints and validation text for fields",
  Display: "Primitives that present a short piece of information",
  Feedback: "Loading and progress indicators",
  "Overlays and behaviour": "Floating surfaces and show/hide behaviour",
  "Lists and navigation": "List rows and navigation entries",
  Utility: "Invisible helpers for accessibility",
  "Design Systems": "Source-owned design systems previewed through the Studio",
};

const systemAppearance = window.matchMedia("(prefers-color-scheme: dark)");
const managerTheme = (dark) => create({
    base: dark ? "dark" : "light",
    brandTitle: "UX/UI Master Studio",
    colorPrimary: "#6d28d9",
    colorSecondary: "#174ea6",
    appBg: "#eef3ff",
    appContentBg: "#f9fbff",
    appBorderColor: "#bac6df",
    appBorderRadius: 12,
    textColor: "#17233b",
    barBg: "#f7f9ff",
    barSelectedColor: "#174ea6",
    inputBg: "#ffffff",
    inputBorder: "#bac6df",
    ...(dark ? {
      colorPrimary: "#a78bfa",
      colorSecondary: "#93c5fd",
      appBg: "#101827",
      appContentBg: "#172033",
      appBorderColor: "#374151",
      textColor: "#f5f7ff",
      barBg: "#172033",
      barSelectedColor: "#93c5fd",
      inputBg: "#101827",
      inputBorder: "#374151",
    } : {}),
  });

const applySystemAppearance = () => {
  document.documentElement.style.colorScheme = systemAppearance.matches ? "dark" : "light";
  addons.setConfig({ theme: managerTheme(systemAppearance.matches) });
};

addons.setConfig({
  title: "UX/UI Master Studio",
  panelPosition: "right",
  selectedPanel: "controls",
  theme: managerTheme(systemAppearance.matches),
  sidebar: {
    showRoots: true,
    collapsedRoots: ["design-systems"],
    renderLabel: (item) => {
      const description = item.type !== "story" && item.type !== "docs" ? DESCRIPTIONS[item.name] : undefined;
      if (!description) return item.name;
      // Storybook also interpolates the label into a string (the mobile header breadcrumb), so the element stringifies to its name.
      return new Proxy(React.createElement("span", { title: description }, item.name), {
        get: (element, key) => (key === "toString" || key === Symbol.toPrimitive ? () => item.name : Reflect.get(element, key)),
      });
    },
  },
});

applySystemAppearance();
systemAppearance.addEventListener("change", applySystemAppearance);
