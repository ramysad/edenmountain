import { useState, type CSSProperties, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  Accordion,
  AppShell,
  Badge,
  Button,
  Card,
  Checkbox,
  Cluster,
  Container,
  DescriptionList,
  DetailLayout,
  Grid,
  Input,
  Inline,
  Link,
  PageHeader,
  RadioGroup,
  Select,
  SocialLinks,
  SideNavigation,
  Stack,
  Table,
  Tabs,
  TopBar,
  type AppShellHeaderState,
  type SimpleTableColumn,
  type SimpleTableRow,
  type SideNavigationSection,
} from "@uxms/components-react";
import { TemplateCanvas } from "../6-templates/template-support.js";
import { EdenHomePage, EDEN_HOME_LINKS } from "./EdenHomePage.js";

const meta = {
  title: "Studio/7 Pages/Eden Mountain",
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    uxms: { system: "studio" },
  },
  globals: { uxmsTheme: "eden-mountain" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const PAGE: CSSProperties = {
  minBlockSize: "100vh",
  background: "var(--uxms-semantic-color-surface-page)",
  color: "var(--uxms-semantic-color-text-primary)",
};

const HEADER: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--uxms-semantic-space-inset-md)",
  flexWrap: "wrap",
  padding: "var(--uxms-semantic-space-inset-md)",
  borderBlockEnd: "1px solid var(--uxms-semantic-color-neutral-border-subtle)",
  background: "var(--uxms-brand-accent-950)",
  color: "var(--uxms-semantic-color-text-inverse)",
};

const BRAND: CSSProperties = {
  color: "inherit",
  fontSize: "var(--uxms-semantic-font-size-lg)",
  fontWeight: 700,
  textDecoration: "none",
};

const NAV: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "var(--uxms-semantic-space-inset-md)",
  flexWrap: "wrap",
};

const DARK_LINK: CSSProperties = { color: "var(--uxms-semantic-color-text-inverse)" };
const FOOTER_LOGO = new URL("../../../../src/assets/brand/logo-h.svg", import.meta.url).href;

const CONTENT: CSSProperties = {
  display: "grid",
  gap: "var(--uxms-semantic-space-inset-lg)",
  paddingBlock: "var(--uxms-semantic-space-inset-lg)",
};

const NOTE: CSSProperties = {
  margin: 0,
  color: "var(--uxms-semantic-color-text-secondary)",
  fontSize: "var(--uxms-semantic-font-size-sm)",
};

const ASSET_PLACEHOLDER: CSSProperties = {
  display: "grid",
  placeItems: "center",
  minBlockSize: "12rem",
  padding: "var(--uxms-semantic-space-inset-lg)",
  border: "1px dashed var(--uxms-semantic-color-border-strong)",
  borderRadius: "var(--uxms-semantic-radius-surface)",
  background: "var(--uxms-semantic-color-surface-sunken)",
  color: "var(--uxms-semantic-color-text-secondary)",
  textAlign: "center",
};

function SiteHeader() {
  return (
    <header style={HEADER}>
      <a href="#top" style={BRAND} aria-label="EdenMountain home">
        EdenMountain
      </a>
      <nav aria-label="Primary navigation" style={NAV}>
        <Link href="#enors" label="ENORs" underline="hover" style={DARK_LINK} />
        <Link href="#how-it-works" label="How it works" underline="hover" style={DARK_LINK} />
        <Link href="#about" label="About us" underline="hover" style={DARK_LINK} />
        <Link href="#press" label="Press" underline="hover" style={DARK_LINK} />
      </nav>
      <Cluster gap="spacing.xs">
        <Link href="#login" label="Login" underline="hover" style={DARK_LINK} />
        <Button size="sm" label="Register" />
      </Cluster>
    </header>
  );
}

