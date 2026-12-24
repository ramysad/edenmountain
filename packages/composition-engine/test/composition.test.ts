import { describe, expect, it } from "vitest";
import { createDefaultComponentRegistry } from "@uxms/component-registry";
import { validateComposition } from "@uxms/composition-engine";
import { createDefaultPropertyRegistry } from "@uxms/property-registry";

const registry = createDefaultComponentRegistry(createDefaultPropertyRegistry());
const button = (label: string) => ({ kind: "component" as const, component: "button", props: { label } });

describe("composition validation", () => {
  it("accepts a well-formed card", () => {
    const issues = validateComposition(
      { kind: "component", component: "card", slots: { title: [{ kind: "text", text: "T" }], actions: [button("A"), button("B")] } },
      registry,
    );
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("enforces slot max and nested interactive regions", () => {
    const issues = validateComposition(
      { kind: "component", component: "card", props: { interactive: true }, slots: { title: [{ kind: "text", text: "T" }], actions: [button("A"), button("B"), button("C")] } },
      registry,
    );
    const codes = issues.map((i) => i.code);
    expect(codes).toContain("slot-max");
    expect(codes).toContain("nested-interactive");
  });

  it("reports unknown slots, components and unaccepted children", () => {
    const codes = validateComposition(
      { kind: "component", component: "button", slots: { badge: [{ kind: "text", text: "1" }], label: [{ kind: "component", component: "input" }] } },
      registry,
    ).map((i) => i.code);
    expect(codes).toContain("unknown-slot");
    expect(codes).toContain("slot-not-accepted");
    expect(validateComposition({ kind: "component", component: "carousel" }, registry).map((i) => i.code)).toContain("unknown-component");
  });

  it("checks layout gaps against approved spacing choices", () => {
    const codes = validateComposition({ kind: "layout", layout: "stack", gap: "13px", children: [] }, registry, { isSpacingChoice: (id) => id.startsWith("spacing.") }).map((i) => i.code);
    expect(codes).toContain("invalid-gap");
  });
});

describe("layouts inside slots", () => {
  const card = (actions: unknown[]) => ({ kind: "component" as const, component: "card", slots: { title: [{ kind: "text" as const, text: "T" }], actions: actions as never } });
  const cluster = (children: unknown[]) => ({ kind: "layout" as const, layout: "cluster" as const, gap: "spacing.sm", children: children as never });

  it("accepts a cluster of buttons as card actions", () => {
    expect(validateComposition(card([cluster([button("A"), button("B")])]), registry).filter((i) => i.severity === "error")).toEqual([]);
  });

  it("applies the slot's accepted types to nodes inside a layout", () => {
    const issues = validateComposition(card([cluster([button("A"), { kind: "component", component: "input" }])]), registry);
    expect(issues).toContainEqual(expect.objectContaining({ code: "slot-not-accepted", path: "root.actions[0].children[1]" }));
  });

  it("counts the nodes inside layouts against the slot maximum", () => {
    const codes = validateComposition(card([cluster([button("A"), button("B"), button("C")])]), registry).map((i) => i.code);
    expect(codes).toContain("slot-max");
  });

  it("warns about empty layouts", () => {
    expect(validateComposition(card([cluster([])]), registry)).toContainEqual(expect.objectContaining({ code: "empty-layout", severity: "warning" }));
  });
});
