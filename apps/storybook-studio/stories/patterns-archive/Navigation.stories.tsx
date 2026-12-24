import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Badge, Breadcrumb, Button, Pagination, SideNavigation, Tabs, TopBar, type BreadcrumbItem, type SideNavigationSection } from "@uxms/components-react";
import { Pattern, PatternExample, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Navigation",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

type TopId = "home" | "projects" | "reports" | "billing";
const TOP_LINKS: Array<{ id: TopId; label: string; href: string }> = [
  { id: "home", label: "Home", href: "#home" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "reports", label: "Reports", href: "#reports" },
  { id: "billing", label: "Billing", href: "#billing" },
];

const PROJECTS = [
  { id: "checkout", label: "Checkout redesign", prefix: "CHK", summary: "A faster, accessible checkout for the web store, launching before the holiday season." },
  { id: "tokens", label: "Design tokens v3", prefix: "TOK", summary: "One set of tokens for web, iOS and Android, with dark and high-contrast modes." },
  { id: "onboarding", label: "Mobile onboarding", prefix: "ONB", summary: "A shorter first-run experience that gets new customers to their first order." },
];
const PAGES: Record<string, string> = { all: "All projects", members: "Members", settings: "Workspace settings" };

const SECTIONS: SideNavigationSection[] = [
  {
    id: "projects",
    title: "Projects",
    items: [
      { id: "all", label: "All projects", icon: "object.folder", href: "#all" },
      ...PROJECTS.map((project) => ({ id: project.id, label: project.label, icon: "object.file", href: `#${project.id}` })),
    ],
  },
  {
    id: "workspace",
    title: "Workspace",
    items: [
      { id: "members", label: "Members", icon: "object.team", href: "#members", count: 2, countLabel: "pending invitations" },
      { id: "settings", label: "Settings", icon: "action.settings", href: "#settings" },
    ],
  },
];

const TASK_NAMES = [
  "Audit colour contrast",
  "Write empty-state copy",
  "Test with a screen reader",
  "Review right-to-left layout",
  "Update analytics events",
  "Prepare release notes",
  "Fix focus order in the dialog",
  "Check 320px reflow",
  "Translate error messages",
  "Run the usability session",
  "Sign off the visual design",
  "Plan the staged rollout",
];
const STATUSES = ["To do", "In progress", "Done"] as const;
const TONES = { "To do": "tone.neutral", "In progress": "tone.accent", Done: "tone.success" } as const;
const PAGE_SIZE = 6;

function tasksFor(prefix: string) {
  return Array.from({ length: 24 }, (_, index) => ({
    id: `${prefix}-${101 + index}`,
    title: TASK_NAMES[index % TASK_NAMES.length]!,
    status: STATUSES[index % STATUSES.length]!,
  }));
}

function WorkspaceFrame() {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [top, setTop] = useState<TopId>("projects");
  const [page, setPage] = useState("checkout");
  const [tab, setTab] = useState("tasks");
  const [taskPage, setTaskPage] = useState(1);
  const [focusRequest, setFocusRequest] = useState(0);
  const [collapsed, setCollapsed] = useState(false);

  // A route change moves focus to the new page's heading, as a full page load would start at the top.
  useEffect(() => {
    if (focusRequest) headingRef.current?.focus();
  }, [focusRequest]);

  const go = (nextTop: TopId, nextPage?: string) => {
    setTop(nextTop);
    if (nextPage) setPage(nextPage);
    setTaskPage(1);
    setFocusRequest((n) => n + 1);
  };

  const project = PROJECTS.find((entry) => entry.id === page);
  const topLabel = TOP_LINKS.find((link) => link.id === top)?.label ?? "";
  const heading = top !== "projects" ? topLabel : project ? project.label : (PAGES[page] ?? "");

  const crumbs: BreadcrumbItem[] = [{ label: "Design team", href: "#home" }];
  if (top === "projects") {
    if (page === "all") crumbs.push({ label: "Projects" });
    else if (project) crumbs.push({ label: "Projects", href: "#all" }, { label: project.label });
    else crumbs.push({ label: PAGES[page] ?? "" });
  } else if (top !== "home") crumbs.push({ label: topLabel });

  // Breadcrumb links are plain anchors: route them in place instead of following the hash.
  const onCrumbClick = (event: MouseEvent<HTMLDivElement>) => {
    const href = (event.target as Element).closest("a")?.getAttribute("href");
    if (!href) return;
    event.preventDefault();
    if (href === "#home") go("home");
    else if (href === "#all") go("projects", "all");
  };

  const tasks = project ? tasksFor(project.prefix) : [];
  const pageCount = Math.ceil(tasks.length / PAGE_SIZE);
  const visibleTasks = tasks.slice((taskPage - 1) * PAGE_SIZE, taskPage * PAGE_SIZE);

  let body: ReactNode;
  if (top !== "projects") {
    body = (
      <div className="pattern-stack">
        <p className="pattern-app__text">This example only fills in the Projects area of Northwind Studio.</p>
        <div className="pattern-row">
          <Button appearance="outline" size="sm" label="Go to all projects" iconEnd="action.arrow-forward" onClick={() => go("projects", "all")} />
        </div>
      </div>
    );
  } else if (page === "all") {
    body = (
      <ul className="pattern-app__projects">
        {PROJECTS.map((entry) => (
          <li key={entry.id}>
            <a
              className="pattern-app__project-link"
              href={`#${entry.id}`}
              onClick={(event) => {
                event.preventDefault();
                go("projects", entry.id);
              }}
            >
              {entry.label}
            </a>
            <span className="pattern-app__text">{entry.summary}</span>
          </li>
        ))}
      </ul>
    );
  } else if (project) {
    body = (
      <Tabs
        label={`${project.label} sections`}
        value={tab}
        onChange={(id) => {
          setTab(id);
          setTaskPage(1);
        }}
        items={[
          { id: "overview", label: "Overview", content: <p className="pattern-app__text">{project.summary}</p> },
          {
            id: "tasks",
            label: "Tasks",
            content: (
              <div className="pattern-stack">
                <ul className="pattern-app__tasks" aria-label={`Tasks, page ${taskPage} of ${pageCount}`}>
                  {visibleTasks.map((task) => (
                    <li key={task.id}>
                      <span className="pattern-app__task-id">{task.id}</span>
                      <span className="pattern-app__task-title">{task.title}</span>
                      <Badge size="sm" label={task.status} tone={TONES[task.status]} />
                    </li>
                  ))}
                </ul>
                <Pagination label="Task pages" pageCount={pageCount} page={taskPage} onPageChange={setTaskPage} />
              </div>
            ),
          },
          { id: "files", label: "Files", content: <p className="pattern-app__text">No files yet. Files attached to tasks appear here.</p> },
        ]}
      />
    );
  } else {
    body = <p className="pattern-app__text">This page is part of the workspace area; the example leaves it empty.</p>;
  }

  return (
    <div className="pattern-app">
      <TopBar
        label="Primary"
        title="Northwind Studio"
        links={TOP_LINKS}
        currentId={top}
        onNavigate={(id, _link, event) => {
          event.preventDefault();
          go(id as TopId, id === "projects" ? "all" : undefined);
        }}
        showSearch
        searchLabel="Search Northwind Studio"
        searchPlaceholder="Projects, tasks, people"
        count={3}
        user={{ name: "Layla Haddad", email: "layla.haddad@northwind.example" }}
      />
      <div className="pattern-app__body">
        <div className="pattern-app__side">
          <SideNavigation
            label="Projects and workspace"
            title="Design team"
            sections={SECTIONS}
            currentId={top === "projects" ? page : ""}
            onNavigate={(id, _item, event) => {
              event.preventDefault();
              go("projects", id);
            }}
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
          />
        </div>
        <section className="pattern-app__content" aria-labelledby={headingId}>
          {crumbs.length > 1 ? (
            <div onClick={onCrumbClick}>
              <Breadcrumb label="Breadcrumb" items={crumbs} />
            </div>
          ) : null}
          <h3 id={headingId} ref={headingRef} tabIndex={-1} className="pattern-app__heading">
            {heading}
          </h3>
          {body}
        </section>
      </div>
    </div>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "Products with more than one level of structure: product areas in the top bar, pages within an area in the side navigation, views within a page in tabs.",
    "Use a breadcrumb when pages are nested two or more levels deep, and pagination for long lists people move through in order.",
  ],
  avoidWhen: ["A short site with five or six pages: a top bar alone is enough.", "Switching views of the same data on one page: use tabs or a segmented control, not navigation links."],
  anatomy: [
    { component: "TopBar", story: "Desktop", role: "Product areas, search, notifications and the account menu; links collapse behind “Menu” in narrow containers." },
    { component: "SideNavigation", story: "SaasWorkspace", role: "Pages within the current area, grouped, with an icon-rail mode." },
    { component: "Breadcrumb", story: "PageHeader", role: "Where the page sits in the hierarchy, with links to each level above." },
    { component: "Tabs", role: "Views within one page; they do not change the location." },
    { component: "Pagination", story: "UnderATable", role: "Moves through a long list of tasks." },
    { component: "Badge", role: "Task status in the list." },
  ],
  behaviour: [
    "Each navigation shows where people are: the current area in the top bar, the current page in the side navigation, and the last breadcrumb item as plain text.",
    "Choosing a link changes the page and moves focus to the new page’s heading; in a product, also update the document title and the URL.",
    "Tabs switch views in place with arrow keys and keep focus on the tab list; switching tabs or projects returns the list to page 1.",
    "At narrow widths the top bar’s links collapse behind “Menu”, the side navigation stacks above the content and pagination shows “Page 2 of 4”.",
  ],
  accessibility: [
    'Mark the current link with aria-current="page" in every navigation (top bar, side navigation, breadcrumb); tabs use aria-selected instead.',
    "Give every navigation landmark a distinct name: “Primary”, “Projects and workspace”, “Breadcrumb”, “Task pages”. Unnamed or duplicate names make the landmark list useless.",
    "Use one main landmark per page for the content. This example sits inside the documentation page’s main, so its content area is a region named by the page heading instead.",
    "Navigation links stay in plain Tab order (no arrow-key model); the side navigation’s groups are disclosure buttons with aria-expanded.",
  ],
  dos: [
    "Keep the same navigation in the same place on every page.",
    "Use short, distinct labels that match the page headings.",
    "Show counts that need attention (“Members, 2 pending invitations”) in the navigation.",
  ],
  donts: [
    "Don’t mark more than one link as current in the same navigation.",
    "Don’t use tabs to move between pages that have their own URLs.",
    "Don’t repeat the current page as a link in the breadcrumb.",
  ],
};

function NavigationPattern() {
  return (
    <Pattern
      title="Navigation"
      summary="How the top bar, side navigation, breadcrumb, tabs and pagination work together in one product frame: each answers a different “where am I?” question, and each marks the current location."
      guide={GUIDE}
    >
      <PatternExample description="Choose a project in the side navigation, go back up with the breadcrumb, switch tabs, page through the tasks, or pick another area in the top bar.">
        <WorkspaceFrame />
      </PatternExample>
    </Pattern>
  );
}

export const Navigation: StoryObj = {
  name: "Navigation",
  render: () => <NavigationPattern />,
};