function SiteFooter({ editorial = false }: { editorial?: boolean }) {
  const footerLinkProps = editorial ? { underline: "none" as const, className: "uxms-link--expand" } : { style: DARK_LINK };
  return (
    <footer
      style={{
        display: "grid",
        gap: "var(--uxms-semantic-space-inset-lg)",
        padding: editorial ? 0 : "var(--uxms-semantic-space-inset-lg)",
        borderBlockStart: editorial ? "none" : "1px solid var(--uxms-semantic-color-neutral-border-subtle)",
        background: editorial ? "transparent" : "var(--uxms-brand-accent-950)",
        color: "var(--uxms-semantic-color-text-inverse)",
      }}
    >
      <Grid minItemWidth="sm" gap="spacing.lg">
        {editorial ? (
          <a className="eden-homepage__footer-logo" href="#top" aria-label="EdenMountain home">
            <img src={FOOTER_LOGO} alt="" />
          </a>
        ) : <p style={{ ...BRAND, margin: 0 }}>EdenMountain</p>}
        <nav aria-label="Platform links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Platform</strong>
          <Link {...footerLinkProps} href={editorial ? EDEN_HOME_LINKS.browse : "#enors"} target={editorial ? "_top" : undefined} label="ENORs" />
          <Link {...footerLinkProps} href="#what-is-enor" label="What’s an ENOR" />
          <Link {...footerLinkProps} href={editorial ? EDEN_HOME_LINKS.howItWorks : "#how-it-works"} target={editorial ? "_top" : undefined} label="How it works" />
          <Link {...footerLinkProps} href="#faq" label="FAQ" />
          <Link {...footerLinkProps} href="#guides" label="Guides" />
        </nav>
        <nav aria-label="Company links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Company</strong>
          <Link {...footerLinkProps} href="#about" label="About EdenMountain" />
          <Link {...footerLinkProps} href="#contact" label="Contact us" />
          <Link {...footerLinkProps} href="#login" label="Login" />
          <Link {...footerLinkProps} href="#register" label="Register" />
        </nav>
        <nav aria-label="Legal links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Legal</strong>
          <Link {...footerLinkProps} href="#privacy" label="Privacy policy" />
          <Link {...footerLinkProps} href="#terms" label="Terms and conditions" />
          <Link {...footerLinkProps} href="#disclaimer" label="Disclaimer" />
          <Link {...footerLinkProps} href="#transfer-agreement" label="Transfer Agreement" />
        </nav>
      </Grid>
      {editorial && <SocialLinks label="EdenMountain social profiles" links={[
        { platform: "instagram", href: "#instagram" },
        { platform: "linkedin", href: "#linkedin" },
        { platform: "facebook", href: "#facebook" },
      ]} />}
      <p style={{ ...NOTE, color: "var(--uxms-semantic-color-text-inverse)" }}>{editorial ? "EdenMountain. All rights reserved." : "EdenMountain 2026. All rights reserved."}</p>
    </footer>
  );
}

const SELLER_NAVIGATION: SideNavigationSection[] = [
  {
    id: "seller",
    title: "Originator",
    items: [
      { id: "create-enor", label: "Create new ENOR", icon: "object.folder", href: "#create-enor" },
      { id: "dashboard", label: "Dashboard", icon: "object.dashboard", href: "#dashboard" },
      { id: "my-listings", label: "My listings", icon: "object.folder", href: "#my-listings" },
      { id: "transactions", label: "Transactions", icon: "object.calendar", href: "#transactions" },
      { id: "sales", label: "Sales", icon: "object.chart", href: "#sales" },
      { id: "payouts", label: "Payouts", icon: "object.chart", href: "#payouts" },
    ],
  },
  {
    id: "account",
    title: "Account",
    items: [
      { id: "brand-profile", label: "Brand profile", icon: "object.user", href: "#brand-profile" },
      { id: "company-details", label: "Company details", icon: "object.team", href: "#company-details" },
      { id: "account-details", label: "Account details", icon: "object.inbox", href: "#account-details" },
      { id: "payment-details", label: "Payment details", icon: "object.inbox", href: "#payment-details" },
      { id: "verification", label: "Verification", icon: "object.team", href: "#verification" },
    ],
  },
  {
    id: "help",
    title: "Help",
    items: [
      { id: "contact", label: "Contact EdenMountain", icon: "object.inbox", href: "#contact" },
      { id: "logout", label: "Log out", icon: "action.sign-out", href: "#logout" },
    ],
  },
];

function SellerHeader({ navToggle }: AppShellHeaderState) {
  return (
    <TopBar
      label="Marketplace"
      showSearch={false}
      brand={
        <Inline gap="spacing.sm">
          {navToggle}
          <a href="#brand-profile" style={{ ...BRAND, color: "var(--uxms-semantic-color-text-inverse)" }}>
            EdenMountain
          </a>
        </Inline>
      }
      links={[
        { id: "enors", label: "ENORs", href: "#enors" },
        { id: "how-it-works", label: "How it works", href: "#how-it-works" },
        { id: "about", label: "About us", href: "#about" },
        { id: "press", label: "Press", href: "#press" },
        { id: "cart", label: "Cart", href: "#cart" },
      ]}
      user={null}
      actions={
        <Button
          appearance="outline"
          size="sm"
          label="My account"
          style={{ background: "var(--uxms-semantic-color-surface-page)", color: "var(--uxms-semantic-color-text-primary)" }}
        />
      }
      style={SELLER_TOP_BAR_STYLE}
    />
  );
}

function SellerFooter() {
  return (
    <div
      style={{
        padding: "var(--uxms-semantic-space-inset-lg)",
        background: "var(--uxms-brand-accent-950)",
        color: "var(--uxms-semantic-color-text-inverse)",
      }}
    >
      <Grid minItemWidth="sm" gap="spacing.lg">
        <strong>EdenMountain</strong>
        <nav aria-label="Platform links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Platform</strong>
          <Link href="#enors" label="ENORs" style={DARK_LINK} />
          <Link href="#how-it-works" label="How it works" style={DARK_LINK} />
          <Link href="#faq" label="FAQ" style={DARK_LINK} />
        </nav>
        <nav aria-label="Company links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Company</strong>
          <Link href="#about" label="About us" style={DARK_LINK} />
          <Link href="#contact" label="Contact" style={DARK_LINK} />
        </nav>
        <nav aria-label="Legal links" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
          <strong>Legal</strong>
          <Link href="#privacy" label="Privacy policy" style={DARK_LINK} />
          <Link href="#terms" label="Terms and conditions" style={DARK_LINK} />
        </nav>
      </Grid>
    </div>
  );
}

