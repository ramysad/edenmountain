import {
  createComponentNode as component,
  createPage,
  createPatternNode,
  createTextNode as text,
  isRecord,
  NodeParser,
  parseItems,
  parsePages,
  type ComponentApi,
  type EditorNode,
  type ExposedProperty,
  type ItemVariant,
  type LibraryKind,
  type PageDocument,
  type PatternDocument,
  type PatternNode,
  type PropertyBinding,
} from "@uxms/builder-runtime";
import type { PropertyValues } from "@uxms/property-registry";

/**
 * The Builder workspace for one design system: the library it builds (components and sections) and
 * the pages made from them. It is stored locally and on the config server
 * (`<system>/builder/workspace.json`). Values are never stored here: they belong to the design
 * system (`<system>/configuration.json`), which Studio edits.
 */
export const WORKSPACE_FORMAT = "uxms.builder";
export const WORKSPACE_FORMAT_VERSION = 1;
/** Workspaces saved by the first editor build; they load as sections without an API. */
const LEGACY_FORMAT = "uxms.editor";

export interface Workspace {
  format: typeof WORKSPACE_FORMAT;
  formatVersion: typeof WORKSPACE_FORMAT_VERSION;
  systemId: string;
  revision: number;
  updatedAt: string;
  pages: PageDocument[];
  /** The library: Builder components and sections. */
  patterns: PatternDocument[];
}

const now = () => new Date().toISOString();

// ---------------------------------------------------------------------------------------------
// Starter library. Realistic copy (long enough to exercise wrapping) built only from registry
// components that accept each other, so it validates in every system. Items have stable ids so
// templates can find them.
// ---------------------------------------------------------------------------------------------

/** Whether a recipe's values are approved by the target system's registered choices. */
export type RecipeFilter = (recipeId: string) => boolean;
const anyRecipe: RecipeFilter = () => true;

export const starterId = (key: string) => `builder-${key}`;

const link = (label: string, href: string) => component("link", { label, underline: "hover" }, {}, { href });
const button = (label: string, variant: "primary" | "secondary" | "tertiary" = "primary") => component("button", { label, variant });
const use = (key: string, extra: Partial<Pick<PatternNode, "props" | "variant" | "label">> = {}) => createPatternNode(starterId(key), extra);

function item(key: string, name: string, category: string, description: string, kind: LibraryKind, nodes: EditorNode[], api: Partial<ComponentApi> = {}): PatternDocument {
  return { id: starterId(key), name, category, description, kind, api: { props: api.props ?? [], slots: api.slots ?? [], variants: api.variants ?? [] }, nodes, updatedAt: now() };
}

const prop = (id: string, label: string, ...binds: PropertyBinding[]): ExposedProperty => ({ id, label, binds });
const variant = (id: string, name: string, values: PropertyValues): ItemVariant => ({ id, name, values });

