// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { computeAccessibleName } from "dom-accessibility-api";
import { useRef, useState } from "react";
import {
  Autocomplete,
  BulkActionBar,
  Button,
  ButtonGroup,
  COMPOSITES_RENDERERS,
  Combobox,
  ContactDetails,
  Card,
  FeatureCard,
  FormField,
  LinkGroup,
  IconButton,
  MultiSelect,
  NewsCard,
  ProductCard,
  PackageCard,
  NumberInput,
  SavedViewSelector,
  SearchInput,
  SegmentedControl,
  SocialLinks,
  StudioProvider,
  TagInput,
  Textarea,
  UserCard,
  type AutocompleteOption,
} from "@uxms/components-react";
import { COMPOSITES } from "@uxms/component-registry";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

const describedText = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `#missing:${id}`)
    .join(" | ");

const statusText = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[role="status"]'))
    .filter((el) => !el.closest('[aria-hidden="true"]'))
    .map((el) => el.textContent?.replace(/\u00a0/g, "").trim())
    .filter(Boolean)
    .join(" | ");

const activeOption = (input: HTMLElement) => {
  const id = input.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
};

const COUNTRIES = [
  { value: "ca", label: "Canada" },
  { value: "cl", label: "Chile" },
  { value: "cn", label: "China", disabled: true },
  { value: "co", label: "Colombia" },
  { value: "fr", label: "France" },
];

