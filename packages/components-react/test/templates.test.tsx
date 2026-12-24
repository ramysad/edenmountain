// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { TEMPLATES, checkRules } from "@uxms/component-registry";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import {
  AppShell,
  AuthLayout,
  Button,
  DashboardLayout,
  DetailLayout,
  FormLayout,
  MarketingLayout,
  MarketingSection,
  PageHeader,
  SideNavigation,
  StudioProvider,
  TEMPLATES_RENDERERS,
  TopBar,
  type DashboardWidget,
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

/** Makes ResizeObserver available and reports a width for each element (0 = not measured). */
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
    return { width, height: width ? 56 : 0, top: 0, left: 0, right: width, bottom: width ? 56 : 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}
const shellWidth = (width: number) => fakeLayout((el) => (el.classList.contains("uxms-app-shell") ? width : 0));

const header = ({ navToggle }: { navToggle: ReactNode }) => <TopBar label="Primary" links={[]} user={null} brand={<span>{navToggle}Acme Cloud</span>} />;
const navigation = <SideNavigation label="Main" title="Acme Cloud" />;

function Shell(props: Partial<ComponentProps<typeof AppShell>>) {
  return (
    <AppShell header={header} navigation={navigation} aside={<p>Three comments since yesterday.</p>} asideLabel="Activity" footer={<p>© 2026 Acme</p>} {...props}>
      <h1>Projects</h1>
      <a href="#first">First project</a>
    </AppShell>
  );
}