function starterComponents(allow: RecipeFilter): PatternDocument[] {
  const recipe = (...ids: string[]) => {
    const fit = ids.find(allow);
    return fit ? { recipe: fit } : {};
  };

  const primary = button("Get started");
  const secondary = button("Book a demo", "secondary");
  const group = component("cluster", { gap: "spacing.sm" }, { children: [primary, secondary] }, { label: "Actions" });
  const actionGroup = item("action-group", "Action group", "Actions", "A primary action with an optional secondary one.", "component", [group], {
    props: [
      prop("primaryLabel", "Primary label", { nodeId: primary.id, target: "prop", property: "label" }),
      prop("secondaryLabel", "Secondary label", { nodeId: secondary.id, target: "prop", property: "label" }),
      prop("showSecondary", "Show secondary", { nodeId: secondary.id, target: "visible" }),
      prop("alignment", "Alignment", { nodeId: group.id, target: "prop", property: "justify" }),
    ],
    variants: [variant("single", "Single action", { showSecondary: false }), variant("centered", "Centered", { alignment: "center" })],
  });

  const feature = component("card", { media: false }, {}, { ...recipe("card.feature", "card.corporate"), slotText: { title: "Linked to your tokens", body: "Edit a foundation once and every page picks it up instantly." }, label: "Card" });
  const featureCard = item("feature-card", "Feature card", "Cards", "A titled benefit with a short description and optional actions.", "component", [feature], {
    props: [prop("title", "Title", { nodeId: feature.id, target: "slotText", slot: "title" }), prop("description", "Description", { nodeId: feature.id, target: "slotText", slot: "body" })],
    slots: [{ id: "actions", label: "Actions", nodeId: feature.id, region: "actions" }],
  });

  const planAction = button("Choose plan", "secondary");
  const plan = component("card", { media: false }, { actions: [planAction] }, { ...recipe("card.pricing", "card.corporate"), slotText: { eyebrow: "Starter", title: "$0 per month", body: "For individuals exploring the system." }, label: "Card" });
  const planCard = item("plan-card", "Plan card", "Cards", "A plan with its price, a short description and one action.", "component", [plan], {
    props: [
      prop("plan", "Plan", { nodeId: plan.id, target: "slotText", slot: "eyebrow" }),
      prop("price", "Price", { nodeId: plan.id, target: "slotText", slot: "title" }),
      prop("description", "Description", { nodeId: plan.id, target: "slotText", slot: "body" }),
      prop("actionLabel", "Action label", { nodeId: planAction.id, target: "prop", property: "label" }),
      prop("actionStyle", "Action style", { nodeId: planAction.id, target: "prop", property: "variant" }),
    ],
    variants: [variant("highlighted", "Highlighted", { actionStyle: "primary" })],
  });

  const quote = component("card", { media: false }, {}, { ...recipe("card.testimonial", "card.flat"), slotText: { body: "“We rebuilt our marketing site in an afternoon, and it still follows every brand update.”", title: "Ada Moreno", eyebrow: "Head of Design, Contoso" }, label: "Card" });
  const testimonial = item("testimonial", "Testimonial", "Social proof", "A customer quote with the person’s name and role.", "component", [quote], {
    props: [
      prop("quote", "Quote", { nodeId: quote.id, target: "slotText", slot: "body" }),
      prop("author", "Author", { nodeId: quote.id, target: "slotText", slot: "title" }),
      prop("role", "Role", { nodeId: quote.id, target: "slotText", slot: "eyebrow" }),
    ],
  });

  const figure = component("card", { media: false }, {}, { ...recipe("card.analytics", "card.flat"), slotText: { eyebrow: "Teams", title: "2,400+", body: "ship with their design system every week." }, label: "Card" });
  const statCard = item("stat-card", "Stat card", "Data", "A key figure with its label and a short note.", "component", [figure], {
    props: [
      prop("label", "Label", { nodeId: figure.id, target: "slotText", slot: "eyebrow" }),
      prop("value", "Value", { nodeId: figure.id, target: "slotText", slot: "title" }),
      prop("note", "Note", { nodeId: figure.id, target: "slotText", slot: "body" }),
    ],
  });

  return [actionGroup, featureCard, planCard, testimonial, statCard];
}

function section(title: string, description: string, children: EditorNode[], props: PropertyValues = {}, label = title) {
  return component("marketing-section", { title, ...(description ? { description } : {}), ...props }, { children }, { label });
}

/** Sections expose their heading and description, so every page can set its own copy. */
function sectionApi(node: EditorNode, extra: ExposedProperty[] = []): Partial<ComponentApi> {
  return { props: [prop("title", "Title", { nodeId: node.id, target: "prop", property: "title" }), prop("description", "Description", { nodeId: node.id, target: "prop", property: "description" }), ...extra] };
}

