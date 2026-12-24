// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { Cluster, Container, Divider, Grid, Inline, Link, Spacer, Stack, Tag, VisuallyHidden } from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("Stack", () => {
  it("renders a vertical flex container and re-aliases the gap token for an instance value", async () => {
    const { container } = render(
      <Stack gap="spacing.lg" align="center" data-testid="stack">
        <p>One</p>
        <p>Two</p>
      </Stack>,
    );
    const stack = screen.getByTestId("stack");
    expect(stack.className).toBe("uxms-stack");
    expect(stack.getAttribute("data-align")).toBe("center");
    expect(stack.style.getPropertyValue("--uxms-component-stack-gap")).toBe("var(--uxms-semantic-space-inset-lg)");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("keeps list semantics when rendered as a list and uses registry defaults otherwise", () => {
    render(
      <Stack as="ol" aria-label="Steps">
        <li>Address</li>
        <li>Payment</li>
      </Stack>,
    );
    const list = screen.getByRole("list", { name: "Steps" });
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(list.getAttribute("data-align")).toBe("stretch");
    expect(list.style.getPropertyValue("--uxms-component-stack-gap")).toBe("");
  });
});

describe("Inline", () => {
  it("wraps by default and exposes alignment and justification", async () => {
    const { container } = render(
      <Inline data-testid="row" justify="between">
        <button type="button">Save</button>
        <button type="button">Cancel</button>
      </Inline>,
    );
    const row = screen.getByTestId("row");
    expect(row.hasAttribute("data-wrap")).toBe(true);
    expect(row.getAttribute("data-justify")).toBe("between");
    expect(row.getAttribute("data-align")).toBe("center");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("can opt out of wrapping", () => {
    render(<Inline data-testid="row" wrap={false} />);
    expect(screen.getByTestId("row").hasAttribute("data-wrap")).toBe(false);
  });
});

describe("Cluster", () => {
  it("groups tags as a labelled list", async () => {
    const { container } = render(
      <Cluster as="ul" aria-label="Topics" justify="center">
        {["Tokens", "RTL", "Motion"].map((topic) => (
          <li key={topic}><Tag label={topic} /></li>
        ))}
      </Cluster>,
    );
    const list = screen.getByRole("list", { name: "Topics" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(list.getAttribute("data-justify")).toBe("center");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Grid", () => {
  it("auto-fits by default and applies a fixed column count when set", async () => {
    const { container, rerender } = render(<Grid data-testid="grid">{[1, 2, 3].map((n) => <div key={n}>Tile {n}</div>)}</Grid>);
    const grid = screen.getByTestId("grid");
    expect(grid.getAttribute("data-min-item-width")).toBe("md");
    expect(grid.hasAttribute("data-columns")).toBe(false);
    rerender(<Grid data-testid="grid" columns={3} minItemWidth="sm">{[1, 2, 3].map((n) => <div key={n}>Tile {n}</div>)}</Grid>);
    expect(grid.getAttribute("data-columns")).toBe("3");
    expect(grid.style.getPropertyValue("--_columns")).toBe("3");
    expect(grid.getAttribute("data-min-item-width")).toBe("sm");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Container", () => {
  it("centres content with a max-width token and can be a labelled landmark", async () => {
    const { container } = render(
      <Container as="section" aria-label="Pricing" containerWidth="md" padding="spacing.lg">
        <p>Plans</p>
      </Container>,
    );
    const region = screen.getByRole("region", { name: "Pricing" });
    expect(region.getAttribute("data-width")).toBe("md");
    expect(region.style.getPropertyValue("--uxms-component-container-padding")).toBe("var(--uxms-semantic-space-inset-lg)");
    expect(await axeViolations(container)).toEqual([]);
    cleanup();
    render(<Container data-testid="c" />);
    expect(screen.getByTestId("c").getAttribute("data-width")).toBe("lg");
  });
});

describe("Divider", () => {
  it("is a native hr by default", async () => {
    const { container } = render(<Divider />);
    const separator = screen.getByRole("separator");
    expect(separator.tagName).toBe("HR");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("exposes vertical orientation and uses a label as the separator name", async () => {
    const { container } = render(
      <div>
        <Divider axis="vertical" />
        <Divider label="or" />
      </div>,
    );
    const [vertical, labelled] = screen.getAllByRole("separator");
    expect(vertical!.getAttribute("aria-orientation")).toBe("vertical");
    expect(labelled!.getAttribute("aria-orientation")).toBe("horizontal");
    expect(screen.getByRole("separator", { name: "or" })).toBe(labelled);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Spacer", () => {
  it("is hidden from assistive technology and sizes from the spacing scale", () => {
    render(<Spacer data-testid="spacer" space="spacing.lg" axis="horizontal" />);
    const spacer = screen.getByTestId("spacer");
    expect(spacer.getAttribute("aria-hidden")).toBe("true");
    expect(spacer.getAttribute("data-axis")).toBe("horizontal");
    expect(spacer.style.getPropertyValue("--uxms-component-spacer-size")).toBe("var(--uxms-semantic-space-inset-lg)");
  });
});

describe("VisuallyHidden", () => {
  it("keeps text in the accessibility tree", async () => {
    const { container } = render(
      <button type="button">
        <span aria-hidden="true">×</span>
        <VisuallyHidden>Close dialog</VisuallyHidden>
      </button>,
    );
    expect(screen.getByRole("button", { name: "Close dialog" })).toBeTruthy();
    expect(container.querySelector(".uxms-visually-hidden")?.hasAttribute("data-focusable")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("marks skip links as revealable on focus", async () => {
    const { container } = render(
      <>
        <VisuallyHidden focusable>
          <Link href="#main" label="Skip to main content" />
        </VisuallyHidden>
        <p id="main">Main content</p>
      </>,
    );
    const link = screen.getByRole("link", { name: "Skip to main content" });
    expect(link.closest(".uxms-visually-hidden")?.hasAttribute("data-focusable")).toBe(true);
    link.focus();
    expect(document.activeElement).toBe(link);
    expect(await axeViolations(container)).toEqual([]);
  });
});