describe("templates registry", () => {
  it("registers the layout templates with renderers, tokens and the new properties", () => {
    expect(TEMPLATES.map((d) => d.id)).toEqual(["app-shell", "form-layout", "detail-layout", "dashboard-layout", "auth-layout", "marketing-layout", "marketing-section"]);
    for (const d of TEMPLATES) {
      expect(d.level, d.id).toBe("template");
      expect(d.family, d.id).toBe("layouts");
      expect(d.interactive, d.id).toBe(false);
      expect(TEMPLATES_RENDERERS[d.id], d.id).toBeTypeOf("function");
    }
    for (const id of ["navCollapsed", "formWidth", "sidebarWidth", "sidebarFirst", "authVariant", "sectionTone", "eyebrow"]) expect(ctx.properties.get(id), id).toBeDefined();
    // The dashboard reuses the layout `columns` step instead of a new property.
    expect(ctx.components.require("dashboard-layout").properties.find((p) => p.property === "columns")?.default).toBe(4);
    expect(ctx.components.require("app-shell").slots.find((s) => s.name === "navigation")?.accepts).toEqual(["side-navigation"]);
    expect(ctx.components.require("app-shell").slots.find((s) => s.name === "header")?.accepts).toContain("top-bar");
    expect(ctx.components.require("marketing-layout").slots.find((s) => s.name === "children")?.accepts).toEqual(["marketing-section"]);
  });

  it("flags rule violations", () => {
    const rules = (component: string, values: Record<string, unknown>) => checkRules(ctx.components.require(component), { ...ctx.components.defaults(component), ...values } as never).map((v) => v.rule);
    for (const d of TEMPLATES) expect(rules(d.id, {}), d.id).toEqual([]);
    expect(rules("auth-layout", { title: "" })).toContain("title-required");
    expect(rules("marketing-section", { title: "" })).toContain("title-required");
    expect(rules("form-layout", { formWidth: "wide" })).toContain("wide-form");
    expect(rules("detail-layout", { sidebarFirst: true })).toContain("sidebar-first-order");
    expect(rules("dashboard-layout", { columns: 6 })).toContain("many-dashboard-columns");
    expect(rules("dashboard-layout", { headingLevel: "h1" })).toContain("one-h1");
  });

  it.each(TEMPLATES.map((d) => [d.id] as const))("%s renders from its registry defaults alone", async (id) => {
    const Template = TEMPLATES_RENDERERS[id]!;
    const { container } = render(<Template />);
    expect(container.querySelectorAll(`.uxms-${id}`).length).toBe(1);
    expect(container.querySelectorAll("main").length).toBe(id === "marketing-section" ? 0 : 1);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("AppShell", () => {
  it("renders unique, labelled landmarks and exactly one main", async () => {
    const { container } = render(<Shell mainId="app-main" />);
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    const main = screen.getByRole("main");
    expect(main.id).toBe("app-main");
    expect(main.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByRole("complementary", { name: "Activity" }).textContent).toContain("Three comments");
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);
    expect(container.querySelector(".uxms-app-shell")?.hasAttribute("data-sticky")).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("starts with a skip link that moves focus to the main region", () => {
    render(<Shell />);
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    const main = screen.getByRole("main");
    expect(skip.getAttribute("href")).toBe(`#${main.id}`);
    // The skip link is the first focusable element of the page.
    const focusable = document.querySelectorAll("a[href], button:not([disabled]), input, [tabindex='0']");
    expect(focusable[0]).toBe(skip);
    skip.focus();
    fireEvent.click(skip);
    expect(document.activeElement).toBe(main);
  });

  it("keeps a single main when another template is nested in it", () => {
    render(
      <AppShell navigation={navigation} skipLinkLabel="Skip to content">
        <DashboardLayout header={<PageHeader title="Sales" statusLabel="" />} widgets={[{ id: "a", title: "Pipeline", content: <p>Deals</p> }]} />
      </AppShell>,
    );
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /Skip to/ })).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Pipeline" })).toBeTruthy();
  });

  it("collapses the side navigation to a rail and follows its own toggle", () => {
    shellWidth(1280);
    const { container } = render(<Shell navCollapsed />);
    const root = container.querySelector(".uxms-app-shell")!;
    expect(root.hasAttribute("data-nav-collapsed")).toBe(true);
    expect(container.querySelector(".uxms-side-navigation")?.hasAttribute("data-collapsed")).toBe(true);
    expect(screen.queryByRole("button", { name: "Open navigation" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    expect(root.hasAttribute("data-nav-collapsed")).toBe(false);
    expect(container.querySelector(".uxms-side-navigation")?.hasAttribute("data-collapsed")).toBe(false);
  });

  it("moves the navigation into a modal drawer below 64rem and returns focus to the toggle", async () => {
    shellWidth(375);
    const { container } = render(<Shell />);
    const root = container.querySelector(".uxms-app-shell")!;
    expect(root.hasAttribute("data-compact")).toBe(true);
    expect(container.querySelector(".uxms-app-shell__nav")).toBeNull();
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(false);
    // The toggle was placed inside the banner by the header function.
    const toggle = within(screen.getByRole("banner")).getByRole("button", { name: "Open navigation" });
    expect(toggle.getAttribute("aria-haspopup")).toBe("dialog");
    expect(toggle.getAttribute("aria-controls")).toBe(dialog.id);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.focus();
    fireEvent.click(toggle);
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("data-side")).toBe("start");
    expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)!.textContent).toBe("Navigation");
    expect(within(dialog).getByRole("navigation", { name: "Main" })).toBeTruthy();
    // No rail toggle inside the drawer.
    expect(within(dialog).queryByRole("button", { name: "Collapse navigation" })).toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(toggle);
    // Choosing a destination closes the drawer too.
    fireEvent.click(toggle);
    fireEvent.click(within(dialog).getByRole("link", { name: "Calendar" }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it("renders the toggle before plain header content and accepts a custom toggle", () => {
    shellWidth(375);
    const { container, unmount } = render(<Shell header={<p>Acme</p>} />);
    expect(container.querySelector(".uxms-app-shell__toggle-slot button")?.getAttribute("aria-label")).toBe("Open navigation");
    unmount();
    function Custom() {
      const [open, setOpen] = useState(false);
      return (
        <Shell
          navOpen={open}
          onNavOpenChange={setOpen}
          renderNavToggle={({ label, ...props }) => (
            <button type="button" {...props}>
              {label} (menu)
            </button>
          )}
        />
      );
    }
    const view = render(<Custom />);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation (menu)" }));
    expect(view.container.querySelector("dialog")!.open).toBe(true);
  });
});

describe("FormLayout", () => {
  it("renders the form column, a labelled aside and a sticky action footer", async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const { container } = render(
      <FormLayout
        header={<PageHeader title="Create project" statusLabel="" />}
        intro={<p>All fields are required.</p>}
        aside={<p>Owners get every notification.</p>}
        actions={
          <>
            <Button appearance="outline" label="Cancel" type="button" />
            <Button label="Create project" type="submit" />
          </>
        }
        onSubmit={onSubmit}
        formLabel="Create project"
        formWidth="narrow"
        mainId="form-main"
      >
        <label>
          Name <input name="name" />
        </label>
      </FormLayout>,
    );
    const root = container.querySelector(".uxms-form-layout")!;
    expect(root.getAttribute("data-form-width")).toBe("narrow");
    expect(root.hasAttribute("data-sticky-actions")).toBe(true);
    const main = screen.getByRole("main");
    expect(main.id).toBe("form-main");
    expect(main.getAttribute("tabindex")).toBe("-1");
    expect(screen.getByRole("complementary", { name: "Help" })).toBeTruthy();
    const form = screen.getByRole("form", { name: "Create project" });
    const actions = container.querySelector(".uxms-form-layout__actions")!;
    expect(form.contains(actions)).toBe(true);
    fireEvent.click(within(actions as HTMLElement).getByRole("button", { name: "Create project" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("can keep the actions in flow and renders a div when nested", () => {
    const { container } = render(
      <AppShell>
        <FormLayout stickyActions={false} actions={<Button label="Save" />}>
          <p>Fields</p>
        </FormLayout>
      </AppShell>,
    );
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const layout = container.querySelector(".uxms-form-layout")!;
    expect(layout.hasAttribute("data-nested")).toBe(true);
    expect(layout.hasAttribute("data-sticky-actions")).toBe(false);
    expect(container.querySelector("form")).toBeNull();
  });
});

describe("DetailLayout", () => {
  it("places the sidebar after the content, or first with sidebarFirst", async () => {
    const view = (first: boolean) => (
      <DetailLayout header={<PageHeader title="Invoice INV-2041" statusLabel="Overdue" />} tabs={<p>Tabs</p>} sidebar={<p>Due 17 October</p>} sidebarLabel="Invoice details" sidebarWidth="lg" sidebarFirst={first}>
        <p>Line items</p>
      </DetailLayout>
    );
    const { container, rerender } = render(view(false));
    const root = container.querySelector(".uxms-detail-layout")!;
    expect(root.getAttribute("data-sidebar-width")).toBe("lg");
    const body = container.querySelector(".uxms-detail-layout__body")!;
    expect(body.lastElementChild?.tagName).toBe("ASIDE");
    expect(screen.getByRole("complementary", { name: "Invoice details" })).toBeTruthy();
    expect(screen.getByRole("main").getAttribute("tabindex")).toBe("-1");
    expect(await axeViolations(container)).toEqual([]);
    rerender(view(true));
    expect(body.firstElementChild?.tagName).toBe("ASIDE");
    expect(root.hasAttribute("data-sidebar-first")).toBe(true);
  });
});

describe("DashboardLayout", () => {
  const widgets: DashboardWidget[] = [
    { id: "revenue", title: "Revenue", span: 4, content: <p>$84k</p>, actions: <a href="#report">View report</a> },
    { id: "plans", title: "Top plans", span: 2, description: "October", content: <p>Team</p> },
    { id: "goal", title: "Goal", content: <p>70%</p> },
  ];

  it("renders widgets as labelled regions and a metrics row", async () => {
    const { container } = render(<DashboardLayout header={<PageHeader title="Sales" statusLabel="" />} kpis={<p>Revenue $84k</p>} widgets={widgets} />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Key metrics" })).toBeTruthy();
    for (const name of ["Revenue", "Top plans", "Goal"]) expect(screen.getByRole("region", { name })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Revenue" })).toBeTruthy();
    expect(container.querySelector(".uxms-dashboard-layout")?.getAttribute("data-columns")).toBe("4");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("clamps spans to the column count and honours the heading level", () => {
    const spans = (columns: number) => {
      cleanup();
      const { container } = render(<DashboardLayout columns={columns} headingLevel="h3" widgets={widgets} />);
      return [...container.querySelectorAll(".uxms-dashboard-layout__widget")].map((w) => w.getAttribute("data-span"));
    };
    expect(spans(4)).toEqual(["4", "2", "1"]);
    expect(spans(2)).toEqual(["2", "2", "1"]);
    expect(spans(0)).toEqual(["1", "1", "1"]);
    expect(screen.getByRole("heading", { level: 3, name: "Revenue" })).toBeTruthy();
  });
});

describe("AuthLayout", () => {
  it("centres a card with the page heading and the form", async () => {
    const { container } = render(
      <AuthLayout title="Sign in to Acme Cloud" description="Welcome back." brand={<a href="#home">Acme Cloud</a>} footer={<a href="#sign-up">Create an account</a>} aside={<p>Customer story</p>}>
        <label>
          Email <input type="email" />
        </label>
      </AuthLayout>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Sign in to Acme Cloud" })).toBeTruthy();
    expect(screen.getByRole("main").getAttribute("tabindex")).toBe("-1");
    // Centered: the brand panel is not rendered.
    expect(container.querySelector(".uxms-auth-layout__aside")).toBeNull();
    expect(container.querySelector(".uxms-auth-layout")?.getAttribute("data-variant")).toBe("centered");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("adds a labelled brand panel in the split layout, decorative when empty", async () => {
    const { container, rerender } = render(
      <AuthLayout authVariant="split" aside={<blockquote>We shipped a month early.</blockquote>} asideLabel="Customer story">
        <p>Form</p>
      </AuthLayout>,
    );
    expect(screen.getByRole("complementary", { name: "Customer story" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    rerender(
      <AuthLayout authVariant="split">
        <p>Form</p>
      </AuthLayout>,
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(container.querySelector(".uxms-auth-layout__aside")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("MarketingLayout and MarketingSection", () => {
  it("renders banner, main and contentinfo with a working skip link", async () => {
    const { container } = render(
      <MarketingLayout
        sticky
        header={
          <>
            <a href="#home">Acme</a>
            <nav aria-label="Primary">
              <a href="#pricing">Pricing</a>
            </nav>
          </>
        }
        footer={<p>© 2026 Acme</p>}
      >
        <MarketingSection headingLevel="h1" title="Plan, build and ship" sectionTone="accent" align="center" eyebrow="New" description="One workspace." />
        <MarketingSection title="Pricing" sectionTone="inverse" />
      </MarketingLayout>,
    );
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    const main = screen.getByRole("main");
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    fireEvent.click(skip);
    expect(document.activeElement).toBe(main);
    const hero = screen.getByRole("region", { name: "Plan, build and ship" });
    expect(hero.getAttribute("data-tone")).toBe("accent");
    expect(hero.getAttribute("data-align")).toBe("center");
    expect(within(hero).getByRole("heading", { level: 1 })).toBeTruthy();
    expect(within(hero).getByText("New").className).toContain("eyebrow");
    expect(screen.getByRole("region", { name: "Pricing" }).getAttribute("data-tone")).toBe("inverse");
    expect(container.querySelector(".uxms-marketing-layout")?.hasAttribute("data-sticky")).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("omits the region name when a section has no title", () => {
    const { container } = render(<MarketingSection title="" eyebrow="" description="" />);
    expect(container.querySelector("section")?.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("puts background media behind a scrim, with dark-mode content and a pause button for video", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const scope = (children: ReactNode) => <StudioProvider>{children}</StudioProvider>;
    const { container, rerender } = render(scope(<MarketingSection title="Harbour" backgroundMedia="image" backgroundSrc="/harbour.jpg" backgroundScrim={70}><Button label="Book" /></MarketingSection>));
    const section = screen.getByRole("region", { name: "Harbour" });
    expect(section.getAttribute("data-media")).toBe("image");
    expect(section.getAttribute("style")).toContain("--_scrim-opacity: var(--uxms-opacity-70, 0.7)");
    const image = section.querySelector("img.uxms-marketing-section__image")!;
    expect(image.getAttribute("alt")).toBe("");
    expect(section.querySelector(".uxms-marketing-section__scrim")?.getAttribute("aria-hidden")).toBe("true");
    expect(section.querySelector(".uxms-dark-surface .uxms-button")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    rerender(scope(<MarketingSection title="Harbour" backgroundMedia="video" backgroundSrc="/harbour.jpg" backgroundVideoSrc="/harbour.mp4" />));
    const video = section.querySelector("video")!;
    expect(video.getAttribute("poster")).toBe("/harbour.jpg");
    expect(video.getAttribute("aria-hidden")).toBe("true");
    expect(within(section).getByRole("button", { name: "Play video" })).toBeTruthy();
    rerender(scope(<MarketingSection title="Harbour" backgroundMedia="none" backgroundSrc="/harbour.jpg" />));
    expect(section.hasAttribute("data-media")).toBe(false);
    expect(section.querySelector(".uxms-marketing-section__media")).toBeNull();
  });

  it("warns about a missing background file, a video without a poster and a light scrim", () => {
    const issues = (values: Record<string, string | number>) => checkRules(ctx.components.require("marketing-section"), { ...ctx.components.defaults("marketing-section"), title: "Hero", ...values } as never).map((issue) => issue.rule);
    expect(issues({ backgroundMedia: "image" })).toContain("background-needs-image");
    expect(issues({ backgroundMedia: "video", backgroundVideoSrc: "/a.mp4" })).toContain("background-video-poster");
    expect(issues({ backgroundMedia: "image", backgroundSrc: "/a.jpg", backgroundScrim: 40 })).toContain("background-scrim-legibility");
    expect(issues({ backgroundMedia: "image", backgroundSrc: "/a.jpg" })).toEqual([]);
  });
});