function starterSections(allow: RecipeFilter): PatternDocument[] {
  const brand = text("Northwind", "h4", { tag: "p", label: "Brand" });
  const header = item("site-header", "Site header", "Header", "Brand, primary navigation and the main call to action.", "section", [
    brand,
    component("cluster", { gap: "spacing.md" }, { children: [link("Product", "/"), link("Pricing", "/pricing"), link("Contact", "/contact")] }, { label: "Navigation" }),
    use("action-group", { variant: "single", props: { primaryLabel: "Start free trial" } }),
  ], { props: [prop("brand", "Brand name", { nodeId: brand.id, target: "text" })] });

  const heroNode = section("Build pages from the tokens your brand already owns", "Every section, card and button inherits from your system, so a single token change updates every page.", [use("action-group")], { headingLevel: "h1", size: "lg", eyebrow: "Design-system native" }, "Hero");
  const hero = item("hero", "Hero", "Hero", "Opening statement with primary and secondary actions.", "section", [heroNode], sectionApi(heroNode, [prop("eyebrow", "Eyebrow", { nodeId: heroNode.id, target: "prop", property: "eyebrow" })]));

  const logosNode = section("Trusted by product teams at", "", [
    component("cluster", { justify: "center", gap: "spacing.lg" }, { children: ["Contoso", "Fabrikam", "Tailspin", "Litware", "Woodgrove"].map((name) => text(name, "h4", { tag: "p", tone: "secondary" })) }, { label: "Logos" }),
  ], { size: "sm", align: "center" }, "Trusted by");
  const logos = item("logos", "Trusted by", "Social proof", "A quiet row of customer names.", "section", [logosNode], sectionApi(logosNode));

  const featuresNode = section("Everything your team needs", "Components arrive with accessible behavior, responsive layouts and theme support built in.", [
    component("grid", { minItemWidth: "md" }, {
      children: [
        use("feature-card", { props: { title: "Linked to your tokens", description: "Edit a foundation once and every page picks it up instantly." } }),
        use("feature-card", { props: { title: "Accessible by default", description: "Focus, contrast and keyboard behavior come from the system contract." } }),
        use("feature-card", { props: { title: "Responsive and RTL-ready", description: "Layouts reflow at the system breakpoints in both reading directions." } }),
      ],
    }),
  ], {}, "Features");
  const features = item("features", "Feature grid", "Features", "Three feature cards in a responsive grid.", "section", [featuresNode], sectionApi(featuresNode));

  const statsNode = section("Built for teams that ship", "", [
    component("grid", { minItemWidth: "sm" }, {
      children: [
        use("stat-card", { props: { label: "Teams", value: "2,400+", note: "ship with their design system every week." } }),
        use("stat-card", { props: { label: "Pages", value: "180k", note: "published from linked sections." } }),
        use("stat-card", { props: { label: "Time to page", value: "4 min", note: "from template to review on average." } }),
      ],
    }),
  ], { sectionTone: "subtle" }, "Key figures");
  const stats = item("stats", "Key figures", "Social proof", "Three key figures in a responsive grid.", "section", [statsNode], sectionApi(statsNode));

  const quotesNode = section("Loved by design-system teams", "", [
    component("grid", { minItemWidth: "md" }, {
      children: [
        use("testimonial"),
        use("testimonial", { props: { quote: "“Designers own the values, Builder owns the pages. Nobody files a ticket to change a color.”", author: "Jun Park", role: "Design-system lead, Fabrikam" } }),
        use("testimonial", { props: { quote: "“Our Arabic site reflows correctly without a single extra stylesheet.”", author: "Layla Haddad", role: "Product manager, Tailspin" } }),
      ],
    }),
  ], {}, "Testimonials");
  const testimonials = item("testimonials", "Testimonials", "Social proof", "Three customer quotes.", "section", [quotesNode], sectionApi(quotesNode));

  const pricingNode = section("Simple, transparent pricing", "Start free and upgrade when your team grows.", [
    component("grid", { minItemWidth: "md" }, {
      children: [
        use("plan-card"),
        use("plan-card", { variant: "highlighted", props: { plan: "Team", price: "$18 per user / month", description: "Shared libraries, publishing and history for growing teams.", actionLabel: "Choose Team" } }),
        use("plan-card", { props: { plan: "Enterprise", price: "Custom pricing", description: "Governance, single sign-on and dedicated support.", actionLabel: "Contact sales" } }),
      ],
    }),
  ], { sectionTone: "subtle" }, "Pricing");
  const pricing = item("pricing", "Pricing", "Pricing", "Three plans with their actions.", "section", [pricingNode], sectionApi(pricingNode));

  const faqItem = (label: string, description: string) => component("list-item", { label, description });
  const faqNode = section("Questions, answered", "Everything you need to know before you start.", [
    component("list", { divided: true }, {
      children: [
        faqItem("Where do colors and type come from?", "From the design system. Change a value in Studio and every page updates, without editing pages."),
        faqItem("Can I reuse my own blocks?", "Yes. Save any selection as a component or a section; uses stay linked to it."),
        faqItem("Does it work right to left?", "Yes. Layouts use logical properties and reflow at the system breakpoints."),
        faqItem("How do pages go live?", "Publish the site. Each publish is a version you can restore."),
      ],
    }, { label: "Questions" }),
  ], {}, "FAQ");
  const faq = item("faq", "FAQ", "Content", "Common questions with short answers.", "section", [faqNode], sectionApi(faqNode));

  const ctaNode = section("Ready to build with your system?", "Start from a template, then make it yours.", [use("action-group", { variant: "centered", props: { showSecondary: false } })], { sectionTone: "accent", align: "center" }, "Call to action");
  const cta = item("cta", "Call to action", "Call to action", "Closing accent section with one action.", "section", [ctaNode], sectionApi(ctaNode));

  const contactNode = section("Talk to our team", "Tell us about your project and we will reply within one business day.", [
    component("grid", { minItemWidth: "md" }, {
      children: [
        component("stack", { gap: "spacing.md" }, {
          children: [
            component("input", { label: "Full name", fullWidth: true }),
            component("input", { label: "Work email", inputType: "email", fullWidth: true }),
            component("checkbox", { label: "Send me product updates" }),
            button("Send message"),
          ],
        }, { label: "Form" }),
        component("card", { media: false }, {}, { ...(allow("card.flat") ? { recipe: "card.flat" } : {}), slotText: { title: "Contact details", body: "hello@northwind.example · +1 (555) 010-0100 · 100 Market Street, San Francisco" } }),
      ],
    }),
  ], {}, "Contact");
  const contact = item("contact", "Contact", "Contact", "A short contact form beside contact details.", "section", [contactNode], sectionApi(contactNode));

  const newsletterNode = section("Get product updates", "One email a month. No spam.", [
    component("cluster", { justify: "center", align: "end" }, { children: [component("input", { label: "Email address", inputType: "email" }), button("Subscribe")] }, { label: "Form" }),
  ], { sectionTone: "subtle", align: "center", size: "sm" }, "Newsletter");
  const newsletter = item("newsletter", "Newsletter", "Call to action", "An email sign-up row.", "section", [newsletterNode], sectionApi(newsletterNode));

  const legal = text("© 2026 Northwind. All rights reserved.", "caption", { tone: "secondary", label: "Legal" });
  const footer = item("site-footer", "Site footer", "Footer", "Legal line and secondary links.", "section", [
    legal,
    component("cluster", { gap: "spacing.md" }, { children: [link("Privacy", "/privacy"), link("Terms", "/terms"), link("Contact", "/contact")] }, { label: "Footer links" }),
  ], { props: [prop("legal", "Legal line", { nodeId: legal.id, target: "text" })] });

  return [header, hero, logos, features, stats, testimonials, pricing, faq, cta, contact, newsletter, footer];
}

