// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState, type ReactNode } from "react";
import { checkRules } from "@uxms/component-registry";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";
import { Alert, Avatar, AvatarGroup, Banner, Button, EmptyState, EmptyTableState, ErrorState, Stat, SuccessConfirmation } from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

describe("Alert", () => {
  it("is plain content by default, with an icon and a visually hidden status word", async () => {
    const { container } = render(<Alert alertStatus="warning" title="Storage almost full" description="Archive old files." />);
    const alert = container.querySelector(".uxms-alert")!;
    expect(alert.getAttribute("role")).toBeNull();
    expect(alert.getAttribute("data-status")).toBe("warning");
    expect(alert.getAttribute("data-variant")).toBe("subtle");
    expect(screen.getByText("Storage almost full").textContent).toBe("Warning: Storage almost full");
    expect(alert.querySelector('[data-icon="status.warning"]')?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses role=alert only for live errors and role=status for other live messages", async () => {
    const { container } = render(
      <div>
        <Alert alertStatus="error" live title="Payment failed" />
        <Alert alertStatus="success" live title="Saved" alertVariant="solid" />
      </div>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Error: Payment failed");
    expect(screen.getByRole("status").textContent).toContain("Success: Saved");
    expect(container.querySelector('[data-variant="solid"]')).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("dismisses with the named button, calls back and keeps focus on the page", async () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <div>
        <Alert alertStatus="info" title="New features" dismissible onDismiss={onDismiss} actions={<Button size="sm" label="Learn more" />} />
        <button type="button">Next control</button>
      </div>,
    );
    expect(screen.getByRole("button", { name: "Learn more" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".uxms-alert")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Next control" }));
  });

  it("respects controlled visibility", () => {
    const { container } = render(<Alert title="Hidden" open={false} />);
    expect(container.querySelector(".uxms-alert")).toBeNull();
  });
});

describe("registry rules", () => {
  const ctx = createDefaultStudioContext();
  const rules = (component: string, values: Record<string, unknown>) => checkRules(ctx.components.require(component), { ...ctx.components.defaults(component), ...values } as never).map((v) => v.rule);

  it("passes with registry defaults", () => {
    for (const id of ["alert", "banner", "empty-state", "error-state", "success-confirmation", "stat", "avatar-group", "empty-table-state"]) expect(rules(id, {}), id).toEqual([]);
  });

  it("requires titles and warns about interrupting announcements", () => {
    expect(rules("alert", { live: true, alertStatus: "info" })).toContain("live-non-error");
    expect(rules("alert", { live: true, alertStatus: "error" })).not.toContain("live-non-error");
    expect(rules("alert", { title: "", description: "" })).toContain("alert-needs-content");
    for (const id of ["empty-state", "error-state", "success-confirmation"]) expect(rules(id, { title: "" }), id).toContain("title-required");
    expect(rules("banner", { title: "" })).toContain("banner-needs-title");
    expect(rules("banner", { sticky: true })).toContain("sticky-dismissible");
    expect(rules("stat", { statValue: "" })).toContain("stat-needs-value");
    expect(rules("stat", { statValue: "", loading: true })).not.toContain("stat-needs-value");
    expect(rules("avatar-group", { label: "" })).toContain("label-required");
  });
});

describe("Banner", () => {
  it("is a region named by its title with a link action", async () => {
    const { container } = render(<Banner alertStatus="warning" title="Trial ends in 3 days" description="Choose a plan." action={{ label: "Compare plans", href: "/plans" }} sticky dismissible />);
    const region = screen.getByRole("region", { name: "Trial ends in 3 days" });
    expect(region.getAttribute("data-sticky")).toBe("true");
    expect(region.textContent).toContain("Warning:");
    expect(within(region).getByRole("link", { name: "Compare plans" }).getAttribute("href")).toBe("/plans");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders a button action and hides itself on dismiss, moving focus onwards", () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    render(
      <div>
        <Banner title="Data sync paused" alertStatus="error" action={{ label: "Reconnect", onClick }} dismissible onDismiss={onDismiss} />
        <a href="#main">Skip to content</a>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("region")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Skip to content" }));
  });
});

describe("EmptyState", () => {
  it("renders a heading at the chosen level with primary and secondary actions", async () => {
    const onCreate = vi.fn();
    const { container } = render(
      <EmptyState
        headingLevel="h3"
        title="No projects yet"
        description="Create a project to get started."
        primaryAction={{ label: "Create project", iconStart: "action.add", onClick: onCreate }}
        secondaryAction={{ label: "Import from CSV", href: "/import" }}
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "No projects yet" })).toBeTruthy();
    expect(container.querySelector('[data-icon="status.empty"]')?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    const link = screen.getByRole("link", { name: "Import from CSV" });
    expect(link.getAttribute("href")).toBe("/import");
    expect(link.className).toContain("uxms-button");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows an illustration instead of the icon, or a framed icon with media", () => {
    const { container, rerender } = render(<EmptyState title="Empty" media={<svg data-testid="art" aria-hidden="true" />} />);
    expect(screen.getByTestId("art")).toBeTruthy();
    expect(container.querySelector('[data-icon="status.empty"]')).toBeNull();
    rerender(<EmptyState title="Empty" media align="start" size="lg" />);
    const root = container.querySelector(".uxms-empty-state")!;
    expect(root.getAttribute("data-align")).toBe("start");
    expect(root.getAttribute("data-size")).toBe("lg");
    expect(container.querySelector('.uxms-empty-state__media[data-kind="framed"]')).not.toBeNull();
  });
});

describe("ErrorState", () => {
  it("offers Try again, a support link and collapsed technical details", async () => {
    const onRetry = vi.fn();
    const { container } = render(<ErrorState title="We couldn't load your projects" description="Try again." details={"503 Service Unavailable\nRequest ID: abc"} onRetry={onRetry} supportHref="/support" />);
    expect(container.querySelector(".uxms-error-state")?.getAttribute("role")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "We couldn't load your projects" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Contact support" }).getAttribute("href")).toBe("/support");
    const toggle = screen.getByRole("button", { name: "Technical details" });
    expect(toggle.closest(".uxms-disclosure")).toBeTruthy();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const log = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(log.hidden).toBe(true);
    expect(log.textContent).toContain("Request ID: abc");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(log.hidden).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("announces itself when live and reports the busy retry", async () => {
    const { container, rerender } = render(<ErrorState live title="Upload failed" onRetry={() => {}} />);
    expect(screen.getByRole("alert").textContent).toContain("Upload failed");
    rerender(<ErrorState live loading title="Upload failed" onRetry={() => {}} />);
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Trying again…");
    rerender(<ErrorState loading title="Upload failed" onRetry={() => {}} />);
    expect(screen.getByRole("status").textContent).toBe("Trying again…");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("SuccessConfirmation", () => {
  it("moves focus to its heading on mount when autoFocus is on", async () => {
    function Flow() {
      const [done, setDone] = useState(false);
      return done ? (
        <SuccessConfirmation autoFocus title="Application submitted" items={[{ label: "Reference", value: "APP-0412" }, { label: "Plan", value: "Team" }]} primaryAction={{ label: "Go to dashboard", href: "/dashboard" }} />
      ) : (
        <button type="button" onClick={() => setDone(true)}>
          Submit
        </button>
      );
    }
    const { container } = render(<Flow />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    const heading = screen.getByRole("heading", { level: 2, name: "Application submitted" });
    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(heading);
    expect(within(container.querySelector("dl")!).getByText("Reference").tagName).toBe("DT");
    expect(screen.getByText("APP-0412").tagName).toBe("DD");
    expect(screen.getByRole("link", { name: "Go to dashboard" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("leaves focus alone without autoFocus", () => {
    render(<SuccessConfirmation title="Saved" headingLevel="h3" />);
    expect(document.activeElement).toBe(document.body);
    expect(screen.getByRole("heading", { level: 3, name: "Saved" })).toBeTruthy();
  });
});

describe("Stat", () => {
  it("is a named group whose change is read with its direction", async () => {
    const { container } = render(<Stat label="Monthly active users" value="12,480" delta={8.2} comparison="vs last month" series={[3, 5, 4, 8]} />);
    const group = screen.getByRole("group", { name: "Monthly active users" });
    expect(group.textContent).toContain("12,480");
    expect(group.textContent).toContain("increased by 8.2% vs last month");
    expect(group.getAttribute("data-trend")).toBe("up");
    expect(group.getAttribute("data-sentiment")).toBe("good");
    expect(group.querySelector('[data-icon="action.sort-ascending"]')?.classList.contains("uxms-icon--mirror")).toBe(false);
    const sparkline = group.querySelector("svg.uxms-stat__sparkline")!;
    expect(sparkline.getAttribute("aria-hidden")).toBe("true");
    expect(sparkline.querySelector("polyline")?.getAttribute("points")?.split(" ")).toHaveLength(4);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("derives the trend from a negative delta and inverts the sentiment when lower is better", () => {
    render(<Stat label="Median load" value="1.2" unit="s" delta={-18} invertTrend />);
    const group = screen.getByRole("group", { name: "Median load" });
    expect(group.getAttribute("data-trend")).toBe("down");
    expect(group.getAttribute("data-sentiment")).toBe("good");
    expect(group.textContent).toContain("decreased by 18%");
    expect(group.querySelector(".uxms-stat__unit")?.textContent).toBe(" s");
  });

  it("shows skeletons and aria-busy while loading", async () => {
    const { container } = render(<Stat label="Revenue" value="" loading />);
    const group = screen.getByRole("group", { name: "Revenue" });
    expect(group.getAttribute("aria-busy")).toBe("true");
    expect(group.querySelector(".uxms-skeleton")?.getAttribute("aria-hidden")).toBe("true");
    expect(group.querySelector(".uxms-stat__value")).toBeNull();
    expect(group.textContent).toContain("Loading");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("AvatarGroup", () => {
  const people = ["Layla Haddad", "Omar Khalil", "Maya Saab", "Karim Aoun", "Nour Fares", "Rami Tannous"].map((name) => ({ name }));

  it("shows the first avatars and an overflow button named “and N more” that reveals the rest", async () => {
    const { container } = render(<AvatarGroup label="Project members" people={people} max={4} />);
    const group = screen.getByRole("group", { name: "Project members" });
    expect(within(group).getAllByRole("img")).toHaveLength(4);
    const more = screen.getByRole("button", { name: "and 2 more" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("[title]")).toBeNull();
    const list = document.getElementById(more.getAttribute("aria-controls")!)!;
    expect(list.hidden).toBe(true);
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(list.hidden).toBe(false);
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Nour Fares", "Rami Tannous"]);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(more, { key: "Escape" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
  });

  it("accepts Avatar children and has no overflow when everyone fits", () => {
    render(
      <AvatarGroup label="Leads" size="sm">
        <Avatar label="Layla Haddad" />
        <Avatar label="Omar Khalil" />
      </AvatarGroup>,
    );
    const group = screen.getByRole("group", { name: "Leads" });
    expect(group.getAttribute("data-size")).toBe("sm");
    expect(within(group).getAllByRole("img")).toHaveLength(2);
    expect(group.querySelectorAll('.uxms-avatar[data-size="sm"]')).toHaveLength(2);
    expect(within(group).queryByRole("button")).toBeNull();
  });
});

describe("EmptyTableState", () => {
  function table(body: ReactNode, busy = false) {
    return (
      <table aria-busy={busy || undefined}>
        <caption>Invoices</caption>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Customer</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    );
  }

  it("renders a full-width row with Clear filters for no results", async () => {
    const onClear = vi.fn();
    const { container } = render(table(<EmptyTableState emptyReason="no-results" colSpan={3} live onClearFilters={onClear} />));
    const cell = container.querySelector("tbody td")!;
    expect(cell.getAttribute("colspan")).toBe("3");
    expect(screen.getByRole("status").textContent).toContain("No results match your filters");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("offers Try again for errors and announces them when live", async () => {
    const onRetry = vi.fn();
    const { container } = render(table(<EmptyTableState emptyReason="error" colSpan={3} live title="We couldn't load invoices" onRetry={onRetry} />));
    expect(screen.getByRole("alert").textContent).toContain("We couldn't load invoices");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders skeleton rows with a cell per column while loading", async () => {
    const { container } = render(table(<EmptyTableState emptyReason="loading" colSpan={3} skeletonRows={4} />, true));
    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(4);
    expect(rows[0]!.querySelectorAll("td")).toHaveLength(3);
    expect(rows[0]!.textContent).toBe("Loading rows…");
    expect(container.querySelectorAll("tbody .uxms-skeleton[aria-hidden='true']")).toHaveLength(12);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("works standalone, with an action for no data", async () => {
    const onAdd = vi.fn();
    const { container } = render(<EmptyTableState action={{ label: "Add invoice", onClick: onAdd }} />);
    const panel = container.querySelector(".uxms-empty-table-state")!;
    expect(panel.tagName).toBe("DIV");
    expect(panel.getAttribute("data-reason")).toBe("no-data");
    expect(panel.textContent).toContain("No records yet");
    fireEvent.click(screen.getByRole("button", { name: "Add invoice" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });
});
