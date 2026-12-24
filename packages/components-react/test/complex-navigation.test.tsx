// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { COMPLEX_NAVIGATION, checkRules } from "@uxms/component-registry";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import {
  ActionPanel,
  COMPLEX_NAVIGATION_RENDERERS,
  CommandPalette,
  ConfirmDialog,
  DEFAULT_COMMANDS,
  Drawer,
  EdenMainNavigation,
  Footer,
  Logo,
  MainNavigation,
  PageHeader,
  SideNavigation,
  StudioProvider,
  Tabs,
  Toolbar,
  TopBar,
  filterCommands,
  logoSvgMarkup,
} from "@uxms/components-react";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const ctx = createDefaultStudioContext();

/** Makes ResizeObserver available and reports `width` for elements matching `selector`. */
function fakeLayout(widthOf: (el: HTMLElement) => number) {
  class FakeResizeObserver {
    constructor(_callback: ResizeObserverCallback) {}
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const width = this instanceof HTMLElement ? widthOf(this) : 0;
    return { width, height: width ? 32 : 0, top: 0, left: 0, right: width, bottom: width ? 32 : 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

describe("complex-navigation registry", () => {
  it("renders the reusable Eden navigation with supplied assets, destinations and utility content", () => {
    fakeLayout(() => 1200);
    const { container } = render(
      <>
        <EdenMainNavigation
          logoSrc="/logo.svg"
          logoMarkSrc="/mark.svg"
          homeHref="/"
          loginHref="/login"
          registerHref="/register"
          items={[{ id: "explore", label: "Explore", href: "/explore" }]}
          languageContent={<span>Available languages</span>}
          searchContent={<span>Search integration</span>}
        />
        <EdenMainNavigation logoSrc="/logo.svg" logoMarkSrc="/mark.svg" />
      </>,
    );
    const [header] = screen.getAllByRole("banner");
    expect(within(header).getByRole("link", { name: "Eden Mountain home" }).getAttribute("href")).toBe("/");
    fireEvent.click(within(header).getByRole("button", { name: "Menu" }));
    expect(within(header).getByRole("link", { name: "Explore" }).getAttribute("href")).toBe("/explore");
    expect(within(header).getByRole("link", { name: "Login" }).getAttribute("href")).toBe("/login");
    expect(within(header).getByRole("link", { name: "Register" }).getAttribute("href")).toBe("/register");
    expect(within(header).getByText("Available languages")).toBeDefined();
    expect(within(header).getByText("Search integration")).toBeDefined();
    expect(header.querySelector(".eden-home-nav__logo")?.getAttribute("src")).toBe("/logo.svg");
    const groups = [...container.querySelectorAll("details")].map(detail => detail.getAttribute("name"));
    expect(groups[0]).toBe(groups[1]);
    expect(groups[2]).toBe(groups[3]);
    expect(groups[0]).not.toBe(groups[2]);
  });

  it("uses sticky navigation by default and supports logo sizes, density and transparent content", () => {
    const { container, rerender } = render(<MainNavigation logoSize="lg" navigationDensity="relaxed" transparent />);
    const header = screen.getByRole("banner");
    expect(header.hasAttribute("data-sticky")).toBe(true);
    expect(header.getAttribute("data-density")).toBe("relaxed");
    expect(header.hasAttribute("data-transparent")).toBe(true);
    expect(container.querySelector(".uxms-main-navigation__logo")?.getAttribute("style")).toContain("--uxms-semantic-logo-size-lg");
    expect(container.querySelector(".uxms-main-navigation__logo")?.getAttribute("data-tone")).toBe("mono");
    rerender(<MainNavigation logoSize="sm" sticky={false} />);
    expect(screen.getByRole("banner").hasAttribute("data-sticky")).toBe(false);
    expect(container.querySelector(".uxms-main-navigation__logo")?.getAttribute("style")).toContain("--uxms-semantic-logo-size-sm");
  });

  it("hides only after 400px downward, reveals on any upward scroll, and protects open menus and focus", () => {
    const { rerender } = render(<div data-testid="scroller" style={{ overflowY: "auto" }}><MainNavigation hideOnScroll /></div>);
    const scroller = screen.getByTestId("scroller");
    const header = screen.getByRole("banner");
    const scroll = (top: number) => fireEvent.scroll(scroller, { target: { scrollTop: top } });
    scroll(400);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    scroll(401);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(true);
    scroll(400);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    scroll(600);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(true);
    fireEvent.focusIn(screen.getByRole("button", { name: "Products" }));
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Products" }));
    scroll(700);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    rerender(<div data-testid="scroller" style={{ overflowY: "auto" }}><MainNavigation hideOnScroll sticky={false} /></div>);
    scroll(900);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
  });

  it("tracks window scrolling and stops hiding when Hide on scroll is disabled", () => {
    vi.stubGlobal("scrollY", 0);
    const { rerender } = render(<MainNavigation hideOnScroll />);
    const header = screen.getByRole("banner");
    const scroll = (top: number) => {
      vi.stubGlobal("scrollY", top);
      fireEvent.scroll(window);
    };
    scroll(400);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    scroll(401);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(true);
    scroll(700);
    scroll(699);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
    scroll(800);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(true);
    rerender(<MainNavigation hideOnScroll={false} />);
    scroll(900);
    expect(header.hasAttribute("data-scroll-hidden")).toBe(false);
  });

  it("registers ten complex components with renderers and the new properties", () => {
    expect(COMPLEX_NAVIGATION.map((d) => d.id)).toEqual(["side-navigation", "top-bar", "main-navigation", "footer", "page-header", "toolbar", "drawer", "command-palette", "action-panel", "confirm-dialog"]);
    for (const d of COMPLEX_NAVIGATION) {
      expect(d.level, d.id).toBe("complex");
      expect(["navigation", "overlays"], d.id).toContain(d.family);
      expect(COMPLEX_NAVIGATION_RENDERERS[d.id], d.id).toBeTypeOf("function");
    }
    for (const id of ["showSearch", "side", "hotkey", "triggerLabel", "confirmLabel", "confirmText", "statusLabel", "footerAppearance", "showNewsletter", "tagline"]) expect(ctx.properties.get(id), id).toBeDefined();
    expect(ctx.components.require("drawer").family).toBe("overlays");
  });

  it("renders every component with only its registry defaults", async () => {
    for (const d of COMPLEX_NAVIGATION) {
      const Comp = COMPLEX_NAVIGATION_RENDERERS[d.id]!;
      const { container, unmount } = render(<Comp {...ctx.components.defaults(d.id)} />);
      expect(container.firstElementChild, d.id).not.toBeNull();
      expect(await axeViolations(container), d.id).toEqual([]);
      unmount();
    }
  });

  it("enforces names, titles and destructive consequences", () => {
    const rules = (component: string, values: Record<string, unknown>) => checkRules(ctx.components.require(component), { ...ctx.components.defaults(component), ...values } as never).map((v) => v.rule);
    for (const d of COMPLEX_NAVIGATION) expect(rules(d.id, {}), d.id).toEqual([]);
    for (const id of ["side-navigation", "top-bar", "main-navigation", "toolbar", "command-palette"]) expect(rules(id, { label: "" }), id).toContain("label-required");
    for (const id of ["page-header", "drawer", "action-panel", "confirm-dialog"]) expect(rules(id, { title: "" }), id).toContain("title-required");
    expect(rules("confirm-dialog", { description: "" })).toContain("danger-needs-consequence");
    expect(rules("confirm-dialog", { description: "", tone: "tone.accent" })).not.toContain("danger-needs-consequence");
    expect(rules("drawer", { dismissible: false })).toContain("non-dismissible-drawer");
  });
});

describe("SideNavigation", () => {
  it("is a labelled nav with the current page and disclosure groups", async () => {
    const { container } = render(<SideNavigation />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Inbox 12 unread" })).toBeTruthy();
    const group = within(nav).getByRole("button", { name: "Projects" });
    expect(group.getAttribute("aria-expanded")).toBe("false");
    const list = document.getElementById(group.getAttribute("aria-controls")!)!;
    expect(list.hidden).toBe(true);
    fireEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("true");
    expect(list.hidden).toBe(false);
    expect(within(list).getAllByRole("link")).toHaveLength(3);
    expect(within(nav).getByRole("list", { name: "Insights" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("expands the group that holds the current page and reports navigation", () => {
    const onNavigate = vi.fn();
    render(<SideNavigation defaultCurrentId="mobile" onNavigate={onNavigate} />);
    expect(screen.getByRole("button", { name: "Projects" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "Mobile app 3 open tasks" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("link", { name: "Reports" }));
    expect(onNavigate).toHaveBeenCalledWith("reports", expect.objectContaining({ id: "reports" }), expect.anything());
    expect(screen.getByRole("link", { name: "Reports" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Mobile app 3 open tasks" }).hasAttribute("aria-current")).toBe(false);
  });

  it("collapses to an icon rail with tooltips and keeps focus on the toggle", async () => {
    const onCollapsedChange = vi.fn();
    const { container } = render(<SideNavigation onCollapsedChange={onCollapsedChange} />);
    const toggle = screen.getByRole("button", { name: "Collapse navigation" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    toggle.focus();
    fireEvent.click(toggle);
    const expand = screen.getByRole("button", { name: "Expand navigation" });
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(expand);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.hasAttribute("data-collapsed")).toBe(true);
    const dashboard = within(nav).getByRole("link", { name: "Dashboard" });
    const tooltip = document.getElementById(dashboard.getAttribute("aria-describedby")!)!;
    expect(tooltip.getAttribute("role")).toBe("tooltip");
    expect(tooltip.textContent).toBe("Dashboard");
    expect(await axeViolations(container)).toEqual([]);
    // A group in the rail opens the full panel on that group.
    const projects = within(nav).getByRole("button", { name: "Projects" });
    fireEvent.click(projects);
    expect(nav.hasAttribute("data-collapsed")).toBe(false);
    expect(screen.getByRole("button", { name: "Projects" }).getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Projects" }));
  });
});

describe("TopBar", () => {
  it("renders a banner with primary links, search, notifications and an account menu", async () => {
    const { container } = render(<TopBar showSearch count={3} />);
    const banner = screen.getByRole("banner");
    const nav = within(banner).getByRole("navigation", { name: "Primary" });
    expect(within(nav).getByRole("link", { name: "Projects" }).getAttribute("aria-current")).toBe("page");
    expect(within(banner).getByRole("search", { name: "Search" })).toBeTruthy();
    expect(within(banner).getByRole("button", { name: "Notifications, 3 unread" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens the avatar menu from the keyboard and returns focus on Escape", async () => {
    const onUserAction = vi.fn();
    const { container } = render(<TopBar onUserAction={onUserAction} />);
    const trigger = screen.getByRole("button", { name: "Account menu, Dana Kim" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const menu = screen.getByRole("menu", { name: "Account menu, Dana Kim" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(menu.id);
    expect(document.activeElement).toBe(within(menu).getByRole("menuitem", { name: "Profile" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onUserAction).toHaveBeenCalledWith("sign-out", expect.objectContaining({ id: "sign-out" }));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("collapses the links behind a Menu disclosure button on narrow widths", async () => {
    fakeLayout((el) => (el.classList.contains("uxms-top-bar") ? 320 : 0));
    const { container } = render(<TopBar />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const panelNav = document.getElementById(button.getAttribute("aria-controls")!)!;
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav).toBe(panelNav);
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
    expect(await axeViolations(container)).toEqual([]);
    within(nav).getByRole("link", { name: "Team" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });
});

describe("MainNavigation", () => {
  it("opens on rollover, tolerates crossing the gap, and retains click and keyboard dismissal", () => {
    vi.useFakeTimers();
    try {
      render(<MainNavigation />);
      const products = screen.getByRole("button", { name: "Products" });
      fireEvent.pointerEnter(products);
      expect(products.getAttribute("aria-expanded")).toBe("true");
      fireEvent.keyDown(document.body, { key: "Escape" });
      expect(products.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(products);
      fireEvent.pointerEnter(products);
      fireEvent.click(products);
      expect(products.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(products);
      expect(products.getAttribute("aria-expanded")).toBe("false");
      const solutions = screen.getByRole("button", { name: "Solutions" });
      fireEvent.pointerEnter(solutions);
      fireEvent.pointerLeave(solutions.closest("li")!);
      act(() => vi.advanceTimersByTime(100));
      expect(solutions.getAttribute("aria-expanded")).toBe("true");
      fireEvent.pointerEnter(screen.getByRole("link", { name: "Enterprise" }));
      act(() => vi.advanceTimersByTime(200));
      expect(solutions.getAttribute("aria-expanded")).toBe("true");
      screen.getByRole("link", { name: "Enterprise" }).focus();
      fireEvent.pointerLeave(solutions.closest("li")!);
      act(() => vi.advanceTimersByTime(200));
      expect(solutions.getAttribute("aria-expanded")).toBe("true");
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      expect(solutions.getAttribute("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(solutions);
      fireEvent.pointerEnter(products);
      fireEvent.pointerLeave(products.closest("li")!);
      act(() => vi.advanceTimersByTime(200));
      expect(products.getAttribute("aria-expanded")).toBe("false");
    } finally {
      vi.useRealTimers();
    }
  });

  it("can remove the section indicator without changing the current page or hover navigation", () => {
    fakeLayout((el) => el.matches(".uxms-main-navigation, .uxms-main-navigation__bar") ? 1200 : el.matches(".uxms-main-navigation__link") ? 100 : 0);
    const { container, rerender } = render(<MainNavigation />);
    expect(container.querySelector<HTMLElement>(".uxms-main-navigation__indicator")?.style.width).toBe("100px");
    rerender(<MainNavigation showSectionIndicator={false} />);
    expect(container.querySelector(".uxms-main-navigation__indicator")).toBeNull();
    expect(screen.getByRole("link", { name: "Pricing" }).getAttribute("aria-current")).toBe("page");
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Products" }));
    expect(screen.getByRole("button", { name: "Products" }).getAttribute("aria-expanded")).toBe("true");
  });

  it("remeasures viewport placement when rollover switches between open dropdowns", () => {
    fakeLayout(() => 1000);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const panel = this instanceof HTMLElement && this.classList.contains("uxms-main-navigation__panel");
      const left = panel ? (this.closest("li")?.getAttribute("data-item-id") === "resources" ? 900 : 100) + (parseFloat(this.style.getPropertyValue("--_shift")) || 0) : 0;
      const width = panel ? 288 : this.matches(".uxms-main-navigation, .uxms-main-navigation__bar") ? 1000 : 0;
      return { x: left, y: 0, left, right: left + width, width, top: 0, bottom: 56, height: 56, toJSON: () => ({}) } as DOMRect;
    });
    const { container } = render(<MainNavigation />);
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Solutions" }));
    expect(container.querySelector<HTMLElement>(".uxms-main-navigation__panel")?.style.getPropertyValue("--_shift")).toBe("0px");
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Resources" }));
    const panel = container.querySelector<HTMLElement>(".uxms-main-navigation__panel")!;
    expect(parseFloat(panel.style.getPropertyValue("--_shift"))).toBeLessThan(0);
    expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth - 8);
  });

  it("keeps transparent submenus in the surrounding appearance mode rather than forcing dark mode", () => {
    render(<StudioProvider mode="light" injectCss={false}><MainNavigation transparent /></StudioProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Solutions" }));
    const submenu = screen.getByRole("link", { name: "Enterprise" }).closest(".uxms-main-navigation__panel")!;
    expect(submenu.closest(".uxms-dark-surface")).toBeNull();
    expect(screen.getByRole("banner").closest(".uxms-dark-surface")).toBeNull();
  });

  it("renders a banner with the logo link, the main landmark, the current page, closed groups and two actions", async () => {
    const { container } = render(<MainNavigation title="Logoipsum" secondaryActionLabel="Sign in" />);
    const banner = screen.getByRole("banner");
    const nav = within(banner).getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Pricing" }).getAttribute("aria-current")).toBe("page");
    const products = within(nav).getByRole("button", { name: "Products" });
    expect(products.getAttribute("aria-expanded")).toBe("false");
    expect(products.hasAttribute("aria-controls")).toBe(false);
    const home = within(banner).getByRole("link", { name: "Logoipsum" });
    expect(home.getAttribute("href")).toBe("#home");
    expect(home.querySelectorAll("svg[aria-hidden='true']")).toHaveLength(2);
    expect(within(banner).getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(within(banner).getByRole("button", { name: "Get started" })).toBeTruthy();
    expect(within(banner).queryByRole("search")).toBeNull();
    expect(within(banner).queryByRole("navigation", { name: "Utility" })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens a mega menu with labelled sections and a featured card, then one dropdown at a time with Escape returning focus", async () => {
    const onNavigate = vi.fn();
    const { container } = render(<MainNavigation onNavigate={onNavigate} />);
    const products = screen.getByRole("button", { name: "Products" });
    fireEvent.click(products);
    expect(products.getAttribute("aria-expanded")).toBe("true");
    const panel = document.getElementById(products.getAttribute("aria-controls")!)!;
    expect(within(panel).getByRole("list", { name: "Platform" })).toBeTruthy();
    expect(within(within(panel).getByRole("list", { name: "Use cases" })).getAllByRole("link")).toHaveLength(3);
    expect(within(panel).getByRole("heading", { name: "Automation 2.0" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Solutions" }));
    expect(products.getAttribute("aria-expanded")).toBe("false");
    const solutions = screen.getByRole("button", { name: "Solutions" });
    within(document.getElementById(solutions.getAttribute("aria-controls")!)!).getByRole("link", { name: "Enterprise" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(solutions.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(solutions);
    fireEvent.click(products);
    fireEvent.click(screen.getByRole("link", { name: /^Automation Workflows/ }));
    expect(onNavigate).toHaveBeenCalledWith("automation", expect.objectContaining({ id: "automation" }), expect.anything());
    expect(products.getAttribute("aria-expanded")).toBe("false");
    expect(products.closest("li")!.hasAttribute("data-current-inside")).toBe(true);
    expect(screen.getByRole("link", { name: "Pricing" }).hasAttribute("aria-current")).toBe(false);
  });

  it("closes an open dropdown on an outside click", () => {
    render(<MainNavigation />);
    const products = screen.getByRole("button", { name: "Products" });
    fireEvent.click(products);
    fireEvent.pointerDown(document.body);
    expect(products.getAttribute("aria-expanded")).toBe("false");
  });

  it("hides empty actions, shows a search field, a utility landmark and a second row when asked", async () => {
    const onSearch = vi.fn();
    const { container } = render(<MainNavigation actionLabel="" secondaryActionLabel="" searchStyle="field" onSearch={onSearch} showUtilityLinks utilityLinksInBar barLayout="stacked" />);
    expect(screen.queryByRole("button", { name: "Get started" })).toBeNull();
    const search = screen.getByRole("search", { name: "Search" });
    const field = within(search).getByRole("searchbox", { name: "Search" });
    expect(field.closest(".uxms-input")).toBeTruthy();
    fireEvent.change(field, { target: { value: "design tokens" } });
    fireEvent.submit(search);
    expect(onSearch).toHaveBeenCalledWith("design tokens");
    expect(within(screen.getByRole("navigation", { name: "Utility" })).getByRole("link", { name: "Help center" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" }).closest(".uxms-main-navigation__row")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens search from an icon button and closes it on Escape with focus back on the button", () => {
    render(<MainNavigation searchStyle="button" />);
    const button = screen.getByRole("button", { name: "Search" });
    expect(screen.queryByRole("search")).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const row = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(within(row).getByRole("search")).toBeTruthy();
    fireEvent.keyDown(within(row).getByRole("searchbox"), { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("places utility links and named actions on the main row before the secondary action and CTA, or in a utility bar", () => {
    const onUtilityAction = vi.fn();
    const items = JSON.stringify([{ id: "cart", label: "Cart", icon: "object.cart" }, { id: "lang", label: "English", icon: "none" }, { id: "blank", label: " ", icon: "object.user" }]);
    const { container, rerender } = render(<MainNavigation showUtilityLinks showUtilityActions utilityActionItems={items} onUtilityAction={onUtilityAction} />);
    const banner = screen.getByRole("banner");
    expect(banner.getAttribute("data-utility-links")).toBe("row");
    expect(container.querySelector(".uxms-main-navigation__utility")).toBeNull();
    const utility = screen.getByRole("navigation", { name: "Utility" });
    const cart = screen.getByRole("button", { name: "Cart" });
    const english = screen.getByRole("button", { name: "English" });
    expect(utility.closest(".uxms-main-navigation__bar")).toBeTruthy();
    expect(cart.querySelector("svg")).not.toBeNull();
    expect(english.textContent).toContain("English");
    expect(cart.nextElementSibling).toBe(english);
    expect(english.nextElementSibling).toBe(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getAllByRole("button").filter((button) => button.closest(".uxms-main-navigation__actions"))).toHaveLength(4);
    fireEvent.click(cart);
    expect(onUtilityAction).toHaveBeenCalledWith("cart", expect.objectContaining({ label: "Cart" }));

    rerender(<MainNavigation showUtilityLinks utilityLinksInBar showUtilityActions utilityActionsInBar utilityBarDark />);
    const bar = container.querySelector(".uxms-main-navigation__utility")!;
    expect(banner.getAttribute("data-utility-links")).toBe("bar");
    expect(bar.getAttribute("data-dark")).toBe("true");
    expect(bar.contains(screen.getByRole("navigation", { name: "Utility" }))).toBe(true);
    expect(bar.querySelector(".uxms-main-navigation__utility-actions")?.contains(screen.getByRole("button", { name: "Language" }))).toBe(true);
    expect(within(bar as HTMLElement).getByRole("button", { name: "Account" })).toBeTruthy();

    rerender(<MainNavigation showUtilityActions utilityActionsInBar utilityActionItems="not json" />);
    expect(container.querySelector(".uxms-main-navigation__utility")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Utility" })).toBeNull();
  });

  it("sets top-level links in all caps only when asked", () => {
    const { rerender } = render(<MainNavigation />);
    expect(screen.getByRole("banner").hasAttribute("data-uppercase")).toBe(false);
    rerender(<MainNavigation uppercase />);
    expect(screen.getByRole("banner").hasAttribute("data-uppercase")).toBe(true);
    expect(screen.getByRole("link", { name: "Pricing" })).toBeTruthy();
  });

  it("keeps every primary link and moves utility links that do not fit into a More dropdown", async () => {
    fakeLayout((el) => (el.matches(".uxms-main-navigation, .uxms-main-navigation__bar") ? 1200 : el.closest(".uxms-main-navigation__measure") && el.matches("li") ? 100 : 0));
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return this.classList.contains("uxms-main-navigation__utility-nav") ? 230 : 0;
    });
    const { container } = render(<MainNavigation showUtilityLinks defaultCurrentId="contact" />);
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Pricing" })).toBeTruthy();
    const utility = screen.getByRole("navigation", { name: "Utility" });
    expect(within(utility).getByRole("link", { name: "Help center" })).toBeTruthy();
    expect(within(utility).queryByRole("link", { name: "Careers" })).toBeNull();
    const more = within(utility).getByRole("button", { name: "More" });
    expect(more.closest("li")?.hasAttribute("data-current-inside")).toBe(true);
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    const panel = document.getElementById(more.getAttribute("aria-controls")!)!;
    expect(within(panel).getByRole("link", { name: "Careers" })).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "Contact sales" }).getAttribute("aria-current")).toBe("page");
    expect(await axeViolations(container)).toEqual([]);
    within(panel).getByRole("link", { name: "Careers" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(more);
  });

  it("switches a one-row bar to Menu when its links would wrap, even above the compact width", () => {
    let item = 300;
    fakeLayout((el) => (el.matches(".uxms-main-navigation, .uxms-main-navigation__bar") ? 1200 : el.parentElement?.classList.contains("uxms-main-navigation__items") ? item : 0));
    const { rerender } = render(<MainNavigation />);
    expect(screen.getByRole("banner").hasAttribute("data-compact")).toBe(true);
    expect(screen.getByRole("button", { name: "Menu" })).toBeTruthy();
    item = 150;
    rerender(<MainNavigation uppercase />);
    expect(screen.getByRole("banner").hasAttribute("data-compact")).toBe(false);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
  });

  it("keeps utility actions reachable in Menu on small screens even without navigation links", () => {
    fakeLayout((el) => (el.classList.contains("uxms-main-navigation") ? 320 : 0));
    const onUtilityAction = vi.fn();
    render(<MainNavigation items={[]} secondaryActionLabel="" showUtilityActions utilityActionsInBar onUtilityAction={onUtilityAction} />);
    expect(screen.queryByRole("button", { name: "Cart" })).toBeNull();
    const menuButton = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(menuButton);
    const menu = document.getElementById(menuButton.getAttribute("aria-controls")!)!;
    fireEvent.click(within(menu).getByRole("button", { name: "Cart" }));
    expect(onUtilityAction).toHaveBeenCalledWith("cart", expect.anything());
    expect(within(menu).getByRole("button", { name: "Language" })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Account" })).toBeTruthy();
  });

  it("moves links, search, the secondary action and utility links behind a Menu button on narrow widths", async () => {
    fakeLayout((el) => (el.classList.contains("uxms-main-navigation") ? 320 : 0));
    const { container } = render(<MainNavigation searchStyle="field" showUtilityLinks utilityLinksInBar barLayout="stacked" />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    expect(screen.getByRole("button", { name: "Get started" })).toBeTruthy();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const menu = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(screen.getAllByRole("navigation", { name: "Main" })).toHaveLength(1);
    const nav = within(menu).getByRole("navigation", { name: "Main" });
    expect(within(menu).getByRole("search", { name: "Search" })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(within(menu).getByRole("navigation", { name: "Utility" })).toBeTruthy();
    const products = within(nav).getByRole("button", { name: "Products" });
    const panel = document.getElementById(products.getAttribute("aria-controls")!)!;
    expect(panel.hidden).toBe(true);
    fireEvent.click(products);
    expect(panel.hidden).toBe(false);
    expect(within(panel).getByRole("list", { name: "Platform" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    within(nav).getByRole("link", { name: "Pricing" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(products);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });
});

describe("Logo", () => {
  it("is an image when labelled, decorative otherwise, and exports standalone SVG", () => {
    render(
      <>
        <Logo label="Logoipsum" />
        <Logo variant="mark" />
      </>,
    );
    expect(screen.getByRole("img", { name: "Logoipsum" })).toBeTruthy();
    expect(screen.getAllByRole("img")).toHaveLength(1);
    const svg = logoSvgMarkup({ variant: "mark", mark: "#0055ff", wordmark: "#111111", title: "Logoipsum" });
    expect(svg).toMatch(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain("<title>Logoipsum</title>");
    expect(svg).toContain("#0055ff");
    expect(svg).not.toContain("var(");
  });
});

describe("PageHeader", () => {
  it("renders breadcrumb, heading, status, meta, actions and tabs", async () => {
    const onAction = vi.fn();
    const { container } = render(
      <PageHeader
        breadcrumb={[{ label: "Home", href: "#home" }, { label: "Projects", href: "#projects" }, { label: "Website redesign" }]}
        title="Website redesign"
        statusLabel="At risk"
        tone="tone.warning"
        description="Spring launch."
        meta={[{ label: "Owner", value: "Dana Kim" }, { label: "Due", value: "12 Dec" }]}
        primaryAction={{ id: "new-task", label: "New task", icon: "action.add" }}
        secondaryActions={[{ id: "share", label: "Share" }]}
        moreActions={[{ id: "archive", label: "Archive" }, { id: "delete", label: "Delete project", danger: true }]}
        onAction={onAction}
        tabs={<Tabs label="Project sections" items={[{ id: "a", label: "Overview", content: "A" }, { id: "b", label: "Tasks", content: "B" }]} />}
      />,
    );
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();
    const heading = screen.getByRole("heading", { level: 1, name: "Website redesign" });
    expect(heading.parentElement!.textContent).toContain("At risk");
    expect([...container.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Owner", "Due"]);
    fireEvent.click(screen.getByRole("button", { name: "New task" }));
    expect(onAction).toHaveBeenLastCalledWith("new-task");
    const more = screen.getByRole("button", { name: "More actions" });
    fireEvent.click(more);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete project" }));
    expect(onAction).toHaveBeenLastCalledWith("delete");
    expect(screen.getByRole("tablist", { name: "Project sections" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses the requested heading level and accepts status as an alias", () => {
    render(<PageHeader title="Billing" headingLevel="h2" status="Paid" tone="tone.success" />);
    expect(screen.getByRole("heading", { level: 2, name: "Billing" })).toBeTruthy();
    expect(screen.getByText("Paid")).toBeTruthy();
  });
});

describe("Toolbar", () => {
  const tabbable = (toolbar: HTMLElement) => within(toolbar).getAllByRole("button").filter((button) => button.tabIndex === 0);

  it("is one tab stop with a roving tabindex, arrow keys, Home/End and toggle buttons", async () => {
    const onAction = vi.fn();
    const onPressedChange = vi.fn();
    const { container } = render(<Toolbar onAction={onAction} onPressedChange={onPressedChange} />);
    const toolbar = screen.getByRole("toolbar", { name: "Text formatting" });
    expect(tabbable(toolbar).map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["Undo"]);
    expect(within(toolbar).getAllByRole("separator")).toHaveLength(3);
    expect(within(toolbar).getAllByRole("separator")[0]!.getAttribute("aria-orientation")).toBe("vertical");
    const undo = within(toolbar).getByRole("button", { name: "Undo" });
    undo.focus();
    fireEvent.keyDown(undo, { key: "ArrowRight" });
    const bold = within(toolbar).getByRole("button", { name: "Bold" });
    expect(document.activeElement).toBe(bold);
    expect(bold.tabIndex).toBe(0);
    expect(undo.tabIndex).toBe(-1);
    expect(bold.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(bold);
    expect(bold.getAttribute("aria-pressed")).toBe("false");
    expect(onPressedChange).toHaveBeenCalledWith("bold", false, expect.objectContaining({ bold: false }));
    fireEvent.keyDown(bold, { key: "End" });
    // The disabled "Attach file" is skipped.
    expect(document.activeElement).toBe(within(toolbar).getByRole("button", { name: "Insert image" }));
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(undo);
    fireEvent.click(undo);
    expect(onAction).toHaveBeenCalledWith("undo");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("includes menu buttons in the roving order and lets ArrowDown open them", () => {
    render(<Toolbar />);
    const toolbar = screen.getByRole("toolbar");
    const code = within(toolbar).getByRole("button", { name: "Inline code" });
    code.focus();
    fireEvent.keyDown(code, { key: "ArrowRight" });
    const align = within(toolbar).getByRole("button", { name: "Align" });
    expect(document.activeElement).toBe(align);
    expect(align.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.keyDown(align, { key: "ArrowDown" });
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Align start" }).getAttribute("aria-checked")).toBe("true");
  });

  it("follows the reading direction and the vertical axis", () => {
    render(
      <div dir="rtl">
        <Toolbar label="RTL" />
        <Toolbar label="Tools" axis="vertical" items={[{ id: "a", label: "Select", icon: "action.drag" }, { type: "menu", id: "m", label: "Export", items: [{ id: "png", label: "PNG" }] }, { id: "b", label: "Zoom", icon: "action.add" }]} />
      </div>,
    );
    const rtl = screen.getByRole("toolbar", { name: "RTL" });
    const undo = within(rtl).getByRole("button", { name: "Undo" });
    undo.focus();
    fireEvent.keyDown(undo, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(within(rtl).getByRole("button", { name: "Bold" }));
    const vertical = screen.getByRole("toolbar", { name: "Tools" });
    expect(vertical.getAttribute("aria-orientation")).toBe("vertical");
    within(vertical).getByRole("button", { name: "Select" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    const exportButton = within(vertical).getByRole("button", { name: "Export" });
    expect(document.activeElement).toBe(exportButton);
    fireEvent.keyDown(exportButton, { key: "ArrowDown" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(within(vertical).getByRole("button", { name: "Zoom" }));
  });

  it("moves items that do not fit into a More menu", async () => {
    fakeLayout((el) => (el.dataset["toolbarKey"] ? 40 : 0));
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return this.classList.contains("uxms-toolbar") ? 200 : 0;
    });
    const onAction = vi.fn();
    const { container } = render(<Toolbar onAction={onAction} />);
    const toolbar = screen.getByRole("toolbar");
    expect(within(toolbar).getByRole("button", { name: "Bold" })).toBeTruthy();
    expect(within(toolbar).queryByRole("button", { name: "Underline" })).toBeNull();
    const more = within(toolbar).getByRole("button", { name: "More" });
    expect(more.tabIndex).toBe(-1);
    fireEvent.click(more);
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Underline" }).getAttribute("aria-checked")).toBe("false");
    expect(within(menu).getByRole("menuitemradio", { name: "Align start" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Insert link" }));
    expect(onAction).toHaveBeenCalledWith("link");
    fireEvent.click(more);
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitemcheckbox", { name: "Underline" }));
    fireEvent.click(within(toolbar).getByRole("button", { name: "More" }));
    expect(within(screen.getByRole("menu")).getByRole("menuitemcheckbox", { name: "Underline" }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("Drawer", () => {
  it("opens modally from its trigger, is labelled and described, and returns focus on Close", async () => {
    const { container } = render(
      <Drawer title="Filters" description="Narrow the list." triggerLabel="Open filters" footer={(close) => <button type="button" onClick={close}>Apply</button>}>
        <p>Body</p>
      </Drawer>,
    );
    const trigger = screen.getByRole("button", { name: "Open filters" });
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("data-side")).toBe("end");
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Filters");
    expect(document.getElementById(dialog.getAttribute("aria-describedby")!)!.textContent).toBe("Narrow the list.");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(dialog.open).toBe(false);
  });

  it("closes on Escape and the backdrop only when dismissible", () => {
    const { container, rerender } = render(<Drawer title="Details" side="start" defaultOpen />);
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(false);
    // Opened on load: focus falls back to the trigger.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open filters" }));
    rerender(<Drawer title="Details" side="bottom" dismissible={false} defaultOpen />);
    fireEvent.click(screen.getByRole("button", { name: "Open filters" }));
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("data-side")).toBe("bottom");
    const cancel = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.click(dialog);
    expect(dialog.open).toBe(true);
    expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("is controlled with open and onOpenChange (no trigger)", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Show details
          </button>
          <Drawer title="Details" open={open} onOpenChange={setOpen} />
        </>
      );
    }
    const { container } = render(<Harness />);
    expect(screen.queryByRole("button", { name: "Open filters" })).toBeNull();
    const opener = screen.getByRole("button", { name: "Show details" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});

describe("CommandPalette", () => {
  const open = () => {
    const trigger = screen.getByRole("button", { name: "Search commands" });
    trigger.focus();
    fireEvent.click(trigger);
    return { trigger, input: screen.getByRole("combobox", { name: "Search commands" }) };
  };

  it("opens a labelled modal with a combobox over a grouped listbox", async () => {
    const { container } = render(<CommandPalette />);
    const trigger = screen.getByRole("button", { name: "Search commands" });
    expect(trigger.getAttribute("aria-keyshortcuts")).toBe("Control+K Meta+K");
    expect(trigger.querySelector("kbd")?.getAttribute("aria-hidden")).toBe("true");
    const { input } = open();
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("aria-label")).toBe("Command palette");
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    const listbox = screen.getByRole("listbox", { name: "Commands" });
    expect(input.getAttribute("aria-controls")).toBe(listbox.id);
    expect(within(listbox).getAllByRole("group")).toHaveLength(3);
    expect(within(within(listbox).getByRole("group", { name: "Recent" })).getAllByRole("option")).toHaveLength(3);
    const first = within(listbox).getAllByRole("option")[0]!;
    expect(input.getAttribute("aria-activedescendant")).toBe(first.id);
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("filters by label and keywords ignoring case and accents, ranking prefixes first", () => {
    const commands = [
      { id: "logo", label: "Logo upload" },
      { id: "go", label: "Go to projects" },
      { id: "goals", label: "Big goals" },
      { id: "settings", label: "Open settings", keywords: ["Gotham"] },
    ];
    expect(filterCommands(commands, "GO").flatMap((g) => g.commands.map((c) => c.id))).toEqual(["go", "settings", "goals", "logo"]);
    expect(filterCommands(DEFAULT_COMMANDS, "cafe").flatMap((g) => g.commands.map((c) => c.label))).toEqual(["Café menu photos"]);
    expect(filterCommands(DEFAULT_COMMANDS, "PREF").flatMap((g) => g.commands.map((c) => c.id))).toEqual(["open-settings"]);
  });

  it("wraps the arrow keys, announces the result count and runs a command with Enter", () => {
    const onSelect = vi.fn();
    render(<CommandPalette onSelect={onSelect} />);
    const { trigger, input } = open();
    const options = () => screen.getAllByRole("option");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.getAttribute("aria-activedescendant")).toBe(options().at(-1)!.id);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(options()[0]!.id);
    fireEvent.change(input, { target: { value: "go to" } });
    expect(options().map((o) => o.textContent)).toEqual(["Go to dashboardG D", "Go to projectsG P", "Go to inboxG I"]);
    expect(screen.getByRole("status").textContent).toBe("3 results");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("go-projects", expect.objectContaining({ label: "Go to projects" }));
    expect(document.querySelector("dialog")!.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("shows an empty state, clears on the first Escape and closes on the second", () => {
    const { container } = render(<CommandPalette />);
    const { trigger, input } = open();
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-controls")).toBe(false);
    expect(container.querySelector(".uxms-command-palette__empty")!.textContent).toBe("No commands match “zzz”");
    expect(screen.getByRole("status").textContent).toBe("No commands match “zzz”");
    fireEvent.keyDown(input, { key: "Escape" });
    expect((input as HTMLInputElement).value).toBe("");
    expect(container.querySelector("dialog")!.open).toBe(true);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(container.querySelector("dialog")!.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("opens with Ctrl+K or Cmd+K unless another field is being typed in", () => {
    const { container } = render(
      <>
        <input aria-label="Notes" />
        <CommandPalette />
      </>,
    );
    const dialog = container.querySelector("dialog")!;
    const notes = screen.getByRole("textbox", { name: "Notes" });
    notes.focus();
    fireEvent.keyDown(notes, { key: "k", ctrlKey: true });
    expect(dialog.open).toBe(false);
    fireEvent.keyDown(document.body, { key: "k", metaKey: true });
    expect(dialog.open).toBe(true);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "k", ctrlKey: true });
    expect(dialog.open).toBe(false);
    cleanup();
    const { container: second } = render(<CommandPalette hotkey={false} />);
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    expect(second.querySelector("dialog")!.open).toBe(false);
    expect(screen.getByRole("button", { name: "Search commands" }).hasAttribute("aria-keyshortcuts")).toBe(false);
  });
});

describe("ActionPanel", () => {
  it("is a region named by its heading with titled groups of action buttons", async () => {
    const onAction = vi.fn();
    const { container } = render(
      <ActionPanel title="Invoice INV-2041" description="Northwind Traders" onAction={onAction}>
        <p>Amount $12,480</p>
      </ActionPanel>,
    );
    const region = screen.getByRole("region", { name: "Invoice INV-2041" });
    expect(within(region).getByRole("heading", { level: 2, name: "Invoice INV-2041" })).toBeTruthy();
    const manage = within(region).getByRole("group", { name: "Manage" });
    expect(within(manage).getByRole("heading", { level: 3, name: "Manage" })).toBeTruthy();
    const voidButton = within(manage).getByRole("button", { name: "Void invoice" });
    expect(voidButton.hasAttribute("data-danger")).toBe(true);
    expect(document.getElementById(voidButton.getAttribute("aria-describedby")!)!.textContent).toBe("Keeps a record but cancels the amount due");
    fireEvent.click(voidButton);
    expect(onAction).toHaveBeenCalledWith("void", expect.objectContaining({ danger: true }));
    expect(await axeViolations(container)).toEqual([]);
  });

  it("closes itself (moving focus on) or calls onClose, and supports sticky placement", () => {
    const { container } = render(
      <>
        <ActionPanel title="Panel A" />
        <button type="button">After</button>
      </>,
    );
    const close = screen.getByRole("button", { name: "Close" });
    close.focus();
    fireEvent.click(close);
    expect(container.querySelector(".uxms-action-panel")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" }));
    cleanup();
    const onClose = vi.fn();
    render(<ActionPanel title="Panel B" variant="sticky" headingLevel="h3" as="aside" onClose={onClose} />);
    const panel = screen.getByRole("complementary", { name: "Panel B" });
    expect(panel.getAttribute("data-sticky")).toBe("true");
    expect(within(panel).getByRole("heading", { level: 4, name: "Send" })).toBeTruthy();
    fireEvent.click(within(panel).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("complementary", { name: "Panel B" })).toBeTruthy();
  });
});

describe("ConfirmDialog", () => {
  function deferred() {
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it("focuses Cancel first for destructive actions and Confirm otherwise", async () => {
    const { container } = render(<ConfirmDialog />);
    const trigger = screen.getByRole("button", { name: "Delete project" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Delete project?");
    expect(document.getElementById(dialog.getAttribute("aria-describedby")!)!.textContent).toContain("cannot be undone");
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    cleanup();
    render(<ConfirmDialog tone="tone.accent" title="Publish?" description="Everyone sees it." confirmLabel="Publish" triggerLabel="Publish theme" />);
    fireEvent.click(screen.getByRole("button", { name: "Publish theme" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Publish" }));
  });

  it("requires the confirmation word to be typed exactly", async () => {
    const onConfirm = vi.fn();
    const { container } = render(<ConfirmDialog confirmText="DELETE" onConfirm={onConfirm} defaultOpen />);
    const dialog = container.querySelector("dialog")!;
    const field = within(dialog).getByRole("textbox", { name: "Type DELETE to confirm" });
    const confirm = within(dialog).getByRole("button", { name: "Delete project" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(field, { target: { value: "delete" } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(field, { target: { value: "DELETE" } });
    expect(confirm.disabled).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(false);
    // Opened on load: focus goes to the trigger.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete project" }));
  });

  it("shows a loading Confirm for async work, keeps the dialog open on failure and closes on success", async () => {
    const attempts: Array<ReturnType<typeof deferred>> = [];
    const onCancel = vi.fn();
    const { container } = render(
      <ConfirmDialog
        onConfirm={() => {
          const next = deferred();
          attempts.push(next);
          return next.promise;
        }}
        onCancel={onCancel}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Delete project" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = container.querySelector("dialog")!;
    const confirm = within(dialog).getByRole("button", { name: "Delete project" });
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(confirm.getAttribute("aria-busy")).toBe("true");
    expect((within(dialog).getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(true);
    expect(within(dialog).getByText("Working…")).toBeTruthy();
    await act(async () => {
      attempts[0]!.reject(new Error("The server did not respond."));
    });
    expect(dialog.open).toBe(true);
    const alert = within(dialog).getByRole("alert");
    expect(alert.textContent).toContain("The server did not respond.");
    expect(confirm.hasAttribute("aria-busy")).toBe(false);
    expect(document.activeElement).toBe(confirm);
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(within(dialog).queryByRole("alert")).toBeNull();
    await act(async () => {
      attempts[1]!.resolve();
    });
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("Footer", () => {
  it("renders a contentinfo landmark with labelled navigations, groups, contact and social links", async () => {
    const { container } = render(<Footer title="Logoipsum" currentId="privacy" />);
    const footer = screen.getByRole("contentinfo");
    expect(footer.getAttribute("data-appearance")).toBe("accent");
    expect(within(footer).getByRole("link", { name: "Logoipsum" }).getAttribute("href")).toBe("#home");
    const nav = screen.getByRole("navigation", { name: "Footer" });
    expect(within(nav).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Shop", "About us", "Help and support"]);
    expect(within(nav).getByRole("list", { name: "Shop" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Social media" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "hello@logoipsum.com" }).getAttribute("href")).toBe("mailto:hello@logoipsum.com");
    const legal = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legal).getByRole("link", { name: "Privacy policy" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("© 2026 Logoipsum. All rights reserved.")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("validates the newsletter address inline and reports success", () => {
    const onSubscribe = vi.fn();
    render(<Footer onSubscribe={onSubscribe} />);
    const field = screen.getByRole("textbox", { name: "Email address" });
    const submit = screen.getByRole("button", { name: "Subscribe" });
    fireEvent.click(submit);
    expect(onSubscribe).not.toHaveBeenCalled();
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(field);
    expect(screen.getByText(/Enter an email address/)).toBeTruthy();
    fireEvent.change(field, { target: { value: "not-an-address" } });
    fireEvent.click(submit);
    expect(onSubscribe).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "ada@example.com" } });
    fireEvent.click(submit);
    expect(onSubscribe).toHaveBeenCalledWith("ada@example.com");
    expect((field as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Thanks for subscribing.")).toBeTruthy();
  });

  it("hides optional sections and renders Dark and Brand content in the dark color mode", () => {
    const { container, rerender } = render(
      <StudioProvider mode="light" injectCss={false}><Footer footerAppearance="light" showContact={false} showSocialLinks={false} showNewsletter={false} showLegalLinks={false} copyright="" /></StudioProvider>,
    );
    expect(container.querySelector(".uxms-dark-surface")).toBeNull();
    expect(container.querySelector(".uxms-footer__logo")?.getAttribute("data-tone")).toBe("brand");
    expect(container.querySelector("address")).toBeNull();
    expect(screen.queryByRole("list", { name: "Social media" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Legal" })).toBeNull();
    expect(container.querySelector(".uxms-footer__bottom")).toBeNull();
    rerender(<StudioProvider mode="light" injectCss={false}><Footer footerAppearance="dark" navigationDensity="compact" /></StudioProvider>);
    expect(screen.getByRole("contentinfo").getAttribute("data-density")).toBe("compact");
    expect(screen.getByRole("contentinfo").querySelector(".uxms-dark-surface .uxms-footer__inner")).toBeTruthy();
    expect(container.querySelector(".uxms-footer__logo")?.getAttribute("data-tone")).toBe("mono");
  });

  it("paints None unfilled in the page mode and an intent in the dark mode, reading the earlier Brand value", () => {
    const { container, rerender } = render(<StudioProvider mode="light" injectCss={false}><Footer footerAppearance="none" /></StudioProvider>);
    expect(screen.getByRole("contentinfo").getAttribute("data-appearance")).toBe("none");
    expect(container.querySelector(".uxms-dark-surface")).toBeNull();
    expect(container.querySelector(".uxms-footer__logo")?.getAttribute("data-tone")).toBe("brand");
    rerender(<StudioProvider mode="light" injectCss={false}><Footer footerAppearance="accent" /></StudioProvider>);
    expect(screen.getByRole("contentinfo").getAttribute("data-appearance")).toBe("accent");
    expect(container.querySelector(".uxms-dark-surface .uxms-footer__inner")).toBeTruthy();
    rerender(<StudioProvider mode="light" injectCss={false}><Footer footerAppearance={"brand" as never} /></StudioProvider>);
    expect(screen.getByRole("contentinfo").getAttribute("data-appearance")).toBe("accent");
  });

  it("marks the shown columns so the remaining ones fill the space of a hidden newsletter", () => {
    const { container, rerender } = render(<Footer />);
    const main = () => container.querySelector(".uxms-footer__main")!;
    expect([main().hasAttribute("data-nav"), main().hasAttribute("data-newsletter")]).toEqual([true, true]);
    rerender(<Footer showNewsletter={false} />);
    expect([main().hasAttribute("data-nav"), main().hasAttribute("data-newsletter")]).toEqual([true, false]);
    rerender(<Footer groups={[]} />);
    expect([main().hasAttribute("data-nav"), main().hasAttribute("data-newsletter")]).toEqual([false, true]);
  });

  it("reads the Studio's social link rows and draws optional contact dividers", () => {
    const { container, rerender } = render(
      <Footer socialLinkItems={JSON.stringify([{ id: "yt", platform: "youtube", href: "https://www.youtube.com/@logoipsum" }, { id: "bad", platform: "myspace", href: "https://example.com" }, { id: "empty", platform: "x", href: " " }])} />,
    );
    const social = screen.getByRole("list", { name: "Social media" });
    expect(within(social).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["YouTube", "https://www.youtube.com/@logoipsum"]]);
    expect(container.querySelector(".uxms-contact-details")?.hasAttribute("data-divided")).toBe(true);
    rerender(<Footer divided={false} socialLinkItems="[]" />);
    expect(container.querySelector(".uxms-contact-details")?.hasAttribute("data-divided")).toBe(false);
    expect(screen.queryByRole("list", { name: "Social media" })).toBeNull();
  });
});