export function createStarterLibrary(allow: RecipeFilter = anyRecipe): PatternDocument[] {
  return [...starterComponents(allow), ...starterSections(allow)];
}

// ---------------------------------------------------------------------------------------------
// Page templates: linked sections in a marketing layout, or application layouts.
// ---------------------------------------------------------------------------------------------

interface SectionUse {
  key: string;
  props?: PropertyValues;
  variant?: string;
}

export interface PageTemplate {
  id: string;
  label: string;
  description: string;
  icon: string;
  /** Section-based templates place linked sections in a marketing layout. */
  sections?: { header?: string; body: SectionUse[]; footer?: string };
  create?(allow: RecipeFilter): EditorNode[];
}

const card = (title: string, body: string, recipe: string | undefined) => component("card", { media: false }, {}, { ...(recipe ? { recipe } : {}), slotText: { title, body } });

export const PAGE_TEMPLATES: readonly PageTemplate[] = [
  { id: "blank", label: "Blank page", description: "Start from an empty canvas.", icon: "file", create: () => [] },
  {
    id: "landing",
    label: "Landing page",
    description: "Hero, proof, features, figures, quotes, pricing, questions and a closing call to action.",
    icon: "rocket",
    sections: { header: "site-header", body: [{ key: "hero" }, { key: "logos" }, { key: "features" }, { key: "stats" }, { key: "testimonials" }, { key: "pricing" }, { key: "faq" }, { key: "cta" }], footer: "site-footer" },
  },
  {
    id: "product",
    label: "Product page",
    description: "A focused product story with features, quotes and a call to action.",
    icon: "package",
    sections: {
      header: "site-header",
      body: [{ key: "hero", props: { eyebrow: "Product", title: "One library for every page you ship", description: "Compose pages from linked sections that follow your design system." } }, { key: "features" }, { key: "testimonials" }, { key: "newsletter" }, { key: "cta" }],
      footer: "site-footer",
    },
  },
  {
    id: "pricing",
    label: "Pricing page",
    description: "Plans, common questions and a closing call to action.",
    icon: "badge-dollar-sign",
    sections: {
      header: "site-header",
      body: [{ key: "hero", props: { eyebrow: "Pricing", title: "Plans for every team", description: "Start free. Upgrade when you need shared libraries, publishing and governance." } }, { key: "pricing" }, { key: "faq" }, { key: "cta" }],
      footer: "site-footer",
    },
  },
  {
    id: "about",
    label: "About page",
    description: "Who you are, key figures and what customers say.",
    icon: "users",
    sections: {
      header: "site-header",
      body: [{ key: "hero", props: { eyebrow: "About us", title: "We build tools for design-system teams", description: "Northwind helps product teams turn their design system into pages, fast." } }, { key: "stats" }, { key: "testimonials" }, { key: "cta" }],
      footer: "site-footer",
    },
  },
  {
    id: "contact",
    label: "Contact page",
    description: "A contact form with details, and answers to common questions.",
    icon: "mail",
    sections: {
      header: "site-header",
      body: [{ key: "hero", props: { eyebrow: "Contact", title: "We would love to hear from you", description: "Questions about plans, migrations or accessibility? Our team is here to help." } }, { key: "contact" }, { key: "faq" }],
      footer: "site-footer",
    },
  },
  {
    id: "sign-in",
    label: "Sign in",
    description: "Authentication layout with a short form.",
    icon: "log-in",
    create: () => [
      component("auth-layout", { title: "Sign in to Northwind", description: "Welcome back. Enter your details to continue." }, {
        brand: [text("Northwind", "h4", { tag: "p", label: "Brand" })],
        children: [
          component("input", { label: "Email address", inputType: "email", fullWidth: true }),
          component("input", { label: "Password", inputType: "password", fullWidth: true }),
          component("checkbox", { label: "Keep me signed in" }),
          component("button", { label: "Sign in", fullWidth: true }),
        ],
        footer: [link("Create an account", "/sign-up")],
      }),
    ],
  },
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Dashboard layout with key figures and a content card.",
    icon: "layout-dashboard",
    create: (allow) => [
      component("dashboard-layout", {}, {
        header: [component("page-header", { title: "Overview", statusLabel: "Live" })],
        kpis: [
          component("stat", { label: "Active users", statValue: "12,480", delta: "+8%", trend: "up" }),
          component("stat", { label: "Conversion", statValue: "3.4%", delta: "+0.6 pts", trend: "up" }),
          component("stat", { label: "Churn", statValue: "1.2%", delta: "-0.3 pts", trend: "down", invertTrend: true }),
          component("stat", { label: "Revenue", statValue: "$84,200", delta: "+12%", trend: "up" }),
        ],
        children: [card("Recent activity", "Publishing history, comments and approvals appear here as your team works.", allow("card.flat") ? "card.flat" : undefined)],
      }),
    ],
  },
];

