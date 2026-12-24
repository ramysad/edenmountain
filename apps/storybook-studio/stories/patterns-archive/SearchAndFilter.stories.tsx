import { useMemo, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  DataTable,
  EMPTY_FILTER_VALUE,
  EmptyTableState,
  FilterBar,
  Link,
  SAMPLE_PROJECT_COLUMNS,
  SAMPLE_PROJECT_FILTERS,
  SAMPLE_PROJECTS,
  SearchInput,
  filterTableRows,
  type FilterBarValue,
  type ProjectRecord,
} from "@uxms/components-react";
import { Pattern, PatternExample, delay, type PatternGuideProps } from "../5-patterns/pattern-guide.js";

const meta = {
  title: "Studio/Patterns archive/Search and filter",
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;

interface HelpArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
}

const ARTICLES: HelpArticle[] = [
  { id: "billing-cycle", title: "Change your billing cycle", category: "Billing", summary: "Switch between monthly and yearly billing. The change applies at your next renewal." },
  { id: "refunds", title: "Request a refund", category: "Billing", summary: "Unused yearly plans can be refunded within 14 days of the charge." },
  { id: "invoices", title: "Download past invoices", category: "Billing", summary: "Every invoice is available as a PDF under Settings, then Billing." },
  { id: "invite", title: "Invite people to your workspace", category: "Team", summary: "Send email invitations or share a join link limited to your company domain." },
  { id: "roles", title: "Understand member roles", category: "Team", summary: "Owners, admins and members have different permissions for billing and projects." },
  { id: "two-step", title: "Turn on two-step verification", category: "Security", summary: "Protect your account with an authenticator app or a security key." },
  { id: "export", title: "Export your workspace data", category: "Data", summary: "Download projects, tasks and comments as CSV or JSON files." },
  { id: "delete", title: "Delete a workspace", category: "Data", summary: "Owners can delete a workspace. It is removed permanently after 30 days." },
];

function matchArticles(query: string): HelpArticle[] {
  const words = query.toLocaleLowerCase("en").split(/\s+/).filter(Boolean);
  if (words.length === 0) return ARTICLES;
  return ARTICLES.filter((article) => {
    const haystack = `${article.title} ${article.category} ${article.summary}`.toLocaleLowerCase("en");
    return words.every((word) => haystack.includes(word));
  });
}

const articleCount = (count: number) => `${count} ${count === 1 ? "article" : "articles"}`;

