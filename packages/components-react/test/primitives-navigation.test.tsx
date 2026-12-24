// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { computeAccessibleDescription, computeAccessibleName } from "dom-accessibility-api";
import { useState } from "react";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  Accordion,
  Breadcrumb,
  ContextMenu,
  Disclosure,
  DropdownMenu,
  Menu,
  NavigationItem,
  PRIMITIVES_NAVIGATION_RENDERERS,
  Pagination,
  Popover,
  ProgressStepper,
  StudioProvider,
  SortControl,
  Toast,
  ToastProvider,
  Toaster,
  Tooltip,
  getPaginationRange,
  useToast,
  type MenuItem,
} from "@uxms/components-react";
import { PRIMITIVES_NAVIGATION } from "@uxms/component-registry";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const ctx = createDefaultStudioContext();

describe("primitives-navigation registry", () => {
  it("registers every navigation and overlay primitive with a renderer and the new properties", () => {
    expect(PRIMITIVES_NAVIGATION.map((d) => d.id)).toEqual([
      "breadcrumb",
      "pagination",
      "navigation-item",
      "progress-stepper",
      "tooltip",
      "popover",
      "menu",
      "dropdown-menu",
      "context-menu",
      "accordion",
      "disclosure",
      "toast",
      "sort-control",
    ]);
    for (const d of PRIMITIVES_NAVIGATION) {
      const composite = ["breadcrumb", "pagination", "progress-stepper", "menu", "accordion", "toast", "sort-control"].includes(d.id);
      expect(d.level, d.id).toBe(composite ? "composite" : "primitive");
      expect(["navigation", "overlays"], d.id).toContain(d.family);
      expect(PRIMITIVES_NAVIGATION_RENDERERS[d.id], d.id).toBeTypeOf("function");
    }
    for (const id of ["collapse", "siblingCount", "showEdges", "collapsed", "currentStep", "placement", "menuAlign", "initiallyOpen", "toastStatus", "actionLabel", "sortDirection"]) {
      expect(ctx.properties.get(id), id).toBeDefined();
    }
    expect(ctx.components.require("tooltip").family).toBe("overlays");
  });

  it("renders every component with only its registry defaults", async () => {
    for (const d of PRIMITIVES_NAVIGATION) {
      const Comp = PRIMITIVES_NAVIGATION_RENDERERS[d.id]!;
      const { container, unmount } = render(<Comp {...ctx.components.defaults(d.id)} />);
      expect(container.firstElementChild, d.id).not.toBeNull();
      expect(await axeViolations(container), d.id).toEqual([]);
      unmount();
    }
  });
});

describe("responsive containers", () => {
  it("never shrink a size container to its content, which would collapse it to zero width", () => {
    const dir = resolve("packages/components-react/src/styles");
    const css = readdirSync(dir).filter(name => name.endsWith(".css")).map(name => readFileSync(resolve(dir, name), "utf8")).join("\n");
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/container:[^;]*inline-size/.test(body!)) expect(body, selector!.trim()).not.toMatch(/(^|[\s;])inline-size:\s*(fit-content|max-content|min-content)/);
    }
  });
});

describe("Breadcrumb", () => {
  it("is a labelled nav with an ordered trail; the current page is not a link", async () => {
    const { container } = render(<Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Docs", href: "/docs" }, { label: "Tokens" }]} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    const list = within(nav).getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Docs"]);
    const current = within(nav).getByText("Tokens");
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.closest("a")).toBeNull();
    const separators = container.querySelectorAll(".uxms-breadcrumb__separator");
    expect(separators).toHaveLength(2);
    separators.forEach((icon) => expect(icon.getAttribute("aria-hidden")).toBe("true"));
    expect(container.querySelector(".uxms-breadcrumb__separator")?.getAttribute("class")).toContain("uxms-icon--mirror");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("collapses middle items behind a \"Show N more\" button that expands and keeps focus", async () => {
    const { container } = render(<Breadcrumb collapse />);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Desk lamps"]);
    const more = screen.getByRole("button", { name: "Show 2 more" });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(more);
    expect(screen.queryByRole("button", { name: /Show/ })).toBeNull();
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Products", "Lighting", "Desk lamps"]);
    expect(document.activeElement?.textContent).toBe("Products");
  });

  it("does not collapse four or fewer items", () => {
    render(<Breadcrumb collapse items={[{ label: "A", href: "#a" }, { label: "B", href: "#b" }, { label: "C", href: "#c" }, { label: "D" }]} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders ancestors as shared Links with its intent and underline; the current page stays plain", () => {
    const { container, rerender } = render(<Breadcrumb tone="tone.danger" items={[{ label: "Home", href: "/" }, { label: "Tokens" }]} />);
    const link = screen.getByRole("link", { name: "Home" });
    expect(link.className).toContain("uxms-link");
    expect(link.className).toContain("uxms-breadcrumb__link");
    expect(link.getAttribute("data-underline")).toBe("always");
    expect((link as HTMLElement).style.getPropertyValue("--uxms-component-link-tone-text")).toContain("danger");
    expect(container.querySelector("[aria-current=page]")?.classList.contains("uxms-link")).toBe(false);
    rerender(<Breadcrumb underline="none" items={[{ label: "Home", href: "/" }, { label: "Tokens" }]} />);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("data-underline")).toBe("none");
  });
});

