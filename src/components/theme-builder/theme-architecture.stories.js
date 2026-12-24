// File: src/components/theme-builder/theme-architecture.stories.js
import { html } from "lit";
import "./theme-architecture-doc.js";

export default {
  title: "Design System/Theme Architecture",
  component: "theme-architecture-doc",
  parameters: { layout: "fullscreen" },
};

export const Overview = () =>
  html`<theme-architecture-doc></theme-architecture-doc>`;
