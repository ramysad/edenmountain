import { useId, type ReactNode, type Ref } from "react";
import { Icon } from "@uxms/components-react";
import { Specimen } from "../../support.js";
import migrations from "../../story-id-migrations.json" with { type: "json" };

/**
 * Shared frame for Level 5 pattern stories. A pattern is a recommended way to combine registered
 * components for a recurring problem: a live, interactive example followed by guidance (when to use,
 * anatomy with links to each component's story, behaviour, accessibility, do and don't).
 */

export const PATTERN_EYEBROW = "Level 5 · Patterns";

/** Fixed "today" so date-based examples render the same on every run. */
export const PATTERN_TODAY = "2026-10-29";

/** Resolves after `ms` milliseconds: stands in for a network request in the examples. */
export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Original Storybook titles of the linked stories. Their ids are pinned with `meta.id`, so they stay valid after a story moves level or into the Archive. */
export const COMPONENT_STORIES = {
  Alert: "Studio/3 Composites/Alert",
  Badge: "Studio/2 Primitives/Badge",
  Banner: "Studio/3 Composites/Banner",
  Breadcrumb: "Studio/2 Primitives/Breadcrumb",
  BulkActionBar: "Studio/3 Composites/Bulk action bar",
  Button: "Studio/2 Primitives/Button",
  Checkbox: "Studio/2 Primitives/Checkbox",
  CommandPalette: "Studio/4 Complex components/Command palette",
  ConfirmDialog: "Studio/4 Complex components/Confirm dialog",
  CreateEditForm: "Studio/4 Complex components/Create and edit form",
  DataTable: "Studio/4 Complex components/Data table",
  DatePicker: "Studio/4 Complex components/Date picker",
  DateRangePicker: "Studio/4 Complex components/Date range picker",
  Dialog: "Studio/4 Complex components/Dialog",
  Drawer: "Studio/4 Complex components/Drawer",
  DropdownMenu: "Studio/2 Primitives/Dropdown menu",
  EmptyState: "Studio/3 Composites/EmptyState",
  EmptyTableState: "Studio/3 Composites/EmptyTableState",
  ErrorState: "Studio/3 Composites/ErrorState",
  FilterBar: "Studio/4 Complex components/Filter bar",
  FormField: "Studio/3 Composites/Form field",
  IconButton: "Studio/2 Primitives/Icon button",
  Input: "Studio/2 Primitives/Input",
  Link: "Studio/2 Primitives/Link",
  Pagination: "Studio/2 Primitives/Pagination",
  Popover: "Studio/2 Primitives/Popover",
  ProgressStepper: "Studio/2 Primitives/Progress stepper",
  RadioGroup: "Studio/2 Primitives/Radio group",
  SearchInput: "Studio/3 Composites/Search input",
  SegmentedControl: "Studio/3 Composites/Segmented control",
  Select: "Studio/2 Primitives/Select",
  SettingsSection: "Studio/4 Complex components/Settings section",
  SideNavigation: "Studio/4 Complex components/Side navigation",
  Skeleton: "Studio/2 Primitives/Skeleton",
  SuccessConfirmation: "Studio/3 Composites/SuccessConfirmation",
  Switch: "Studio/2 Primitives/Switch",
  Table: "Studio/2 Primitives/Table",
  TableWithFilters: "Studio/4 Complex components/Table with filters",
  Tabs: "Studio/2 Primitives/Tabs",
  Textarea: "Studio/2 Primitives/Textarea",
  Toast: "Studio/2 Primitives/Toast",
  Tooltip: "Studio/2 Primitives/Tooltip",
  TopBar: "Studio/4 Complex components/Top bar",
  ValidationMessage: "Studio/2 Primitives/Validation message",
  Wizard: "Studio/4 Complex components/Wizard",
} as const;

export type PatternComponent = keyof typeof COMPONENT_STORIES;

const sanitize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:",.<>{}[\]\\/]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Storybook's story id: the sanitised title, "--", then the sanitised story name derived from the export name. */
export function storyId(title: string, exportName = "Playground"): string {
  const name = exportName.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return `${sanitize(title)}--${sanitize(name)}`;
}

/** Relative Storybook URL of a component story (opened in the top window, outside the canvas iframe). */
export function storyHref(component: PatternComponent, exportName?: string): string {
  const previous = storyId(COMPONENT_STORIES[component], exportName);
  const migration = Object.entries(migrations).find(([id]) => id === previous)?.[1];
  return migration
    ? `?path=/story/${migration.storyId}&args=scenario:${encodeURIComponent(migration.scenario)}`
    : `?path=/story/${previous}`;
}

