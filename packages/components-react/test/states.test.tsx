// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { Button, Card, StudioProvider } from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("motion presets", () => {
  it("binds motion timing tokens and selects keyframes by preset", () => {
    const { container } = render(<Card title="Hello" media={false} motion="motion.flip" />);
    const card = container.querySelector("article")!;
    expect(card.dataset["motion"]).toBe("flip");
    expect(card.getAttribute("style")).toContain("--uxms-component-card-motion-duration: var(--uxms-semantic-motion-duration-slow)");
    expect(card.getAttribute("style")).toContain("--uxms-component-card-motion-easing: var(--uxms-semantic-motion-easing)");
  });

  it("renders no animation hook for motion.none", () => {
    const { container } = render(<Card title="Hello" media={false} />);
    expect(container.querySelector("article")!.hasAttribute("data-motion")).toBe(false);
  });

  it("zeroes every motion duration under explicit reduced motion", () => {
    render(<StudioProvider motion="reduce"><Card title="Hello" media={false} motion="motion.slide" /></StudioProvider>);
    const css = [...document.head.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    for (const step of ["fast", "base", "slow"]) expect(css).toContain(`--uxms-semantic-motion-duration-${step}: 0ms`);
  });
});

describe("selected, expanded and dragging states", () => {
  it("exposes toggle buttons with aria-pressed and leaves plain buttons alone", () => {
    render(
      <>
        <Button toggle selected label="Bold" />
        <Button toggle label="Italic" />
        <Button selected label="Plain" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Bold" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Italic" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Plain" }).hasAttribute("aria-pressed")).toBe(false);
  });

  it("announces a selected card after its title", () => {
    render(<Card title="Plan A" media={false} selected selectedLabel="Chosen" />);
    expect(screen.getByRole("heading").textContent).toBe("Plan A, Chosen");
  });

  it("toggles an expandable body through a disclosure button", () => {
    const onChange = vi.fn();
    render(<Card title="Details" media={false} expandable onExpandedChange={onChange}>Hidden body</Card>);
    const toggle = screen.getByRole("button", { name: "Show more" });
    const body = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(body.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { name: "Show less" }).getAttribute("aria-expanded")).toBe("true");
    expect(body.hidden).toBe(false);
  });

  it("respects a controlled expanded state", () => {
    const { rerender } = render(<Card title="Details" media={false} expandable expanded={false} onExpandedChange={() => {}}>Body</Card>);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(screen.getByRole("button", { name: "Show more" })).toBeTruthy();
    rerender(<Card title="Details" media={false} expandable expanded onExpandedChange={() => {}}>Body</Card>);
    expect(screen.getByRole("button", { name: "Show less" })).toBeTruthy();
  });

  it("never adds a disclosure to a linked card", () => {
    render(<Card title="Go" media={false} interactive href="#x" expandable>Body</Card>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("places content over the media only while the media slot is shown, and treats a None gradient fill as no fill", () => {
    const { container } = render(
      <div>
        <Card title="Over" contentPlacement="overlay" gradientFill="none" />
        <Card title="No media" media={false} contentPlacement="overlay" />
      </div>,
    );
    const [over, flat] = Array.from(container.querySelectorAll("article"));
    expect(over!.dataset["contentPlacement"]).toBe("overlay");
    expect(over!.hasAttribute("data-gradient-fill")).toBe(false);
    expect(flat!.dataset["contentPlacement"]).toBe("flow");
  });

  it("marks dragging cards", () => {
    const { container } = render(<Card title="Moving" media={false} dragging />);
    expect(container.querySelector("article")!.hasAttribute("data-dragging")).toBe(true);
  });

  it("has no axe violations across the new states", async () => {
    const { container } = render(
      <div>
        <Button toggle selected label="Bold" />
        <Card title="Plan" media={false} selected motion="motion.fade" />
        <Card title="Details" media={false} expandable expanded>Body</Card>
        <Card title="Moving" media={false} dragging />
      </div>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
