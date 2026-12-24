import type { CSSProperties } from "react";
import { Accordion, Button, Card, Cluster, Grid, Inline, Link, List, ListItem, MarketingSection, Stack, Stat } from "@uxms/components-react";

const BRAND: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--uxms-space-2)",
  color: "inherit",
  fontWeight: 700,
  fontSize: "var(--uxms-semantic-font-size-lg)",
  textDecoration: "none",
};
const MARK: CSSProperties = {
  display: "inline-grid",
  placeItems: "center",
  inlineSize: "var(--uxms-semantic-size-control-sm)",
  blockSize: "var(--uxms-semantic-size-control-sm)",
  borderRadius: "var(--uxms-semantic-radius-control)",
  background: "var(--uxms-semantic-color-accent-bg)",
  color: "var(--uxms-semantic-color-accent-fg)",
};
const FOOTER_HEADING: CSSProperties = { margin: 0, color: "var(--uxms-semantic-color-text-primary)", fontSize: "var(--uxms-semantic-font-size-sm)", fontWeight: 600 };
const LINK_LIST: CSSProperties = { display: "grid", gap: "var(--uxms-space-2)", margin: 0, padding: 0, listStyle: "none" };

/** Site header content: brand, a labelled navigation and the calls to action. */
export const SITE_HEADER = (
  <>
    <a href="#home" style={BRAND}>
      <span style={MARK} aria-hidden="true">
        A
      </span>
      Acme Cloud
    </a>
    <nav aria-label="Primary">
      <Cluster as="ul" gap="spacing.md">
        <li>
          <Link href="#features" label="Features" underline="hover" />
        </li>
        <li>
          <Link href="#pricing" label="Pricing" underline="hover" />
        </li>
        <li>
          <Link href="#customers" label="Customers" underline="hover" />
        </li>
        <li>
          <Link href="#docs" label="Docs" underline="hover" />
        </li>
      </Cluster>
    </nav>
    <Inline gap="spacing.sm">
      <Link href="#sign-in" label="Sign in" underline="hover" />
      <Button size="sm" label="Start free trial" />
    </Inline>
  </>
);

function FooterColumn({ title, links }: { title: string; links: string[] }) {
  return (
    <nav aria-label={title} style={{ display: "grid", gap: "var(--uxms-space-3)", alignContent: "start" }}>
      <h2 style={FOOTER_HEADING}>{title}</h2>
      <ul style={LINK_LIST}>
        {links.map((label) => (
          <li key={label}>
            <Link href={`#${label.toLowerCase().replace(/\s+/g, "-")}`} label={label} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Footer content: link columns and the legal line. */
export const SITE_FOOTER = (
  <Stack gap="spacing.lg">
    <Grid minItemWidth="sm" gap="spacing.lg">
      <FooterColumn title="Product" links={["Features", "Pricing", "Changelog", "Status"]} />
      <FooterColumn title="Company" links={["About", "Careers", "Press kit", "Contact"]} />
      <FooterColumn title="Resources" links={["Docs", "Guides", "Community", "Accessibility"]} />
    </Grid>
    <p style={{ margin: 0 }}>© 2026 Acme Cloud, Inc. All rights reserved.</p>
  </Stack>
);

/** Hero, features, proof, pricing, FAQ and call-to-action sections. */
export function MarketingSections() {
  return (
    <>
      <MarketingSection
        headingLevel="h1"
        size="lg"
        sectionTone="accent"
        align="center"
        eyebrow="New · Acme Cloud 3.0"
        title="Plan, build and ship together"
        description="Projects, docs and dashboards in one accessible workspace that adapts to your brand, language and reading direction."
      >
        <Cluster justify="center" gap="spacing.sm">
          <Button label="Start free trial" size="lg" />
          <Button appearance="outline" label="Book a demo" size="lg" />
        </Cluster>
      </MarketingSection>
      <MarketingSection id="features" eyebrow="Features" title="Everything your team needs" description="Start with a template, keep your brand, and let every screen meet WCAG 2.2 AA from day one.">
        <Grid as="ul" minItemWidth="md" gap="spacing.md" aria-label="Features">
          <li>
            <Card titleLevel="h3" eyebrow="Plan" title="Roadmaps that stay current">
              Link goals to projects and see progress update as work moves.
            </Card>
          </li>
          <li>
            <Card titleLevel="h3" eyebrow="Build" title="Design tokens, not overrides">
              Theme every component from one place, in light, dark and high contrast.
            </Card>
          </li>
          <li>
            <Card titleLevel="h3" eyebrow="Ship" title="Reviews built in">
              Accessibility and design reviews run before anything reaches customers.
            </Card>
          </li>
        </Grid>
      </MarketingSection>
      <MarketingSection id="customers" sectionTone="subtle" size="sm" align="center" title="Trusted by 4,000 teams">
        <Grid as="ul" minItemWidth="sm" gap="spacing.md" aria-label="Results">
          <li>
            <Stat label="Faster delivery" value="38" unit="%" />
          </li>
          <li>
            <Stat label="Accessibility issues fixed before release" value="9 in 10" />
          </li>
          <li>
            <Stat label="Customer satisfaction" value="4.8" unit="/ 5" />
          </li>
        </Grid>
      </MarketingSection>
      <MarketingSection id="pricing" eyebrow="Pricing" title="Simple plans that grow with you" align="center">
        <Grid as="ul" minItemWidth="md" gap="spacing.md" aria-label="Plans">
          <li>
            <Card titleLevel="h3" eyebrow="$0 per user" title="Starter" actions={<Button appearance="outline" label="Start for free" />}>
              <List gap="spacing.xs">
                <ListItem label="Up to 5 projects" />
                <ListItem label="Community support" />
              </List>
            </Card>
          </li>
          <li>
            <Card titleLevel="h3" eyebrow="$12 per user / month" title="Team" actions={<Button label="Start free trial" />}>
              <List gap="spacing.xs">
                <ListItem label="Unlimited projects" />
                <ListItem label="Dashboards and reports" />
                <ListItem label="Email support" />
              </List>
            </Card>
          </li>
          <li>
            <Card titleLevel="h3" eyebrow="Custom pricing" title="Enterprise" actions={<Button appearance="outline" label="Contact sales" />}>
              <List gap="spacing.xs">
                <ListItem label="Single sign-on and audit logs" />
                <ListItem label="Dedicated success manager" />
              </List>
            </Card>
          </li>
        </Grid>
      </MarketingSection>
      <MarketingSection sectionTone="subtle" eyebrow="FAQ" title="Questions, answered" containerWidth="md">
        <Accordion
          headingLevel="h3"
          items={[
            { id: "trial", title: "How long is the free trial?", content: "14 days with every Team feature. No credit card needed." },
            { id: "rtl", title: "Does it support right-to-left languages?", content: "Yes. Every layout uses logical properties, so Arabic and Hebrew mirror correctly." },
            { id: "export", title: "Can I export my data?", content: "Any time, as CSV or through the API." },
          ]}
        />
      </MarketingSection>
      <MarketingSection sectionTone="inverse" align="center" title="Ready to ship your next project?" description="Join 4,000 teams building accessible products with Acme Cloud.">
        <Cluster justify="center" gap="spacing.sm">
          <Button label="Start free trial" size="lg" />
        </Cluster>
      </MarketingSection>
    </>
  );
}