const SELLER_TOP_BAR_STYLE = {
  "--uxms-component-top-bar-bg": "var(--uxms-brand-accent-950)",
  "--uxms-component-top-bar-fg": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-top-bar-border-color": "var(--uxms-brand-accent-950)",
  "--uxms-component-top-bar-link-current-fg": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-top-bar-link-current-indicator": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-button-tone-text": "var(--uxms-semantic-color-text-inverse)",
} as CSSProperties;

const SELLER_NAV_STYLE = {
  background: "var(--uxms-brand-accent-950)",
  color: "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-side-navigation-bg": "var(--uxms-brand-accent-950)",
  "--uxms-component-side-navigation-fg": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-side-navigation-muted": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-side-navigation-border-color": "var(--uxms-semantic-color-neutral-border-subtle)",
  "--uxms-component-navigation-item-fg": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-navigation-item-muted": "var(--uxms-semantic-color-text-inverse)",
  "--uxms-component-navigation-item-tone-bg": "var(--uxms-semantic-color-accent-bg)",
  "--uxms-component-navigation-item-tone-subtle": "var(--uxms-semantic-color-surface-page)",
  "--uxms-component-navigation-item-tone-text": "var(--uxms-semantic-color-text-primary)",
} as CSSProperties;

const SELLER_DASHBOARD_STYLE: CSSProperties = {
  background:
    "linear-gradient(115deg, var(--uxms-semantic-color-surface-accent-subtle), var(--uxms-semantic-color-surface-page), var(--uxms-semantic-color-surface-accent-subtle))",
};

function SellerDashboardShell({ children, currentId }: { children: ReactNode; currentId: string }) {
  return (
    <TemplateCanvas>
      <AppShell
        className="eden-page"
        header={SellerHeader}
        navigation={
          <SideNavigation
            label="Seller dashboard"
            header={<strong>Stage Test Design Company LLC</strong>}
            sections={SELLER_NAVIGATION}
            currentId={currentId}
            collapsible={false}
            style={SELLER_NAV_STYLE}
          />
        }
        footer={<SellerFooter />}
        padding="spacing.lg"
        skipLinkLabel="Skip to main content"
        navDrawerTitle="Seller dashboard navigation"
        style={SELLER_DASHBOARD_STYLE}
      >
        {children}
      </AppShell>
    </TemplateCanvas>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <TemplateCanvas>
      <div id="top" className="eden-page" style={PAGE}>
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </TemplateCanvas>
  );
}

export const Home: Story = {
  name: "Home",
  render: () => (
    <TemplateCanvas>
      <EdenHomePage footer={<SiteFooter editorial />} />
    </TemplateCanvas>
  ),
};

function AssetPlaceholder({ label, style }: { label: string; style?: CSSProperties }) {
  return (
    <div role="img" aria-label={label} style={{ ...ASSET_PLACEHOLDER, ...style }}>
      <p style={NOTE}>{label}</p>
    </div>
  );
}

function ListingCard({
  name,
  origin,
  originLocation,
  territory,
  status,
  industry,
}: {
  name: string;
  origin: string;
  originLocation: string;
  territory: string;
  status: string;
  industry: string;
}) {
  return (
    <Card media={false} titleLevel="h3" title={name} eyebrow={origin}>
      <Grid minItemWidth="sm" gap="spacing.md">
        <div>
          <p style={NOTE}>Originator location</p>
          <p style={{ marginBlock: "var(--uxms-space-1)" }}>{originLocation}</p>
          <p style={NOTE}>{industry}</p>
        </div>
        <div>
          <p style={NOTE}>ENOR location</p>
          <p style={{ marginBlock: "var(--uxms-space-1)" }}>{territory}</p>
          <Badge label={status} badgeVariant="subtle" tone="tone.neutral" />
        </div>
        <Stack gap="spacing.sm">
          <p style={{ margin: 0, fontWeight: 600 }}>Listed price</p>
          <p style={NOTE}>Register to see price</p>
          <Button size="sm" label="Register to see price" />
        </Stack>
      </Grid>
    </Card>
  );
}

const LISTING_TERRITORIES = ["California", "Texas", "New York"];

const LISTING_COLUMNS: SimpleTableColumn[] = [
  { key: "territory", label: "Territory", rowHeader: true },
  { key: "status", label: "Status" },
  { key: "details", label: "Details" },
  { key: "preferences", label: "Buyer preferences" },
  { key: "actions", label: "Actions" },
];