export interface PatternAnatomyItem {
  component: PatternComponent;
  /** What the component does in this pattern. */
  role: ReactNode;
  /** Export name of the linked story (default "Playground"). */
  story?: string;
}

export interface PatternGuideProps {
  whenToUse: ReactNode[];
  /** Situations where another pattern fits better. */
  avoidWhen?: ReactNode[];
  /** Extra content under "When to use", e.g. a decision table. */
  decision?: ReactNode;
  anatomy: PatternAnatomyItem[];
  behaviour: ReactNode[];
  accessibility: ReactNode[];
  dos: ReactNode[];
  donts: ReactNode[];
}

function GuideList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="pattern-guide__list">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** Guidance under a pattern's live example. Component names are plain links to their stories. */
export function PatternGuide({ whenToUse, avoidWhen, decision, anatomy, behaviour, accessibility, dos, donts }: PatternGuideProps) {
  const id = useId();
  return (
    <section className="pattern-guide" aria-labelledby={`${id}-title`} lang="en">
      <h2 id={`${id}-title`} className="pattern-guide__title">
        Guidance
      </h2>
      <div className="pattern-guide__grid">
        <div className="pattern-guide__block pattern-guide__block--wide">
          <h3>When to use</h3>
          <GuideList items={whenToUse} />
          {avoidWhen && avoidWhen.length > 0 ? (
            <>
              <p className="pattern-guide__label">Choose something else when</p>
              <GuideList items={avoidWhen} />
            </>
          ) : null}
          {decision}
        </div>
        <div className="pattern-guide__block">
          <h3>Anatomy</h3>
          <ul className="pattern-guide__anatomy">
            {anatomy.map((item) => (
              <li key={`${item.component}-${item.story ?? ""}`}>
                <a className="pattern-guide__component" href={storyHref(item.component, item.story)} target="_top">
                  {item.component}
                </a>
                <span className="pattern-guide__role">{item.role}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="pattern-guide__block">
          <h3>Behaviour</h3>
          <GuideList items={behaviour} />
        </div>
        <div className="pattern-guide__block">
          <h3>Accessibility</h3>
          <GuideList items={accessibility} />
        </div>
        <div className="pattern-guide__block pattern-guide__block--wide">
          <h3>Do and don’t</h3>
          <div className="pattern-guide__pair">
            <div className="pattern-guide__verdict" data-verdict="do">
              <h4>
                <span className="pattern-guide__mark">
                  <Icon name="status.success" />
                </span>
                Do
              </h4>
              <GuideList items={dos} />
            </div>
            <div className="pattern-guide__verdict" data-verdict="dont">
              <h4>
                <span className="pattern-guide__mark">
                  <Icon name="status.error" />
                </span>
                Don’t
              </h4>
              <GuideList items={donts} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A titled live example (h2) of the pattern. */
export function PatternExample({ title = "Live example", description, children }: { title?: string; description?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="pattern-example" aria-labelledby={id} lang="en">
      <div className="pattern-example__head">
        <h2 id={id} className="pattern-example__title">
          {title}
        </h2>
        {description ? <p className="pattern-example__description">{description}</p> : null}
      </div>
      <div className="pattern-example__stage">{children}</div>
    </section>
  );
}

/** A titled panel (h3) inside an example, e.g. one state or one variant. */
export function PatternPanel({
  title,
  description,
  headingRef,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Gives the heading tabIndex=-1 so focus can move to it when the panel's content is removed. */
  headingRef?: Ref<HTMLHeadingElement>;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={["pattern-panel", className].filter(Boolean).join(" ")} aria-labelledby={id}>
      <h3 id={id} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="pattern-panel__title">
        {title}
      </h3>
      {description ? <p className="pattern-panel__description">{description}</p> : null}
      {children}
    </section>
  );
}

/** A pattern page: the Level 5 specimen header, the live example(s) and the guidance. */
export function Pattern({ title, summary, guide, children }: { title: string; summary: string; guide: PatternGuideProps; children: ReactNode }) {
  return (
    <Specimen eyebrow={PATTERN_EYEBROW} title={title} note={summary}>
      {children}
      <PatternGuide {...guide} />
    </Specimen>
  );
}
