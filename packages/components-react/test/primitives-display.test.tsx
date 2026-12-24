// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { compileTheme, createDefaultStudioContext } from "@uxms/configuration-compiler";
import { resolvedCssValue } from "@uxms/token-resolver";
import { relativeLuminance, wcagContrast } from "@uxms/token-registry";
import {
  Avatar,
  Badge,
  Card,
  CodeBlock,
  DescriptionList,
  KeyValueRow,
  Link,
  List,
  ListItem,
  Media,
  Price,
  ProgressBar,
  Rating,
  Skeleton,
  Spinner,
  StudioProvider,
  Table,
  Tag,
  VisuallyHidden,
  avatarInitials,
} from "@uxms/components-react";

afterEach(cleanup);

async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`);
}

function mockClipboard(writeText?: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: writeText ? { writeText } : undefined, configurable: true });
}

describe("Link", () => {
  it("renders a named link with the underline variant", async () => {
    const { container } = render(<Link href="/docs" label="Read the docs" underline="hover" />);
    const link = screen.getByRole("link", { name: "Read the docs" });
    expect(link.getAttribute("href")).toBe("/docs");
    expect(link.getAttribute("data-underline")).toBe("hover");
    expect(link.hasAttribute("target")).toBe(false);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens external links safely in a new tab and announces it", async () => {
    const { container } = render(<Link href="https://example.com" label="Status page" external rel="author" />);
    const link = screen.getByRole("link", { name: "Status page (opens in a new tab)" });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")?.split(" ").sort()).toEqual(["author", "noopener", "noreferrer"]);
    expect(link.querySelector('[data-icon="action.external"]')?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Badge", () => {
  it("shows a label, or a capped count with the exact value for assistive technology", async () => {
    const { container } = render(
      <div>
        <Badge label="Beta" badgeVariant="outline" />
        <Badge count={120} label="notifications" />
        <Badge count={5} label="new" data-testid="five" />
        <Badge count={1200} max={999} label="downloads" data-testid="capped" />
        <Badge count={120} max={9} label="messages" data-testid="custom-cap" />
      </div>,
    );
    expect(screen.getByText("Beta").getAttribute("data-variant")).toBe("outline");
    expect(screen.getByText("99+").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("120 notifications")).toBeTruthy();
    expect(screen.getByTestId("five").textContent).toBe("55 new");
    expect(within(screen.getByTestId("capped")).getByText("999+")).toBeTruthy();
    expect(within(screen.getByTestId("custom-cap")).getByText("9+")).toBeTruthy();
    expect(within(screen.getByTestId("custom-cap")).getByText("120 messages")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses density-aware padding and the intended foundation sizes and radius", () => {
    const ctx = createDefaultStudioContext();
    const theme = compileTheme({ themeId: "corporate", mode: "light", density: "comfortable" }, undefined, ctx);
    for (const [size, height, padding, font] of [
      ["sm", "20px", "8px", "semantic.font.size.xs"],
      ["md", "24px", "12px", "semantic.font.size.sm"],
      ["lg", "28px", "16px", "semantic.font.size.md"],
    ] as const) {
      expect(resolvedCssValue(theme, `component.badge.height.${size}`)).toBe(height);
      expect(resolvedCssValue(theme, `component.badge.padding-x.${size}`)).toBe(padding);
      expect(resolvedCssValue(theme, `component.badge.font-size.${size}`)).toBe(resolvedCssValue(theme, font));
    }
    const { container } = render(<Badge shape="shape.md" label="Pill" />);
    expect(container.firstElementChild?.getAttribute("style")).toContain("--uxms-component-badge-radius: var(--uxms-radius-md)");
    expect(container.firstElementChild?.getAttribute("style")).toContain("--uxms-component-badge-corners: var(--uxms-radius-md)");
  });

  it("keeps every intent boundary visible and text readable on every supported surface", () => {
    const ctx = createDefaultStudioContext();
    // System is the component's own tone roles; the other intents are their semantic families.
    const families = ["component.badge.tone", ...["accent", "neutral", "success", "warning", "danger"].map(intent => `semantic.color.${intent}`)];
    for (const { id: themeId } of ctx.themes) {
      for (const mode of ["light", "dark"] as const) {
        for (const contrast of ["standard", "more"] as const) {
          const theme = compileTheme({ themeId, mode, density: "comfortable", contrast }, undefined, ctx);
          const token = (path: string) => {
            const value = resolvedCssValue(theme, path);
            if (!value) throw new Error(`Missing Badge contrast token ${path}.`);
            return value;
          };
          // A Subtle badge also sits on accent-subtle cards (Brand-intent surfaces).
          const hosts = ["surface.page", "surface.raised", "surface.sunken", "accent.subtle"];
          for (const family of families) {
            const at = (role: string) => token(`${family}.${role}`);
            const name = `${themeId}/${mode}/${contrast}/${family}`;
            const fill = at("surface-default");
            const text = at("text");
            for (const host of hosts) {
              const background = token(`semantic.color.${host}`);
              // The Subtle edge is decorative (owner decision): only Default and Strong edges must reach 3:1.
              for (const edge of ["border", "border-strong"]) {
                expect(wcagContrast(at(edge), background), `${name} ${edge} on ${host}`).toBeGreaterThanOrEqual(3);
              }
              expect(wcagContrast(text, background), `${name} outline text on ${host}`).toBeGreaterThanOrEqual(4.5);
              expect(fill, `${name} subtle fill differs from ${host}`).not.toBe(background);
            }
            if (family.startsWith("semantic.")) expect(fill, `${name} subtle fill differs from its wash`).not.toBe(at("subtle"));
            expect(wcagContrast(text, fill), `${name} subtle text`).toBeGreaterThanOrEqual(4.5);
            expect(wcagContrast(at("fg"), at("bg")), `${name} solid text`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it("keeps Subtle borderless by default while allowing an explicit edge", () => {
    render(<div><Badge label="Auto" /><Badge label="Strong" badgeBorder="strong" /><Badge label="None" badgeBorder="none" /><Badge label="Unset" badgeBorder="inherit" /></div>);
    expect(screen.getByText("Auto").hasAttribute("data-border")).toBe(false);
    expect(screen.getByText("Strong").getAttribute("data-border")).toBe("strong");
    expect(screen.getByText("None").getAttribute("data-border")).toBe("none");
    expect(screen.getByText("Unset").hasAttribute("data-border")).toBe(false);
  });
});

describe("Tag", () => {
  it("removes with the named button, Backspace and Delete", async () => {
    const onRemove = vi.fn();
    const { container } = render(<Tag label="Design tokens" removable onRemove={onRemove} />);
    const remove = screen.getByRole("button", { name: "Remove Design tokens" });
    fireEvent.click(remove);
    fireEvent.keyDown(remove, { key: "Backspace" });
    fireEvent.keyDown(remove, { key: "Delete" });
    fireEvent.keyDown(remove, { key: "a" });
    expect(onRemove).toHaveBeenCalledTimes(3);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("toggles a selectable tag with aria-pressed and disables its buttons", async () => {
    const onSelectedChange = vi.fn();
    const { container } = render(<Tag label="Open" selectable onSelectedChange={onSelectedChange} />);
    const toggle = screen.getByRole("button", { name: "Open" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(onSelectedChange).toHaveBeenCalledWith(true);
    expect(await axeViolations(container)).toEqual([]);
    cleanup();
    render(<Tag label="Locked" removable disabled onRemove={() => undefined} />);
    expect((screen.getByRole("button", { name: "Remove Locked" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("supports controlled selection and announces static selection", () => {
    function Controlled() {
      const [on, setOn] = useState(true);
      return <Tag label="Merged" selected={on} onSelectedChange={setOn} />;
    }
    render(<Controlled />);
    const toggle = screen.getByRole("button", { name: "Merged" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    cleanup();
    render(<Tag label="Featured" selected />);
    expect(screen.getByText("Featured").closest(".uxms-tag")?.textContent).toBe("Featured, selected");
  });
});

describe("Avatar", () => {
  it("uses the chosen silhouette or initials even when a photo is supplied", async () => {
    const { container, rerender } = render(<Avatar avatarVariant="icon" src="/portrait.jpg" label="Layla Haddad" tone="tone.danger" />);
    const icon = screen.getByRole("img", { name: "Layla Haddad" });
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon.querySelector("rect")?.getAttribute("fill")).toBe("var(--uxms-component-avatar-bg)");
    expect(icon.querySelector("g")?.getAttribute("fill")).toBe("currentColor");
    expect(container.querySelector("img")).toBeNull();
    expect(container.firstElementChild?.getAttribute("style")).toContain("--uxms-component-avatar-bg: var(--uxms-semantic-color-danger-subtle)");
    expect(container.firstElementChild?.getAttribute("style")).toContain("--uxms-component-avatar-fg: var(--uxms-semantic-color-danger-text)");
    rerender(<Avatar avatarVariant="initials" src="/portrait.jpg" label="ليلى حداد" />);
    expect(screen.getByRole("img", { name: "ليلى حداد" }).textContent).toBe("ل\u200cح");
    expect(container.querySelector("img")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("loads a changed photo after an error and falls back to the silhouette without initials", async () => {
    const { container, rerender } = render(<Avatar avatarVariant="image" src="/missing.jpg" label="" />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    rerender(<Avatar avatarVariant="image" src="/portrait.jpg" label="Omar Khalil" />);
    expect(screen.getByRole("img", { name: "Omar Khalil" }).getAttribute("src")).toBe("/portrait.jpg");
    rerender(<Avatar avatarVariant="image" src="/missing.jpg" label="Omar Khalil" />);
    expect(screen.getByRole("img", { name: "Omar Khalil" }).tagName).toBe("IMG");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("resolves foundation sizes and intent tint/text roles in light and dark", () => {
    const ctx = createDefaultStudioContext();
    for (const mode of ["light", "dark"] as const) {
      const theme = compileTheme({ themeId: "corporate", mode, density: "comfortable" }, undefined, ctx);
      for (const [size, pixels] of [["sm", 32], ["md", 40], ["lg", 48]]) {
        expect(theme.tokens.get(`component.avatar.size.${size}`)?.value).toEqual({ value: pixels, unit: "px" });
        expect(theme.tokens.get(`component.avatar-group.size.${size}`)?.value).toEqual({ value: pixels, unit: "px" });
      }
      for (const [size, pixels] of [["xl", 64], ["2xl", 80]]) {
        expect(theme.tokens.get(`component.avatar.size.${size}`)?.value).toEqual({ value: pixels, unit: "px" });
      }
      expect(resolvedCssValue(theme, "component.avatar.bg")).toBe(resolvedCssValue(theme, "semantic.color.accent.subtle"));
      expect(resolvedCssValue(theme, "component.avatar.fg")).toBe(resolvedCssValue(theme, "semantic.color.accent.text"));
      for (const intent of ["accent", "neutral", "success", "warning", "danger"]) {
        const bg = resolvedCssValue(theme, `semantic.color.${intent}.subtle`)!;
        const fg = resolvedCssValue(theme, `semantic.color.${intent}.text`)!;
        expect(wcagContrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
        if (mode === "light") {
          expect(relativeLuminance(fg)).toBeLessThan(relativeLuminance(bg));
        } else {
          expect(relativeLuminance(fg)).toBeGreaterThan(relativeLuminance(bg));
        }
      }
    }
  });

  it("uses the name as alt text and falls back to initials when the image fails", async () => {
    const { container } = render(<Avatar src="/missing.png" label="Layla Haddad" />);
    const image = screen.getByRole("img", { name: "Layla Haddad" });
    expect(image.tagName).toBe("IMG");
    fireEvent.error(image);
    const initials = screen.getByRole("img", { name: "Layla Haddad" });
    expect(initials.tagName).toBe("SPAN");
    expect(initials.textContent).toBe("LH");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows a user icon without a name and announces presence", async () => {
    const { container } = render(
      <div>
        <Avatar label="" data-testid="anon" />
        <Avatar label="Omar Khalil" presence="busy" data-testid="busy" />
      </div>,
    );
    expect(screen.getByTestId("anon").getAttribute("data-fallback")).toBe("icon");
    expect(screen.getByTestId("anon").querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    const busy = screen.getByTestId("busy");
    expect(busy.getAttribute("data-presence")).toBe("busy");
    expect(within(busy).getByText("Busy").className).toBe("uxms-visually-hidden");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("derives initials across scripts", () => {
    expect(avatarInitials("ليلى حداد")).toBe("ل\u200cح");
    expect(avatarInitials("Layla Haddad")).toBe("LH");
    expect(avatarInitials("  maya  ")).toBe("M");
    expect(avatarInitials("—")).toBe("");
  });
});


describe("Media", () => {
  it("plays a named video with the browser's controls and captions, with the image as its poster", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const { container } = render(<Media mediaSrc="/poster.jpg" videoSrc="/clip.mp4" captionsSrc="/clip.vtt" mediaAlt="Harbour timelapse" />);
    const video = container.querySelector("video")!;
    expect(container.querySelector(".uxms-media")?.getAttribute("data-video")).toBe("controls");
    expect(video.getAttribute("src")).toBe("/clip.mp4");
    expect(video.getAttribute("poster")).toBe("/poster.jpg");
    expect(video.controls).toBe(true);
    expect(video.getAttribute("aria-label")).toBe("Harbour timelapse");
    expect(video.querySelector("track")?.getAttribute("kind")).toBe("captions");
    expect(container.querySelector("button")).toBeNull();
    expect(play).not.toHaveBeenCalled();
    play.mockRestore();
  });

  it("loops an ambient video muted behind a pause button, and shows the image when the video cannot play", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const { container } = render(<Media mediaSrc="/poster.jpg" videoSrc="/loop.mp4" videoPlayback="ambient" />);
    const video = container.querySelector("video")!;
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.controls).toBe(false);
    expect(video.getAttribute("aria-hidden")).toBe("true");
    expect(play).toHaveBeenCalled();
    fireEvent.play(video);
    fireEvent.click(screen.getByRole("button", { name: "Pause video" }));
    expect(pause).toHaveBeenCalled();
    fireEvent.pause(video);
    expect(screen.getByRole("button", { name: "Play video" })).toBeTruthy();
    fireEvent.error(video);
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/poster.jpg");
    play.mockRestore();
    pause.mockRestore();
  });

  it("keeps an ambient video still under reduced motion until the viewer starts it", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    render(<StudioProvider motion="reduce"><Media videoSrc="/loop.mp4" videoPlayback="ambient" /></StudioProvider>);
    expect(play).not.toHaveBeenCalled();
    expect(pause).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play video" }));
    expect(play).toHaveBeenCalled();
    play.mockRestore();
    pause.mockRestore();
  });

  it("draws a decorative, System-colored placeholder until an image loads, and re-points it with Intent", async () => {
    const { container, rerender } = render(<Media data-testid="media" />);
    const media = screen.getByTestId("media");
    const placeholder = media.querySelector("svg.uxms-media__placeholder")!;
    expect(media.getAttribute("data-fallback")).toBe("placeholder");
    expect(media.getAttribute("data-aspect")).toBe("16:9");
    expect(placeholder.getAttribute("aria-hidden")).toBe("true");
    expect(placeholder.querySelector("g")?.getAttribute("fill")).toBe("currentColor");
    expect(media.getAttribute("style") ?? "").not.toContain("--uxms-component-media-tone-bg");
    rerender(<Media data-testid="media" tone="tone.danger" />);
    expect(media.getAttribute("style")).toContain("--uxms-component-media-tone-bg: var(--uxms-semantic-color-danger-subtle)");
    expect(media.getAttribute("style")).toContain("--uxms-component-media-tone-fg: var(--uxms-semantic-color-danger-graphic)");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("uses Cover by default and supports Contain for complete product images", () => {
    const { container, rerender } = render(<Media mediaSrc="/product.png" mediaAlt="Tea tin" />);
    const media = container.querySelector(".uxms-media")!;
    expect(media.getAttribute("data-fit")).toBe("cover");
    expect(media.querySelector("img")?.getAttribute("src")).toBe("/product.png");
    rerender(<Media mediaSrc="/product.png" mediaAlt="Tea tin" mediaFit="contain" />);
    expect(media.getAttribute("data-fit")).toBe("contain");
  });

  it("reverses the placeholder colors only while the placeholder is shown, also from Card", () => {
    const { rerender, container } = render(<Media data-testid="media" mediaReverse />);
    expect(screen.getByTestId("media").hasAttribute("data-reverse")).toBe(true);
    rerender(<Media data-testid="media" mediaReverse src="/photo.jpg" />);
    expect(screen.getByTestId("media").hasAttribute("data-reverse")).toBe(false);
    rerender(<Media data-testid="media" mediaReverse mediaFill="gradient.dusk" />);
    expect(screen.getByTestId("media").hasAttribute("data-reverse")).toBe(false);
    rerender(<Card title="Story" media mediaReverse />);
    expect(container.querySelector(".uxms-card__media")!.hasAttribute("data-reverse")).toBe(true);
  });

  it("shows a described image, falls back to a named placeholder on error, and uses an explicit gradient fill", async () => {
    const { container, rerender } = render(<Media src="/missing.jpg" alt="Harbour at dusk" mediaAspect="4:3" />);
    const image = screen.getByRole("img", { name: "Harbour at dusk" });
    expect(image.tagName).toBe("IMG");
    fireEvent.error(image);
    expect(screen.getByRole("img", { name: "Harbour at dusk" }).tagName.toLowerCase()).toBe("svg");
    rerender(<Media mediaFill="gradient.dusk" data-testid="filled" />);
    const filled = screen.getByTestId("filled");
    expect(filled.getAttribute("data-fallback")).toBe("fill");
    expect(filled.querySelector("svg")).toBeNull();
    expect(filled.getAttribute("style")).toContain("--uxms-component-media-fill");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders only the selected overlay type with its opacity step", () => {
    const { container, rerender } = render(<Media />);
    expect(container.querySelector(".uxms-media__overlay")).toBeNull();
    rerender(<Media overlayType="solid" overlay="overlay.tint" overlayOpacity={60} />);
    const media = container.firstElementChild!;
    expect(media.getAttribute("data-overlay")).toBe("solid");
    expect(media.querySelector(".uxms-media__overlay")?.getAttribute("aria-hidden")).toBe("true");
    expect(media.getAttribute("style")).toContain("--uxms-component-media-overlay-color: var(--uxms-semantic-color-overlay-tint)");
    expect(media.getAttribute("style")).toContain("--uxms-component-media-overlay-opacity: var(--uxms-opacity-60)");
    rerender(<Media overlayType="gradient" />);
    expect(media.getAttribute("data-overlay-gradient")).toBe("default");
    rerender(<Media overlayType="gradient" gradientOverlay="gradient.mist" />);
    expect(media.getAttribute("data-overlay")).toBe("gradient");
    expect(media.hasAttribute("data-overlay-gradient")).toBe(false);
  });

  it("is the Card media region, keeping Card's own media tokens", () => {
    const { container, rerender } = render(<Card title="Story" media contentPlacement="overlay" mediaSrc="/harbour.jpg" mediaAlt="Harbour" mediaAspect="3:2" />);
    const region = container.querySelector(".uxms-card__media")!;
    expect(region.classList.contains("uxms-media")).toBe(true);
    expect(region.getAttribute("data-aspect")).toBe("3:2");
    expect(region.getAttribute("data-overlay")).toBe("solid");
    expect(region.getAttribute("style")).toContain("--uxms-component-media-overlay-opacity: var(--uxms-component-card-overlay-opacity)");
    expect(screen.getByRole("img", { name: "Harbour" }).tagName).toBe("IMG");
    rerender(<Card title="Product" media mediaSrc="/packshot.png" mediaAlt="Tea tin" mediaFit="contain" />);
    expect(container.querySelector(".uxms-card__media")?.getAttribute("data-fit")).toBe("contain");
  });

  it("follows Card's Intent and overlay type, keeping the legacy gradient overlay", () => {
    const { container, rerender } = render(<Card title="Story" media contentPlacement="overlay" tone="tone.success" overlayType="none" />);
    const region = () => container.querySelector(".uxms-card__media")!;
    expect(region().getAttribute("style")).toContain("--uxms-component-media-tone-bg: var(--uxms-semantic-color-success-subtle)");
    expect(region().getAttribute("data-overlay")).toBeNull();
    expect(container.querySelector(".uxms-media__overlay")).toBeNull();
    rerender(<Card title="Story" media contentPlacement="overlay" gradientOverlay="gradient.brand" />);
    expect(region().getAttribute("data-overlay")).toBe("gradient");
    rerender(<Card title="Story" media contentPlacement="overlay" gradientOverlay="gradient.brand" overlayType="solid" />);
    expect(region().getAttribute("data-overlay")).toBe("solid");
  });
});

describe("Price", () => {
  it("formats current, original and unit amounts for the selected locale", () => {
    const { container } = render(
      <Price amount={12.99} currency="USD" locale="en-US" showOriginal originalAmount={16.99} showUnit unitAmount={2.5} unitLabel="100 g" />,
    );
    expect(container.querySelector(".uxms-price__current")?.textContent).toBe("$12.99");
    expect(container.querySelector(".uxms-price__original")?.textContent).toBe("$16.99");
    expect(container.querySelector(".uxms-price__unit")?.textContent).toBe("$2.50 / 100 g");
  });

  it("formats currencies according to the supplied locale", () => {
    const { container } = render(<Price amount={12.99} currency="EUR" locale="fr-FR" />);
    expect(container.querySelector(".uxms-price__current")?.textContent).toContain("12,99");
    expect(container.querySelector(".uxms-price__current")?.textContent).toContain("€");
  });

  it("reports a negative current amount", () => {
    render(<Price amount={-1} currency="USD" />);
    expect(screen.getByRole("alert").textContent).toContain("non-negative");
  });

  it("rejects malformed or unknown currency codes", () => {
    const { rerender } = render(<Price amount={2} currency="US" />);
    expect(screen.getByRole("alert").textContent).toContain("three-letter");
    rerender(<Price amount={2} currency="ZZZ" />);
    expect(screen.getByRole("alert").textContent).toContain("three-letter");
  });

  it("reports an original amount that is not greater than the current amount", () => {
    render(<Price amount={2} currency="USD" showOriginal originalAmount={1} />);
    expect(screen.getByRole("alert").textContent).toContain("greater");
  });

  it("requires a unit label when showing unit price", () => {
    render(<Price amount={2} currency="USD" showUnit unitAmount={1} unitLabel="" />);
    expect(screen.getByRole("alert").textContent).toContain("unit label");
  });

  it("reports an unsupported locale", () => {
    render(<Price amount={2} currency="USD" locale="en_INVALID" />);
    expect(screen.getByRole("alert").textContent).toContain("supported locale");
  });
});

describe("Rating", () => {
  it("shows a proportional star fill and a localized, accessible score summary", async () => {
    const { container } = render(<Rating ratingValue={3.7} reviewCount={1234} locale="en-US" />);
    expect(screen.getByRole("img", { name: "3.7 out of 5 stars, 1,234 reviews" })).toBeTruthy();
    expect(container.querySelectorAll(".uxms-rating__star")).toHaveLength(5);
    expect(container.querySelectorAll(".uxms-rating__fill")[3]?.getAttribute("style")).toContain("70%");
    expect(container.querySelector(".uxms-rating__reviews")?.textContent).toBe("(1,234 reviews)");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("formats its numeric score using the supplied locale", () => {
    const { container } = render(<Rating ratingValue={4.5} reviewCount={0} locale="fr-FR" />);
    expect(container.querySelector(".uxms-rating__value")?.textContent).toBe("4,5");
    expect(screen.getByRole("img", { name: "4,5 out of 5 stars" })).toBeTruthy();
  });

  it("reports out-of-range scores, invalid counts and unsupported locales", () => {
    const { rerender } = render(<Rating ratingValue={5.1} />);
    expect(screen.getByRole("alert").textContent).toContain("0 to 5");
    rerender(<Rating ratingValue={4} reviewCount={-1} />);
    expect(screen.getByRole("alert").textContent).toContain("whole number");
    rerender(<Rating ratingValue={4} locale="en_INVALID" />);
    expect(screen.getByRole("alert").textContent).toContain("supported locale");
  });
});

describe("Spinner", () => {
  it("is a status region with a hidden label", async () => {
    const { container } = render(<Spinner label="Loading files" size="lg" />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Loading files");
    expect(status.getAttribute("data-size")).toBe("lg");
    expect(status.querySelector(".uxms-spinner__ring")?.getAttribute("aria-hidden")).toBe("true");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("ProgressBar", () => {
  it("exposes value, min and max, named by the visible label", async () => {
    const { container } = render(<ProgressBar label="Uploading files" value={40} />);
    const bar = screen.getByRole("progressbar", { name: "Uploading files" });
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(screen.getByText("40%")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("omits the value while indeterminate and adds status text", async () => {
    const { container } = render(
      <div>
        <ProgressBar label="Preparing export" indeterminate showValue={false} />
        <ProgressBar label="Upload" value={12} status="error" />
      </div>,
    );
    const busy = screen.getByRole("progressbar", { name: "Preparing export" });
    expect(busy.hasAttribute("aria-valuenow")).toBe(false);
    expect(busy.closest(".uxms-progress-bar")?.hasAttribute("data-indeterminate")).toBe(true);
    expect(screen.getByRole("progressbar", { name: "Upload" }).getAttribute("aria-valuetext")).toBe("12%, Error");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Skeleton", () => {
  it("is hidden from assistive technology inside a busy region", async () => {
    const { container } = render(
      <section aria-label="Profile" aria-busy="true">
        <VisuallyHidden role="status">Loading…</VisuallyHidden>
        <Skeleton lines={4} data-testid="text" />
        <Skeleton skeletonShape="circle" data-testid="circle" />
      </section>,
    );
    const text = screen.getByTestId("text");
    expect(text.getAttribute("aria-hidden")).toBe("true");
    expect(text.querySelectorAll(".uxms-skeleton__line")).toHaveLength(4);
    expect(screen.getByTestId("circle").getAttribute("data-shape")).toBe("circle");
    expect(screen.getByRole("status").textContent).toBe("Loading…");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("List and ListItem", () => {
  it("renders semantic lists with rich items", async () => {
    const { container } = render(
      <List aria-label="Files" divided>
        <ListItem iconStart="object.file" label="Report.pdf" description="Edited today" meta="2 MB" />
        <ListItem label="Notes" selected />
      </List>,
    );
    const list = screen.getByRole("list", { name: "Files" });
    expect(list.tagName).toBe("UL");
    expect(list.hasAttribute("data-divided")).toBe(true);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Edited today")).toBeTruthy();
    expect(screen.getByText(", selected")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("makes the whole row a single link and drops it when disabled", async () => {
    const { container } = render(
      <List ordered aria-label="Navigation">
        <ListItem label="Inbox" href="#inbox" selected meta="12" />
        <ListItem label="Archive" href="#archive" disabled />
      </List>,
    );
    expect(screen.getByRole("list", { name: "Navigation" }).tagName).toBe("OL");
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]!.textContent).toBe("Inbox");
    expect(links[0]!.classList.contains("uxms-link")).toBe(true);
    expect(links[0]!.getAttribute("data-underline")).toBe("hover");
    expect(links[0]!.getAttribute("aria-current")).toBe("true");
    expect(screen.getByText("Archive").closest("li")?.textContent).toBe("Archive, unavailable");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("KeyValueRow", () => {
  beforeEach(() => mockClipboard(undefined));

  it("pairs a term with its value", async () => {
    const { container } = render(<KeyValueRow label="Plan" value="Team" kvLayout="stacked" />);
    expect(screen.getByRole("term").textContent).toBe("Plan");
    expect(screen.getByRole("definition").textContent).toBe("Team");
    expect(container.querySelector("dl")?.getAttribute("data-layout")).toBe("stacked");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("copies the value and announces the result politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    const onCopied = vi.fn();
    const { container } = render(<KeyValueRow label="Order number" value="UX-1" copyable onCopied={onCopied} />);
    const status = screen.getByRole("status");
    expect(screen.getByRole("button", { name: "Copy Order number" }).classList.contains("uxms-icon-button")).toBe(true);
    expect(status.textContent).toBe("");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Order number" }));
    });
    expect(writeText).toHaveBeenCalledWith("UX-1");
    expect(onCopied).toHaveBeenCalledWith("UX-1", true);
    expect(status.textContent).toBe("Copied");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("reports when the clipboard is unavailable", async () => {
    render(<KeyValueRow label="Token" value="abc" copyable />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Token" }));
    });
    expect(screen.getByRole("status").textContent).toBe("Copy failed");
  });
});

describe("DescriptionList", () => {
  it("renders term groups with one or more details", async () => {
    const { container } = render(
      <DescriptionList
        dlColumns={2}
        items={[
          { term: "Plan", details: "Team" },
          { term: "Battery", details: ["18 hours", "Fast charge"] },
        ]}
      />,
    );
    const dl = container.querySelector("dl")!;
    expect(dl.getAttribute("data-columns")).toBe("2");
    expect(screen.getAllByRole("term").map((t) => t.textContent)).toEqual(["Plan", "Battery"]);
    expect(screen.getAllByRole("definition")).toHaveLength(3);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders nothing without items", () => {
    const { container } = render(<DescriptionList items={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("CodeBlock", () => {
  beforeEach(() => mockClipboard(undefined));
  const code = "const a = 1;\nconst b = 2;\n";

  it("is a focusable, named scroll region when not wrapping", async () => {
    const { container } = render(<CodeBlock language="TypeScript" code={code} lineNumbers />);
    const region = screen.getByRole("region", { name: "TypeScript code" });
    expect(region.tagName).toBe("PRE");
    expect(region.getAttribute("tabindex")).toBe("0");
    expect(region.getAttribute("dir")).toBe("ltr");
    const numbers = container.querySelectorAll(".uxms-code-block__line-number");
    expect([...numbers].map((n) => n.textContent)).toEqual(["1", "2"]);
    expect(numbers[0]!.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("TypeScript")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("drops the scroll region when wrapping and copies the source", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    const { container } = render(<CodeBlock language="Shell" code="npm test" wrap />);
    expect(screen.queryByRole("region")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Shell code" }));
    });
    expect(writeText).toHaveBeenCalledWith("npm test");
    expect(screen.getByRole("status").textContent).toBe("Copied");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Table", () => {
  const columns = [
    { key: "release", label: "Release", rowHeader: true },
    { key: "count", label: "Components", align: "end" as const },
  ];
  const rows = [
    { release: "4.0", count: 38 },
    { release: "4.1", count: 52 },
  ];

  it("names the table and its focusable scroll region with the caption", async () => {
    const { container } = render(<Table caption="Release schedule" columns={columns} rows={rows} striped dense stickyHeader />);
    const region = screen.getByRole("region", { name: "Release schedule" });
    expect(region.getAttribute("tabindex")).toBe("0");
    expect(region.hasAttribute("data-dense")).toBe(true);
    expect(region.hasAttribute("data-sticky")).toBe(true);
    const table = screen.getByRole("table", { name: "Release schedule" });
    expect(within(table).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Release", "Components"]);
    expect(within(table).getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["4.0", "4.1"]);
    expect(within(table).getByText("52").getAttribute("data-align")).toBe("end");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("can hide the caption visually and shows an empty message", async () => {
    const { container } = render(<Table caption="Upcoming" captionHidden columns={columns} rows={[]} />);
    expect(container.querySelector("caption")?.className).toBe("uxms-visually-hidden");
    expect(screen.getByRole("table", { name: "Upcoming" })).toBeTruthy();
    expect(screen.getByText("No rows to show.")).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});