const LISTING_TABLE_STYLE = {
  "--uxms-component-simple-table-muted": "var(--uxms-semantic-color-text-primary)",
} as CSSProperties;

function MyListingsPage() {
  const [sortOrder, setSortOrder] = useState("urgency");
  const territories =
    sortOrder === "territory"
      ? [...LISTING_TERRITORIES].sort((a, b) => a.localeCompare(b))
      : LISTING_TERRITORIES;
  const listedRows: SimpleTableRow[] = territories.map((territory) => ({
    territory,
    status: <Badge label="Listed" badgeVariant="subtle" tone="tone.success" size="sm" />,
    details: "—",
    preferences: <Button size="sm" appearance="outline" label="Add buyer preferences" />,
    actions: <Button size="sm" appearance="outline" label="Edit listing" />,
  }));
  const tabs = [
    {
      id: "listed",
      label: "Listed (3)",
      content: (
        <Stack gap="spacing.md">
          <Cluster justify="end">
            <Select
              label="Sort by"
              defaultValue="urgency"
              options={[
                { value: "urgency", label: "Urgency" },
                { value: "territory", label: "Territory A–Z" },
              ]}
              onChange={(event) => setSortOrder(event.target.value)}
            />
          </Cluster>
          <Card
            media={false}
            titleLevel="h2"
            title="Listed"
            cornerActions={<Button size="sm" label="Create new ENOR" />}
          >
            <Table
              caption="Listed ENORs"
              captionHidden
              columns={LISTING_COLUMNS}
              fullWidth
              rows={listedRows}
              style={LISTING_TABLE_STYLE}
            />
            <p style={NOTE}>Reference prices are omitted where illegible; account actions are preview-only.</p>
          </Card>
        </Stack>
      ),
    },
    {
      id: "drafts",
      label: "Drafts and unpublished (1)",
      content: (
        <Card media={false} titleLevel="h2" title="Drafts and unpublished">
          <Table
            caption="Draft ENORs"
            captionHidden
            columns={LISTING_COLUMNS}
            fullWidth
            style={LISTING_TABLE_STYLE}
            rows={[
              {
                territory: "Draft ENOR",
                status: <Badge label="Draft" badgeVariant="subtle" tone="tone.neutral" size="sm" />,
                details: "Not published",
                preferences: "—",
                actions: <Button size="sm" appearance="outline" label="Continue draft" />,
              },
            ]}
          />
        </Card>
      ),
    },
    {
      id: "sold",
      label: "Sold (0)",
      content: (
        <Card media={false} titleLevel="h2" title="Sold">
          <Table
            caption="Sold ENORs"
            captionHidden
            columns={LISTING_COLUMNS}
            fullWidth
            style={LISTING_TABLE_STYLE}
            rows={[]}
            emptyMessage="No sold ENORs yet."
          />
        </Card>
      ),
    },
  ];

  return (
    <SellerDashboardShell currentId="my-listings">
      <Container containerWidth="xl" style={CONTENT}>
        <PageHeader
          title="My listings"
          breadcrumb={[{ label: "Dashboard", href: "#dashboard" }, { label: "My listings" }]}
          statusLabel=""
          description="Manage the ENORs you have listed and the offers they receive."
        />
        <Tabs
          adaptive
          defaultValue="listed"
          label="Listing status"
          tabsVariant="line"
          items={tabs}
        />
      </Container>
    </SellerDashboardShell>
  );
}

