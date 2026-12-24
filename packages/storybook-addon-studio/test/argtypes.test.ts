import { describe, expect, it } from "vitest";
import { createDefaultStudioContext, compileTheme } from "@uxms/configuration-compiler";
import { hasIconAlias } from "@uxms/icon-engine";
import { resolvedCssValue } from "@uxms/token-resolver";
import { createEmptyConfiguration } from "@uxms/validation-engine";
import { accordionControlArgTypes, argTypesFromSchema, buttonControlArgTypes, segmentsFit, segmentsWidth, expandedLabel } from "@uxms/storybook-addon-studio";
import { ACCORDION_STATE_COLOR_BINDINGS, BUTTON_STATE_COLOR_BINDINGS, FIELD_STATE_COMPONENTS, argDependentPresentation, fieldFocusGlowBinding, fieldStateBorderBindings, fieldStateColorBindings, argTypeForProperty, iconSegmentsWidth, itemAxisFor, liveAuthoredPresentation, opacityScaleControl, primitiveControlArgTypes } from "../src/argtypes.js";
import { COLOR_INTENTS, semanticColorPresentation, semanticColorValue, tintedHex } from "../src/semantic-color-controls.js";
import { designDefault, shapeGlyph } from "../src/design-values.js";
import { typographyStylePresentation } from "../src/typography-controls.js";
import { declaredFieldWarnings } from "../src/designer-controls.js";
import { readStudioGlobals } from "../src/globals.js";
import { FINITE_RADII, SEMANTIC_RADII } from "@uxms/token-registry";

const ctx = createDefaultStudioContext({ has: hasIconAlias });

