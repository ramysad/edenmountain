import type { Meta, StoryObj } from "@storybook/react";
import { validateComposition, type CompositionNode } from "@uxms/composition-engine";
import { Specimen, studio } from "../../support.js";

const meta = {
  title: "Studio/Archive/Patterns/Composition",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

const EXAMPLES: Array<{ title: string; tree: CompositionNode }> = [
  {
    title: "Valid: card with media, body and two actions",
    tree: {
      kind: "component",
      component: "card",
      slots: {
        media: [{ kind: "media", description: "Gradient" }],
        title: [{ kind: "text", text: "Quarterly review" }],
        body: [{ kind: "text", text: "Summary copy" }],
        actions: [
          { kind: "component", component: "button", props: { label: "Open" } },
          { kind: "component", component: "button", props: { label: "Share", appearance: "ghost" } },
        ],
      },
    },
  },
  {
    title: "Invalid: interactive card containing buttons, and too many actions",
    tree: {
      kind: "component",
      component: "card",
      props: { interactive: true },
      slots: {
        title: [{ kind: "text", text: "Linked card" }],
        actions: [
          { kind: "component", component: "button", props: { label: "One" } },
          { kind: "component", component: "button", props: { label: "Two" } },
          { kind: "component", component: "button", props: { label: "Three" } },
        ],
      },
    },
  },
  {
    title: "Invalid: unknown slot and an input inside a button label",
    tree: {
      kind: "component",
      component: "button",
      slots: { label: [{ kind: "component", component: "input" }], badge: [{ kind: "text", text: "3" }] },
    },
  },
];

/** The composition engine validates slot structure; it reports problems rather than silently fixing them. */
export const Validation: StoryObj = {
  render: () => (
    <Specimen title="Composition rules" note="Slots, accepted children, min/max counts and nested-interactive checks come from the component registry.">
      {EXAMPLES.map(({ title, tree }) => {
        const issues = validateComposition(tree, studio.components);
        return (
          <article key={title} className="composition">
            <h3 className="composition__title">{title}</h3>
            {/* Focusable so keyboard users can scroll long trees. */}
            <pre className="composition__tree" tabIndex={0} role="region" aria-label={`${title}: component tree`}>
              {JSON.stringify(tree, null, 2)}
            </pre>
            {issues.length === 0 ? (
              <p className="composition__ok">No issues.</p>
            ) : (
              <ul className="composition__issues">
                {issues.map((issue, i) => (
                  <li key={i} data-severity={issue.severity}>
                    <strong>{issue.severity}</strong> <code>{issue.code}</code> at <code>{issue.path}</code>: {issue.message}
                  </li>
                ))}
              </ul>
            )}
          </article>
        );
      })}
    </Specimen>
  ),
};