describe("composites registry", () => {
  const ctx = createDefaultStudioContext();
  it("registers every composite with a renderer and the new properties", () => {
    expect(COMPOSITES.map((d) => d.id)).toEqual([
      "feature-card",
      "news-card",
      "product-card",
      "package-card",
      "user-card",
      "form-field",
      "search-input",
      "combobox",
      "autocomplete",
      "multi-select",
      "tag-input",
      "segmented-control",
      "button-group",
      "saved-view-selector",
      "bulk-action-bar",
      "link-group",
      "social-links",
      "contact-details",
    ]);
    for (const d of COMPOSITES) {
      expect(d.level, d.id).toBe("composite");
      expect(["inputs", "actions", "navigation", "display"], d.id).toContain(d.family);
      expect(COMPOSITES_RENDERERS[d.id], d.id).toBeTypeOf("function");
    }
    for (const id of ["labelHidden", "showSubmit", "maxSelections", "showSelectAll", "maxTags", "attached", "selectedCount", "maxVisibleActions", "showHeadingRule", "email", "phone", "location", "category", "summary", "author", "publishedAt", "publishedAtDateTime", "readingTime", "showAuthor", "showPublishedAt", "showReadingTime", "href", "featureDescription", "featureHref", "showFeatureIcon", "featureIcon", "featureIconSize", "userRole", "organization", "bio", "showAvatar", "avatarSrc", "avatarSize", "presence", "userOrientation", "profileHref", "productHref", "brand", "productDescription", "badgeIntent", "productAttributes", "showAction", "productActionLabel", "actionVariant", "productAvailable", "actionLoading", "packageDescription", "packageMode", "packageFreeLabel", "packageContactLabel", "billingPeriod", "showPackageOriginal", "packageOriginalAmount", "packageClarification", "featuredPlan", "featuredLabel", "showPackageFeatures", "packageFeatures", "packageActionLabel", "packageActionVariant", "packageActionHref", "showChips", "chips"]) expect(ctx.properties.get(id), id).toBeDefined();
    expect(ctx.components.require("button-group").family).toBe("actions");
    expect(ctx.components.require("bulk-action-bar").family).toBe("actions");
    expect(ctx.components.defaults("bulk-action-bar")).toMatchObject({ selectedCount: 3, maxVisibleActions: 2 });
  });

  it("uses Card's single article and headline link with accessible news metadata", async () => {
    const { container } = render(
      <NewsCard
        title="Designing inclusive digital experiences"
        href="/articles/inclusive-design"
        category="Accessibility"
        mediaSrc="/news.jpg"
        mediaAlt="A person reading a news story"
        summary="Practical guidance for creating clear, inclusive digital experiences."
        author="By Ada Lovelace"
        publishedAt="November 24, 2026"
        publishedAtDateTime="2026-11-24"
        readingTime="5 min read"
      />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Designing inclusive digital experiences" }).getAttribute("href")).toBe("/articles/inclusive-design");
    expect(container.querySelector(".uxms-news-card__summary")?.textContent).toContain("Practical guidance");
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/news.jpg");
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("A person reading a news story");
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-24");
    expect(container.querySelector(".uxms-news-card__metadata")?.textContent).toContain("Ada Lovelace");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("hides empty optional news content and individual metadata fields", () => {
    const { container } = render(
      <NewsCard
        title="A headline"
        href="/article"
        summary=""
        author="By Ada"
        showAuthor={false}
        publishedAt=""
        readingTime=""
      />,
    );
    expect(container.querySelector(".uxms-news-card__summary")).toBeNull();
    expect(container.querySelector(".uxms-news-card__metadata")).toBeNull();
    expect(container.querySelector(".uxms-card__media")).not.toBeNull();
    expect(container.querySelector(".uxms-avatar")).toBeNull();
  });

  it("shows a default author avatar and keeps publication details below the author", async () => {
    const { container, rerender } = render(
      <NewsCard title="A headline" href="/article" author="Ada Lovelace" avatarSrc="/ada.jpg" />,
    );
    expect(container.querySelector(".uxms-news-card__metadata")?.hasAttribute("data-avatar")).toBe(true);
    expect(container.querySelector(".uxms-avatar img")?.getAttribute("src")).toBe("/ada.jpg");
    const lockup = container.querySelector(".uxms-news-card__author-lockup");
    expect(lockup?.firstElementChild?.textContent).toBe("Ada Lovelace");
    expect(lockup?.lastElementChild?.querySelector("time")).not.toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.error(container.querySelector(".uxms-avatar img")!);
    expect(container.querySelector(".uxms-avatar")?.getAttribute("data-fallback")).toBe("initials");
    rerender(<NewsCard title="A headline" href="/article" author="Ada Lovelace" showPublishedAt={false} showReadingTime={false} />);
    expect(container.querySelector(".uxms-news-card__publication")).toBeNull();
    expect(container.querySelector(".uxms-news-card__author")?.textContent).toBe("Ada Lovelace");
    rerender(<NewsCard title="A headline" href="/article" author="Ada Lovelace" showAvatar={false} />);
    expect(container.querySelector(".uxms-avatar")).toBeNull();
    expect(container.querySelector(".uxms-news-card__metadata")?.textContent).toContain("Ada Lovelace");
    rerender(<NewsCard title="A headline" href="/article" author="" />);
    expect(container.querySelector(".uxms-avatar")).toBeNull();
    expect(container.querySelector("time")).not.toBeNull();
  });

  it("keeps product navigation and its purchase action independent", async () => {
    const onAction = vi.fn();
    const { container } = render(
      <ProductCard
        name="Everyday travel mug"
        productHref="/products/mug"
        brand="Studio Goods"
        productDescription="Insulated stainless steel."
        amount={24}
        currency="USD"
        showOriginal
        originalAmount={30}
        showRating
        ratingValue={4.6}
        reviewCount={320}
        showProductAttributes
        productAttributes='[{"id":"material","label":"Stainless steel"}]'
        actionLabel="Add to basket"
        onAction={onAction}
      />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Everyday travel mug" }).getAttribute("href")).toBe("/products/mug");
    const action = screen.getByRole("button", { name: "Add to basket" });
    fireEvent.click(action);
    expect(onAction).toHaveBeenCalledOnce();
    expect(container.querySelector("a button, button a")).toBeNull();
    expect(container.querySelector(".uxms-media.uxms-card__media")?.getAttribute("data-fit")).toBe("contain");
    expect(container.querySelector(".uxms-price__current")?.textContent).toBe("$24.00");
    expect(container.querySelector(".uxms-price__original")?.textContent).toBe("$30.00");
    expect(screen.getByRole("img", { name: "4.6 out of 5 stars, 320 reviews" })).toBeTruthy();
    expect(screen.getByText("Stainless steel")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("reports invalid product attribute rows and disables unavailable actions", () => {
    const { container } = render(
      <ProductCard name="Mug" productHref="" showProductAttributes productAttributes="{" productAvailable={false} />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Add to cart" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("valid list");
    expect(container.querySelector(".uxms-card__media")).not.toBeNull();
  });

  it("plays a news or product video as Card's ambient loop over the image poster", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    for (const card of [
      <NewsCard key="news" title="Harbour reopens" href="/news/harbour" mediaSrc="/harbour.jpg" videoSrc="/harbour.mp4" />,
      <ProductCard key="product" name="Everyday travel mug" productHref="/products/mug" mediaSrc="/mug.jpg" videoSrc="/mug.webm" />,
    ]) {
      const { container, unmount } = render(card);
      const video = container.querySelector<HTMLVideoElement>(".uxms-card__media video")!;
      expect(video.getAttribute("poster")).toBe(card.key === "news" ? "/harbour.jpg" : "/mug.jpg");
      expect(video.getAttribute("src")).toBe(card.key === "news" ? "/harbour.mp4" : "/mug.webm");
      expect(video.muted && video.loop).toBe(true);
      fireEvent.play(video);
      expect(screen.getByRole("button", { name: "Pause video" })).toBeTruthy();
      expect(await axeViolations(container)).toEqual([]);
      unmount();
    }
    expect(play).toHaveBeenCalledTimes(2);
    play.mockRestore();
    pause.mockRestore();
    expect(ctx.components.defaults("news-card")).toMatchObject({ videoSrc: "" });
    expect(ctx.components.defaults("product-card")).toMatchObject({ videoSrc: "" });
  });

  it("places product tags before the description and pairs the price with the independent action", async () => {
    const { container, rerender } = render(
      <ProductCard
        name="Travel mug"
        productHref="/mug"
        productDescription="Made for the daily commute."
        showChips
        chips='[{"id":"size","label":"350 ml"}]'
        productPriceLabel="Price"
      />,
    );
    const details = container.querySelector(".uxms-product-card__details")!;
    expect([...details.children].map(element => element.className)).toEqual([
      "uxms-card-chips", "uxms-product-card__description", "uxms-product-card__footer",
    ]);
    const footer = details.querySelector<HTMLElement>(".uxms-product-card__footer")!;
    expect(within(footer).getByText("Price")).toBeTruthy();
    expect(footer.querySelector(".uxms-price")).not.toBeNull();
    expect(within(footer).getByRole("button", { name: "Add to cart" })).toBeTruthy();
    expect(container.querySelector(".uxms-card__actions")).toBeNull();
    expect(footer.querySelector(".uxms-product-card__action")?.hasAttribute("data-full-width")).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
    rerender(<ProductCard name="Travel mug" productHref="/mug" productActionFullWidth={false} />);
    expect(container.querySelector(".uxms-product-card__action")?.hasAttribute("data-full-width")).toBe(false);
    rerender(<ProductCard name="Travel mug" productHref="/mug" productPriceLabel="" showAction={false} />);
    expect(container.querySelector(".uxms-product-card__price-label")).toBeNull();
    expect(container.querySelector(".uxms-product-card__footer .uxms-price")).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("puts the status badge over the media and colours compact rating stars by intent", () => {
    const { container, rerender } = render(
      <ProductCard name="Travel mug" productHref="/mug" showBadge badgeLabel="New" showRating ratingValue={4.5} ratingIntent="accent" />,
    );
    expect(container.querySelector(".uxms-card__media .uxms-card__media-badges .uxms-badge")?.textContent).toBe("New");
    expect(container.querySelector(".uxms-product-card__details .uxms-badge")).toBeNull();
    const rating = container.querySelector<HTMLElement>(".uxms-product-card__rating")!;
    expect(rating.style.getPropertyValue("--_rating-fill")).toBe("var(--uxms-semantic-color-accent-border)");
    expect(rating.style.getPropertyValue("--_rating-empty")).toBe("var(--uxms-semantic-color-accent-graphic)");
    rerender(<ProductCard name="Travel mug" productHref="/mug" media={false} showBadge badgeLabel="New" showRating ratingValue={4} />);
    expect(container.querySelector(".uxms-card__media-badges")).toBeNull();
    expect(container.querySelector(".uxms-product-card__details .uxms-badge")?.textContent).toBe("New");
    expect(container.querySelector<HTMLElement>(".uxms-product-card__rating")!.style.getPropertyValue("--_rating-fill"))
      .toBe("var(--uxms-semantic-color-warning-border)");
  });

  it("keeps the optional save toggle separate and controllable", async () => {
    const onFavoriteChange = vi.fn();
    const onAction = vi.fn();
    const { container, rerender } = render(
      <ProductCard name="Travel mug" productHref="/mug" showProductFavorite onFavoriteChange={onFavoriteChange} onAction={onAction} />,
    );
    const favorite = screen.getByRole("button", { name: "Save product" });
    expect(favorite.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(favorite);
    expect(favorite.getAttribute("aria-pressed")).toBe("true");
    expect(onFavoriteChange).toHaveBeenLastCalledWith(true);
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(container.querySelector("a button, button a")).toBeNull();
    rerender(<ProductCard name="Travel mug" productHref="/mug" showProductFavorite productFavorite={false} onFavoriteChange={onFavoriteChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Save product" }));
    expect(screen.getByRole("button", { name: "Save product" }).getAttribute("aria-pressed")).toBe("false");
    expect(onFavoriteChange).toHaveBeenLastCalledWith(true);
    rerender(<ProductCard name="Travel mug" productHref="/mug" showProductFavorite productFavorite onFavoriteChange={onFavoriteChange} />);
    expect(screen.getByRole("button", { name: "Save product" }).getAttribute("aria-pressed")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
    rerender(<ProductCard name="Travel mug" productHref="/mug" media={false} showProductFavorite />);
    expect(screen.queryByRole("button", { name: "Save product" })).toBeNull();
    const onIssues = vi.fn();
    rerender(
      <StudioProvider onIssues={onIssues} injectCss={false}>
        <ProductCard name="Travel mug" productHref="/mug" showProductFavorite productFavoriteLabel="" />
      </StudioProvider>,
    );
    expect(screen.queryByRole("button", { name: "Save product" })).toBeNull();
    expect(onIssues).toHaveBeenCalledWith("product-card", expect.arrayContaining([
      expect.objectContaining({ code: "rule:product-favorite-needs-label" }),
    ]));
    onIssues.mockClear();
    rerender(
      <StudioProvider onIssues={onIssues} injectCss={false}>
        <ProductCard name="Travel mug" productHref="/mug" media={false} showProductFavorite productFavoriteLabel="" />
      </StudioProvider>,
    );
    expect(onIssues).not.toHaveBeenCalledWith("product-card", expect.arrayContaining([
      expect.objectContaining({ code: "rule:product-favorite-needs-label" }),
    ]));
  });

  it("keeps Package card selection independent and formats its recurring plan price", async () => {
    const onAction = vi.fn();
    const { container } = render(
      <PackageCard
        title="Team"
        packageDescription="For growing teams."
        amount={18}
        currency="USD"
        locale="en-US"
        billingPeriod="per user / month"
        packagePeriodPlacement="inline"
        showPackageOriginal
        packageOriginalAmount={24}
        packageClarification="Billed monthly. Taxes may apply."
        featuredPlan
        featuredLabel="Most popular"
        showPackageHighlights={false}
        showPackageFeatures
        packageFeatures='[{"id":"projects","label":"Unlimited projects"},{"id":"support","label":"Priority support"}]'
        packageActionLabel="Choose plan"
        onAction={onAction}
      />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getByText("Most popular")).toBeTruthy();
    expect(screen.getByText("$18.00")).toBeTruthy();
    expect(screen.getByText("$24.00")).toBeTruthy();
    expect(screen.getByText("/ per user / month")).toBeTruthy();
    expect(screen.getByText("Billed monthly. Taxes may apply.")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map(item => item.textContent)).toEqual(["Unlimited projects", "Priority support"]);
    const action = screen.getByRole("button", { name: "Choose plan" });
    fireEvent.click(action);
    expect(onAction).toHaveBeenCalledOnce();
    expect(container.querySelector("a button, button a")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  }, 10_000);

  it("supports Free, Contact sales and one-link package plans without fake numeric prices", async () => {
    const { container } = render(
      <>
        <PackageCard
          title="Free"
          packageMode="free"
          packageFreeLabel="Free forever"
          showPackageFeatures={false}
          packageActionLabel="Start free"
          packageActionHref="/signup"
        />
        <PackageCard
          title="Enterprise"
          packageMode="contact-sales"
          packageContactLabel="Let's talk"
          showPackageFeatures={false}
          packageActionLabel="Contact sales"
        />
      </>,
    );
    expect(screen.getByText("Free forever")).toBeTruthy();
    expect(screen.getByText("Let's talk")).toBeTruthy();
    expect(container.querySelectorAll(".uxms-price__current")).toHaveLength(0);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/signup");
    expect(screen.getByRole("button", { name: "Contact sales" })).toBeTruthy();
    expect(container.querySelector("a button, button a")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  }, 20_000);

  it("follows the package layout: trailing badge, period below, action before highlights and a labelled feature list", async () => {
    const { container } = render(
      <PackageCard
        title="Professional"
        amount={45}
        currency="USD"
        locale="en-US"
        billingPeriod="per month"
        featuredPlan
        featuredLabel="Most popular"
        showPackageHighlights
        packageHighlights='[{"id":"boards","label":"Unlimited boards","icon":"object.dashboard"},{"id":"storage","label":"Storage","icon":"none"}]'
        showPackageFeatures
        packageFeaturesHeading="Everything in Free, plus:"
        packageFeatures='[{"id":"fields","label":"Custom fields"}]'
        packageActionLabel="Get started"
        packageActionIntent="neutral"
      />,
    );
    const card = container.querySelector(".uxms-package-card")!;
    expect(card.getAttribute("data-featured")).toBe("true");
    expect((card as HTMLElement).style.getPropertyValue("--uxms-component-card-shadow")).toBe("var(--uxms-component-package-card-featured-shadow)");
    expect(card.querySelector(".uxms-card__leading .uxms-badge")?.textContent).toBe("Most popular");
    expect(card.querySelector(".uxms-package-card__period")?.textContent).toBe("per month");
    const order = [...card.querySelectorAll(".uxms-package-card__price, .uxms-package-card__action, .uxms-package-card__highlights, hr, .uxms-package-card__features")].map((el) => el.tagName === "HR" ? "divider" : el.className.split(" ").find((c) => c.startsWith("uxms-package-card__")));
    expect(order).toEqual(["uxms-package-card__price", "uxms-package-card__action", "uxms-package-card__highlights", "divider", "uxms-package-card__features"]);
    const highlightIcons = [...card.querySelectorAll(".uxms-package-card__highlights .uxms-list-item")].map((item) => Boolean(item.querySelector(".uxms-list-item__icon")));
    expect(highlightIcons).toEqual([true, false]);
    expect(screen.getByRole("list", { name: "Everything in Free, plus:" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  }, 10_000);

  it("offers badge style, optional glow, bottom action placement and density", () => {
    const { container } = render(
      <PackageCard
        title="Professional"
        amount={45}
        currency="USD"
        featuredPlan
        packageBadgeVariant="outline"
        packageFeaturedGlow={false}
        packageActionPlacement="bottom"
        packageDensity="compact"
        showPackageFeatures
        packageFeatures='[{"id":"fields","label":"Custom fields"}]'
        packageActionLabel="Get started"
      />,
    );
    const card = container.querySelector<HTMLElement>(".uxms-package-card")!;
    expect(card.querySelector(".uxms-badge")?.getAttribute("data-variant") ?? card.querySelector(".uxms-badge")?.outerHTML).toMatch(/outline/);
    expect(card.style.getPropertyValue("--uxms-component-card-shadow")).not.toContain("featured-shadow");
    expect(card.style.getPropertyValue("--uxms-component-card-border-color")).toBe("var(--uxms-component-package-card-featured-border-color)");
    expect(card.getAttribute("data-density")).toBe("compact");
    expect(card.getAttribute("data-action-placement")).toBe("bottom");
    expect(card.querySelector(".uxms-package-card__details")?.lastElementChild?.classList.contains("uxms-package-card__action")).toBe(true);
  });

  it("defaults to a normal package with an independently optional subtle badge", async () => {
    const { container, rerender } = render(<PackageCard title="Team" />);
    const card = container.querySelector<HTMLElement>(".uxms-package-card")!;
    expect(card.hasAttribute("data-featured")).toBe(false);
    expect(card.querySelector(".uxms-badge")?.getAttribute("data-variant")).toBe("subtle");
    expect(card.style.getPropertyValue("--uxms-component-card-shadow")).not.toContain("featured-shadow");
    expect(await axeViolations(container)).toEqual([]);
    rerender(<PackageCard title="Team" showBadge={false} />);
    expect(card.querySelector(".uxms-badge")).toBeNull();
    rerender(<PackageCard title="Team" featuredPlan showBadge={false} />);
    expect(card.hasAttribute("data-featured")).toBe(true);
    expect(card.querySelector(".uxms-badge")).toBeNull();
    rerender(<PackageCard title="Team" featuredPlan showBadge packageBadgeVariant="outline" />);
    expect(card.querySelector(".uxms-badge")?.getAttribute("data-variant")).toBe("outline");
  });

  it("keeps Package media off by default and renders library Media above the plan when enabled", () => {
    const { container, rerender } = render(<PackageCard title="Team" mediaSrc="/plan.jpg" mediaAlt="Team workspace" />);
    expect(container.querySelector(".uxms-media")).toBeNull();
    rerender(<PackageCard title="Team" media mediaSrc="/plan.jpg" mediaAlt="Team workspace" mediaAspect="4:3" mediaFit="contain" />);
    const card = container.querySelector(".uxms-package-card")!;
    const media = card.querySelector(".uxms-media")!;
    expect(media.classList.contains("uxms-card__media")).toBe(true);
    expect(media.getAttribute("data-aspect")).toBe("4:3");
    expect(media.getAttribute("data-fit")).toBe("contain");
    expect(screen.getByRole("img", { name: "Team workspace" }).getAttribute("src")).toBe("/plan.jpg");
    expect(media.compareDocumentPosition(card.querySelector(".uxms-card__content")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    rerender(<PackageCard title="Team" media={false} mediaSrc="/plan.jpg" />);
    expect(card.querySelector(".uxms-media")).toBeNull();
    expect(screen.getByRole("button", { name: "Get started" })).toBeTruthy();
  });

  it("disables the current plan's action, never links it, and shows the loading state otherwise", () => {
    const { container, rerender } = render(
      <PackageCard title="Basic" amount={0} currency="USD" featuredPlan={false} packageCurrent packageCurrentLabel="Current plan" packageActionHref="/basic" />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Current plan" }).hasAttribute("disabled")).toBe(true);
    expect(container.querySelector(".uxms-package-card")?.hasAttribute("data-featured")).toBe(false);
    rerender(<PackageCard title="Basic" amount={0} currency="USD" packageActionLabel="Get started" packageActionLoading />);
    expect(screen.getByRole("button", { name: /Get started/ }).getAttribute("aria-busy")).toBe("true");
  });

  it("reports malformed Package card features instead of silently omitting them", async () => {
    const { container } = render(
      <PackageCard title="Team" amount={18} currency="USD" showPackageFeatures packageFeatures="{" />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Plan features");
    expect(await axeViolations(container)).toEqual([]);
  }, 10_000);

  it("adds a leading Card slot without changing the existing article structure", async () => {
    const { container } = render(<Card title="Card title" leading={<span data-testid="leading">Icon</span>} />);
    expect(container.querySelector("article > .uxms-card__content > .uxms-card__leading [data-testid='leading']")).not.toBeNull();
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders a Feature card with one title link and a decorative semantic icon", async () => {
    const { container } = render(
      <FeatureCard
        title="Work better together"
        featureDescription="Bring everyday work into one clear, connected place."
        category="Collaboration"
        showFeatureIcon
        featureIcon="object.dashboard"
        interactive
        featureHref="/features/collaboration"
        ctaVariant="primary"
        ctaLabel="Explore feature"
      />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Work better together" }).getAttribute("href")).toBe("/features/collaboration");
    expect(container.querySelector(".uxms-feature-card__icon")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".uxms-card__leading .uxms-feature-card__icon")).not.toBeNull();
    expect(container.querySelector(".uxms-feature-card__description")?.textContent).toContain("connected place");
    expect(container.querySelector(".uxms-card__media")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("stacks a centered Feature card with a large icon tile and a full-width action", async () => {
    const { container } = render(
      <FeatureCard
        title="Work better together"
        featureDescription="Bring everyday work into one clear, connected place."
        showFeatureIcon
        featureIcon="object.dashboard"
        featureIconSize="2xl"
        featureIconTile
        featureLayout="stacked"
        featureAlign="center"
        interactive
        featureHref="/features/collaboration"
        ctaVariant="secondary"
        ctaLabel="Learn more"
        featureActionFullWidth
      />,
    );
    const card = container.querySelector(".uxms-feature-card");
    expect(card?.getAttribute("data-feature-layout")).toBe("stacked");
    expect(card?.getAttribute("data-feature-align")).toBe("center");
    expect(card?.getAttribute("data-feature-tile")).toBe("lg");
    expect(card?.hasAttribute("data-feature-icon")).toBe(false);
    expect(card?.hasAttribute("data-feature-action-fill")).toBe(true);
    expect(container.querySelector(".uxms-feature-card__icon")?.getAttribute("width")).toContain("--uxms-size-icon-2xl");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("ignores Feature card alignment outside the stacked layout", () => {
    const { container } = render(
      <FeatureCard title="Work better together" featureDescription="One place." showFeatureIcon featureIcon="object.dashboard" featureAlign="center" featureIconTile />,
    );
    const card = container.querySelector(".uxms-feature-card");
    expect(card?.hasAttribute("data-feature-align")).toBe(false);
    expect(card?.hasAttribute("data-feature-icon")).toBe(true);
    expect(card?.getAttribute("data-feature-tile")).toBe("");
  });

  it("uses Avatar fallback without repeating the person's name and keeps one profile link", async () => {
    const { container } = render(
      <UserCard
        name="Layla Haddad"
        userRole="Product designer"
        organization="Design team"
        bio="Builds clear, inclusive tools."
        presence="online"
        userOrientation="horizontal"
        interactive
        profileHref="/people/layla"
        ctaVariant="primary"
        ctaLabel="View profile"
      />,
    );
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Layla Haddad\s*,\s*Online/ }).getAttribute("href")).toBe("/people/layla");
    expect(container.querySelector(".uxms-avatar__initials")?.textContent).toBe("LH");
    expect(container.querySelector(".uxms-card__leading .uxms-avatar")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img", { name: "Layla Haddad" })).toBeNull();
    expect(container.querySelector(".uxms-user-card")?.getAttribute("data-user-orientation")).toBe("horizontal");
    expect(container.querySelector(".uxms-user-card__details")?.textContent).toContain("Product designer");
    expect(container.querySelector(".uxms-card__media")).toBeNull();
    expect(container.querySelector(".uxms-card__cta")?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("omits empty profile details and hides the Avatar when disabled", () => {
    const { container } = render(<UserCard name="Omar Khalil" showAvatar={false} userRole="" organization="" bio="" />);
    expect(container.querySelector(".uxms-card__leading")).toBeNull();
    expect(container.querySelector(".uxms-user-card__details")).toBeNull();
    expect(screen.getByRole("heading", { name: "Omar Khalil" })).toBeTruthy();
  });

  it("lists User card stats and keeps contact, save and share independent of a profile link", async () => {
    const stats = '[{"id":"rating","value":"4.8","label":"Rating"},{"id":"projects","value":"48","label":"Projects"},{"id":"empty","value":"","label":"Hidden"}]';
    const onSaveChange = vi.fn();
    const onShare = vi.fn();
    const { container, rerender } = render(
      <UserCard name="Layla Haddad" userAlign="center" showUserStats userStats={stats} showUserAction userActionLabel="Get in touch"
        showUserSave userSaveLabel="Save profile" onSaveChange={onSaveChange} showUserShare userShareLabel="Share profile" onShare={onShare} />,
    );
    const list = container.querySelector("dl.uxms-user-card__stats");
    expect(list?.querySelectorAll(":scope > div")).toHaveLength(2);
    expect([...list!.querySelectorAll("dt")].map(node => node.textContent)).toEqual(["Rating", "Projects"]);
    expect(list?.querySelector("dd")?.textContent).toBe("4.8");
    expect(container.querySelector(".uxms-user-card")?.getAttribute("data-user-align")).toBe("center");
    expect(screen.getByRole("button", { name: "Get in touch" }).closest(".uxms-card__actions")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(onSaveChange).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "Share profile" }));
    expect(onShare).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Share profile" }).closest("article > .uxms-card__corner-actions")).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);

    rerender(<UserCard name="Layla Haddad" interactive profileHref="/people/layla" showUserAction showUserSave showUserShare />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getAllByRole("link")).toHaveLength(1);

    rerender(<UserCard name="Layla Haddad" showUserStats userStats='[{"id":"a","value":4,"label":"Rating"}]' />);
    expect(screen.getByRole("alert").textContent).toContain("values must be text");
  });

  it("shows the User card description and stat icons only when enabled, with XL and 2XL avatars", () => {
    const stats = '[{"id":"rating","value":"4.8","label":"Rating","icon":"object.star"},{"id":"connections","value":"320","label":"Connections","icon":"none"}]';
    const { container, rerender } = render(<UserCard name="Layla Haddad" bio="Designs accessible products." showUserStats userStats={stats} avatarSize="2xl" />);
    expect(container.querySelector(".uxms-user-card__bio")).toBeNull();
    expect(container.querySelector(".uxms-user-card__stat-icon")).toBeNull();
    expect(container.querySelector(".uxms-avatar")?.getAttribute("data-size")).toBe("2xl");
    rerender(<UserCard name="Layla Haddad" showUserBio bio="Designs accessible products." showUserStats showUserStatIcons userStats={stats} avatarSize="xl" />);
    expect(container.querySelector(".uxms-user-card__bio")?.textContent).toBe("Designs accessible products.");
    rerender(<UserCard name="Layla Haddad" role="Product designer" showChips chips='[{"id":"figma","label":"Figma"}]' showUserBio bio="Designs accessible products." />);
    const body = [...container.querySelectorAll(".uxms-card__body > *")].map(node => node.className);
    expect(body).toEqual(["uxms-user-card__details", expect.stringContaining("uxms-card-chips"), "uxms-user-card__bio"]);
    rerender(<UserCard name="Layla Haddad" showUserBio bio="Designs accessible products." showUserStats showUserStatIcons userStats={stats} avatarSize="xl" />);
    const icons = container.querySelectorAll("dt .uxms-user-card__stat-icon");
    expect(icons).toHaveLength(1);
    expect(icons[0]?.getAttribute("aria-hidden")).toBe("true");
    expect([...container.querySelectorAll("dt")].map(node => node.textContent)).toEqual(["Rating", "Connections"]);
    expect(container.querySelector(".uxms-avatar")?.getAttribute("data-size")).toBe("xl");
  });

  it("shows display-only Tag chips only when enabled and reports malformed chip rows", async () => {
    const chips = '[{"id":"design","label":"Design"},{"id":"inclusion","label":"Inclusion"}]';
    const { container, rerender } = render(<NewsCard title="A headline" href="/article" chips={chips} />);
    expect(container.querySelector(".uxms-card-chips")).toBeNull();
    rerender(<NewsCard title="A headline" href="/article" showChips chips={chips} />);
    const list = container.querySelector("ul.uxms-card-chips");
    expect(list?.querySelectorAll("li .uxms-tag")).toHaveLength(2);
    expect(list?.textContent).toContain("Inclusion");
    expect(within(container).getAllByRole("link")).toHaveLength(1);
    expect(container.querySelector(".uxms-card-chips button, .uxms-card-chips a")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    rerender(<UserCard name="Omar Khalil" showChips chips="{" />);
    expect(screen.getByRole("alert").textContent).toContain("valid list");
  });

  it("makes Product media optional and keeps Feature media off by default", () => {
    const { container, rerender } = render(<ProductCard name="Mug" media={false} />);
    expect(container.querySelector(".uxms-card__media")).toBeNull();
    expect(ctx.components.defaults("product-card")).toMatchObject({ media: true, showChips: false });
    expect(ctx.components.defaults("feature-card")).toMatchObject({ media: false, showChips: false });
    rerender(<FeatureCard title="Work better together" media mediaSrc="/feature.png" mediaAlt="" />);
    expect(container.querySelector(".uxms-card__media img")?.getAttribute("src")).toBe("/feature.png");
  });

  it("renders every component with only its registry defaults", async () => {
    for (const d of COMPOSITES) {
      const Comp = COMPOSITES_RENDERERS[d.id]!;
      const { container, unmount } = render(<Comp {...ctx.components.defaults(d.id)} />);
      expect(container.firstElementChild, d.id).not.toBeNull();
      expect(await axeViolations(container), d.id).toEqual([]);
      unmount();
    }
  });
});

describe("FormField", () => {
  it("wires label, help, error and required state into a cloned control", async () => {
    const { container } = render(
      <FormField label="Project brief" description="Goals and deadlines." status="error" message="Add at least 20 characters." required>
        <textarea rows={3} aria-describedby="extra" />
      </FormField>,
    );
    const field = screen.getByRole("textbox", { name: "Project brief (required)" });
    expect(field.tagName).toBe("TEXTAREA");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-required")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toContain("extra");
    expect(describedText(field)).toContain("Goals and deadlines.");
    expect(describedText(field)).toContain("Add at least 20 characters.");
    expect(screen.getByRole("alert").textContent).toContain("Add at least 20 characters.");
    expect(container.querySelector(".uxms-form-field__control > textarea")).toBe(field);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("passes field props to a render function for custom controls and keeps the child's id", async () => {
    const seen: string[] = [];
    const { container } = render(
      <>
        <FormField label="Satisfaction" description="1 is poor, 5 is excellent." optional>
          {(field) => {
            seen.push(field.id);
            return (
              <div role="radiogroup" {...field}>
                {[1, 2, 3].map((n) => (
                  <label key={n}>
                    <input type="radio" name="score" value={n} /> {n}
                  </label>
                ))}
              </div>
            );
          }}
        </FormField>
        <FormField label="Guests">
          <input id="guests" type="number" />
        </FormField>
      </>,
    );
    const group = screen.getByRole("radiogroup", { name: "Satisfaction (optional)" });
    expect(group.id).toBe(seen[0]);
    expect(describedText(group)).toBe("1 is poor, 5 is excellent.");
    expect(group.hasAttribute("aria-invalid")).toBe(false);
    expect(screen.getByRole("spinbutton", { name: "Guests" }).id).toBe("guests");
    expect(await axeViolations(container)).toEqual([]);
  });

});

describe("FormField with design-system fields", () => {
  it("configures self-labelled fields instead of labelling them twice", async () => {
    const { container } = render(
      <>
        <FormField label="Project brief" description="Goals and deadlines." required>
          <Textarea label="Ignored" rows={3} />
        </FormField>
        <FormField label="Guests" status="error" message="Choose between 1 and 12 guests.">
          <NumberInput min={1} max={12} />
        </FormField>
      </>,
    );
    expect(container.querySelectorAll("label")).toHaveLength(2);
    const brief = screen.getByRole("textbox", { name: "Project brief" }) as HTMLTextAreaElement;
    expect(brief.required).toBe(true);
    expect(describedText(brief)).toBe("Goals and deadlines.");
    const guests = screen.getByRole("spinbutton", { name: "Guests" });
    expect(guests.getAttribute("aria-invalid")).toBe("true");
    expect(describedText(guests)).toBe("Choose between 1 and 12 guests.");
    expect(screen.queryByText("Ignored")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("SearchInput", () => {
  it("uses Input while preserving native search attributes, helper associations and disabled state", async () => {
    const onBlur = vi.fn();
    const { container, rerender } = render(<>
      <SearchInput label="Find resources" description="Search by title." labelHidden size="lg" shape="shape.pill"
        inputProps={{ id: "resource-search", name: "ignored", readOnly: true, onBlur, style: { textAlign: "end" }, "aria-describedby": "extra-help" }} />
      <p id="extra-help">Includes archived pages.</p>
    </>);
    const field = screen.getByRole("searchbox", { name: "Find resources" }) as HTMLInputElement;
    expect(field.closest(".uxms-input")?.getAttribute("data-size")).toBe("lg");
    expect(field.id).toBe("resource-search");
    expect(field.name).toBe("q");
    expect(field.readOnly).toBe(true);
    expect(field.style.textAlign).toBe("end");
    expect(describedText(field)).toBe("Search by title. | Includes archived pages.");
    fireEvent.blur(field);
    expect(onBlur).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
    rerender(<SearchInput label="Find resources" value="design" disabled />);
    const disabledField = screen.getByRole("searchbox", { name: "Find resources" }) as HTMLInputElement;
    expect(disabledField.disabled).toBe(true);
    expect(disabledField.closest(".uxms-input")?.hasAttribute("data-disabled")).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("is a named search landmark with a labelled search field, clear button and Escape", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<SearchInput label="Search orders" placeholder="Order number" onValueChange={onValueChange} />);
    expect(screen.getByRole("search", { name: "Search orders" })).toBeTruthy();
    const field = screen.getByRole("searchbox", { name: "Search orders" });
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.change(field, { target: { value: "INV-204" } });
    expect(onValueChange).toHaveBeenLastCalledWith("INV-204");
    const clear = screen.getByRole("button", { name: "Clear search" });
    fireEvent.click(clear);
    expect((field as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(field);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.change(field, { target: { value: "late" } });
    fireEvent.keyDown(field, { key: "Escape" });
    expect((field as HTMLInputElement).value).toBe("");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("submits through onSearch and announces the busy state", async () => {
    const onSearch = vi.fn();
    const { container, rerender } = render(<SearchInput label="Search" labelHidden showSubmit defaultValue="tokens" onSearch={onSearch} />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onSearch).toHaveBeenCalledWith("tokens");
    const form = screen.getByRole("search");
    expect(form.getAttribute("aria-busy")).toBeNull();
    expect(statusText(container)).toBe("");
    rerender(<SearchInput label="Search" labelHidden showSubmit defaultValue="tokens" onSearch={onSearch} loading />);
    expect(form.getAttribute("aria-busy")).toBe("true");
    expect(statusText(container)).toBe("Searching");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Combobox", () => {
  it("filters a listbox as you type and exposes the APG combobox state", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<Combobox label="Country" options={COUNTRIES} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox", { name: "Country" });
    expect(input.getAttribute("aria-autocomplete")).toBe("list");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    const listbox = document.getElementById(input.getAttribute("aria-controls")!)!;
    expect(listbox.getAttribute("role")).toBe("listbox");

    fireEvent.change(input, { target: { value: "ch" } });
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(within(listbox).getAllByRole("option").map((o) => o.textContent)).toEqual(["Chile", "China"]);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)?.textContent).toBe("Chile");
    expect(activeOption(input)?.getAttribute("aria-selected")).toBe("true");
    // China is disabled, so Down wraps back to Chile.
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)?.textContent).toBe("Chile");
    expect(within(listbox).getByRole("option", { name: "China" }).getAttribute("aria-disabled")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("cl", COUNTRIES[1]);
    expect((input as HTMLInputElement).value).toBe("Chile");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens with arrows, returns to editing with Home, and Escape closes then clears", () => {
    const onValueChange = vi.fn();
    render(<Combobox label="Country" options={COUNTRIES} defaultValue="fr" onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox", { name: "Country" }) as HTMLInputElement;
    expect(input.value).toBe("France");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(activeOption(input)?.textContent).toBe("France");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(activeOption(input)?.textContent).toBe("Colombia");
    fireEvent.keyDown(input, { key: "Home" });
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.value).toBe("France");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("");
    expect(onValueChange).toHaveBeenLastCalledWith(null, null);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(activeOption(input)?.textContent).toBe("France");
  });

  it("announces when nothing matches and restores the selection on blur", async () => {
    const { container } = render(<Combobox label="Country" options={COUNTRIES} defaultValue="ca" />);
    const input = screen.getByRole("combobox", { name: "Country" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "zz" } });
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("No results", { selector: "p" })).toBeTruthy();
    expect(statusText(container)).toBe("No results");
    fireEvent.blur(input);
    expect(input.value).toBe("Canada");
    fireEvent.change(input, { target: { value: "colombia" } });
    fireEvent.blur(input);
    expect(input.value).toBe("Colombia");
  });

  it("selects with a click on an option and toggles from the button", () => {
    render(<Combobox label="Country" options={COUNTRIES} name="country" />);
    const input = screen.getByRole("combobox", { name: "Country" }) as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Show options" }));
    expect(input.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "France" }));
    expect(input.value).toBe("France");
    expect((document.querySelector('input[name="country"]') as HTMLInputElement).value).toBe("fr");
  });
});

describe("Autocomplete", () => {
  it("loads debounced suggestions, announces them and highlights the match", async () => {
    let resolve!: (options: AutocompleteOption[]) => void;
    const loadOptions = vi.fn(() => new Promise<AutocompleteOption[]>((r) => (resolve = r)));
    const onSelect = vi.fn();
    const { container } = render(<Autocomplete label="Assignee" loadOptions={loadOptions} debounceMs={5} onSelect={onSelect} />);
    const input = screen.getByRole("combobox", { name: "Assignee" });
    fireEvent.change(input, { target: { value: "li" } });
    await waitFor(() => expect(loadOptions).toHaveBeenCalledWith("li"));
    expect(statusText(container)).toBe("Loading suggestions");
    expect(input.getAttribute("aria-busy")).toBe("true");
    await act(async () => resolve([{ value: "lina", label: "Lina Farah" }, { value: "eli", label: "Elias Khoury", description: "Research" }]));
    expect(statusText(container)).toBe("2 suggestions available");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    const marks = Array.from(container.querySelectorAll("mark")).map((m) => m.textContent);
    expect(marks).toEqual(["Li", "li"]);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(activeOption(input)?.textContent).toContain("Elias Khoury");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: "eli" }));
    expect((input as HTMLInputElement).value).toBe("Elias Khoury");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("ignores stale responses, keeps free text and announces no suggestions", async () => {
    const pending: Array<(o: AutocompleteOption[]) => void> = [];
    const loadOptions = vi.fn(() => new Promise<AutocompleteOption[]>((r) => pending.push(r)));
    const { container } = render(<Autocomplete label="City" loadOptions={loadOptions} debounceMs={1} />);
    const input = screen.getByRole("combobox", { name: "City" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "be" } });
    await waitFor(() => expect(pending).toHaveLength(1));
    fireEvent.change(input, { target: { value: "bei" } });
    await waitFor(() => expect(pending).toHaveLength(2));
    await act(async () => pending[0]!([{ value: "berlin", label: "Berlin" }]));
    expect(screen.queryByRole("option")).toBeNull();
    await act(async () => pending[1]!([]));
    expect(statusText(container)).toBe("No suggestions");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("bei");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("");
  });

  it("filters static options when no loader is given", async () => {
    render(<Autocomplete label="Owner" debounceMs={0} options={[{ value: "a", label: "Ada" }, { value: "b", label: "Bea" }]} />);
    const input = screen.getByRole("combobox", { name: "Owner" });
    fireEvent.change(input, { target: { value: "ad" } });
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Ada"]);
  });
});

describe("MultiSelect", () => {
  it("toggles options in a multi-selectable listbox and shows removable tags", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<MultiSelect label="Skills" onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox", { name: "Skills" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const listbox = screen.getByRole("listbox", { name: "Skills" });
    expect(listbox.getAttribute("aria-multiselectable")).toBe("true");
    expect(within(listbox).getAllByRole("option").every((o) => o.getAttribute("aria-selected") === "false")).toBe(true);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["research"]);
    expect(activeOption(input)?.getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(statusText(container)).toContain("User research selected");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["research", "interaction"]);
    const tags = screen.getByRole("list", { name: "Skills: 2 selected" });
    expect(within(tags).getAllByRole("listitem")).toHaveLength(2);
    expect(describedText(input)).toContain("2 selected");
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onValueChange).toHaveBeenLastCalledWith(["research"]);
    expect(statusText(container)).toContain("Interaction design removed");
    fireEvent.click(screen.getByRole("button", { name: "Remove User research" }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(document.activeElement).toBe(input);
  });

  it("enforces the selection limit and supports Select all and Clear", () => {
    const onValueChange = vi.fn();
    const { container } = render(<MultiSelect label="Teams" maxSelections={2} showSelectAll defaultValue={["research"]} onValueChange={onValueChange} />);
    const input = screen.getByRole("combobox", { name: "Teams" });
    fireEvent.change(input, { target: { value: "design" } });
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Interaction design", "Visual design", "Content design"]);
    fireEvent.click(options[0]!);
    expect(onValueChange).toHaveBeenLastCalledWith(["research", "interaction"]);
    expect(screen.getByRole("option", { name: "Visual design" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "Visual design" }));
    expect(statusText(container)).toContain("You can choose up to 2.");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["interaction", "visual"]);
  });

  it("announces when the filter has no results", () => {
    const { container } = render(<MultiSelect label="Skills" />);
    fireEvent.change(screen.getByRole("combobox", { name: "Skills" }), { target: { value: "zzz" } });
    expect(statusText(container)).toBe("No results");
  });
});

describe("TagInput", () => {
  it("adds tags on Enter, comma and paste, and removes with Backspace", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<TagInput label="Keywords" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox", { name: "Keywords" });
    expect(describedText(input)).toContain("Press Enter or comma to add");
    fireEvent.change(input, { target: { value: "tokens" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["tokens"]);
    expect(statusText(container)).toBe("tokens added");
    fireEvent.change(input, { target: { value: "themes" } });
    fireEvent.keyDown(input, { key: "," });
    expect(onValueChange).toHaveBeenLastCalledWith(["tokens", "themes"]);
    fireEvent.paste(input, { clipboardData: { getData: () => "motion, a11y\nicons" } });
    expect(onValueChange).toHaveBeenLastCalledWith(["tokens", "themes", "motion", "a11y", "icons"]);
    expect(within(screen.getByRole("list", { name: "Keywords" })).getAllByRole("listitem")).toHaveLength(5);
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onValueChange).toHaveBeenLastCalledWith(["tokens", "themes", "motion", "a11y"]);
    expect(statusText(container)).toBe("icons removed");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("rejects duplicates, invalid entries and entries beyond the limit with an alert", async () => {
    const validate = (tag: string) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(tag) ? undefined : `“${tag}” is not an email address.`);
    const { container } = render(<TagInput label="Recipients" defaultValue={["ana@example.com"]} validate={validate} maxTags={2} />);
    const input = screen.getByRole("textbox", { name: "Recipients" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "ANA@example.com" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toContain("“ANA@example.com” is already added.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("ANA@example.com");
    fireEvent.change(input, { target: { value: "not-an-email" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toContain("is not an email address");
    fireEvent.change(input, { target: { value: "li@example.com, mo@example.com" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("alert").textContent).toContain("You can add up to 2.");
    expect(input.value).toBe("mo@example.com");
    expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(2);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("SegmentedControl", () => {
  const OPTIONS = [
    { value: "day", label: "Day" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month", disabled: true },
    { value: "year", label: "Year" },
  ];
  it("is a radio group with one tab stop and arrow keys that move and select", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<SegmentedControl label="Range" options={OPTIONS} defaultValue="week" onValueChange={onValueChange} />);
    const group = screen.getByRole("radiogroup", { name: "Range" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "0", "-1", "-1"]);
    expect(radios[1]!.getAttribute("aria-checked")).toBe("true");
    radios[1]!.focus();
    fireEvent.keyDown(radios[1]!, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenLastCalledWith("year");
    expect(document.activeElement).toBe(radios[3]);
    expect(radios[3]!.getAttribute("aria-checked")).toBe("true");
    fireEvent.keyDown(radios[3]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0]!, { key: "End" });
    expect(document.activeElement).toBe(radios[3]);
    fireEvent.click(radios[0]!);
    expect(onValueChange).toHaveBeenLastCalledWith("day");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("follows the reading direction and supports icon-only segments and a hidden label", async () => {
    const { container } = render(
      <div dir="rtl">
        <SegmentedControl label="Layout" labelHidden iconOnly />
      </div>,
    );
    const group = screen.getByRole("radiogroup", { name: "Layout" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => computeAccessibleName(r))).toEqual(["List", "Board", "Calendar"]);
    expect(radios[0]!.textContent).toBe("");
    radios[0]!.focus();
    fireEvent.keyDown(radios[0]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(radios[1]);
    expect(radios[1]!.getAttribute("aria-checked")).toBe("true");
    expect((container.querySelector(".uxms-segmented-control") as HTMLElement).style.getPropertyValue("--_index")).toBe("1");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("ButtonGroup", () => {
  it("is a named group of buttons that can be attached and vertical", async () => {
    const { container } = render(
      <ButtonGroup label="Text alignment" axis="vertical">
        <IconButton iconStart="action.sort" label="Align start" />
        <Button label="Center" appearance="outline" />
      </ButtonGroup>,
    );
    const group = screen.getByRole("group", { name: "Text alignment" });
    expect(group.dataset["axis"]).toBe("vertical");
    expect(group.dataset["attached"]).toBe("true");
    expect(within(group).getAllByRole("button")).toHaveLength(2);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("SavedViewSelector", () => {
  const VIEWS = [
    { id: "all", label: "All issues", default: true },
    { id: "mine", label: "My issues" },
    { id: "bugs", label: "Open bugs", shared: true, description: "Label is bug" },
    { id: "backlog", label: "Backlog" },
  ];
  it("is a select-only combobox with grouped views and actions", async () => {
    const onValueChange = vi.fn();
    const onSaveView = vi.fn();
    const onManageViews = vi.fn();
    const { container } = render(<SavedViewSelector views={VIEWS} onValueChange={onValueChange} onSaveView={onSaveView} onManageViews={onManageViews} />);
    const combo = screen.getByRole("combobox", { name: "View" });
    expect(combo.textContent).toContain("All issues");
    expect(combo.getAttribute("aria-haspopup")).toBe("listbox");
    expect(combo.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(combo, { key: "ArrowDown" });
    expect(combo.getAttribute("aria-expanded")).toBe("true");
    expect(activeOption(combo)?.textContent).toContain("All issues");
    const listbox = screen.getByRole("listbox", { name: "View" });
    expect(within(listbox).getAllByRole("group").map((g) => computeAccessibleName(g))).toEqual(["Saved views", "View actions"]);
    expect(within(listbox).getByRole("option", { name: /Open bugs/ }).textContent).toContain("Shared");
    expect(within(listbox).getByRole("option", { name: /All issues/ }).textContent).toContain("default view");
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.keyDown(combo, { key: "ArrowDown" });
    fireEvent.keyDown(combo, { key: "ArrowDown" });
    expect(activeOption(combo)?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(combo, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith("bugs", VIEWS[2]);
    expect(combo.getAttribute("aria-expanded")).toBe("false");
    expect(combo.textContent).toContain("Open bugs");

    fireEvent.keyDown(combo, { key: "End" });
    expect(activeOption(combo)?.textContent).toBe("Manage views");
    fireEvent.keyDown(combo, { key: " " });
    expect(onManageViews).toHaveBeenCalledTimes(1);
    expect(combo.textContent).toContain("Open bugs");
    fireEvent.click(combo);
    fireEvent.click(screen.getByRole("option", { name: "Save current view…" }));
    expect(onSaveView).toHaveBeenCalledTimes(1);
  });

  it("supports type-ahead, Home, Page keys, Escape and no wrapping", () => {
    render(<SavedViewSelector views={VIEWS} />);
    const combo = screen.getByRole("combobox", { name: "View" });
    fireEvent.keyDown(combo, { key: "b" });
    expect(combo.getAttribute("aria-expanded")).toBe("true");
    expect(activeOption(combo)?.textContent).toBe("Backlog");
    fireEvent.keyDown(combo, { key: "ArrowDown" });
    expect(activeOption(combo)?.textContent).toBe("Backlog");
    fireEvent.keyDown(combo, { key: "Home" });
    expect(activeOption(combo)?.textContent).toContain("All issues");
    fireEvent.keyDown(combo, { key: "ArrowUp" });
    expect(activeOption(combo)?.textContent).toContain("All issues");
    fireEvent.keyDown(combo, { key: "PageDown" });
    expect(activeOption(combo)?.textContent).toBe("Backlog");
    fireEvent.keyDown(combo, { key: "Escape" });
    expect(combo.getAttribute("aria-expanded")).toBe("false");
    expect(combo.textContent).toContain("All issues");
  });
});

describe("BulkActionBar", () => {
  function Harness() {
    const [count, setCount] = useState(2);
    const back = useRef<HTMLButtonElement>(null);
    return (
      <>
        <button ref={back} type="button" onClick={() => setCount((c) => c + 1)}>
          Select one more
        </button>
        <BulkActionBar selectedCount={count} returnFocusRef={back} onClearSelection={() => setCount(0)} />
      </>
    );
  }

  it("is a named toolbar with roving focus that announces the selection count", async () => {
    const { container } = render(<Harness />);
    const toolbar = screen.getByRole("toolbar", { name: "Bulk actions" });
    expect(toolbar.textContent).toContain("2 selected");
    const items = within(toolbar).getAllByRole("button").filter((b) => !b.closest("ul"));
    expect(items.map((b) => b.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1"]);
    items[0]!.focus();
    fireEvent.keyDown(items[0]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(items[1]);
    expect(items[1]!.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(items[1]!, { key: "End" });
    expect(document.activeElement).toBe(items[3]);
    fireEvent.keyDown(items[3]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(items[0]);
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Select one more" }));
    expect(statusText(container)).toBe("3 selected");
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(statusText(container)).toBe("Selection cleared");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Select one more" }));
  });

  it("puts extra actions in a More actions disclosure with arrow keys and Escape", async () => {
    const onArchive = vi.fn();
    const actions = [
      { id: "assign", label: "Assign" },
      { id: "export", label: "Export" },
      { id: "archive", label: "Archive", onSelect: onArchive },
      { id: "delete", label: "Delete", tone: "tone.danger" },
    ];
    const { container } = render(<BulkActionBar selectedCount={4} actions={actions} label="Selected invoices" />);
    const more = screen.getByRole("button", { name: "More actions" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    const list = document.getElementById(more.getAttribute("aria-controls")!)!;
    expect(list.hidden).toBe(true);
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowDown" });
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(within(list).getByRole("button", { name: "Archive" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(within(list).getByRole("button", { name: "Delete" }));
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(more);
    fireEvent.click(more);
    fireEvent.click(within(list).getByRole("button", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(more);
  });

  it("supports menu-only actions and moves toolbar focus forward with ArrowLeft in RTL", () => {
    const actions = [
      { id: "archive", label: "Archive" },
      { id: "delete", label: "Delete" },
    ];
    const { rerender } = render(<BulkActionBar selectedCount={1} maxVisibleActions={0} actions={actions} />);
    const more = screen.getByRole("button", { name: "More actions" });
    const initialToolbar = screen.getByRole("toolbar", { name: "Bulk actions" });
    expect(within(initialToolbar).queryByRole("button", { name: "Archive" })).toBeNull();
    const list = document.getElementById(more.getAttribute("aria-controls")!)!;
    expect(list.hidden).toBe(true);
    fireEvent.click(more);
    expect(within(list).getAllByRole("button").map((button) => button.textContent)).toEqual(["Archive", "Delete"]);

    rerender(
      <div dir="rtl">
        <BulkActionBar selectedCount={1} maxVisibleActions={2} actions={actions} />
      </div>,
    );
    const toolbar = screen.getByRole("toolbar", { name: "Bulk actions" });
    const items = within(toolbar).getAllByRole("button").filter((button) => !button.closest("ul"));
    items[0]!.focus();
    fireEvent.keyDown(items[0]!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(items[1]);
  });

  it("renders no toolbar while nothing is selected", () => {
    render(<BulkActionBar selectedCount={0} />);
    expect(screen.queryByRole("toolbar")).toBeNull();
  });
});

describe("LinkGroup, SocialLinks and ContactDetails", () => {
  it("names the link list by its heading and marks the current page", async () => {
    const { container } = render(
      <LinkGroup title="Shop" headingLevel="h3" uppercase showHeadingRule currentId="new" links={[{ id: "new", label: "New arrivals", href: "#new" }, { id: "sale", label: "Sale", href: "#sale" }]} />,
    );
    const heading = screen.getByRole("heading", { level: 3, name: "Shop" });
    const list = screen.getByRole("list", { name: "Shop" });
    expect(list.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(within(list).getByRole("link", { name: "New arrivals" }).getAttribute("aria-current")).toBe("page");
    expect(within(list).getByRole("link", { name: "Sale" }).hasAttribute("aria-current")).toBe(false);
    expect(container.querySelector(".uxms-link-group")?.hasAttribute("data-uppercase")).toBe(true);
    expect(container.querySelector(".uxms-link-group")?.hasAttribute("data-rule")).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("names each social link by its platform inside a labelled list", async () => {
    const { container } = render(<SocialLinks label="Follow us" links={[{ platform: "linkedin", href: "#in" }, { platform: "x", href: "#x", label: "Logoipsum on X" }]} />);
    const list = screen.getByRole("list", { name: "Follow us" });
    expect(within(list).getByRole("link", { name: "LinkedIn" }).getAttribute("href")).toBe("#in");
    expect(within(list).getByRole("link", { name: "Logoipsum on X" })).toBeTruthy();
    expect(container.querySelectorAll("svg[aria-hidden='true']")).toHaveLength(2);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("links email and phone, keeps the location as text and omits empty values", async () => {
    const { container, rerender } = render(<ContactDetails email="hello@example.com" phone="+1 (555) 010-0000" location="New York, USA" />);
    expect(container.querySelector("address")).toBeTruthy();
    expect(screen.getByRole("link", { name: "hello@example.com" }).getAttribute("href")).toBe("mailto:hello@example.com");
    expect(screen.getByRole("link", { name: "+1 (555) 010-0000" }).getAttribute("href")).toBe("tel:+15550100000");
    // Phone numbers and addresses keep their left-to-right order inside right-to-left pages.
    expect(screen.getByRole("link", { name: "+1 (555) 010-0000" }).getAttribute("dir")).toBe("ltr");
    expect(screen.getByText("New York, USA").closest("a")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    rerender(<ContactDetails email="" phone="" location="Dubai" />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    rerender(<ContactDetails email="" phone="" location="" />);
    expect(container.querySelector("address")).toBeNull();
  });
});
