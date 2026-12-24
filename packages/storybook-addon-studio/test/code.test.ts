import { describe, expect, it } from "vitest";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import { compositionJsx, instanceCss, instanceJsx } from "@uxms/storybook-addon-studio";

const ctx = createDefaultStudioContext();

describe("code preview", () => {
  it("emits only authored props, with the recipe first", () => {
    const code = instanceJsx("button", { appearance: "outline", size: "md", loading: true, disabled: false, label: "Save", tone: "inherit", recipe: "button.primary-cta" }, ctx);
    expect(code).toBe(`import { Button } from "@uxms/components-react";\n\n<Button recipe="button.primary-cta" appearance="outline" loading label="Save" />`);
  });

  it("maps registry ids to React exports", () => {
    expect(instanceJsx("table", { striped: true }, ctx)).toContain("<DataTable striped />");
  });

  it("shows the inline component layer an instance sets", () => {
    expect(instanceCss("card", { shape: "shape.pill" }, ctx, "corporate", undefined)).toContain("--uxms-component-card-corners: var(--uxms-radius-pill);");
    expect(instanceCss("card", {}, ctx, "corporate", undefined)).toMatch(/uses the exported tokens as-is/);
  });

  it("turns a composition into JSX with layouts, slots and imports", () => {
    const code = compositionJsx(
      {
        kind: "layout",
        layout: "cluster",
        gap: "spacing.sm",
        children: [
          { kind: "component", component: "card", props: { surface: "surface.glass" }, slots: { title: [{ kind: "text", text: "Plan <Pro>" }], body: [{ kind: "text", text: "Everything" }], actions: [{ kind: "component", component: "button", slots: { label: [{ kind: "text", text: "Buy" }] } }] } },
          { kind: "component", component: "tabs", slots: { tabs: [{ kind: "text", text: "One" }, { kind: "text", text: "Two" }] } },
        ],
      },
      ctx,
    );
    expect(code.split("\n")[0]).toBe(`import { Button, Card, Tabs } from "@uxms/components-react";`);
    expect(code).toContain(`<div style={{ display: "flex", flexWrap: "wrap", gap: "var(--uxms-semantic-space-inset-sm)" }}>`);
    expect(code).toContain(`<Card title="Plan <Pro>" surface="surface.glass" actions={`);
    expect(code).toContain(`<Button label="Buy" />`);
    expect(code).toContain(`items={[{ id: "tab-1", label: "One", content: null }, { id: "tab-2", label: "Two", content: null }]}`);
  });
});