/** Submit-to-search over a short list: the query runs on Enter or the Search button, like a server request. */
function HelpCentreSearch() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const [text, setText] = useState("billing");
  const [query, setQuery] = useState("billing");
  const [searching, setSearching] = useState(false);
  const results = useMemo(() => matchArticles(query), [query]);

  const search = async (value: string) => {
    const ticket = ++request.current;
    setSearching(true);
    await delay(600);
    if (ticket !== request.current) return;
    setQuery(value.trim());
    setSearching(false);
  };
  const showAll = () => {
    request.current += 1;
    setSearching(false);
    setText("");
    setQuery("");
    // The button that was pressed disappears with the empty state, so focus goes back to the field.
    wrapRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };

  return (
    <div ref={wrapRef} className="pattern-stack">
      <SearchInput
        label="Search help articles"
        description="Search titles, topics and summaries, for example “invoice” or “two-step”."
        showSubmit
        loading={searching}
        loadingLabel="Searching articles…"
        value={text}
        onValueChange={(value) => {
          setText(value);
          if (!value) showAll();
        }}
        onSearch={search}
        style={{ maxInlineSize: "34rem" }}
      />
      <p className="pattern-status" role="status">
        {query ? `${articleCount(results.length)} match “${query}”` : `${articleCount(results.length)}`}
      </p>
      {results.length > 0 ? (
        <ul className="pattern-results" aria-label="Help articles" aria-busy={searching || undefined}>
          {results.map((article) => (
            <li key={article.id} className="pattern-result">
              <h3 className="pattern-result__title">
                <Link href={`#help-${article.id}`} label={article.title} />
              </h3>
              <p className="pattern-result__meta">{article.category}</p>
              <p className="pattern-result__summary">{article.summary}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyTableState
          emptyReason="no-results"
          title={`No articles match “${query}”`}
          description="Check the spelling, or try a broader word such as “billing” or “team”."
          onClearFilters={showAll}
          clearFiltersLabel="Show all articles"
        />
      )}
    </div>
  );
}

/** Search plus filters over a paginated table, with the result count and a no-results state inside the table. */
function ProjectFinder() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState<FilterBarValue>({ query: "", filters: { status: "at-risk" } });
  const [page, setPage] = useState(1);
  const rows = useMemo(() => filterTableRows<ProjectRecord>(SAMPLE_PROJECTS, { columns: SAMPLE_PROJECT_COLUMNS, filters: SAMPLE_PROJECT_FILTERS, value, locale: "en" }), [value]);
  const change = (next: FilterBarValue) => {
    setValue(next);
    setPage(1);
  };
  const clearAll = () => {
    change(EMPTY_FILTER_VALUE);
    wrapRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };
  const filterCount = Object.values(value.filters).filter((entry) => (Array.isArray(entry) ? entry.length > 0 : Boolean(entry))).length;

  return (
    <div ref={wrapRef} className="pattern-stack">
      <FilterBar
        label="Filter projects"
        labels={{ search: "Search projects" }}
        placeholder="Name, owner or tag"
        filters={SAMPLE_PROJECT_FILTERS}
        value={value}
        onValueChange={change}
        resultCount={rows.length}
      />
      <DataTable<ProjectRecord>
        caption="Projects"
        columns={SAMPLE_PROJECT_COLUMNS}
        rows={rows}
        rowKey={(project) => project.id}
        sortable
        defaultSort={{ key: "due", direction: "ascending" }}
        pageSize={5}
        page={page}
        onPageChange={setPage}
        locale="en"
        emptyState={
          <EmptyTableState
            emptyReason="no-results"
            title={value.query.trim() ? `No projects match “${value.query.trim()}”` : "No projects match these filters"}
            description={
              filterCount > 0
                ? `${filterCount === 1 ? "1 filter is" : `${filterCount} filters are`} active. Remove a filter or search for something else.`
                : "Check the spelling or search for an owner or tag instead."
            }
            onClearFilters={clearAll}
            clearFiltersLabel="Clear search and filters"
          />
        }
      />
    </div>
  );
}

const GUIDE: PatternGuideProps = {
  whenToUse: [
    "People need to find a few items in a collection that is longer than about one screen.",
    "Search when people know words from the item (a name, an ID); filter when they know its attributes (status, owner, tag). Offer both when they think in both.",
    "Filter as people type when the data is already on the page; search on submit (Enter or a Search button) when every query is a server request.",
  ],
  avoidWhen: ["The whole collection fits on one screen: sorting or grouping is enough.", "People act on many items at once rather than finding one: combine this with Bulk actions."],
  anatomy: [
    { component: "SearchInput", role: "Search landmark around a labelled field; Clear search and Escape empty it, Enter submits." },
    { component: "FilterBar", role: "Search plus select and multi-select filters, removable filter tags, Clear all and the announced result count." },
    { component: "DataTable", role: "Captioned, sortable, paginated results in their own scroll region." },
    { component: "EmptyTableState", role: "The no-results panel, with one action that clears the search and filters." },
    { component: "Link", role: "Each search result opens the article." },
    { component: "TableWithFilters", role: "The same table variant pre-assembled, adding saved views and bulk actions." },
  ],
  behaviour: [
    "Changing the search or a filter returns to page 1, so results never open on an empty page.",
    "Every active filter is shown as a tag. Removing a tag moves focus to the next tag, or to the search field when none are left.",
    "Keep the count visible next to the results (“4 results”), not only announced.",
    "With no results, echo what did not match and offer one way out. After “Clear search and filters”, move focus to the search field: the button that was pressed has disappeared.",
    "Keep the query and filters when people come back to the list (in a product, store them in the URL).",
  ],
  accessibility: [
    "Each search field is its own search landmark named by its label (“Search help articles”, “Search projects”), so two searches on one page stay distinguishable.",
    'Announce the result count once, politely, in a role="status" element after the results change. Do not make the no-results panel a second live region.',
    "While a server search runs, SearchInput sets aria-busy and announces “Searching articles…”; the results list is marked aria-busy too.",
    "The table is a captioned, focusable scroll region, so keyboard users can scroll wide results at 320 CSS pixels.",
  ],
  dos: [
    "Echo the query in the no-results message: No articles match “refnud”.",
    "Show active filters as removable tags with a single Clear all.",
    "Keep filters visible on wide screens and collapse them behind “Filters (2)” in narrow containers.",
  ],
  donts: [
    "Don’t clear the search or the filters silently when the data refreshes.",
    "Don’t show an empty table without an explanation, or a no-results message without a way out.",
    "Don’t use placeholder text as the only label of the search field.",
  ],
};

function SearchAndFilterPattern() {
  return (
    <Pattern
      title="Search and filter"
      summary="Help people narrow a long collection to the few items they need: a labelled search, filters shown as removable tags, a visible and announced result count, and a no-results state that always offers a way back."
      guide={GUIDE}
    >
      <PatternExample title="Search a list" description="Submit to search: the query runs on Enter or the Search button, like a server request. Try “invoice”, then something that does not exist.">
        <HelpCentreSearch />
      </PatternExample>
      <PatternExample
        title="Search and filter a table"
        description="Filters apply as you change them. Remove the “Status: At risk” tag, combine owners and tags, or search for “zebra” to reach the no-results state."
      >
        <ProjectFinder />
      </PatternExample>
    </Pattern>
  );
}

export const SearchAndFilter: StoryObj = {
  name: "Search and filter",
  render: () => <SearchAndFilterPattern />,
};