describe("Pagination", () => {
  it("computes a stable range with ellipses", () => {
    expect(getPaginationRange(1, 5, 1)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationRange(1, 10, 1)).toEqual([1, 2, 3, 4, 5, "ellipsis-end", 10]);
    expect(getPaginationRange(5, 10, 1)).toEqual([1, "ellipsis-start", 4, 5, 6, "ellipsis-end", 10]);
    expect(getPaginationRange(10, 10, 1)).toEqual([1, "ellipsis-start", 6, 7, 8, 9, 10]);
    expect(getPaginationRange(6, 20, 0)).toEqual([1, "ellipsis-start", 6, "ellipsis-end", 20]);
    expect(getPaginationRange(6, 20, 2)).toEqual([1, "ellipsis-start", 4, 5, 6, 7, 8, "ellipsis-end", 20]);
  });

  it("names every control and marks the current page", async () => {
    const onPageChange = vi.fn();
    const { container } = render(<Pagination defaultPage={3} pageCount={10} onPageChange={onPageChange} />);
    const nav = screen.getByRole("navigation", { name: "Pagination" });
    const current = within(nav).getByRole("button", { name: "Page 3" });
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("button", { name: "Page 1" }).hasAttribute("aria-current")).toBe(false);
    expect(within(nav).getByText("Page 3 of 10")).toBeTruthy();
    fireEvent.click(within(nav).getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenLastCalledWith(4);
    expect(within(nav).getByRole("button", { name: "Page 4" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(nav).getByRole("button", { name: "Page 10" }));
    expect(onPageChange).toHaveBeenLastCalledWith(10);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("keeps disabled ends focusable and inert, and adds first/last buttons", () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageCount={4} showEdges onPageChange={onPageChange} />);
    const previous = screen.getByRole("button", { name: "Previous page" });
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect((previous as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(previous);
    fireEvent.click(screen.getByRole("button", { name: "First page" }));
    expect(onPageChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Last page" }));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it("renders links when given getHref", async () => {
    const { container } = render(<Pagination defaultPage={2} pageCount={3} getHref={(page) => `?page=${page}`} label="Search results pages" />);
    expect(screen.getByRole("navigation", { name: "Search results pages" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Page 3" }).getAttribute("href")).toBe("?page=3");
    expect(screen.getByRole("link", { name: "Page 2" }).getAttribute("aria-current")).toBe("page");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("NavigationItem", () => {
  it("is a link marked aria-current when selected, with a counted badge in its name", async () => {
    const { container } = render(
      <nav aria-label="Mail">
        <NavigationItem href="#inbox" label="Inbox" count={12} countLabel="unread" selected />
        <NavigationItem href="#sent" label="Sent" iconStart="object.mail" />
      </nav>,
    );
    const inbox = screen.getByRole("link", { name: "Inbox 12 unread" });
    expect(inbox.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Sent" }).hasAttribute("aria-current")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("keeps the label for assistive technology when collapsed, and indents nested items", () => {
    render(<NavigationItem href="#reports" label="Reports" iconStart="object.chart" collapsed depth={1} />);
    const link = screen.getByRole("link", { name: "Reports" });
    expect(link.getAttribute("title")).toBe("Reports");
    expect(link.querySelector(".uxms-visually-hidden")?.textContent).toBe("Reports");
    expect(link.getAttribute("data-depth")).toBe("1");
    expect(link.style.getPropertyValue("--_depth")).toBe("1");
  });

  it("renders a disabled link without href and a button without href", () => {
    const onClick = vi.fn();
    render(
      <>
        <NavigationItem href="#billing" label="Billing" disabled />
        <NavigationItem label="Show more" onClick={onClick} />
      </>,
    );
    const billing = screen.getByRole("link", { name: "Billing" });
    expect(billing.hasAttribute("href")).toBe(false);
    expect(billing.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("ProgressStepper", () => {
  it("exposes completed, current and upcoming steps", async () => {
    const { container } = render(<ProgressStepper current={3} />);
    const list = screen.getByRole("list", { name: "Checkout progress" });
    const steps = within(list).getAllByRole("listitem");
    expect(steps.map((step) => step.getAttribute("data-state"))).toEqual(["complete", "complete", "current", "upcoming"]);
    expect(steps[2]!.getAttribute("aria-current")).toBe("step");
    expect(steps.filter((step) => step.hasAttribute("aria-current"))).toHaveLength(1);
    expect(steps[0]!.textContent).toContain("Cart, completed");
    expect(steps[2]!.textContent).toContain("Payment, current step");
    expect(steps[3]!.textContent).toContain("Review, not started");
    expect(steps[0]!.querySelector(".uxms-progress-stepper__indicator")?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses the schema step and axis when no current prop is given", () => {
    const { container } = render(<ProgressStepper currentStep={1} axis="vertical" />);
    expect(container.querySelector(".uxms-progress-stepper")?.getAttribute("data-axis")).toBe("vertical");
    expect(screen.getAllByRole("listitem")[0]!.getAttribute("aria-current")).toBe("step");
  });
});

describe("Tooltip", () => {
  it("describes a specimen with separate live plain-text properties without changing its name", () => {
    const { rerender } = render(<Tooltip label="Default spring" description={"Damping: 0.8\nStiffness: 380"}>
      <button type="button">Default spring</button>
    </Tooltip>);
    const trigger = screen.getByRole("button", { name: "Default spring" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(trigger);
    expect(computeAccessibleDescription(trigger)).toBe("Default spring Damping: 0.8\nStiffness: 380");
    rerender(<Tooltip label="Default spring" description={"Damping: 0.6\nStiffness: 380"}>
      <button type="button">Default spring</button>
    </Tooltip>);
    expect(screen.getByRole("tooltip").textContent).toContain("Damping: 0.6");
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("describes its trigger and shows on focus, hides on Escape and blur", async () => {
    const { container } = render(
      <Tooltip label="Copy a link to this page">
        <button type="button">Share</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Share" });
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(tooltip.hidden).toBe(true);
    expect(computeAccessibleDescription(trigger)).toBe("Copy a link to this page");
    fireEvent.focus(trigger);
    expect(screen.getByRole("tooltip").textContent).toBe("Copy a link to this page");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(tooltip.hidden).toBe(true);
    fireEvent.focus(trigger);
    expect(tooltip.hidden).toBe(false);
    fireEvent.blur(trigger);
    expect(tooltip.hidden).toBe(true);
  });

  it("defaults to the Default density and keeps Compact as the original tight padding", () => {
    const { rerender } = render(<Tooltip label="Copy link" defaultOpen><button type="button">Share</button></Tooltip>);
    expect(screen.getByRole("tooltip").dataset["density"]).toBe("default");
    rerender(<Tooltip label="Copy link" tooltipDensity="compact" defaultOpen><button type="button">Share</button></Tooltip>);
    expect(screen.getByRole("tooltip").dataset["density"]).toBe("compact");
    rerender(<Tooltip label="Copy link" tooltipDensity="relaxed" defaultOpen><button type="button">Share</button></Tooltip>);
    expect(screen.getByRole("tooltip").dataset["density"]).toBe("relaxed");
    const css = readFileSync(resolve("packages/components-react/src/styles/primitives-navigation.css"), "utf8");
    expect(css).toMatch(/\[data-density="default"\][^}]*padding-block: var\(--uxms-component-tooltip-padding-y-default\)/);
    expect(css).toMatch(/\[data-density="relaxed"\][^}]*padding-inline: var\(--uxms-component-tooltip-padding-x-relaxed\)/);
  });

  it("shrinks a wrapped bubble to its widest line", () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, width, top: 0, bottom: 16, height: 16, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    const lines = vi.fn(() => [rect(0, 218), rect(0, 130)] as unknown as DOMRectList);
    const original = (Range.prototype as { getClientRects?: () => DOMRectList }).getClientRects;
    (Range.prototype as { getClientRects?: () => DOMRectList }).getClientRects = lines;
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("uxms-tooltip__text")) return rect(0, 278);
      if (this.getAttribute("role") === "tooltip") return rect(0, 320);
      return rect(0, 0);
    });
    try {
      render(<Tooltip label="Enter an email address in the format name@example.com." status="error" defaultOpen><button type="button">Email</button></Tooltip>);
      expect(screen.getByRole("tooltip").style.inlineSize).toBe("260px");
    } finally {
      box.mockRestore();
      (Range.prototype as { getClientRects?: () => DOMRectList }).getClientRects = original;
    }
  });

  it("shows on hover after a delay and stays open while the pointer moves onto it", () => {
    vi.useFakeTimers();
    const { container } = render(
      <Tooltip label="Bold (Ctrl+B)" delay={300} hideDelay={100}>
        <button type="button" aria-describedby="existing">
          B
        </button>
      </Tooltip>,
    );
    const root = container.querySelector(".uxms-tooltip")!;
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(screen.getByRole("button").getAttribute("aria-describedby")).toBe(`existing ${tooltip.id}`);
    fireEvent.mouseEnter(root);
    act(() => vi.advanceTimersByTime(200));
    expect(tooltip.hidden).toBe(true);
    act(() => vi.advanceTimersByTime(150));
    expect(tooltip.hidden).toBe(false);
    fireEvent.mouseLeave(root);
    act(() => vi.advanceTimersByTime(50));
    fireEvent.mouseEnter(tooltip);
    act(() => vi.advanceTimersByTime(500));
    expect(tooltip.hidden).toBe(false);
    // Escape dismisses a hover tooltip even when focus is elsewhere.
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(tooltip.hidden).toBe(true);
    fireEvent.mouseLeave(root);
    act(() => vi.advanceTimersByTime(200));
    expect(tooltip.hidden).toBe(true);
  });

  it("can start open and gives non-element content a focusable wrapper", () => {
    render(<Tooltip label="Ships in 2 days" open placement="bottom">Express</Tooltip>);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.getAttribute("data-side")).toBe("bottom");
    const wrapper = screen.getByText("Express");
    expect(wrapper.tabIndex).toBe(0);
    expect(computeAccessibleDescription(wrapper)).toBe("Ships in 2 days");
  });

  it("flips and shifts against the viewport, keeps its pointer anchored and repositions on scroll", () => {
    const rect = (x: number, y: number, width: number, height: number) => ({ x, y, left: x, top: y, right: x + width, bottom: y + height, width, height, toJSON: () => ({}) });
    let anchor = rect(2, 2, 24, 24);
    const bounds = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("uxms-tooltip__bubble") ? rect(0, 0, 200, 40) : anchor;
    });
    try {
      render(<Tooltip label="A description" open><button>Info</button></Tooltip>);
      const bubble = screen.getByRole("tooltip");
      expect(bubble.getAttribute("popover")).toBe("manual");
      expect(bubble.getAttribute("data-side")).toBe("bottom");
      expect(bubble.style.left).toBe("8px");
      expect(bubble.style.top).toBe("34px");
      expect(bubble.style.getPropertyValue("--_arrow")).toBe("10px");
      anchor = rect(400, window.innerHeight - 26, 24, 24);
      fireEvent.scroll(window);
      expect(bubble.getAttribute("data-side")).toBe("top");
      expect(bubble.style.left).toBe("312px");
      expect(bubble.style.getPropertyValue("--_arrow")).toBe("100px");
    } finally {
      bounds.mockRestore();
    }
  });
});

describe("Popover", () => {
  it("toggles a non-modal dialog, moves focus in and returns it on Escape", async () => {
    const { container } = render(
      <Popover label="Shipping" title="Shipping options">
        <p>Choose a delivery speed.</p>
        <button type="button">Express</button>
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Shipping" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Shipping options" });
    expect(dialog.getAttribute("aria-modal")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Express" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("focuses the panel when it has no focusable content, closes from the close button and outside presses", () => {
    render(
      <>
        <Popover label="Details" title="Order details" />
        <button type="button">Elsewhere</button>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Details" });
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Elsewhere" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("starts open without stealing focus and supports controlled use", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Popover label="Info" title="About" defaultOpen />);
    expect(screen.getByRole("dialog", { name: "About" })).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
    rerender(<Popover label="Info" title="About" open={false} onOpenChange={onOpenChange} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Info" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const MENU_ITEMS: MenuItem[] = [
  { id: "cut", label: "Cut", shortcut: "⌘X", keyshortcuts: "Meta+X" },
  { id: "copy", label: "Copy" },
  { id: "paste", label: "Paste", disabled: true },
  { type: "separator" },
  {
    type: "group",
    label: "View",
    items: [
      { type: "checkbox", id: "ruler", label: "Show ruler", checked: true },
      { type: "radio", id: "fit", label: "Fit width", checked: true },
      { type: "radio", id: "actual", label: "Actual size" },
    ],
  },
  { id: "delete", label: "Delete", danger: true },
];

describe("Popup dark scope", () => {
  const darkStyles = () => document.head.querySelectorAll('style[data-uxms-scope^="uxms-dark-"]');
  it("renders menus and open popovers in a shared dark-mode scope on light pages", () => {
    const { rerender, unmount } = render(
      <StudioProvider mode="light">
        <Menu label="One" items={MENU_ITEMS} />
        <Menu label="Two" items={MENU_ITEMS} />
        <Popover label="Details" title="About" defaultOpen>Body</Popover>
      </StudioProvider>,
    );
    const scopes = [screen.getByRole("menu", { name: "One" }), screen.getByRole("menu", { name: "Two" }), screen.getByRole("dialog")].map((el) => el.closest<HTMLElement>(".uxms-dark-surface"));
    expect(scopes.every((scope) => scope?.dataset["uxmsMode"] === "dark")).toBe(true);
    expect(new Set(scopes.map((scope) => scope?.dataset["uxmsScope"])).size).toBe(1);
    expect(darkStyles()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Details" }).closest(".uxms-dark-surface")).toBeNull();
    rerender(<StudioProvider mode="dark"><Menu label="One" items={MENU_ITEMS} /></StudioProvider>);
    expect(screen.getByRole("menu").closest(".uxms-dark-surface")).toBeNull();
    expect(darkStyles()).toHaveLength(0);
    unmount();
  });
});

describe("Menu", () => {
  it("is a named menu with item roles, a roving tab stop and arrow, Home/End and typeahead navigation", async () => {
    const { container } = render(<Menu label="Edit" items={MENU_ITEMS} />);
    const menu = screen.getByRole("menu", { name: "Edit" });
    const items = Array.from(menu.querySelectorAll<HTMLElement>('[role^="menuitem"]'));
    expect(items.map((item) => item.getAttribute("role"))).toEqual(["menuitem", "menuitem", "menuitem", "menuitemcheckbox", "menuitemradio", "menuitemradio", "menuitem"]);
    expect(items.map((item) => item.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1]);
    expect(within(menu).getByRole("separator")).toBeTruthy();
    expect(within(menu).getByRole("group", { name: "View" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Cut" }).getAttribute("aria-keyshortcuts")).toBe("Meta+X");
    const cut = items[0]!;
    cut.focus();
    fireEvent.keyDown(cut, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toBe("Copy");
    // Disabled items are skipped by default.
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toBe("Show ruler");
    expect((document.activeElement as HTMLElement).tabIndex).toBe(0);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(document.activeElement?.textContent).toBe("Delete");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toBe("Cut⌘X");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(document.activeElement?.textContent).toBe("Delete");
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement?.textContent).toContain("Cut");
    fireEvent.keyDown(document.activeElement!, { key: "a" });
    expect(document.activeElement?.textContent).toBe("Actual size");
    fireEvent.keyDown(document.activeElement!, { key: "c" });
    expect(document.activeElement?.textContent).toContain("Cut");
    fireEvent.keyDown(document.activeElement!, { key: "c" });
    expect(document.activeElement?.textContent).toBe("Copy");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("activates with Enter, Space and click, never for disabled items, and manages checked state", () => {
    const onAction = vi.fn();
    const onCheckedChange = vi.fn();
    render(<Menu label="Edit" items={MENU_ITEMS} onAction={onAction} onCheckedChange={onCheckedChange} />);
    const copy = screen.getByRole("menuitem", { name: "Copy" });
    fireEvent.keyDown(copy, { key: "Enter" });
    fireEvent.keyDown(copy, { key: " " });
    fireEvent.click(screen.getByRole("menuitem", { name: "Paste" }));
    expect(onAction.mock.calls.map(([id]) => id)).toEqual(["copy", "copy"]);
    const ruler = screen.getByRole("menuitemcheckbox", { name: "Show ruler" });
    expect(ruler.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(ruler);
    expect(ruler.getAttribute("aria-checked")).toBe("false");
    expect(onCheckedChange).toHaveBeenLastCalledWith("ruler", false, { ruler: false, fit: true, actual: false });
    const actual = screen.getByRole("menuitemradio", { name: "Actual size" });
    fireEvent.click(actual);
    expect(actual.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitemradio", { name: "Fit width" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("menuitem", { name: "Paste" }).getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps disabled items focusable when disabledFocusable is set", () => {
    render(<Menu label="Edit" items={MENU_ITEMS} disabledFocusable />);
    const copy = screen.getByRole("menuitem", { name: "Copy" });
    copy.focus();
    fireEvent.keyDown(copy, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Paste" }));
  });
});

describe("DropdownMenu", () => {
  it("opens from the keyboard on the first or last item and returns focus on Escape", async () => {
    const { container } = render(<DropdownMenu label="More actions" items={MENU_ITEMS} />);
    const trigger = screen.getByRole("button", { name: "More actions" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const menu = screen.getByRole("menu", { name: "More actions" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(menu.id);
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Cut" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("opens on click (Enter/Space) focusing the first item, closes on selection and outside presses", () => {
    const onAction = vi.fn();
    render(
      <>
        <DropdownMenu label="Options" items={MENU_ITEMS} onAction={onAction} />
        <p>Outside</p>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Options" });
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Cut" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(onAction).toHaveBeenCalledWith("copy", expect.objectContaining({ id: "copy" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("keeps checkbox state across openings and lets Space toggle without closing", () => {
    render(<DropdownMenu label="View" items={MENU_ITEMS} />);
    const trigger = screen.getByRole("button", { name: "View" });
    fireEvent.click(trigger);
    const ruler = screen.getByRole("menuitemcheckbox", { name: "Show ruler" });
    fireEvent.keyDown(ruler, { key: " " });
    expect(screen.getByRole("menuitemcheckbox", { name: "Show ruler" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.keyDown(ruler, { key: "Escape" });
    fireEvent.click(trigger);
    expect(screen.getByRole("menuitemcheckbox", { name: "Show ruler" }).getAttribute("aria-checked")).toBe("false");
  });

  it("can start open without moving focus, aligned to the end", () => {
    const { container } = render(<DropdownMenu label="Sort" open menuAlign="end" />);
    expect(screen.getByRole("menu", { name: "Sort" })).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
    expect(container.querySelector(".uxms-dropdown-menu")?.getAttribute("data-align")).toBe("end");
  });
});

describe("ContextMenu", () => {
  it("is a labelled, focusable region with instructions that opens at the pointer", async () => {
    const onAction = vi.fn();
    const { container } = render(
      <ContextMenu label="Project files" onAction={onAction}>
        <ul>
          <li>Brief.pdf</li>
        </ul>
      </ContextMenu>,
    );
    const region = screen.getByRole("group", { name: "Project files" });
    expect(region.tabIndex).toBe(0);
    expect(computeAccessibleDescription(region)).toContain("Shift+F10");
    fireEvent.contextMenu(region, { clientX: 40, clientY: 30 });
    const menu = screen.getByRole("menu", { name: "Project files actions" });
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Open" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement!, { key: "Enter" });
    expect(onAction).toHaveBeenCalledWith("rename", expect.objectContaining({ id: "rename" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(region);
  });

  it("opens with Shift+F10 and the Menu key and restores focus on Escape", () => {
    render(
      <ContextMenu label="Photos">
        <button type="button">Beach.jpg</button>
      </ContextMenu>,
    );
    const file = screen.getByRole("button", { name: "Beach.jpg" });
    file.focus();
    fireEvent.keyDown(file, { key: "F10", shiftKey: true });
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(document.activeElement?.getAttribute("role")).toBe("menuitem");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(file);
    fireEvent.keyDown(file, { key: "ContextMenu" });
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("Accordion", () => {
  it("uses headings with buttons that control labelled regions", async () => {
    const { container } = render(<Accordion headingLevel="h2" />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(3);
    const first = buttons[0]!;
    expect(first.getAttribute("aria-expanded")).toBe("false");
    const panel = document.getElementById(first.getAttribute("aria-controls")!)!;
    expect(panel.hidden).toBe(true);
    fireEvent.click(first);
    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(panel.hidden).toBe(false);
    expect(screen.getByRole("region", { name: "How long does delivery take?" })).toBe(panel);
    fireEvent.click(buttons[1]!);
    expect(first.getAttribute("aria-expanded")).toBe("false");
    expect(buttons[1]!.getAttribute("aria-expanded")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("allows several open panels with multiple, and starts with the first open", () => {
    const onValueChange = vi.fn();
    render(<Accordion multiple initiallyOpen onValueChange={onValueChange} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons[0]!.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(buttons[2]!);
    expect(onValueChange).toHaveBeenLastCalledWith(["delivery", "international"]);
    expect(buttons[0]!.getAttribute("aria-expanded")).toBe("true");
    expect(buttons[2]!.getAttribute("aria-expanded")).toBe("true");
  });

  it("moves between headers with Arrow keys, Home and End", () => {
    render(<Accordion />);
    const buttons = screen.getAllByRole("button");
    buttons[0]!.focus();
    fireEvent.keyDown(buttons[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[1]);
    fireEvent.keyDown(buttons[1]!, { key: "End" });
    expect(document.activeElement).toBe(buttons[2]);
    fireEvent.keyDown(buttons[2]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[0]);
    fireEvent.keyDown(buttons[0]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(buttons[2]);
    fireEvent.keyDown(buttons[2]!, { key: "Home" });
    expect(document.activeElement).toBe(buttons[0]);
  });
});

describe("Accordion foundations", () => {
  it("defaults to dividers without an outer border and allows either independently", () => {
    const { container, rerender } = render(<Accordion />);
    const root = container.querySelector(".uxms-accordion")!;
    expect(root.getAttribute("data-bordered")).toBe("false");
    expect(root.getAttribute("data-divided")).toBe("true");
    rerender(<Accordion bordered divided={false} />);
    expect(root.getAttribute("data-bordered")).toBe("true");
    expect(root.getAttribute("data-divided")).toBe("false");
    fireEvent.click(screen.getAllByRole("button")[0]!);
    expect(screen.getAllByRole("button")[0]!.getAttribute("aria-expanded")).toBe("true");
  });
  it("sets the size and places the chosen indicator at the start", () => {
    const { container } = render(<Accordion size="lg" indicatorIcon="lucide:plus" indicatorPosition="start" />);
    const root = container.querySelector(".uxms-accordion")!;
    expect(root.getAttribute("data-size")).toBe("lg");
    expect(root.getAttribute("data-indicator")).toBe("start");
    const icons = container.querySelectorAll(".uxms-accordion__chevron");
    expect(icons).toHaveLength(3);
    expect(icons[0]!.getAttribute("data-icon-glyph")).toBe("plus");
    expect(icons[0]!.getAttribute("aria-hidden")).toBe("true");
  });

  it("defaults to Medium with a trailing chevron", () => {
    const { container } = render(<Accordion />);
    const root = container.querySelector(".uxms-accordion")!;
    expect(root.getAttribute("data-size")).toBe("md");
    expect(root.getAttribute("data-indicator")).toBe("end");
    expect(container.querySelector(".uxms-accordion__chevron")!.getAttribute("data-icon-glyph")).toBe("chevron-down");
  });

  it("binds every dimension and type token to a foundation, never a raw space step", () => {
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    const paths = [...resolved.tokens.keys()].filter((path) => path.startsWith("component.accordion."));
    expect(paths).toEqual(expect.arrayContaining(["header-min-height", "header-padding-x", "header-padding-y", "panel-padding-x", "panel-padding-end", "font-size", "content-font-size", "icon-size"]
      .flatMap((token) => ["sm", "md", "lg"].map((size) => `component.accordion.${token}.${size}`))));
    for (const path of paths) {
      if (["component.accordion.bg", "component.accordion.header-bg"].includes(path)) {
        expect(resolved.tokens.get(path)!.raw).toBe("#00000000");
        continue;
      }
      expect(resolved.tokens.get(path)!.raw, path).toMatch(/^\{(semantic\.|size\.icon\.)/);
    }
    expect(resolved.tokens.get("component.accordion.header-min-height.lg")!.value).toEqual({ value: 48, unit: "px" });
    expect(resolved.tokens.get("component.accordion.icon-size.sm")!.value).toEqual({ value: 16, unit: "px" });
  });
});

describe("Disclosure", () => {
  it("toggles one region with aria-expanded and aria-controls", async () => {
    const onExpandedChange = vi.fn();
    const { container } = render(
      <Disclosure label="Show shipping details" onExpandedChange={onExpandedChange}>
        <p>Ships from Dubai.</p>
      </Disclosure>,
    );
    const button = screen.getByRole("button", { name: "Show shipping details" });
    const content = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(content.hidden).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(content.hidden).toBe(false);
    expect(onExpandedChange).toHaveBeenCalledWith(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("honours initiallyOpen and controlled use", () => {
    const { rerender } = render(<Disclosure initiallyOpen label="Details" />);
    expect(screen.getByRole("button", { name: "Details" }).getAttribute("aria-expanded")).toBe("true");
    rerender(<Disclosure label="Details" expanded={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("button", { name: "Details" }).getAttribute("aria-expanded")).toBe("false");
  });
});

describe("Toast", () => {
  it("is a status (or alert for errors) with a hidden status prefix, an action and a dismiss button", async () => {
    const onAction = vi.fn();
    const { container, rerender } = render(<Toast title="Draft saved" description="Stored on this device." />);
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Information: Draft saved");
    expect(await axeViolations(container)).toEqual([]);
    rerender(<Toast toastStatus="error" title="Upload failed" actionLabel="Retry" onAction={onAction} />);
    expect(screen.getByRole("alert").getAttribute("data-status")).toBe("error");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onAction).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

function ToastDemo() {
  const { toast, dismissAll } = useToast();
  return (
    <>
      <button type="button" onClick={() => toast({ title: "Profile updated", toastStatus: "success", duration: 3000 })}>
        Save
      </button>
      <button type="button" onClick={() => toast({ title: "Payment declined", description: "Check the card number.", toastStatus: "error", actionLabel: "Retry", duration: 1000 })}>
        Pay
      </button>
      <button type="button" onClick={dismissAll}>
        Clear
      </button>
    </>
  );
}

describe("Toaster and useToast", () => {
  it("announces new toasts in a named region, politely or assertively for errors", async () => {
    const { container } = render(
      <ToastProvider>
        <ToastDemo />
      </ToastProvider>,
    );
    const region = screen.getByRole("region", { name: "Notifications" });
    const polite = region.querySelector('[aria-live="polite"]')!;
    const assertive = region.querySelector('[aria-live="assertive"]')!;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(within(region).getByText("Profile updated")).toBeTruthy();
    expect(polite.textContent).toBe("Success: Profile updated");
    fireEvent.click(screen.getByRole("button", { name: "Pay" }));
    expect(assertive.textContent).toBe("Error: Payment declined. Check the card number.");
    expect(within(region).getAllByRole("listitem")).toHaveLength(2);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("auto-dismisses after the duration, pauses on hover and never dismisses toasts with actions", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastDemo />
      </ToastProvider>,
    );
    const region = screen.getByRole("region", { name: "Notifications" });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Pay" }));
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.mouseEnter(region);
    act(() => vi.advanceTimersByTime(5000));
    expect(within(region).queryByText("Profile updated")).not.toBeNull();
    fireEvent.mouseLeave(region);
    act(() => vi.advanceTimersByTime(1100));
    expect(within(region).queryByText("Profile updated")).toBeNull();
    act(() => vi.advanceTimersByTime(60000));
    expect(within(region).getByText("Payment declined")).toBeTruthy();
  });

  it("moves focus to the next toast, then back, when dismissing from the keyboard", () => {
    function Controlled() {
      const [toasts, setToasts] = useState([
        { id: "a", title: "First" },
        { id: "b", title: "Second" },
      ]);
      return (
        <>
          <button type="button">Before</button>
          <Toaster toasts={toasts} duration={0} onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))} />
        </>
      );
    }
    render(<Controlled />);
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();
    const [first] = screen.getAllByRole("button", { name: "Dismiss notification" });
    fireEvent.focus(first!, { relatedTarget: before });
    first!.focus();
    fireEvent.click(first!);
    const remaining = screen.getByRole("button", { name: "Dismiss notification" });
    expect(document.activeElement).toBe(remaining);
    fireEvent.click(remaining);
    expect(document.activeElement).toBe(before);
  });

  it("throws a helpful error outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<ToastDemo />)).toThrow(/ToastProvider/);
    spy.mockRestore();
  });
});

describe("SortControl", () => {
  it("is a labelled group with a native select and an announced direction toggle", async () => {
    const onChange = vi.fn();
    const { container } = render(<SortControl onChange={onChange} />);
    const group = screen.getByRole("group", { name: "Sort by" });
    const select = within(group).getByRole("combobox", { name: "Sort by" }) as HTMLSelectElement;
    expect(select.tagName).toBe("SELECT");
    const direction = within(group).getByRole("button", { name: "Sort direction: Ascending" });
    expect(computeAccessibleName(direction)).toBe("Sort direction: Ascending");
    fireEvent.click(direction);
    expect(onChange).toHaveBeenLastCalledWith({ field: "updated", direction: "descending" });
    expect(within(group).getByRole("button", { name: "Sort direction: Descending" })).toBe(direction);
    expect(screen.getByRole("status").textContent).toBe("Sorted by Last updated, descending");
    fireEvent.change(select, { target: { value: "name" } });
    expect(onChange).toHaveBeenLastCalledWith({ field: "name", direction: "descending" });
    expect(screen.getByRole("status").textContent).toBe("Sorted by Name, descending");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("starts from the schema direction, supports controlled values and disabled", () => {
    const { rerender } = render(<SortControl sortDirection="descending" />);
    expect(screen.getByRole("button", { name: "Sort direction: Descending" })).toBeTruthy();
    rerender(<SortControl value={{ field: "size", direction: "ascending" }} disabled />);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("size");
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
  });
});