describe("control chosen by data", () => {
  it("curates News card content, media, metadata and inherited Card appearance", () => {
    const fields = primitiveControlArgTypes("news-card", ctx);
    expect(Object.keys(fields)).toEqual([
      "surface", "shape", "elevation", "border", "padding", "media", "orientation", "titleLevel",
      "tone", "mediaAspect", "mediaFit", "mediaReverse", "mediaFill", "mediaSrc", "mediaAlt", "videoSrc", "title", "href",
      "category", "summary", "author", "avatarSrc", "publishedAt", "publishedAtDateTime", "readingTime",
      "showAuthor", "showAvatar", "showPublishedAt", "showReadingTime", "showChips", "chips",
    ]);
    expect(fields.surface).toMatchObject({ name: "Surface", table: { category: "Appearance" } });
    expect(fields.shape).toMatchObject({ name: "Shape", table: { category: "Appearance" } });
    expect(fields.shape?.options?.length).toBeGreaterThan(0);
    expect(fields.padding?.studioDefaultLabel).toContain("Inset");
    expect(fields.media).toMatchObject({ name: "Media", studioDefaultValue: true, table: { category: "Media" } });
    expect(fields.orientation?.table?.category).toBe("Layout");
    expect(fields.tone).toMatchObject({ name: "Intent", studioDefaultValue: "system", table: { category: "Media" } });
    expect(fields.mediaAspect).toMatchObject({ name: "Aspect ratio", if: { arg: "media", truthy: true }, table: { category: "Media" } });
    expect(fields.mediaFit).toMatchObject({ name: "Image fit", options: ["cover", "contain"], studioDefaultValue: "cover", if: { arg: "media", truthy: true }, table: { category: "Media" } });
    expect(fields.mediaSrc?.table?.category).toBe("Content");
    expect(fields.mediaAlt?.table?.category).toBe("Content");
    expect(fields.mediaSrc).toMatchObject({ name: "Image", studioMedia: "image" });
    expect(fields.videoSrc).toMatchObject({ name: "Video", studioMedia: "video", table: { category: "Content" } });
    expect(fields.titleLevel?.studioOptionTitles).toMatchObject({ h2: "H2 · H4 style", h3: "H3 · H5 style", h4: "H4 · H6 style" });
    expect(fields.titleLevel?.table?.category).toBe("Accessibility");
    expect(fields.href?.table?.category).toBe("Content");
    expect(fields.publishedAt?.table?.category).toBe("Content");
    expect(fields.publishedAtDateTime?.table?.category).toBe("Content");
    expect(fields.showAuthor).toMatchObject({ name: "Show author", control: { type: "boolean" }, table: { category: "Metadata" } });
    expect(fields.showAvatar).toMatchObject({ studioDefaultValue: true, if: { arg: "showAuthor", truthy: true }, table: { category: "Metadata" } });
    expect(fields.avatarSrc?.if).toEqual({ arg: "showAvatar", truthy: true });
    expect(fields.showPublishedAt).toMatchObject({ name: "Show date", studioDefaultValue: true, table: { category: "Metadata" } });
    expect(fields.showReadingTime).toMatchObject({ name: "Show reading time", studioDefaultValue: true, table: { category: "Metadata" } });
    expect(fields.mediaSrc?.if).toEqual({ arg: "media", truthy: true });
    expect(fields.showChips).toMatchObject({ name: "Show chips", studioDefaultValue: false, control: { type: "boolean" }, table: { category: "Chips" } });
    expect(fields.chips).toMatchObject({ if: { arg: "showChips", truthy: true }, studioItemList: { addLabel: "Add chip", maxItems: 6 }, table: { category: "Chips" } });
    expect(fields.chips?.studioDefaultValue).toContain("Inclusion");
  });

  it("curates Feature card icon, linked CTA and shared Card appearance", () => {
    const fields = primitiveControlArgTypes("feature-card", ctx);
    expect(Object.keys(fields)).toEqual([
      "surface", "shape", "elevation", "border", "padding", "featureLayout", "featureAlign", "interactive", "featureHref",
      "ctaVariant", "ctaLabel", "ctaIconStart", "ctaIconEnd", "featureActionFullWidth", "titleLevel", "featureDescription",
      "category", "title", "showFeatureIcon", "featureIcon", "featureIconSize", "featureIconTile", "media", "mediaAspect", "mediaFit", "mediaSrc", "mediaAlt", "showChips", "chips",
    ]);
    expect(fields.surface?.table?.category).toBe("Appearance");
    expect(fields.padding?.studioDefaultLabel).toContain("Inset");
    expect(fields.interactive).toMatchObject({ name: "Linked card", studioDefaultValue: false, table: { category: "Actions" } });
    expect(fields.featureHref?.if).toEqual({ arg: "interactive", truthy: true });
    expect(fields.ctaVariant?.if).toEqual({ arg: "interactive", truthy: true });
    expect(fields.showFeatureIcon).toMatchObject({ name: "Show icon", studioDefaultValue: true, control: { type: "boolean" }, table: { category: "Icon" } });
    expect(fields.featureIcon?.studioIconAliasOptions).toBe(true);
    expect(fields.featureIcon?.if).toEqual({ arg: "showFeatureIcon", truthy: true });
    expect(fields.featureIconSize).toMatchObject({
      options: ["sm", "md", "lg", "xl", "2xl"],
      studioOptionTokens: { sm: "size.icon.sm", md: "size.icon.md", lg: "size.icon.lg", xl: "size.icon.xl", "2xl": "size.icon.2xl" },
      studioOptionTitles: expect.objectContaining({ "2xl": "2× extra large · 40px" }),
      table: { category: "Icon" },
    });
    expect(fields.featureLayout).toMatchObject({ options: ["inline", "stacked"], studioDefaultValue: "inline", table: { category: "Layout" } });
    expect(fields.featureAlign).toMatchObject({ if: { arg: "featureLayout", eq: "stacked" }, studioDefaultValue: "start", table: { category: "Layout" } });
    expect(fields.featureIconTile).toMatchObject({ name: "Icon background", studioDefaultValue: false, if: { arg: "showFeatureIcon", truthy: true } });
    expect(fields.featureActionFullWidth).toMatchObject({ name: "Action width", studioDefaultValue: false, table: { category: "Actions" } });
    expect(fields.featureDescription?.table?.category).toBe("Content");
    expect(fields.media).toMatchObject({ name: "Media", studioDefaultValue: false, table: { category: "Media" } });
    expect(fields.mediaAspect).toMatchObject({ if: { arg: "media", truthy: true }, table: { category: "Media" } });
    expect(fields.mediaAlt?.if).toEqual({ arg: "media", truthy: true });
    expect(fields.chips?.table?.category).toBe("Chips");
    expect(fields.titleLevel?.table?.category).toBe("Accessibility");
  });

  it("curates Rating as a read-only localized score with an optional count", () => {
    const fields = primitiveControlArgTypes("rating", ctx);
    expect(Object.keys(fields)).toEqual(["ratingValue", "reviewCount", "reviewLabel", "locale"]);
    expect(fields.ratingValue).toMatchObject({
      control: { type: "range", min: 0, max: 5, step: 0.1 },
      studioDefaultValue: 4.8,
      table: { category: "Rating" },
    });
    expect(fields.reviewCount).toMatchObject({ control: { type: "number", min: 0, step: 1 }, table: { category: "Rating" } });
    expect(fields.reviewLabel?.table?.category).toBe("Content");
    expect(fields.locale).toMatchObject({ control: { type: "text" }, table: { category: "Content" } });
  });

  it("curates Product card's media, price, optional content and independent action", () => {
    const fields = primitiveControlArgTypes("product-card", ctx);
    expect(Object.keys(fields)).toEqual([
      "surface", "shape", "elevation", "border", "padding", "media", "tone", "mediaAspect", "mediaFit", "titleLevel",
      "name", "productHref", "brand", "productDescription", "mediaSrc", "mediaAlt", "videoSrc", "productPriceLabel", "amount", "currency", "locale",
      "showOriginal", "originalAmount", "showUnit", "unitAmount", "unitLabel", "showBadge", "badgeLabel", "badgeIntent",
      "showRating", "ratingIntent", "ratingValue", "reviewCount", "reviewLabel", "showProductAttributes", "productAttributes",
      "showChips", "chips", "showProductFavorite", "productFavorite", "productFavoriteLabel",
      "showAction", "productActionLabel", "actionVariant", "productActionFullWidth", "productAvailable", "actionLoading",
    ]);
    expect(fields.productActionFullWidth).toMatchObject({
      name: "Action width", studioSegments: true, studioDefaultValue: true,
      control: { labels: { false: "Hug Content", true: "Fill Container" } },
      if: { arg: "showAction", truthy: true }, table: { category: "Actions" },
    });
    for (const key of ["ratingIntent", "ratingValue", "reviewCount", "reviewLabel"]) {
      expect(fields[key]?.if).toEqual({ arg: "showRating", truthy: true });
    }
    expect(fields.ratingIntent).toMatchObject({ studioDefaultValue: "warning", table: { category: "Rating" } });
    expect(fields.media).toMatchObject({ name: "Media", studioDefaultValue: true, table: { category: "Media" } });
    expect(fields.mediaAspect).toMatchObject({ if: { arg: "media", truthy: true }, table: { category: "Media" } });
    expect(fields.mediaFit).toMatchObject({ studioDefaultValue: "contain", table: { category: "Media" } });
    expect(fields.videoSrc).toMatchObject({ name: "Video", studioMedia: "video", table: { category: "Content" } });
    expect(fields.mediaSrc?.if).toEqual({ arg: "media", truthy: true });
    expect(fields.chips?.studioItemList).toMatchObject({ addLabel: "Add chip" });
    expect(fields.padding?.studioDefaultLabel).toBe("LG · 32px");
    expect(fields.showOriginal?.table?.category).toBe("Price");
    expect(fields.originalAmount?.if).toEqual({ arg: "showOriginal", truthy: true });
    expect(fields.badgeIntent).toMatchObject({ options: ["accent", "neutral", "success", "warning", "danger"], if: { arg: "showBadge", truthy: true } });
    expect(fields.ratingValue?.table?.category).toBe("Rating");
    expect(fields.productAttributes?.studioItemList).toMatchObject({ addLabel: "Add attribute", maxItems: 8 });
    expect(fields.productAttributes?.studioDefaultValue).toContain("Stainless steel");
    expect(fields.productAttributes?.table?.category).toBe("Features");
    expect(fields.actionVariant?.table?.category).toBe("Actions");
    expect(fields.productAvailable?.if).toEqual({ arg: "showAction", truthy: true });
    expect(fields.productPriceLabel?.table?.category).toBe("Price");
    expect(fields.showProductFavorite).toMatchObject({
      studioDefaultValue: false, if: { arg: "media", truthy: true }, table: { category: "Favorite" },
    });
    expect(fields.productFavorite).toMatchObject({
      studioDefaultValue: false, if: { arg: "showProductFavorite", truthy: true }, table: { category: "Favorite" },
    });
    expect(fields.productFavoriteLabel?.if).toEqual({ arg: "showProductFavorite", truthy: true });
  });

  it("curates User card alignment, stats and independent contact, save and share actions", () => {
    const fields = primitiveControlArgTypes("user-card", ctx);
    expect(Object.keys(fields)).toEqual([
      "surface", "shape", "elevation", "border", "padding", "userOrientation", "userAlign", "showAvatar", "avatarSrc", "avatarSize", "presence",
      "interactive", "profileHref", "ctaVariant", "ctaLabel", "ctaIconStart", "ctaIconEnd",
      "showUserAction", "userActionLabel", "userActionVariant", "userActionFullWidth", "showUserSave", "userSaved", "userSaveLabel",
      "showUserShare", "userShareLabel", "titleLevel", "name", "userRole", "organization", "showUserBio", "bio", "showChips", "chips", "showUserStats",
      "showUserStatIcons", "userStats",
    ]);
    expect(fields.avatarSize).toMatchObject({ options: ["sm", "md", "lg", "xl", "2xl"], if: { arg: "showAvatar", truthy: true } });
    expect(fields.bio).toMatchObject({ name: "Description", if: { arg: "showUserBio", truthy: true } });
    expect(fields.showUserStatIcons).toMatchObject({ studioDefaultValue: false, if: { arg: "showUserStats", truthy: true }, table: { category: "Stats" } });
    expect(fields.userStats?.studioItemList).toMatchObject({ iconWhen: "showUserStatIcons", newIcon: "none" });
    expect(fields.userAlign).toMatchObject({ studioDefaultValue: "start", if: { arg: "userOrientation", neq: "horizontal" }, table: { category: "Layout" } });
    expect(fields.userStats).toMatchObject({ if: { arg: "showUserStats", truthy: true }, table: { category: "Stats" } });
    expect(fields.userStats?.studioItemList).toMatchObject({ addLabel: "Add stat", maxItems: 4, value: { key: "value", newValue: "0" } });
    expect(fields.userStats?.studioDefaultValue).toContain("Rating");
    for (const key of ["showUserAction", "showUserSave", "showUserShare"]) {
      expect(fields[key]).toMatchObject({ studioDefaultValue: false, if: { arg: "interactive", truthy: false }, table: { category: "Actions" } });
    }
    expect(fields.userActionFullWidth).toMatchObject({
      name: "Action width", studioSegments: true, studioDefaultValue: true, if: { arg: "showUserAction", truthy: true },
    });
    expect(fields.userSaved?.if).toEqual({ arg: "showUserSave", truthy: true });
    expect(fields.userShareLabel?.if).toEqual({ arg: "showUserShare", truthy: true });
  });

  it("curates Package card plan, price, highlights, features, action and states", () => {
    const fields = primitiveControlArgTypes("package-card", ctx);
    expect(Object.keys(fields)).toEqual([
      "surface", "shape", "elevation", "border", "padding", "packageDensity",
      "media", "tone", "mediaAspect", "mediaFit", "mediaReverse", "mediaFill", "mediaSrc", "mediaAlt", "videoSrc",
      "titleLevel", "title", "packageDescription", "packageMode",
      "amount", "currency", "locale", "billingPeriod", "packagePeriodPlacement", "showPackageOriginal", "packageOriginalAmount",
      "packageClarification", "packageFreeLabel", "packageContactLabel", "showPackageHighlights", "packageHighlights",
      "showPackageFeatures", "packageFeaturesHeading", "packageFeatures", "packageActionLabel", "packageActionVariant",
      "packageActionIntent", "packageActionPlacement", "packageActionHref", "featuredPlan", "showBadge", "featuredLabel", "packageBadgeVariant",
      "packageFeaturedGlow", "packageCurrent", "packageCurrentLabel",
      "packageActionLoading",
    ]);
    expect(fields.title?.table?.category).toBe("Plan");
    expect(fields.media).toMatchObject({ name: "Media", studioDefaultValue: false, table: { category: "Media" } });
    expect(fields.tone).toMatchObject({ name: "Intent", studioDefaultValue: "system", studioUnsetOption: "system" });
    for (const property of ["tone", "mediaAspect", "mediaFit", "mediaReverse", "mediaFill", "mediaSrc", "mediaAlt", "videoSrc"]) {
      expect(fields[property]?.if).toEqual({ arg: "media", truthy: true });
    }
    expect(fields.mediaSrc).toMatchObject({ studioMedia: "image", table: { category: "Content" } });
    expect(fields.videoSrc).toMatchObject({ studioMedia: "video", table: { category: "Content" } });
    expect(fields.packageDescription?.table?.category).toBe("Plan");
    expect(fields.amount?.table?.category).toBe("Price");
    expect(fields.packageMode).toMatchObject({
      options: ["paid", "free", "contact-sales"],
      studioDefaultValue: "paid",
      table: { category: "Price" },
    });
    expect(fields.amount?.if).toEqual({ arg: "packageMode", eq: "paid" });
    expect(fields.billingPeriod?.table?.category).toBe("Price");
    expect(fields.packageFreeLabel?.if).toEqual({ arg: "packageMode", eq: "free" });
    expect(fields.packageContactLabel?.if).toEqual({ arg: "packageMode", eq: "contact-sales" });
    expect(fields.packageOriginalAmount?.if).toEqual({ arg: "showPackageOriginal", truthy: true });
    expect(fields.featuredLabel?.if).toEqual({ arg: "showBadge", truthy: true });
    expect(fields.featuredPlan?.studioDefaultValue).toBe(false);
    expect(fields.showBadge).toMatchObject({ studioDefaultValue: true, table: { category: "States" } });
    expect(fields.packageFeatures?.studioItemList).toMatchObject({ addLabel: "Add feature", maxItems: 12 });
    expect(fields.packageFeatures?.studioDefaultValue).toContain("Custom fields");
    expect(fields.packagePeriodPlacement?.if).toEqual({ arg: "packageMode", eq: "paid" });
    expect(fields.packageHighlights?.if).toEqual({ arg: "showPackageHighlights", truthy: true });
    expect(fields.packageHighlights?.studioItemList?.icon).toBeTruthy();
    expect(fields.packageHighlights?.studioDefaultValue).toContain("object.dashboard");
    expect(fields.packageFeaturesHeading?.if).toEqual({ arg: "showPackageFeatures", truthy: true });
    expect(fields.packageActionIntent).toMatchObject({ options: ["default", "neutral"], table: { category: "Actions" } });
    expect(fields.packageDensity).toMatchObject({ options: ["compact", "default", "relaxed"], studioDefaultValue: "default", table: { category: "Appearance" } });
    expect(fields.packageActionPlacement).toMatchObject({ options: ["after-price", "bottom"], table: { category: "Actions" } });
    expect(fields.packageActionPlacement?.if).toBeUndefined();
    expect(fields.packageBadgeVariant?.if).toEqual({ arg: "featuredPlan", truthy: true });
    expect(fields.packageFeaturedGlow?.if).toEqual({ arg: "featuredPlan", truthy: true });
    for (const id of ["featuredPlan", "featuredLabel", "packageBadgeVariant", "packageFeaturedGlow", "packageCurrent", "packageCurrentLabel", "packageActionLoading"]) {
      expect(fields[id]?.table?.category).toBe("States");
    }
    expect(fields.packageCurrentLabel?.if).toEqual({ arg: "packageCurrent", truthy: true });
    expect(fields.packageActionVariant).toMatchObject({
      options: ["primary", "secondary", "tertiary"],
      table: { category: "Actions" },
    });
    expect(fields.packageActionHref?.table?.category).toBe("Actions");
  });

  it("names navigation's zero header elevation None and retains live inherited defaults", () => {
    const field = primitiveControlArgTypes("main-navigation", ctx).elevation!;
    expect(field.control?.labels?.["elevation.none"]).toBe("None");
    expect(field.studioDefaultLabel).toBe("None");
    expect(field.options?.filter(value => value === "elevation.none")).toHaveLength(1);
    const live = argTypeForProperty(ctx.properties.require("elevation"), "inherit", ctx, { label: "High", choiceKey: "elevation.high" });
    const updated = liveAuthoredPresentation("elevation", field, live, ctx);
    expect(updated.studioDefaultLabel).toBe("High");
    expect(updated.studioDefaultSelection).toBe("elevation.high");
    expect(updated.control?.labels?.["elevation.none"]).toBe("None");
    expect(primitiveControlArgTypes("top-bar", ctx).elevation?.control?.labels?.["elevation.none"]).toBe("Flat");
  });

  it("groups Main navigation utility links, actions and bar in their own categories, with the actions as an icon list", () => {
    const fields = primitiveControlArgTypes("main-navigation", ctx);
    expect(fields.sticky).toMatchObject({ studioDefaultValue: true, studioInfo: expect.stringContaining("pinned") });
    expect(fields.hideOnScroll).toMatchObject({ studioDefaultValue: false, if: { arg: "sticky", truthy: true }, studioInfo: expect.stringContaining("400px") });
    expect(fields.logoSize?.options).toEqual(["sm", "md", "lg"]);
    expect(fields.navigationDensity?.options).toEqual(["compact", "default", "relaxed"]);
    expect(fields.showSectionIndicator).toMatchObject({ name: "Section indicator", studioDefaultValue: true, control: { type: "boolean" } });
    expect(fields.transparent).toMatchObject({ studioInfo: expect.stringContaining("for preview only") });
    expect(fields.showUtilityLinks).toMatchObject({ name: "Show links", studioDefaultValue: false, table: { category: "Utility links" } });
    expect(fields.utilityLinksInBar).toMatchObject({ name: "Add to utility bar", control: { type: "boolean" }, if: { arg: "showUtilityLinks", truthy: true }, table: { category: "Utility links" } });
    expect(fields.showUtilityActions).toMatchObject({ name: "Show actions", table: { category: "Utility actions" } });
    expect(fields.utilityActionsInBar).toMatchObject({ name: "Add to utility bar", if: { arg: "showUtilityActions", truthy: true }, table: { category: "Utility actions" } });
    expect(fields.utilityBarDark).toMatchObject({ name: "Dark colors", control: { type: "boolean" }, table: { category: "Utility bar" } });
    const actions = fields.utilityActionItems!;
    expect(actions).toMatchObject({ if: { arg: "showUtilityActions", truthy: true }, table: { category: "Utility actions" } });
    expect(actions.studioItemList).toMatchObject({ addLabel: "Add action", maxItems: 6, newIcon: "object.star", icon: { studioIconAliasOptions: true, studioSearchableDropdown: true } });
    expect(actions.studioItemList!.icon!.options).toEqual(expect.arrayContaining(["none", "object.cart", "object.globe", "object.user"]));
    expect(JSON.parse(String(actions.studioDefaultValue ?? "[]")).map((item: { label: string }) => item.label)).toEqual(["Cart", "Language", "Account"]);
    expect(fields.linkAlign).toMatchObject({ studioDefaultValue: "start" });
    expect(fields.uppercase).toMatchObject({ name: "All caps", control: { type: "boolean" }, studioDefaultValue: false, table: { category: "Main navigation" } });
    expect(fields.utilityBar).toBeUndefined();
    const footer = primitiveControlArgTypes("footer", ctx);
    expect(footer.socialLinkItems).toMatchObject({ if: { arg: "showSocialLinks", truthy: true }, table: { category: "Social links" } });
    expect(footer.socialLinkItems!.studioItemList).toMatchObject({ addLabel: "Add link", textKey: "href", textType: "url", choice: { key: "platform", unique: true } });
    expect(footer.socialLinkItems!.studioItemList!.choice!.type.studioOptionPaths).toEqual(expect.objectContaining({ youtube: expect.any(String) }));
    expect(footer.showSocialLinks).toMatchObject({ name: "Show links", table: { category: "Social links" } });
    expect(footer.divided).toMatchObject({ name: "Dividers", studioDefaultValue: true, if: { arg: "showContact", truthy: true }, table: { category: "Contact" } });
    expect(footer.footerAppearance).toMatchObject({ name: "Background", options: ["none", "light", "dark", "accent"], studioDefaultValue: "accent", studioFloatingDropdown: true });
    expect(footer.footerAppearance!.control?.labels).toMatchObject({ none: "None", light: "Light", dark: "Dark", accent: "Brand" });
    expect(footer.footerAppearance!.studioSwatches).toMatchObject({ none: "#00000000", light: expect.stringMatching(/^#/), dark: expect.stringMatching(/^#/), accent: expect.stringMatching(/^#/) });
    expect(footer.footerAppearance!.studioOptionTokenNames).toMatchObject({ accent: "component.footer.accent-bg" });
    expect(footer.headingLevel!.studioInfo).toMatch(/look the same at every level/);
    expect(primitiveControlArgTypes("link-group", ctx).headingLevel!.studioInfo).toMatch(/look the same at every level/);
    expect(fields.onUtilityAction).toBeUndefined();
  });

  it("uses a shared Layout category for only the layout properties each component declares", () => {
    const buttonGroup = argTypesFromSchema("button-group", ctx);
    expect(buttonGroup.axis).toMatchObject({
      name: "Direction",
      options: ["vertical", "horizontal"],
      control: { type: "inline-radio" },
      studioOptionIcons: { vertical: "direction-vertical", horizontal: "direction-horizontal" },
      studioDefaultValue: "horizontal",
      table: { category: "Layout" },
    });
    expect(buttonGroup.gap).toMatchObject({
      name: "Gap",
      control: { type: "select" },
      studioFloatingDropdown: true,
      studioFieldIcon: "gap",
      studioStepOrder: expect.any(Array),
      table: { category: "Layout" },
    });
    expect(argTypesFromSchema("card", ctx).orientation?.table.category).toBe("Layout");
    expect(argTypesFromSchema("description-list", ctx).dlColumns?.table.category).toBe("Layout");
    expect(argTypesFromSchema("toolbar", ctx).axis?.table.category).toBe("Layout");
    expect(argTypesFromSchema("form-field", ctx)).not.toHaveProperty("gap");
    expect(argTypesFromSchema("form-field", ctx)).not.toHaveProperty("axis");
  });

  it("curates Avatar variants, semantic intents and foundation geometry with a conditional photo field", () => {
    const fields = primitiveControlArgTypes("avatar", ctx);
    expect(Object.keys(fields)).toEqual(["avatarVariant", "tone", "avatarSize", "shape", "label", "src", "presence"]);
    expect(fields.avatarSize).toMatchObject({ studioDefaultValue: "md", options: ["sm", "md", "lg", "xl", "2xl"] });
    expect(fields.avatarSize?.if).toBeUndefined();
    expect(fields.avatarVariant).toMatchObject({ options: ["icon", "initials", "image"], control: { type: "inline-radio" } });
    expect(fields.tone).toMatchObject({ name: "Intent", studioFloatingDropdown: true, control: { labels: { "tone.accent": "Accent" } } });
    expect(fields.shape).toMatchObject({ name: "Shape", studioInheritOption: true, studioDefaultSelection: "shape.circle" });
    expect(fields.shape!.options).toEqual([
      ...FINITE_RADII.map(({ name }) => `shape.${name === "sharp" ? "none" : name}`),
      "shape.circle",
    ]);
    expect(fields.shape!.options!.map(option => fields.shape!.control.labels![String(option)])).toEqual([...FINITE_RADII.map(({ label }) => label), "Circle"]);
    expect(fields.shape!.studioAuthoredPresentation).toBe(true);
    expect(fields.src).toMatchObject({ control: { type: "text" }, if: { arg: "avatarVariant", eq: "image" } });
    expect(fields.label!.name).toBe("Name");
    expect(fields.studioState).toBeUndefined();
  });

  it("offers the same explicit Hug Content / Fill Container control on every width-backlog primitive", () => {
    const components = [
      "input", "select", "textarea", "number-input", "file-upload", "helper-text", "validation-message",
      "radio-group", "pagination", "progress-stepper", "sort-control", "simple-table", "tabs",
    ];
    for (const component of components) {
      expect(primitiveControlArgTypes(component, ctx).fullWidth, component).toMatchObject({
        name: "Width Behavior",
        options: [false, true],
        control: { type: "inline-radio", labels: { false: "Hug Content", true: "Fill Container" } },
        studioSegments: true,
        studioDefaultValue: false,
      });
    }
  });

  it("offers Input label style, message placement and message icon as segments and a switch", () => {
    const fields = primitiveControlArgTypes("input", ctx);
    expect(fields.labelStyle).toMatchObject({ options: ["standard", "floating"], control: { type: "inline-radio" }, studioDefaultValue: "standard" });
    expect(fields.messagePlacement).toMatchObject({ options: ["below", "tooltip"], control: { type: "inline-radio" }, studioDefaultValue: "below", table: { category: "Input" } });
    expect(fields.messagePlacement?.if).toBeUndefined();
    expect(fields.message?.if).toBeUndefined();
    expect(fields.messageIcon).toMatchObject({ control: { type: "boolean" }, if: { arg: "status", neq: "default" }, table: { category: "States" } });
  });

  it("makes the Input leading icon a switch with its selector inline and the description placement conditional", () => {
    const fields = primitiveControlArgTypes("input", ctx);
    expect(fields.leadingIcon).toMatchObject({ name: "Leading icon", control: { type: "boolean" }, studioInlineControl: "iconStart", studioDefaultValue: true });
    expect(fields.iconStart).toMatchObject({ if: { arg: "leadingIcon", truthy: true } });
    expect(fields.iconStart!.options).not.toContain("none");
    expect(fields.descriptionPlacement).toMatchObject({ options: ["below", "tooltip"], control: { type: "inline-radio" }, if: { arg: "description", neq: "" } });
  });

  it("curates Badge intent, size, radius and count without exposing implementation fields", () => {
    const fields = primitiveControlArgTypes("badge", ctx);
    expect(Object.keys(fields)).toEqual(["tone", "badgeVariant", "badgeBorder", "size", "shape", "label", "count", "max"]);
    expect(fields.tone).toMatchObject({
      name: "Intent",
      options: ["system", "tone.accent", "tone.neutral", "tone.success", "tone.warning", "tone.danger"],
      control: { type: "select", labels: { system: "System", "tone.accent": "Brand", "tone.warning": "Warning" } },
      studioFloatingDropdown: true,
      studioDefaultValue: "system",
      studioUnsetOption: "system",
    });
    expect(Object.keys(fields.tone!.studioSwatches!)).toEqual(fields.tone!.options);
    expect(fields.tone!.studioOptionTokens).toMatchObject({ system: "component.badge.tone.bg", "tone.danger": "semantic.color.danger.bg" });
    expect(fields.badgeBorder).toMatchObject({
      name: "Border",
      options: ["none", "subtle", "default", "strong"],
      control: { type: "select", labels: { none: "None", subtle: "Subtle", default: "Default", strong: "Strong" } },
      studioFloatingDropdown: true,
      studioOptionTokens: { subtle: "component.badge.tone.border-subtle", default: "component.badge.tone.border", strong: "component.badge.tone.border-strong" },
    });
    expect(Object.keys(fields.badgeBorder!.studioSwatches!)).toEqual(fields.badgeBorder!.options);
    // Border swatches follow Intent and its unedited selection follows Variant.
    expect(argDependentPresentation(fields.badgeBorder!, {})).toEqual({ studioOptionTokens: fields.badgeBorder!.studioOptionTokens, studioDefaultValue: "none" });
    expect(argDependentPresentation(fields.badgeBorder!, { tone: "tone.danger", badgeVariant: "solid" })).toEqual({
      studioOptionTokens: { subtle: "semantic.color.danger.border-subtle", default: "semantic.color.danger.border", strong: "semantic.color.danger.border-strong" },
      studioDefaultValue: "strong",
    });
    expect(argDependentPresentation(fields.badgeBorder!, { tone: "inherit", badgeVariant: "outline" }).studioDefaultValue).toBe("default");
    expect(fields.badgeVariant).toMatchObject({ control: { type: "inline-radio" }, studioDefaultValue: "subtle" });
    expect(fields.size).toMatchObject({ control: { type: "select" }, studioFloatingDropdown: true, studioDefaultValue: "md" });
    expect(fields.size!.studioOptionTokenNames).toEqual({ lg: "size.control.28", md: "size.icon.lg", sm: "size.icon.md" });
    expect(fields.size!.studioOptionTitles!.sm).toMatch(/Small · size\.icon\.md · 20px/);
    expect(fields.shape).toMatchObject({ name: "Corner Radius", studioInheritOption: true, studioDefaultSelection: "shape.pill" });
    expect(fields.shape!.options).toEqual(SEMANTIC_RADII.filter(({ name }) => name !== "circle").map(({ name }) => `shape.${name === "sharp" ? "none" : name}`));
    expect(fields.count).toMatchObject({ studioZeroLabel: "Label", studioRowLabel: "Count", studioInlineControl: "max", studioControlTitle: "Set count" });
    expect(fields.count!.studioFieldIcon).toBe("count");
    expect(fields.max).toMatchObject({
      control: { type: "number", min: 1, max: 999, step: 1 },
      studioControlTitle: "Set maximum",
      studioFieldIcon: "max",
    });
    expect(fields.studioState).toBeUndefined();
    expect(fields.max!.if).toBeUndefined();
  });

  it("curates the restricted Button inspector without changing the public schema", () => {
    const fields = buttonControlArgTypes(ctx);
    expect(Object.keys(fields)).toEqual(["intent", "variant", "size", "fullWidth", "label", "leadingIcon", "iconStart", "trailingIcon", "iconEnd", "iconOnly", "shape", "statePreview", "defaultShade", "hoverShade", "pressedShade", "focusShade", "disabledShade", "loadingShade"]);
    expect(fields.intent).toMatchObject({ studioFloatingDropdown: true, control: { labels: { default: "Brand", neutral: "Neutral", destructive: "Danger" } } });
    expect(fields.variant).toMatchObject({ studioSegments: true, control: { labels: { primary: "Solid", secondary: "Outline", tertiary: "Ghost" } } });
    expect(fields.size!.options).toEqual(["lg", "md", "sm"]);
    expect(fields.fullWidth!.studioFullRow).toBeUndefined();
    expect(fields.leadingIcon!.studioInlineControl).toBe("iconStart");
    expect(fields.iconStart).toMatchObject({ studioIconPack: "lucide", studioSearchableDropdown: true, if: { arg: "leadingIcon", truthy: true } });
    expect(fields.iconStart!.options).toContain("lucide:alarm-clock");
    expect(fields.iconOnly!.if).toBeUndefined();
    expect(fields.shape!.options).toEqual(["shape.sharp", "shape.sm", "shape.md", "shape.lg", "shape.pill"]);
    expect(fields.statePreview).toMatchObject({ studioDefaultValue: "default", table: { category: "States" } });
    expect(fields.statePreview!.options).not.toContain("none");
    expect(fields.defaultShade).toMatchObject({ studioPreviewState: { arg: "statePreview", value: "default", aliases: ["none"] } });
    expect(BUTTON_STATE_COLOR_BINDINGS).not.toHaveProperty("none");
    expect(fields.hoverShade).toMatchObject({ studioSemanticColor: { scope: "surface", token: "component.button.tone.bg-hover" }, studioPreviewState: { arg: "statePreview", value: "hover" }, table: { category: "States" } });
    expect(argTypesFromSchema("button", ctx).shape!.options).not.toContain("inherit");
  });

  it("offers intent-filtered state swatches whose defaults stay the compiled state fills", () => {
    for (const mode of ["light", "dark"] as const) {
      const resolved = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, ctx);
      const css = (path: string) => resolved.tokens.get(path)!.value;
      for (const [intent, tone] of [["default", "accent"], ["neutral", "neutral"], ["destructive", "danger"]] as const) {
        const args = { intent };
        const base = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.default, resolved, args);
        const hover = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.hover, resolved, args);
        const pressed = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.pressed, resolved, args);
        expect(base.studioDefaultValue).toBe(`semantic.color.${tone}.bg`);
        expect(hover.studioDefaultValue).toBe(`component.button.intent.${tone}.bg-hover`);
        expect(pressed.studioDefaultValue).toBe(`component.button.intent.${tone}.bg-active`);
        expect(hover.control).toMatchObject({ labels: { [`component.button.intent.${tone}.bg-hover`]: "Button hover" } });
        expect(pressed.control).toMatchObject({ labels: { [`component.button.intent.${tone}.bg-active`]: "Button pressed" } });
        expect(semanticColorValue(hover.studioDefaultValue as string, BUTTON_STATE_COLOR_BINDINGS.hover, resolved, args)).toBe(css(`component.button.intent.${tone}.bg-hover`));
        for (const presentation of [base, hover, pressed]) {
          expect(presentation.options).toContain(presentation.studioDefaultValue);
          expect(presentation.options).toContain("semantic.color.surface.raised");
          expect(presentation.options).not.toContain("none");
          for (const other of ["accent", "neutral", "danger", "success", "warning"].filter(value => value !== tone))
            expect(presentation.options!.some(path => String(path).includes(`.${other}.`)), `${mode} ${intent} hides ${other}`).toBe(false);
        }
      }
      const disabled = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.disabled, resolved, { intent: "destructive" });
      expect(disabled.studioDefaultValue).toBe("semantic.color.disabled.bg");
      expect(disabled.options!.every(path => !/\.(accent|neutral|danger|success|warning)\./.test(String(path)))).toBe(true);
      const saved = semanticColorValue(300, BUTTON_STATE_COLOR_BINDINGS.hover, resolved, { intent: "destructive" });
      expect(saved).toBe(css("color.red.300"));
    }
  });

  it("shows Outline and Ghost hover and pressed swatches at the opacity.10 tint they paint", () => {
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    const opacity = Number(resolved.tokens.get("opacity.10")!.value);
    const role = "component.button.intent.accent.bg-hover";
    const solid = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.hover, resolved, { variant: "primary" });
    expect(semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.hover, resolved, {}).studioSwatches).toEqual(solid.studioSwatches);
    for (const variant of ["secondary", "tertiary"]) {
      const tinted = semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.hover, resolved, { variant });
      expect(tinted.studioSwatches![role]).toBe(tintedHex(solid.studioSwatches![role]!, opacity));
      expect(tinted.studioSwatches![role]).toMatch(/^#[0-9a-f]{6}(?!ff)[0-9a-f]{2}$/);
      expect(tinted.studioOptionTitles![role]).toContain("opacity.10");
      // The resting fill drives the outline and label color, so it stays solid.
      expect(semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.default, resolved, { variant }).studioSwatches)
        .toEqual(semanticColorPresentation(BUTTON_STATE_COLOR_BINDINGS.default, resolved, {}).studioSwatches);
    }
    expect(tintedHex("#336699", 0.1)).toBe("#3366991a");
    expect(tintedHex("#33669980", 0.5)).toBe("#33669940");
  });

  it("curates the Accordion inspector like Button, with foundation sizes, a Lucide indicator and state shades", () => {
    const fields = accordionControlArgTypes(ctx);
    expect(Object.keys(fields)).toEqual(["colorIntent", "size", "indicatorIcon", "indicatorPosition", "shape", "bordered", "borderShade", "divided", "dividerShade", "multiple", "initiallyOpen", "headingStyle", "headingColor", "paragraphStyle", "paragraphColor", "statePreview", "defaultShade", "hoverShade", "pressedShade", "focusShade", "openShade", "disabledShade"]);
    expect(Object.values(fields).map(type => type.studioOrder)).toEqual(Object.keys(fields).map((_key, index) => index));
    expect(fields.size).toMatchObject({ studioAuthoredPresentation: true, studioFloatingDropdown: true, studioDefaultValue: "md", table: { category: "Accordion" } });
    expect(fields.size!.options).toEqual(["lg", "md", "sm"]);
    expect(fields.size!.description).toMatch(/size\.control.*squish.*font\.size.*size\.icon/);
    expect(fields.indicatorIcon).toMatchObject({ studioIconPack: "lucide", studioSearchableDropdown: true, studioDefaultValue: "lucide:chevron-down" });
    expect(fields.indicatorIcon!.options).toContain("lucide:plus");
    expect(fields.indicatorPosition).toMatchObject({ studioSegments: true, studioDefaultValue: "end", control: { labels: { start: "Start", end: "End" } } });
    expect(fields.shape).toMatchObject({ name: "Corner Radius", studioInheritOption: true, studioDefaultValue: "inherit" });
    expect(fields.shape!.options).toContain("shape.none");
    expect(fields.shape!.options).not.toContain("shape.sharp");
    expect(fields.shape!.options).not.toContain("inherit");
    expect(fields.headingStyle).toMatchObject({ studioFloatingDropdown: true, studioDefaultLabel: "Heading · 16px", table: { category: "Text style" } });
    expect(fields.headingStyle!.studioDefaultSelection).toBeUndefined();
    expect(fields.paragraphStyle).toMatchObject({ studioDefaultSelection: "body" });
    expect(fields.headingStyle!.options).toEqual(["h1", "h2", "h3", "h4", "h5", "h6"]);
    expect(fields.paragraphStyle!.options).toEqual(["p", "body", "small", "tiny", "caption"]);
    expect(fields.headingColor!.options).toContain("semantic.color.text.muted");
    expect(fields.headingColor!.control.labels!["semantic.color.text.muted"]).toBe("Tertiary");
    expect(fields.colorIntent).toMatchObject({ studioDefaultValue: "system", control: { labels: { system: "System" } } });
    expect(fields.borderShade).toMatchObject({ if: { arg: "bordered", truthy: true } });
    expect(fields.dividerShade).toMatchObject({ if: { arg: "divided", truthy: true } });
    expect(fields.statePreview!.options).toEqual(["default", "hover", "pressed", "focus", "open", "disabled"]);
    expect(fields.defaultShade).toMatchObject({ studioPreviewState: { arg: "statePreview", value: "default", aliases: ["none"] } });
    expect(fields.defaultShade!.studioDefaultValue).toBe("none");
    expect(fields.bordered).toMatchObject({ studioDefaultValue: false, studioInlineControl: "borderShade", control: { type: "boolean" } });
    expect(fields.divided).toMatchObject({ studioDefaultValue: true, studioInlineControl: "dividerShade", control: { type: "boolean" } });
    expect(fields.hoverShade).toMatchObject({ studioSemanticColor: { scope: "surface", token: "component.accordion.bg-hover" }, studioPreviewState: { arg: "statePreview", value: "hover" }, table: { category: "States" } });
    for (const mode of ["light", "dark"] as const) {
      const resolved = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, ctx);
      const resting = semanticColorPresentation(ACCORDION_STATE_COLOR_BINDINGS.default, resolved, {});
      const hover = semanticColorPresentation(ACCORDION_STATE_COLOR_BINDINGS.hover, resolved, {});
      const pressed = semanticColorPresentation(ACCORDION_STATE_COLOR_BINDINGS.pressed, resolved, {});
      expect(resting.studioDefaultValue).not.toBe(hover.studioDefaultValue);
      expect(hover.studioDefaultValue).not.toBe(pressed.studioDefaultValue);
      for (const binding of Object.values(ACCORDION_STATE_COLOR_BINDINGS)) {
        const shade = semanticColorPresentation(binding, resolved, {});
        expect(shade.options, `${mode} ${binding}`).toContain(shade.studioDefaultValue);
        expect(shade.options).toContain("none");
        expect(shade.control).toMatchObject({ labels: { none: "No fill" } });
      }
    }
  });

  it("gives field primitives Button-style state fills that follow the Status intent", () => {
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    for (const component of FIELD_STATE_COMPONENTS) {
      const fields = primitiveControlArgTypes(component, ctx);
      const states = component === "select" ? ["default", "hover", "focus", "disabled"] : ["default", "hover", "focus", "readOnly", "disabled"];
      expect(fields.studioState, component).toBeUndefined();
      expect(fields.statePreview!.options, component).toEqual(states);
      expect(Object.keys(fields).filter(key => key.endsWith("Shade")), component).toEqual(states.map(state => `${state}Shade`));
      if (fields.readOnlyShade) expect(fields.readOnlyShade.name).toBe("Read only");
      expect(fields.defaultShade).toMatchObject({ studioPreviewState: { arg: "statePreview", value: "default", aliases: ["none"] }, table: { category: "States" } });
      expect(fields.status!.table.category).toBe("States");
      expect(fields.defaultShade!.studioOrder!).toBeGreaterThan(fields.status!.studioOrder!);
      const fill = fieldStateColorBindings(component).default!;
      expect(semanticColorPresentation(fill, resolved, {}).studioDefaultValue).toBe("semantic.color.surface.sunken");
      const error = semanticColorPresentation(fill, resolved, { status: "error" });
      expect(error.studioDefaultValue).toBe("semantic.color.danger.subtle");
      expect(error.options!.filter(option => String(option).startsWith("semantic.color.success."))).toEqual([]);
      expect(semanticColorPresentation(fill, resolved, { status: "warning" }).studioDefaultValue).toBe("semantic.color.warning.subtle");
      expect(semanticColorValue("semantic.color.danger.subtle", fill, resolved, { status: "error" })).toBe(resolvedCssValue(resolved, `component.${component}.status.error.bg`));
      expect(resolvedCssValue(resolved, `component.${component}.bg`)).toBe(resolvedCssValue(resolved, "semantic.color.surface.sunken"));
      const hover = fieldStateColorBindings(component).hover!;
      expect(semanticColorPresentation(hover, resolved, {}).studioDefaultValue).toBe("semantic.color.surface.sunken-hover");
      expect(semanticColorPresentation(hover, resolved, { status: "error" })).toMatchObject({
        studioDefaultValue: "semantic.color.danger.subtle-hover", control: { labels: { "semantic.color.danger.subtle-hover": "Danger subtle hover" } } });
      expect(resolvedCssValue(resolved, `component.${component}.status.error.bg-hover`)).toBe(resolvedCssValue(resolved, "semantic.color.danger.subtle-hover"));

      // Borders: one row per state in its own category, the subtle field border at rest and the Status border otherwise.
      expect(Object.keys(fields).filter(key => key.endsWith("Border")), component).toEqual(states.map(state => `${state}Border`));
      expect(fields.defaultBorder).toMatchObject({ name: "Default border", table: { category: "Borders" } });
      expect(fields.defaultBorder!.studioPreviewState).toBeUndefined();
      expect(fields.defaultBorder!.studioOrder!).toBeGreaterThan(fields.disabledShade!.studioOrder!);
      const borders = fieldStateBorderBindings(component);
      expect(semanticColorPresentation(borders.default!, resolved, {}).studioDefaultValue).toBe("semantic.color.border.field");
      expect(semanticColorPresentation(borders.hover!, resolved, {}).studioDefaultValue).toBe("semantic.color.border.field-hover");
      const errorBorder = semanticColorPresentation(borders.default!, resolved, { status: "error" });
      expect(errorBorder.studioDefaultValue).toBe("semantic.color.danger.border");
      expect(errorBorder.options).toContain("semantic.color.danger.border-subtle");
      expect(resolvedCssValue(resolved, `component.${component}.status.error.border`)).toBe(resolvedCssValue(resolved, "semantic.color.danger.border"));
      expect(semanticColorPresentation(borders.focus!, resolved, {}).studioDefaultValue)
        .toBe(component === "input" || component === "number-input" ? "semantic.color.focus.ring" : "semantic.color.border.field");
      // None is offered for every border, Focus included: the glow (or Select/Textarea's outer ring) keeps focus visible.
      for (const [state, binding] of Object.entries(borders))
        expect(semanticColorPresentation(binding!, resolved, { status: "error" }), `${component} ${state}`)
          .toMatchObject({ options: expect.arrayContaining(["none"]), control: { labels: { none: "None" } } });
      expect(semanticColorValue("none", borders.default!, resolved, {})).toBe("#00000000");

      const glow = fieldFocusGlowBinding(component);
      if (component === "input" || component === "number-input") {
        expect(semanticColorPresentation(borders.focus!, resolved, {}).options).toContain("semantic.color.accent.border-subtle");
        expect(fields.focusGlow).toMatchObject({ name: "Focus glow", table: { category: "Borders" } });
        expect(fields.focusGlow!.studioOrder!).toBe(fields.focusBorder!.studioOrder! + 1);
        const glowMenu = semanticColorPresentation(glow!, resolved, {});
        expect(glowMenu.studioDefaultValue).toBe("semantic.color.focus.ring");
        expect(glowMenu.options).toEqual(expect.arrayContaining(["none", "semantic.color.accent.border"]));
        const errorGlow = semanticColorPresentation(glow!, resolved, { status: "error" });
        expect(errorGlow.studioDefaultValue).toBe("semantic.color.danger.border");
        expect(errorGlow.options!.some(option => String(option).includes(".accent."))).toBe(false);
        expect(declaredFieldWarnings(fields, { focusGlow: "none", focusBorder: "none" })).toHaveProperty("focusGlow");
        expect(declaredFieldWarnings(fields, { focusGlow: "none", focusBorder: "semantic.color.accent.border" })).toEqual({});
        expect(declaredFieldWarnings(fields, { focusBorder: "none" })).toEqual({});
      } else {
        expect(glow).toBeUndefined();
        expect(fields.focusGlow).toBeUndefined();
      }
    }
  });

  it("matches the whole foundation shape and leaves inheritance distinct from its matching option", () => {
    const design = designDefault("accordion", "shape", ctx);
    expect(design.choiceKey).toBe("shape.md");
    expect(design.key).toBeUndefined();
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    const corners = resolved.tokens.get("component.accordion.corners")!;
    resolved.tokens.set(corners.path, { ...corners, value: "0px 8px 8px 8px" });
    expect(designDefault("accordion", "shape", ctx, { resolved }).choiceKey).toBeUndefined();
  });

  it("resolves real typography defaults and never substitutes the component size or a nearest preset", () => {
    const fields = accordionControlArgTypes(ctx);
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    const globals = readStudioGlobals({});
    const heading = fields.headingStyle!;
    const body = fields.paragraphStyle!;
    const present = (field: typeof heading, args: Record<string, unknown>, current = globals) =>
      typographyStylePresentation(field.studioTypography!, field.options!, resolved, current, ctx, args);
    expect(present(heading, { size: "lg" })).toMatchObject({ studioDefaultLabel: "Heading · 20px", studioDefaultSelection: undefined });
    expect(present(body, {})).toMatchObject({ studioDefaultSelection: "body" });
    expect(present(body, { size: "sm" })).toMatchObject({ studioDefaultSelection: "caption" });
    expect(present(heading, {}, { ...globals, baselineFont: 20 })).toMatchObject({ studioDefaultLabel: "Heading · 20px" });

    const leading = resolved.tokens.get(heading.studioTypography!.lineHeight)!;
    resolved.tokens.set(leading.path, { ...leading, value: 1.2 });
    expect(present(heading, { size: "lg" })).toMatchObject({ studioDefaultSelection: "h6" });
    expect(present(heading, { size: "lg" }, { ...globals, fontWeights: { h6: 800 } }).studioDefaultSelection).toBeUndefined();
    expect(present(heading, { size: "lg" }, { ...globals, fontExpressive: "Playfair Display" }).studioDefaultSelection).toBeUndefined();
    expect(present(heading, { size: "lg" }, { ...globals, dir: "rtl" }).studioDefaultSelection).toBe("h6");
  });

  it("filters every Accordion color menu by intent and role in light and dark", () => {
    const fields = Object.values(accordionControlArgTypes(ctx)).filter(field => field.studioSemanticColor);
    for (const mode of ["light", "dark"] as const) {
      const resolved = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, ctx);
      for (const intent of COLOR_INTENTS) {
        for (const field of fields) {
          const binding = field.studioSemanticColor!;
          const menu = semanticColorPresentation(binding, resolved, { colorIntent: intent });
          expect(menu.options).toContain(menu.studioDefaultValue);
          for (const other of COLOR_INTENTS.filter(value => value !== "system" && value !== intent)) {
            expect(menu.options!.some(path => String(path).startsWith(`semantic.color.${other}.`))).toBe(false);
            expect(menu.options).not.toContain(`semantic.color.text.${other}`);
            expect(menu.options).not.toContain(`semantic.color.surface.${other}-subtle`);
          }
          if (intent !== "system") {
            expect(menu.options).toContain(`semantic.color.${intent}.${binding.scope === "surface" ? "subtle" : binding.scope}`);
          }
          expect(menu.options).toContain(`semantic.color.${binding.scope}.${binding.scope === "surface" ? "page" : binding.scope === "border" ? "default" : "primary"}`);
        }
      }
    }
  });

  it("preserves saved role choices outside the selected intent without adding them to its menu", () => {
    const fields = accordionControlArgTypes(ctx);
    const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    const border = fields.borderShade!.studioSemanticColor!;
    const success = semanticColorPresentation(border, resolved, { colorIntent: "success" }, "semantic.color.accent.border");
    expect(success.studioDefaultValue).toBe("semantic.color.success.border");
    expect(success.options).toEqual(["none", "semantic.color.border.default", "semantic.color.border.strong", "semantic.color.border.input", "semantic.color.border.field", "semantic.color.border.field-hover", "semantic.color.success.border", "semantic.color.success.border-subtle"]);
    expect(success).toMatchObject({ studioDefaultLabel: "Brand", studioDefaultSwatch: expect.stringMatching(/^#/), studioDefaultTitle: expect.stringContaining("semantic.color.accent.border") });
    expect(() => semanticColorValue("semantic.color.surface.page", border, resolved, {})).toThrow(/outside the border scope/);
    expect(() => semanticColorValue("color.red.500", border, resolved, {})).toThrow(/outside the border scope/);
    expect(semanticColorValue("semantic.color.accent.border", border, resolved, { colorIntent: "success" })).toMatch(/^#/);
    expect(semanticColorValue(500, border, resolved, {})).toMatch(/^#/);
    expect(semanticColorPresentation(border, resolved, { colorIntent: "success" }, 500).studioDefaultLabel).toBe("500");
    expect(() => semanticColorPresentation(border, resolved, { colorIntent: "invalid" })).toThrow(/Unknown color intent/);
    expect(success.studioOptionTokenNames!["semantic.color.border.strong"]).toBe("semantic.color.border.strong");
  });

  it("keeps up to four short labels as one-row segments and moves anything wider to a dropdown", () => {
    expect(segmentsFit(["S", "M", "L"])).toBe(true);
    expect(segmentsFit(["Small", "Medium", "Large"])).toBe(true);
    expect(segmentsFit(["Solid", "Outline", "Ghost"])).toBe(true);
    expect(segmentsFit(["L", "R", "B", "F"])).toBe(true);
    expect(segmentsFit(["Info", "Success", "Warning", "Error"])).toBe(false);
    expect(segmentsFit(["None", "Thin", "Medium", "Thick"])).toBe(false);
    expect(segmentsFit(["XS", "S", "M", "L", "XL"])).toBe(false);
    expect(segmentsFit([])).toBe(false);
    expect(segmentsWidth(["Small", "Medium", "Large"])).toBeLessThan(segmentsWidth(["Small", "Medium", "Large", "Extra large"]));
  });

  it("maps every property kind to its control and presentation metadata", () => {
    const button = argTypesFromSchema("button", ctx);
    expect(button.tone).toMatchObject({ control: { type: "select" }, studioFloatingDropdown: true, studioSearchableDropdown: false });
    expect(button.tone!.control.labels!["tone.accent"]).toBe("Accent");
    expect(button.tone!.studioOptionDescriptions!["tone.accent"]).toMatch(/^semantic\.color\.accent\.bg · #[0-9a-f]+$/i);
    expect(button.tone!.studioOptionTitles!["tone.accent"]).toMatch(/^Accent · semantic\.color\.accent\.bg · #/);
    expect(button.shape).toMatchObject({ studioFloatingDropdown: true, studioSearchableDropdown: true });
    expect(Object.keys(button.shape!.studioOptionShapes!)).toHaveLength(button.shape!.options!.length);
    expect(button.shape!.studioOptionShapes!["shape.pill"]).toEqual({ borderRadius: "999px" });
    expect(button.shape!.studioOptionShapes!["shape.cut-corner"]!.clipPath).toMatch(/^polygon\(4\.8px 0/);
    expect(button.size).toMatchObject({ control: { type: "inline-radio", labels: { sm: "S", md: "M", lg: "L" } }, studioOptionDescriptions: { sm: "Small", md: "Medium", lg: "Large" } });
    expect(button.appearance!.control.type).toBe("inline-radio");
    expect(button.iconStart).toMatchObject({ studioFloatingDropdown: true, studioSearchableDropdown: true, studioIconAliasOptions: true, studioDefaultValue: "none" });
    expect(button.iconStart!.options![0]).toBe("none");
    expect(button.disabled).toMatchObject({ control: { type: "boolean" }, studioDefaultValue: false });
    expect(button.label!.control.type).toBe("text");
    const alert = argTypesFromSchema("alert", ctx);
    expect(alert.alertStatus!.control.type).toBe("select");
    expect(alert.alertStatus!.studioFloatingDropdown).toBe(true);
    expect(alert.alertVariant!.control.type).toBe("inline-radio");
    const card = argTypesFromSchema("card", ctx);
    expect(card.overlayOpacity).toMatchObject({ control: { type: "range", min: 0, max: 100, step: 10 }, studioUnit: "%" });
    expect(card.gradientFill!.studioSwatches).toBeTruthy();
    for (const type of [...Object.values(button), ...Object.values(alert), ...Object.values(card)]) {
      expect(type.options ?? []).not.toContain("inherit");
      expect(type.studioProperty).toBeTruthy();
    }
  });

  it("expands abbreviated option labels for accessible names", () => {
    expect(expandedLabel("M")).toBe("Medium");
    expect(expandedLabel("H2")).toBe("Heading 2");
    expect(expandedLabel("Comfortable")).toBe("Comfortable");
  });
});

/** Components reviewed against the CONTROLS-STANDARD "Flexibility and guardrails" contract; add each one after its review. */
const REVIEWED_COMPONENTS = {
  button: buttonControlArgTypes,
  accordion: accordionControlArgTypes,
  "button-group": (context: typeof ctx) => primitiveControlArgTypes("button-group", context),
  "action-panel": (context: typeof ctx) => primitiveControlArgTypes("action-panel", context),
  toolbar: (context: typeof ctx) => primitiveControlArgTypes("toolbar", context),
  "alert": (context: typeof ctx) => primitiveControlArgTypes("alert", context),
  "banner": (context: typeof ctx) => primitiveControlArgTypes("banner", context),
  "empty-state": (context: typeof ctx) => primitiveControlArgTypes("empty-state", context),
  "empty-table-state": (context: typeof ctx) => primitiveControlArgTypes("empty-table-state", context),
  "error-state": (context: typeof ctx) => primitiveControlArgTypes("error-state", context),
  "success-confirmation": (context: typeof ctx) => primitiveControlArgTypes("success-confirmation", context),
  badge: (context: typeof ctx) => primitiveControlArgTypes("badge", context),
  avatar: (context: typeof ctx) => primitiveControlArgTypes("avatar", context),
  media: (context: typeof ctx) => primitiveControlArgTypes("media", context),
  rating: (context: typeof ctx) => primitiveControlArgTypes("rating", context),
  "package-card": (context: typeof ctx) => primitiveControlArgTypes("package-card", context),
  ...Object.fromEntries(["breadcrumb", "card", "checkbox", "cluster", "code-block", "container", "context-menu", "description-list", "disclosure"]
    .map(id => [id, (context: typeof ctx) => primitiveControlArgTypes(id, context)])),
  ...Object.fromEntries(["divider", "dropdown-menu", "file-upload", "grid", "helper-text", "icon-button"]
    .map(id => [id, (context: typeof ctx) => primitiveControlArgTypes(id, context)])),
  ...Object.fromEntries(["input", "select", "textarea", "number-input", "validation-message", "radio-group", "pagination", "progress-stepper", "sort-control", "simple-table", "tabs"]
    .map(id => [id, (context: typeof ctx) => primitiveControlArgTypes(id, context)])),
  ...Object.fromEntries(["form-field", "search-input", "combobox", "autocomplete", "multi-select", "tag-input", "segmented-control", "stat", "avatar-group", "saved-view-selector", "bulk-action-bar", "news-card", "feature-card"]
    .map(id => [id, (context: typeof ctx) => primitiveControlArgTypes(id, context)])),
  ...Object.fromEntries(["create-edit-form", "settings-section", "wizard", "calendar", "date-picker", "date-range-picker", "activity-feed", "table", "filter-bar", "table-with-filters", "timeline", "command-palette", "confirm-dialog", "dialog", "drawer", "page-header", "side-navigation", "top-bar", "main-navigation", "footer", "link-group", "social-links", "contact-details"]
    .map(id => [id, (context: typeof ctx) => primitiveControlArgTypes(id, context)])),
} as Record<string, (context: typeof ctx) => ReturnType<typeof primitiveControlArgTypes>>;
/** Layout primitives whose job is spacing, and tables with a row density choice: those fields choose named options rather than raw values. */
const SPACING_OWNERS = new Set(["button-group", "card", "news-card", "feature-card", "package-card", "cluster", "container", "grid", "main-navigation", "footer", "table", "table-with-filters"]);
/** Reviewed components without their own color roles. */
const COLORLESS = new Set(["alert", "banner", "empty-state", "empty-table-state", "error-state", "success-confirmation", "avatar", "button-group", "action-panel", "toolbar", "card", "news-card", "feature-card", "package-card", "rating", "cluster", "code-block", "container", "context-menu", "description-list", "divider", "file-upload", "grid", "helper-text", "validation-message", "simple-table", "sort-control", "form-field", "search-input", "combobox", "autocomplete", "multi-select", "tag-input", "avatar-group", "saved-view-selector", "bulk-action-bar", "create-edit-form", "settings-section", "wizard", "date-picker", "date-range-picker", "activity-feed", "table", "filter-bar", "table-with-filters", "timeline", "command-palette", "dialog", "drawer", "side-navigation", "top-bar", "main-navigation", "footer", "link-group", "social-links", "contact-details"]);

describe("flexibility and guardrails contract", () => {
  const resolved = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
  for (const [component, build] of Object.entries(REVIEWED_COMPONENTS)) {
    const fields = build(ctx);
    it(`${component}: colors are role-scoped swatches with real defaults`, () => {
      const colorKeys = Object.keys(fields).filter(key => /(Shade|Color)$/.test(key));
      if (fields.tone && component !== "avatar") {
        expect(fields.tone.studioSwatches ?? fields.tone.studioOptionTokens).toBeDefined();
        expect(fields.tone.options).toContain(fields.tone.studioDefaultValue);
      } else if (!COLORLESS.has(component)) expect(colorKeys.length).toBeGreaterThan(0);
      for (const key of colorKeys) {
        const binding = fields[key]!.studioSemanticColor;
        expect(binding, `${component}.${key} uses filtered semantic swatches`).toBeDefined();
        expect(fields[key]!.studioShadeToken).toBeUndefined();
        const presentation = semanticColorPresentation(binding!, resolved, {});
        expect(presentation.options, `${component}.${key} default is a menu choice`).toContain(presentation.studioDefaultValue);
        if (binding!.scope === "text") expect(fields[key]!.studioTextContrast, `${component}.${key} rates contrast`).toBeDefined();
      }
    });
    it(`${component}: menus never offer Inherit or Default as a choice`, () => {
      for (const [key, type] of Object.entries(fields)) {
        expect(type.options ?? [], `${component}.${key}`).not.toContain("inherit");
        // Gradient intent's Inherit is an explicit choice (follow the component's Intent), not a stand-in for the default.
        const labels = Object.entries(type.control?.labels ?? {}).filter(([option]) => !(key === "gradientIntent" && option === "component"));
        for (const [, label] of labels) expect(label, `${component}.${key}`).not.toMatch(/^(Inherit|Default ·)/);
      }
    });
    it(`${component}: density and spacing stay foundation-owned`, () => {
      const spacing = Object.keys(fields).filter(key => /density|padding|gap|spacing|margin/i.test(key));
      if (SPACING_OWNERS.has(component)) for (const key of spacing) expect(fields[key]!.options?.length, `${component}.${key} offers token choices`).toBeGreaterThan(0);
      else expect(spacing).toEqual([]);
    });
  }
});

describe("media overlay controls", () => {
  it("chooses overlay opacity from the Foundations opacity scale, keeping the design value and retained overrides", () => {
    for (const id of ["media", "card"]) {
      const opacity = primitiveControlArgTypes(id, ctx).overlayOpacity!;
      expect(opacity.control.type, id).toBe("select");
      expect(opacity.options, id).toEqual([100, 80, 60, 40, 20, 10]);
      // Card's overlay only exists behind overlaid content, which uses the 60% step.
      expect(opacity).toMatchObject({ studioDefaultValue: id === "card" ? 60 : 40, studioFloatingDropdown: true, studioOpacitySteps: { min: 0, max: 100, step: 10 } });
      expect(opacity.studioOptionTokenNames?.["40"]).toBe("opacity.40");
    }
    const opacity = primitiveControlArgTypes("media", ctx).overlayOpacity!;
    // Off-grid steps are dropped; a saved value outside the scale stays selectable and is named as such.
    const edited = opacityScaleControl(opacity, [90, 70, 45, 30], 60);
    expect(edited.options).toEqual([90, 70, 30, 60]);
    expect(edited.studioOptionTitles?.["60"]).toMatch(/not in the opacity scale/);
    // The design value missing from the scale is shown as a display-only label rather than an option.
    expect(edited.studioDefaultValue).toBeUndefined();
    expect(edited.studioDefaultLabel).toBe("40%");
    expect(opacityScaleControl(opacity, [40, 20]).studioDefaultValue).toBe(40);
  });

  it("offers a gradient intent that follows the gradient, the component or an explicit intent", () => {
    for (const id of ["media", "card"]) {
      const intent = primitiveControlArgTypes(id, ctx).gradientIntent!;
      expect(intent.options, id).toEqual(["gradient", "component", "accent", "neutral", "success", "warning", "danger"]);
      expect(intent.control.labels).toMatchObject({ gradient: "Gradient", component: "Inherit", accent: "Brand" });
      expect(intent).toMatchObject({ studioDefaultValue: "gradient", if: { arg: "overlayType", eq: "gradient" }, table: { category: "Overlay" } });
      expect(Object.keys(intent.studioSwatches ?? {}), id).toEqual(["accent", "neutral", "success", "warning", "danger"]);
    }
  });

  it("defaults the gradient overlay to the Intent fade, and its Direction to the selected gradient's own", () => {
    for (const id of ["media", "card"]) {
      const types = primitiveControlArgTypes(id, ctx);
      const gradient = types.gradientOverlay!;
      expect(gradient.options?.[0], id).toBe("intent-fade");
      expect(gradient).toMatchObject({ studioDefaultValue: "intent-fade", studioUnsetOption: "intent-fade", control: { labels: { "intent-fade": "Intent fade" } } });
      expect(gradient.studioSwatches?.["intent-fade"]).toMatch(/^linear-gradient\(0deg, /);
      const direction = types.gradientDirection!;
      expect(direction, id).toMatchObject({ name: "Direction", studioDirectionGrid: true, if: { arg: "overlayType", eq: "gradient" }, table: { category: "Overlay" } });
      expect(argDependentPresentation(direction, {}).studioDefaultValue).toBe("up");
      expect(argDependentPresentation(direction, { gradientOverlay: "gradient.mist" }).studioDefaultValue).toBe("down-right");
    }
  });

  it("re-applies the live gradient choices and their directions to the authored overlay fields", () => {
    const declared = primitiveControlArgTypes("card", ctx);
    const live = { ...declared.gradientOverlay!, options: ["gradient.studio-g-new", "gradient.dusk"], control: { type: "select", labels: { "gradient.studio-g-new": "New" } } };
    const menu = liveAuthoredPresentation("gradientOverlay", declared.gradientOverlay!, live, ctx);
    // Built-in Foundations gradients are not overlay choices.
    expect(menu.options).toEqual(["intent-fade", "gradient.studio-g-new"]);
    expect(menu.control.labels).toMatchObject({ "intent-fade": "Intent fade", "gradient.studio-g-new": "New" });
    expect(menu.studioSwatches?.["intent-fade"]).toBe(declared.gradientOverlay!.studioSwatches?.["intent-fade"]);
    expect(menu.if).toEqual({ arg: "overlayType", eq: "gradient" });
    const direction = liveAuthoredPresentation("gradientDirection", declared.gradientDirection!, declared.gradientDirection!, ctx);
    expect(direction.studioDefaultValueByArg?.values).toMatchObject({ "intent-fade": "up", "gradient.mist": "down-right" });
    expect(liveAuthoredPresentation("overlay", declared.overlay!, declared.overlay!, ctx)).toBe(declared.overlay);
  });
});

describe("complex component controls", () => {
  it("names aria-only labels Accessible name and keeps them out of Content", () => {
    for (const id of ["calendar", "side-navigation", "top-bar", "main-navigation", "footer", "social-links", "command-palette", "filter-bar", "timeline", "activity-feed"]) {
      const label = primitiveControlArgTypes(id, ctx).label;
      expect(label?.name, id).toBe("Accessible name");
      expect(label?.table?.category, id).not.toBe("Content");
    }
    expect(primitiveControlArgTypes("dialog", ctx).label?.name).toBe("Title");
    expect(primitiveControlArgTypes("table", ctx).label?.name).toBe("Caption");
  });

  it("shows no notifications at zero and defaults Confirm dialog to Danger", () => {
    expect(primitiveControlArgTypes("top-bar", ctx).count?.studioZeroLabel).toBe("None");
    expect(primitiveControlArgTypes("confirm-dialog", ctx).tone?.description).toMatch(/Danger/);
  });
});

describe("design defaults", () => {
  it("returns a concrete effective value as its option key", () => {
    expect(designDefault("button", "tone", ctx)).toEqual({ key: "tone.accent" });
    expect(designDefault("button", "size", ctx)).toEqual({ key: "md" });
    expect(designDefault("table", "stickyHeader", ctx)).toEqual({ key: true });
  });

  it("shows a token-only default as its real value with the token in the tooltip", () => {
    const shape = argTypesFromSchema("switch", ctx).shape!;
    expect(shape.studioDefaultValue).toBeUndefined();
    expect(shape.studioDefaultLabel).toBe("Pill · 9999px");
    expect(shape.studioDefaultTitle).toBe("Design value · component.switch.radius · 9999px");
    expect(shape.studioDefaultShape).toEqual({ borderRadius: "999px" });
    const card = argTypesFromSchema("card", ctx);
    expect(card.elevation!.studioDefaultLabel).toBe("Low");
    expect(card.padding!.studioDefaultValue).toBeUndefined();
    // Card's inset differs from the uniform choices, so it is named by its foundation.
    expect(card.padding!.studioDefaultLabel).toBe("Inset LG · 24px");
    expect(card.padding!.studioDefaultTitle).toBe("Design value · semantic.padding.inset-lg · 24px");
    expect(card.overlayOpacity!.studioDefaultValue).toBe(40);
    // A long value that equals an approved choice is named after it; the tooltip keeps token and value.
    expect(card.mediaFill!.studioDefaultLabel).toBe("Mist");
    expect(card.mediaFill!.studioDefaultTitle).toMatch(/^Design value · component\.card\.media-fill · linear-gradient\(135deg/);
    expect(card.mediaFill!.studioDefaultSwatch).toMatch(/^linear-gradient/);
  });

  it("follows the theme and Studio configuration it is given", () => {
    const dark = compileTheme({ themeId: ctx.profile.defaultTheme!, mode: "dark", density: "comfortable" }, undefined, ctx);
    const configuration = createEmptyConfiguration();
    configuration.properties.components = { button: { size: "lg" } };
    const configured = designDefault("button", "size", ctx, { resolved: dark, configuration });
    expect(configured).toEqual({ key: "lg" });
  });

  it("scales shape glyph lengths but keeps percentages", () => {
    expect(shapeGlyph("8px", "8px", "none")).toEqual({ borderRadius: "3.2px" });
    expect(shapeGlyph("0px", "50%", "none")).toEqual({ borderRadius: "50%" });
    expect(shapeGlyph(undefined, undefined, undefined)).toBeUndefined();
  });
});

describe("Figma-style layout icons", () => {
  it("emits icon metadata only for layout properties, from one map", () => {
    const stack = argTypesFromSchema("stack", ctx);
    expect(stack.align).toMatchObject({ studioOptionIcons: { start: "align-*-start", stretch: "align-*-stretch" }, studioIconAxis: { role: "cross", default: "vertical" }, control: { type: "inline-radio" } });
    expect(stack.align!.studioFloatingDropdown).toBeUndefined();
    expect(stack.gap).toMatchObject({ studioFieldIcon: "gap" });
    const inline = argTypesFromSchema("inline", ctx);
    expect(inline.justify).toMatchObject({ studioIconAxis: { role: "main", default: "horizontal" }, studioOptionIcons: { between: "justify-*-between" } });
    expect(inline.align!.studioIconAxis).toEqual({ role: "cross", default: "horizontal" });
    expect(inline.wrap).toMatchObject({ studioOptionIcons: { false: "wrap-off", true: "wrap-on" } });
    expect(argTypesFromSchema("toolbar", ctx).axis).toMatchObject({ studioOptionIcons: { vertical: "direction-vertical", horizontal: "direction-horizontal" } });
    expect(argTypesFromSchema("card", ctx).orientation!.studioOptionIcons).toEqual({ vertical: "direction-vertical", horizontal: "direction-horizontal" });
    expect(argTypesFromSchema("tooltip", ctx).placement!.studioOptionIcons).toEqual({ top: "place-top", bottom: "place-bottom", start: "place-start", end: "place-end" });
    expect(argTypesFromSchema("drawer", ctx).side!.studioOptionIcons).toEqual({ start: "place-start", end: "place-end", bottom: "place-bottom" });
    expect(argTypesFromSchema("dropdown-menu", ctx).menuAlign!.studioOptionIcons).toEqual({ start: "align-x-start", end: "align-x-end" });
    expect(argTypesFromSchema("button", ctx).fullWidth!.studioOptionIcons).toEqual({ false: "hug", true: "fill" });
    expect(argTypesFromSchema("grid", ctx).columns).toMatchObject({ studioFieldIcon: "columns", studioZeroLabel: "Auto" });
    expect(argTypesFromSchema("textarea", ctx).maxLength).toMatchObject({ studioZeroLabel: "No limit" });
    expect(argTypesFromSchema("container", ctx).containerWidth).toMatchObject({ studioFieldIcon: "max-width" });
    expect(argTypesFromSchema("card", ctx).padding).toMatchObject({ studioFieldIcon: "padding" });
    const iconKeys = ["studioOptionIcons", "studioIconAxis", "studioFieldIcon", "studioStepOrder"] as const;
    const allowed = new Set(["align", "justify", "axis", "orientation", "wrap", "placement", "side", "menuAlign", "gap", "padding", "fullWidth", "columns", "containerWidth", "overlayOpacity", "mediaAspect", "count", "max"]);
    for (const component of ctx.components.list()) {
      for (const [key, type] of Object.entries(argTypesFromSchema(component.id, ctx))) {
        if (!allowed.has(key)) for (const flag of iconKeys) expect(type[flag], `${component.id}.${key}.${flag}`).toBeUndefined();
      }
    }
  });

  it("shows Card's gradient fill as None until chosen and names each heading level's Typography style", () => {
    const card = primitiveControlArgTypes("card", ctx);
    expect(card.gradientFill).toMatchObject({ studioDefaultValue: "none", studioUnsetOption: "none", studioDefaultLabel: undefined });
    expect(card.gradientFill!.options![0]).toBe("none");
    expect(card.gradientFill!.control).toMatchObject({ labels: { none: "None" } });
    expect(card.titleLevel!.studioOptionTitles).toEqual({ h2: "H2 · H4 style", h3: "H3 · H5 style", h4: "H4 · H6 style" });
    expect(card.studioState).toBeUndefined();
    expect(card.overlayOpacity!.studioDefaultValue).toBe(60);
    expect(card.overlayOpacity!.studioDefaultValueByArg).toBeUndefined();
    // The overlay only backs overlaid content; Flow shows the media without one.
    expect(card.overlayType!.if).toEqual({ arg: "contentPlacement", eq: "overlay" });
    expect(card.contentPlacement!.if).toEqual({ arg: "media", truthy: true });
    expect(primitiveControlArgTypes("media", ctx).overlayType!.if).toBeUndefined();
  });

  it("gives media addresses a media field: Media's image, video and captions, Card's image and video, section backgrounds", () => {
    const media = primitiveControlArgTypes("media", ctx);
    expect(media.mediaSrc).toMatchObject({ name: "Image", studioMedia: "image", studioFullRow: true, table: { category: "Content" } });
    expect(media.videoSrc).toMatchObject({ name: "Video", studioMedia: "video", table: { category: "Content" } });
    expect(media.videoPlayback).toMatchObject({ name: "Playback", options: ["controls", "ambient"], if: { arg: "videoSrc", truthy: true }, table: { category: "Content" } });
    expect(media.captionsSrc).toMatchObject({ name: "Captions", studioMedia: "captions", if: { arg: "videoSrc", truthy: true } });
    const card = primitiveControlArgTypes("card", ctx);
    expect(card.mediaSrc?.studioMedia).toBe("image");
    expect(card.videoSrc).toMatchObject({ studioMedia: "video", table: { category: "Content" } });
    expect(card.videoSrc?.description).toMatch(/ambient loop/);
    expect(primitiveControlArgTypes("avatar", ctx).src?.studioMedia).toBe("image");
    const section = argTypesFromSchema("marketing-section", ctx);
    expect(section.backgroundMedia).toMatchObject({ options: ["none", "image", "video"], control: { type: "inline-radio" } });
    expect(section.backgroundSrc).toMatchObject({ studioMedia: "image", if: { arg: "backgroundMedia", neq: "none" } });
    expect(section.backgroundVideoSrc).toMatchObject({ studioMedia: "video", if: { arg: "backgroundMedia", eq: "video" } });
    // Plain text stays a text field.
    expect(argTypesFromSchema("button", ctx).label?.studioMedia).toBeUndefined();
  });

  it("pairs one subject's two properties into one row, declared once by property id", () => {
    const card = argTypesFromSchema("card", ctx);
    const cardControls = primitiveControlArgTypes("card", ctx);
    expect(cardControls.mediaFit).toMatchObject({ studioDefaultValue: "cover", if: { arg: "media", truthy: true }, table: { category: "Media" } });
    expect(card.overlay).toMatchObject({ studioRowLabel: "Overlay", studioInlineControl: "overlayOpacity", studioControlTitle: "Set color" });
    expect(card.overlay!.studioSwatches).toBeDefined();
    expect(card.overlayOpacity).toMatchObject({ studioControlTitle: "Set opacity", studioFieldIcon: "opacity", studioUnit: "%" });
    expect(card.mediaFill).toMatchObject({ studioRowLabel: "Media", studioInlineControl: "mediaAspect", studioControlTitle: "Set fill" });
    expect(card.mediaAspect).toMatchObject({ studioControlTitle: "Set aspect ratio", studioOptionIcons: { "16:9": "ratio-16-9", "1:1": "ratio-1-1", "9:16": "ratio-9-16" } });
    expect(card.mediaAspect!.options).toEqual(["21:9", "16:9", "3:2", "4:3", "1:1", "3:4", "2:3", "9:16", "9:21"]);
    // A lone property keeps its own labelled row.
    const lone = argTypesFromSchema("card", ctx, { exclude: ["overlayOpacity"] });
    expect(lone.overlay!.studioRowLabel).toBeUndefined();
    expect(lone.overlay!.studioInlineControl).toBeUndefined();
  });

  it("derives the item axis from the component's own axis property, else from whether it distributes items", () => {
    expect(argTypesFromSchema("toolbar", ctx).axis!.studioIconAxis).toBeUndefined();
    expect(argTypesFromSchema("cluster", ctx).align!.studioIconAxis).toEqual({ role: "cross", default: "horizontal" });
    expect(argTypesFromSchema("empty-state", ctx).align!.studioIconAxis).toEqual({ role: "cross", default: "vertical" });
    expect(itemAxisFor(["axis", "align"], [{ property: "axis", default: "horizontal" }, { property: "align" }])).toEqual({ arg: "axis", default: "horizontal" });
    expect(itemAxisFor(["orientation"], [{ property: "orientation", default: "vertical" }])).toEqual({ arg: "orientation", default: "vertical" });
    expect(itemAxisFor(["align"], [{ property: "align" }])).toEqual({ default: "vertical" });
  });

  it("orders gap and padding steps by resolved pixels and labels them px first, then the token", () => {
    const gap = argTypesFromSchema("stack", ctx).gap!;
    expect(gap.studioStepOrder).toEqual(["spacing.none", "spacing.xs", "spacing.sm", "spacing.md", "spacing.lg"]);
    expect(gap.studioOptionTriggerLabels!["spacing.none"]).toBe("0 · space.0");
    // Spacing options keep their short label and show the resolved value beside it ("SM · 12px").
    expect(gap.control.labels!["spacing.none"]).toBe("NONE");
    expect(gap.studioOptionValues!["spacing.none"]).toBe("0px");
    expect(gap.studioOptionValues!["spacing.md"]).toMatch(/^\d+(\.\d+)?px$/);
    expect(gap.studioOptionTriggerLabels!["spacing.md"]).toMatch(/^\d+(\.\d+)? · inset\.md$/);
    expect(gap.studioOptionTriggerLabels!["spacing.xs"]).toMatch(/^\d+(\.\d+)? · space\.2$/);
    const pixels = gap.studioStepOrder!.map((id) => Number(gap.studioOptionTriggerLabels![id]!.split(" · ")[0]));
    expect([...pixels].sort((a, b) => a - b)).toEqual(pixels);
    expect(gap.studioDefaultValue).toBe("spacing.md");
    expect(argTypesFromSchema("button", ctx).size!.studioStepOrder).toBeUndefined();
  });

  it("fits icon segments in one row at a 320px panel by count, not by label text", () => {
    expect(segmentsFit(["Start", "Center", "End", "Stretch"], true)).toBe(true);
    expect(segmentsFit(["Start", "Center", "End", "Space between"], true)).toBe(true);
    expect(segmentsFit(["Start", "Center", "End", "Space between"])).toBe(false);
    expect(segmentsFit(["a", "b", "c", "d", "e"], true)).toBe(false);
    expect(segmentsFit([], true)).toBe(false);
    expect(iconSegmentsWidth(4)).toBeLessThanOrEqual(136);
    expect(iconSegmentsWidth(4)).toBeGreaterThan(iconSegmentsWidth(3));
  });
});