/**
 * A marketing layout holding linked uses of the given sections. Header and footer sections go to the
 * layout's header and footer; sections missing from the library are skipped.
 */
export function layoutWithSections(library: readonly PatternDocument[], header: string | undefined, body: readonly { id: string; props?: PropertyValues; variant?: string }[], footer: string | undefined): EditorNode {
  const has = (id: string | undefined): id is string => Boolean(id && library.some((entry) => entry.id === id));
  const uses = body.filter((entry) => has(entry.id)).map((entry) => createPatternNode(entry.id, { ...(entry.props ? { props: { ...entry.props } } : {}), ...(entry.variant ? { variant: entry.variant } : {}) }));
  return component("marketing-layout", {}, {
    ...(has(header) ? { header: [createPatternNode(header)] } : {}),
    children: uses,
    ...(has(footer) ? { footer: [createPatternNode(footer)] } : {}),
  }, { label: "Page layout" });
}

export function templateNodes(template: PageTemplate, library: readonly PatternDocument[], allow: RecipeFilter = anyRecipe): EditorNode[] {
  if (template.sections) {
    const { header, body, footer } = template.sections;
    return [layoutWithSections(library, header ? starterId(header) : undefined, body.map((entry) => ({ id: starterId(entry.key), ...(entry.props ? { props: entry.props } : {}), ...(entry.variant ? { variant: entry.variant } : {}) })), footer ? starterId(footer) : undefined)];
  }
  return template.create?.(allow) ?? [];
}