export const BrowseENORs: Story = {
  name: "Browse ENORs",
  render: () => (
    <PageFrame>
      <main id="enors">
        <section
          aria-label="World map and ENOR locations"
          style={{
            ...ASSET_PLACEHOLDER,
            minBlockSize: "13rem",
            borderRadius: 0,
          }}
        >
          <div>
            <p style={{ margin: 0, fontWeight: 600 }}>World map preview</p>
            <p style={NOTE}>Map tiles and location markers are not supplied.</p>
          </div>
        </section>
        <Container containerWidth="xl" style={CONTENT}>
          <PageHeader
            title="Browse ENORs"
            statusLabel=""
            description="Find a brand, country or industry across the ENOR marketplace."
          />
          <Link href="#what-is-enor" label="Learn more about ENORs and originators" />
          <Grid minItemWidth="md" gap="spacing.lg">
            <aside aria-label="Filters">
              <Card media={false} titleLevel="h2" title="Filters">
                <form
                  onSubmit={(event) => event.preventDefault()}
                  style={{ display: "grid", gap: "var(--uxms-space-3)" }}
                >
                  <Cluster justify="end" align="center">
                    <Button type="reset" appearance="outline" size="sm" label="Reset all filters" />
                  </Cluster>
                  <Input label="Originator Name" inputType="search" placeholder="Originator Name" />
                  <Select
                    label="ENORs Locations"
                    placeholder="Choose locations"
                    options={[
                      { value: "be", label: "Belgium" },
                      { value: "in", label: "India" },
                      { value: "ug", label: "Uganda" },
                    ]}
                  />
                  <Select
                    label="Originators Locations"
                    placeholder="Choose locations"
                    options={[
                      { value: "ad", label: "Andorra" },
                      { value: "pl", label: "Poland" },
                      { value: "ug", label: "Uganda" },
                    ]}
                  />
                  <fieldset style={{ display: "grid", gap: "var(--uxms-space-2)", border: 0, margin: 0, padding: 0 }}>
                    <legend style={{ fontWeight: 600 }}>Brand Industries</legend>
                    <Checkbox label="Accommodation and Food Services" />
                    <Checkbox label="Finance and Insurance" />
                    <Checkbox label="Information" />
                  </fieldset>
                  <fieldset style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--uxms-space-2)", border: 0, margin: 0, padding: 0 }}>
                    <legend style={{ gridColumn: "1 / -1", fontWeight: 600 }}>Price Range</legend>
                    <Input label="Minimum price" labelHidden placeholder="Min. price" />
                    <Input label="Maximum price" labelHidden placeholder="Max. price" />
                  </fieldset>
                  <Select
                    label="Repurchase Option"
                    placeholder="Any"
                    options={[
                      { value: "yes", label: "Yes" },
                      { value: "no", label: "No" },
                    ]}
                  />
                  <fieldset style={{ display: "grid", gap: "var(--uxms-space-2)", border: 0, margin: 0, padding: 0 }}>
                    <legend style={{ fontWeight: 600 }}>ENORs Status</legend>
                    <Checkbox label="Available for sale" />
                    <Checkbox label="Under offer" />
                    <Checkbox label="Sold" />
                  </fieldset>
                  <Button type="submit" label="Apply filters" />
                </form>
              </Card>
            </aside>
            <section aria-labelledby="results-heading" style={{ display: "grid", gap: "var(--uxms-space-4)" }}>
              <Cluster justify="between" align="center">
                <h2 id="results-heading" style={{ marginBlock: 0 }}>295 ENORs</h2>
                <Select
                  label="Sort by"
                  placeholder="Sort by…"
                  options={[
                    { value: "recent", label: "Most recent" },
                    { value: "price", label: "Listed price" },
                  ]}
                />
              </Cluster>
              <ListingCard
                name="AYDIN BRAND"
                origin="Originator · Verified"
                originLocation="Uganda"
                territory="Belgium"
                status="Under offer"
                industry="Accommodation and Food Services"
              />
              <ListingCard
                name="AYDIN BRAND"
                origin="Originator · Verified"
                originLocation="Uganda"
                territory="Afghanistan"
                status="Not open to operating opportunities"
                industry="Accommodation and Food Services"
              />
              <Card media={false} titleLevel="h2" title="See all 295 ENORs">
                <Stack gap="spacing.md">
                  <p style={{ margin: 0 }}>Create an account to see every ENOR, its price and full details. It takes 30 seconds.</p>
                  <Cluster gap="spacing.sm">
                    <Input label="Email address" inputType="email" placeholder="Email address" />
                    <Button label="Create account" />
                  </Cluster>
                  <p style={NOTE}>Already have an account? Log in to browse.</p>
                </Stack>
              </Card>
            </section>
          </Grid>
          <section
            aria-labelledby="request-heading"
            style={{
              display: "grid",
              gap: "var(--uxms-space-3)",
              padding: "var(--uxms-semantic-space-inset-lg)",
              borderRadius: "var(--uxms-semantic-radius-surface)",
              background: "var(--uxms-semantic-color-surface-inverse)",
              color: "var(--uxms-semantic-color-text-inverse)",
            }}
          >
            <h2 id="request-heading" style={{ margin: 0 }}>Can’t find what you’re looking for?</h2>
            <p style={{ margin: 0 }}>Tell us which brand, country or industry you’re searching for and we’ll help you find a match.</p>
            <Link href="#contact" label="Send us your request" style={DARK_LINK} />
          </section>
        </Container>
      </main>
    </PageFrame>
  ),
};

const HOW_IT_WORKS_STEPS = [
  {
    title: "Join the marketplace",
    body: "Sellers and buyers register to request access to the platform.",
  },
  {
    title: "List your ENORs",
    body: "Verified sellers create their business profiles and list their ENORs, or Enterprise Non-Operating Rights for sale, in various territories worldwide.",
  },
  {
    title: "Explore opportunities",
    body: "Verified buyers browse the ENORs of unique businesses with distinctive brands across the world.",
  },
  {
    title: "Reselling feature",
    body: "Buyers can resell the ENORs they buy right here on the EdenMountain platform.",
  },
  {
    title: "Find your perfect ENOR",
    body: "When a perfect match is found, buyers can make an offer and, on most listings, buy outright at the listed price. The transaction is complete.",
  },
  {
    title: "Enjoy effortless transactions",
    body: "Experience peace of mind with standard-form agreements and secure payment gateways that guarantee safe, trustworthy, and seamless transactions.",
  },
] as const;

