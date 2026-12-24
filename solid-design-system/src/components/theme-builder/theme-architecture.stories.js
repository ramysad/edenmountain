// File: src/components/theme-builder/theme-architecture.stories.js
import { html } from "lit";
import "./theme-architecture-doc.js";

export default {
  title: "Foundations/Architecture",
  component: "theme-architecture-doc",
  parameters: { layout: "fullscreen" },
};

export const Overview = {
  render: () => html`<theme-architecture-doc></theme-architecture-doc>`,
};