/** A workspace with the starter library and a small site (home, pricing, contact) made of linked sections. */
export function createStarterWorkspace(systemId: string, allow: RecipeFilter = anyRecipe): Workspace {
  const library = createStarterLibrary(allow);
  const page = (name: string, slug: string, templateId: string) => createPage(name, templateNodes(PAGE_TEMPLATES.find((entry) => entry.id === templateId)!, library, allow), slug);
  return {
    format: WORKSPACE_FORMAT,
    formatVersion: WORKSPACE_FORMAT_VERSION,
    systemId,
    revision: 0,
    updatedAt: now(),
    pages: [page("Home", "/", "landing"), page("Pricing", "/pricing", "pricing"), page("Contact", "/contact", "contact")],
    patterns: library,
  };
}

/** Reads a workspace (current or first-build format) from storage, the server or an imported file. */
export function parseWorkspace(input: unknown, systemId: string): Workspace | undefined {
  if (!isRecord(input) || (input["format"] !== WORKSPACE_FORMAT && input["format"] !== LEGACY_FORMAT) || input["formatVersion"] !== WORKSPACE_FORMAT_VERSION) return undefined;
  const parser = new NodeParser();
  // Library first: section overrides address master node ids, so masters keep theirs on a clash.
  const patterns = parseItems(input["patterns"], parser);
  const pages = parsePages(input["pages"], parser);
  const revision = typeof input["revision"] === "number" && Number.isInteger(input["revision"]) && input["revision"] >= 0 ? input["revision"] : 0;
  return {
    format: WORKSPACE_FORMAT,
    formatVersion: WORKSPACE_FORMAT_VERSION,
    systemId,
    revision,
    updatedAt: typeof input["updatedAt"] === "string" ? input["updatedAt"].slice(0, 40) : now(),
    pages: pages.length ? pages : [createPage("Home", [], "/")],
    patterns,
  };
}