export const HowItWorks: Story = {
  name: "How it works",
  render: () => (
    <PageFrame>
      <main id="how-it-works">
        <Container
          containerWidth="xl"
          style={{
            ...CONTENT,
            background: "linear-gradient(115deg, var(--uxms-semantic-color-surface-page), var(--uxms-semantic-color-surface-accent-subtle))",
          }}
        >
          <PageHeader title="How EdenMountain works" statusLabel="" />
          <section aria-label="Marketplace journey" style={{ display: "grid", gap: "var(--uxms-space-5)" }}>
            <div style={{ ...ASSET_PLACEHOLDER, minBlockSize: "16rem" }}>
              <p style={NOTE}>World map illustration not supplied.</p>
            </div>
            <Grid as="ol" minItemWidth="sm" gap="spacing.md" aria-label="Steps to buy or sell an ENOR">
              {HOW_IT_WORKS_STEPS.map((step, index) => (
                <li key={step.title}>
                  <Card media={false} eyebrow={`0${index + 1}`} titleLevel="h2" title={step.title}>
                    {step.body}
                  </Card>
                </li>
              ))}
            </Grid>
          </section>
          <section
            id="faq"
            aria-labelledby="how-it-works-faq"
            style={{ display: "grid", justifyItems: "center", gap: "var(--uxms-space-3)", textAlign: "center" }}
          >
            <p id="how-it-works-faq" style={NOTE}>For further details, please consult our FAQs.</p>
            <Button label="Start browsing" />
          </section>
        </Container>
      </main>
    </PageFrame>
  ),
};

export const BrandProfile: Story = {
  name: "Brand profile preview",
  render: () => (
    <SellerDashboardShell currentId="brand-profile">
        <Container containerWidth="lg" style={CONTENT}>
          <PageHeader
            title="Preview your brand"
            breadcrumb={[{ label: "Dashboard", href: "#dashboard" }, { label: "Brand Profile" }]}
            statusLabel=""
            description="This is how your brand appears on every ENOR you list. Price and territory are added for each ENOR."
          />
          <Card media={false} titleLevel="h2" title="Stone Bakery Co.">
            <Stack gap="spacing.lg">
              <AssetPlaceholder
                label="Stone Bakery Co. logo asset not supplied."
                style={{ inlineSize: "8rem", minBlockSize: "8rem" }}
              />
              <Grid minItemWidth="md" gap="spacing.sm">
                <Grid minItemWidth="sm" gap="spacing.xs">
                  <AssetPlaceholder label="Bakery shelves photo not supplied." style={{ minBlockSize: "5rem" }} />
                  <AssetPlaceholder label="Bread oven photo not supplied." style={{ minBlockSize: "5rem" }} />
                  <AssetPlaceholder label="Pastry photo not supplied." style={{ minBlockSize: "5rem" }} />
                  <AssetPlaceholder label="Bakery storefront photo not supplied." style={{ minBlockSize: "5rem" }} />
                </Grid>
                <AssetPlaceholder label="Bakery gallery image not supplied." style={{ minBlockSize: "20rem" }} />
              </Grid>
              <Card media={false} titleLevel="h3" title="Overview description">
                <p style={{ margin: 0 }}>
                  Stone Bakery Co. is an artisan bakery group founded in Austin, Texas in 2014. Every loaf is naturally
                  leavened and baked in stone-deck ovens each morning, alongside French pastries and seasonal cakes.
                  The group operates 24 bakery cafés across Texas and the Southwest and supplies hotels and
                  restaurants. Stage test data, not a real company.
                </p>
              </Card>
              <Card media={false} titleLevel="h3" title="Territories">
                <DescriptionList
                  kvLayout="inline"
                  items={[
                    { term: "Currently owned & operated in", details: "United States of America (18)" },
                    {
                      term: "Currently franchised in",
                      details: "United States of America (6), Canada (2), United Arab Emirates (3)",
                    },
                    { term: "Google Maps link", details: "Austin, Texas, USA" },
                  ]}
                />
              </Card>
              <Card media={false} titleLevel="h3" title="Company details">
                <DescriptionList
                  kvLayout="stacked"
                  dlColumns={2}
                  items={[
                    { term: "Since", details: "2014" },
                    { term: "Headquartered in", details: "Austin, Texas" },
                    { term: "Industry", details: "Accommodation and Food Services" },
                    { term: "Type of business", details: "Café" },
                    { term: "Online presence", details: "Not answered yet" },
                    { term: "Legal proceedings", details: "None" },
                  ]}
                />
              </Card>
              <Card media={false} titleLevel="h3" title="Your ENOR card">
                <Stack gap="spacing.md">
                  <p style={{ margin: 0 }}>
                    This is how buyers will see your ENOR in the ENORs list. The territory, terms and price come from
                    each ENOR you list.
                  </p>
                  <AssetPlaceholder label="ENOR listing image not supplied." style={{ minBlockSize: "10rem" }} />
                  <DescriptionList
                    kvLayout="inline"
                    items={[
                      { term: "ENOR location", details: "United Kingdom" },
                      { term: "Operating opportunities", details: "Seeking operating opportunities" },
                      { term: "Repurchase option", details: "20% per year for 5 years" },
                      { term: "Listed price", details: "Register to see price" },
                    ]}
                  />
                </Stack>
              </Card>
              <Cluster justify="end" gap="spacing.sm">
                <Button appearance="outline" label="Back to edit" />
                <Button label="Save brand profile" />
              </Cluster>
            </Stack>
          </Card>
        </Container>
    </SellerDashboardShell>
  ),
};

export const MyListings: Story = {
  name: "My listings",
  render: () => <MyListingsPage />,
};

export const ListYourENOR: Story = {
  name: "List your ENOR",
  render: () => (
    <SellerDashboardShell currentId="create-enor">
      <Container containerWidth="md" style={CONTENT}>
        <PageHeader
          title="List your ENOR"
          breadcrumb={[{ label: "Dashboard", href: "#dashboard" }, { label: "My listings", href: "#my-listings" }, { label: "List your ENOR" }]}
          statusLabel=""
          description="Choose a territory and set the terms for your listing."
        />
        <Card media={false} titleLevel="h2" title="Listing details">
          <form
            id="list-enor-form"
            onSubmit={(event) => event.preventDefault()}
            style={{ display: "grid", gap: "var(--uxms-space-4)" }}
          >
            <Select
              label="Territory"
              placeholder="Choose a country"
              options={[
                { value: "canada", label: "Canada" },
                { value: "united-kingdom", label: "United Kingdom" },
                { value: "united-states", label: "United States" },
              ]}
            />
            <RadioGroup
              label="Operating-opportunity preference"
              options={[
                { value: "seeking", label: "Seeking operating opportunities" },
                { value: "neutral", label: "Neutral towards operating opportunities" },
                { value: "not-open", label: "Not open to operating opportunities" },
              ]}
            />
            <Input
              label="Price (USD)"
              placeholder="0.00"
              inputProps={{ inputMode: "decimal" }}
              endAdornment={<span aria-hidden="true">USD</span>}
            />
            <Checkbox
              name="offersOnly"
              label="Offers only"
              description="Buyers must send an offer with their profile."
            />
            <Checkbox
              name="repurchaseOption"
              label="Add a repurchase option"
              description="Include optional repurchase terms for this ENOR."
            />
            <Cluster justify="end" gap="spacing.sm">
              <Button type="button" appearance="outline" label="Save as draft" />
              <Button type="submit" label="Review and publish" />
            </Cluster>
          </form>
          <p style={NOTE}>This prototype does not save drafts or publish listings.</p>
        </Card>
      </Container>
    </SellerDashboardShell>
  ),
};

export const ENORDetail: Story = {
  name: "ENOR detail",
  render: () => (
    <PageFrame>
      <Container containerWidth="xl" style={CONTENT}>
        <Link href="#enors" label="Back to all ENORs" />
        <DetailLayout
          mainId="enor-detail"
          header={
            <PageHeader
              title="Stone Bakery Co. (New York, USA)"
              breadcrumb={[{ label: "ENORs", href: "#enors" }, { label: "Stone Bakery Co." }]}
              statusLabel=""
              description="Originator · Verified"
            />
          }
          sidebarLabel="Market overview"
          sidebar={
            <Stack gap="spacing.md">
              <Card media={false} titleLevel="h2" title="Table of contents">
                <nav aria-label="On this page" style={{ display: "grid", gap: "var(--uxms-space-2)" }}>
                  <Link href="#business-overview" label="Business overview" />
                  <Link href="#company-operations" label="Company operations" />
                  <Link href="#faq" label="FAQ" />
                </nav>
              </Card>
              <Card media={false} titleLevel="h2" title="New York market overview">
                <DescriptionList
                  kvLayout="stacked"
                  items={[
                    { term: "Population", details: "20.0 million · decreased 0.6% since 2020" },
                    { term: "Median household income", details: "$89,210 · US median: $84,780" },
                    { term: "Gross domestic product", details: "$2.47 trillion · real growth of 2.5% in 2025" },
                    { term: "Coffee shops and snack bars", details: "7,169 establishments" },
                  ]}
                />
                <p style={NOTE}>Figures are from public sources and describe the territory’s market, not this brand.</p>
              </Card>
              <Card media={false} titleLevel="h2" title="Company information">
                <DescriptionList
                  kvLayout="stacked"
                  items={[
                    { term: "Company name", details: "Stage Test Design Company LLC" },
                    { term: "Company registration number", details: "STAGE-DESIGN-SELLER" },
                  ]}
                />
              </Card>
              <Card media={false} titleLevel="h2" title="Online presence">
                <p style={{ margin: 0 }}>Not answered yet</p>
              </Card>
            </Stack>
          }
        >
          <Stack gap="spacing.lg">
            <Grid minItemWidth="md" gap="spacing.md">
              <AssetPlaceholder label="Stone Bakery Co. product gallery not supplied." style={{ minBlockSize: "24rem" }} />
              <Card media={false} titleLevel="h2" title="Stone Bakery Co. ENOR">
                <Stack gap="spacing.md">
                  <Badge label="Under offer" badgeVariant="subtle" tone="tone.neutral" />
                  <DescriptionList
                    kvLayout="stacked"
                    items={[
                      { term: "ENOR location", details: "New York, USA" },
                      { term: "Listed price", details: "Register to see price" },
                      { term: "Originator’s preference", details: "Seeking operating opportunities" },
                      { term: "Repurchase option", details: "—" },
                    ]}
                  />
                  <Button label="Register to see price" />
                </Stack>
              </Card>
            </Grid>
            <Card media={false} titleLevel="h2" title="Business overview" id="business-overview">
              <Stack gap="spacing.md">
                <p style={{ margin: 0 }}>
                  Stone Bakery Co. is an artisan bakery group founded in Austin, Texas in 2014. Every loaf is naturally
                  leavened and baked in stone-deck ovens each morning, alongside French pastries and seasonal cakes.
                  The group operates 24 bakery cafés across Texas and the Southwest and supplies hotels and
                  restaurants. Stage test data, not a real company.
                </p>
                <DescriptionList
                  kvLayout="stacked"
                  dlColumns={2}
                  items={[
                    { term: "Headquartered in", details: "Austin, Texas" },
                    { term: "Since", details: "2014" },
                    { term: "Industry", details: "Accommodation and Food Services" },
                    { term: "Type of business", details: "Café" },
                    { term: "Currently owned & operated in", details: "United States of America (18)" },
                    {
                      term: "Currently franchised in",
                      details: "United States of America (6), Canada (2), United Arab Emirates (3)",
                    },
                    { term: "Legal proceedings", details: "None" },
                  ]}
                />
                <Grid minItemWidth="sm" gap="spacing.sm">
                  <AssetPlaceholder label="Bakery shelves photo not supplied." style={{ minBlockSize: "12rem" }} />
                  <AssetPlaceholder label="Bakery oven photo not supplied." style={{ minBlockSize: "12rem" }} />
                </Grid>
              </Stack>
            </Card>
            <section id="company-operations" aria-labelledby="operations-heading">
              <h2 id="operations-heading">Company operations</h2>
              <Accordion
                headingLevel="h3"
                items={[
                  { id: "company-operations-details", title: "Company operations", content: "Further operating details are available to registered buyers." },
                ]}
              />
            </section>
            <Card media={false} titleLevel="h2" title="Want to know more about Stone Bakery Co.?">
              <Stack gap="spacing.md">
                <p style={{ margin: 0 }}>Choose what you need. We ask the brand on your behalf and share the answers with you here.</p>
                <Cluster gap="spacing.xs">
                  {["Financial summary", "Team", "Growth plans", "Current territories and performance", "Legal and compliance"].map((item) => (
                    <Badge key={item} label={item} badgeVariant="subtle" tone="tone.neutral" />
                  ))}
                </Cluster>
                <Cluster gap="spacing.sm" align="center">
                  <Button label="Request information" />
                  <Link href="#book-a-call" label="Book a call with EdenMountain" />
                </Cluster>
              </Stack>
            </Card>
            <section id="faq" aria-labelledby="faq-heading">
              <h2 id="faq-heading">FAQ</h2>
              <Accordion
                headingLevel="h3"
                items={[
                  { id: "faq-more-information", title: "Where can I find more information about this business or this ENOR?", content: "FAQ answer copy pending approval." },
                  { id: "faq-verified", title: "Has this seller been verified?", content: "FAQ answer copy pending approval." },
                  { id: "faq-diligence", title: "Is the Buyer responsible for due diligence on this business and ENOR?", content: "FAQ answer copy pending approval." },
                  { id: "faq-inaccurate", title: "What happens if a listing is inaccurate?", content: "FAQ answer copy pending approval." },
                  { id: "faq-concern", title: "I have a question or concern that isn’t answered here.", content: "Contact EdenMountain for further information." },
                ]}
              />
            </section>
            <Card media={false} titleLevel="h2" title="All Stone Bakery Co. ENORs">
              <Grid minItemWidth="sm" gap="spacing.md">
                <ListingCard
                  name="Stone Bakery Co. (Texas, USA)"
                  origin="Stone Bakery Co. ENOR"
                  originLocation="Austin, Texas"
                  territory="Texas, USA"
                  status="Available"
                  industry="Accommodation and Food Services"
                />
                <ListingCard
                  name="Stone Bakery Co. (California, USA)"
                  origin="Stone Bakery Co. ENOR"
                  originLocation="Austin, Texas"
                  territory="California, USA"
                  status="Available"
                  industry="Accommodation and Food Services"
                />
              </Grid>
            </Card>
          </Stack>
        </DetailLayout>
      </Container>
    </PageFrame>
  ),
};
