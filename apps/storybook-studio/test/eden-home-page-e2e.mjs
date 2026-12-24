import assert from "node:assert/strict";
import axe from "axe-core";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { serveStorybook } from "../../../scripts/serve-storybook.mjs";

const server = process.argv.includes("--local") ? await serveStorybook("apps/storybook-studio/storybook-static") : undefined;
const origin = server?.origin ?? process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const home = `${origin}/iframe.html?id=studio-7-pages-eden-mountain--home&viewMode=story`;
const browser = await chromium.launch();

try {
  for (const [width, reducedMotion] of [[1440, "no-preference"], [390, "reduce"]]) {
    const noraPage = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion });
    await noraPage.goto(home, { waitUntil: "networkidle" });
    const nora = noraPage.getByRole("button", { name: "Ask Nora" });
    const orb = nora.locator(".eden-homepage__nora-orb");
    const pill = await nora.boundingBox();
    assert.ok(pill.width > pill.height, "Ask Nora starts expanded");
    const anchor = await orb.boundingBox();
    const waitForShape = expanded => noraPage.waitForFunction(({ anchor, expanded, pill }) => {
      const button = document.querySelector(".eden-homepage__nora");
      const bounds = button.querySelector(".eden-homepage__nora-orb").getBoundingClientRect();
      if (Math.abs(bounds.x - anchor.x) > 0.5 || Math.abs(bounds.y - anchor.y) > 0.5) {
        throw new Error("Nora orb moved during the label transition");
      }
      const { width, height } = button.getBoundingClientRect();
      return expanded
        ? width === pill.width && getComputedStyle(button.querySelector(".eden-homepage__nora-label")).opacity === "1"
        : width === height;
    }, { anchor, expanded, pill });
    await noraPage.evaluate(() => scrollTo(0, 300));
    await waitForShape(false);
    const circle = await nora.boundingBox();
    const inset = (circle.height - anchor.height) / 2;
    assert.ok(inset >= 8 && anchor.x - circle.x === inset && anchor.y - circle.y === inset,
      "the collapsed orb has even breathing room on every side");
    const particlesMoved = await orb.evaluate(async canvas => {
      const before = canvas.toDataURL();
      await new Promise(resolve => setTimeout(resolve, 200));
      return canvas.toDataURL() !== before;
    });
    assert.equal(particlesMoved, reducedMotion === "no-preference", "collapsed orb respects motion preferences");
    await nora.hover();
    await waitForShape(true);
    const glassStyle = element => {
      const surface = getComputedStyle(element);
      const rim = getComputedStyle(element, "::before");
      return [surface.backgroundColor, surface.backdropFilter, rim.backgroundImage, rim.opacity, rim.animationName];
    };
    const rollover = await nora.evaluate(glassStyle);
    const register = noraPage.locator("#for-sellers").getByRole("button", { name: "Register" });
    await register.hover();
    assert.deepEqual(rollover, await register.evaluate(glassStyle), "Nora uses the same glass rollover as Register");
    await noraPage.close();
  }

  for (const width of [1440, 390]) {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const seamPage = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion });
      await seamPage.goto(home, { waitUntil: "networkidle" });
      const hero = seamPage.locator(".eden-digital-landscape[data-landscape-ready]");
      await hero.waitFor();
      await hero.evaluate(element => window.scrollTo(0, element.getBoundingClientRect().bottom + scrollY - 350));
      await seamPage.waitForTimeout(300);
      const edge = await hero.evaluate(element => Math.round(element.getBoundingClientRect().bottom));
      await seamPage.addStyleTag({ content: ".eden-digital-landscape canvas, .eden-digital-landscape__aurora, .eden-digital-landscape__cities { visibility: hidden !important; }" });
      const image = PNG.sync.read(await seamPage.screenshot());
      for (let x = 20; x < width - 20; x += 20) {
        const above = ((edge - 2) * image.width + x) * 4;
        const below = ((edge + 1) * image.width + x) * 4;
        const difference = Math.max(...[0, 1, 2].map(channel => Math.abs(image.data[above + channel] - image.data[below + channel])));
        assert.ok(difference <= 6, `${width}px, ${reducedMotion}: hero background joins the page at x=${x} (difference ${difference})`);
      }
      await seamPage.close();
    }
  }

  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(home, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "The First ENOR trading platform." }).waitFor();
    await page.locator(".eden-digital-landscape[data-landscape-ready]").waitFor();
    assert.equal(await page.locator(".eden-digital-landscape").evaluate(hero => {
      const bounds = hero.getBoundingClientRect();
      return Math.abs(bounds.left) < 1 && Math.abs(bounds.width - innerWidth) < 1;
    }), true, `${width}px: landscape spans the viewport`);
    for (const heading of [
      "Featured ENORs",
      "A pathway to capital without debt, dilution, or liabilities",
      "Transform unused assets into capital",
      "Secure limited, sought-after assets early",
      "A new perspective on value.",
      "Success story",
      "EdenMountain in depth",
    ]) assert.equal(await page.getByRole("heading", { name: heading, exact: true }).count(), 1);
    assert.equal(await page.getByRole("main", { name: "Homepage content" }).count(), 1);
    assert.equal(await page.locator(".eden-homepage__metrics .uxms-stat").count(), 3);
    assert.equal(await page.locator("#enors > .eden-homepage__metrics + .eden-homepage__section-head").count(), 1, "marketplace metrics sit above the featured ENORs");
    const browseTitleLink = page.locator("#enors .eden-homepage__section-head").getByRole("link", { name: "Browse all ENORs" });
    const browseListingLink = page.locator("#enors .eden-homepage__listings").getByRole("link", { name: "Browse all ENORs" });
    assert.equal(await browseTitleLink.count(), 1);
    assert.equal(await browseTitleLink.getAttribute("href"), await browseListingLink.getAttribute("href"));
    assert.equal(await browseTitleLink.getAttribute("target"), "_top");
    assert.ok(await browseTitleLink.evaluate(link => {
      const lockup = link.closest(".eden-homepage__section-head").getBoundingClientRect();
      const copy = link.parentElement.querySelector("p").getBoundingClientRect();
      const bounds = link.getBoundingClientRect();
      return Math.abs(bounds.right - lockup.right) < 1 && bounds.right <= innerWidth && bounds.top >= copy.bottom;
    }), `${width}px: browse link sits below the copy at the right edge`);
    const supportLayout = await page.locator(".eden-homepage__section-head").evaluate(head => {
      const bounds = head.getBoundingClientRect();
      const copy = head.querySelector(".eden-homepage__section-support > p").getBoundingClientRect();
      const title = head.querySelector("h2").getBoundingClientRect();
      return { width: copy.width, columnWidth: (bounds.width - parseFloat(getComputedStyle(head).columnGap)) / 2, top: copy.top, titleTop: title.top };
    });
    if (width >= 768) {
      assert.ok(Math.abs(supportLayout.width - supportLayout.columnWidth * 0.75) < 1, `${width}px: copy uses three quarters of its previous width`);
      assert.ok(Math.abs(supportLayout.top - supportLayout.titleTop) < 1, `${width}px: copy aligns with the title, not the eyebrow`);
    } else {
      assert.ok(supportLayout.top > supportLayout.titleTop, `${width}px: copy stacks below the title`);
    }
    assert.equal(await browseTitleLink.locator(".uxms-icon").count(), 1);
    assert.equal(await browseTitleLink.evaluate(link => getComputedStyle(link).borderTopWidth), "0px");
    const underline = () => browseTitleLink.locator(".uxms-link__label").evaluate(label => getComputedStyle(label, "::after").transform);
    assert.equal(await underline(), "matrix(0, 0, 0, 1, 0, 0)");
    await browseTitleLink.hover();
    await page.waitForTimeout(250);
    assert.equal(await underline(), "matrix(1, 0, 0, 1, 0, 0)");
    await page.mouse.move(0, 0);
    await browseTitleLink.focus();
    assert.equal(await underline(), "matrix(1, 0, 0, 1, 0, 0)");
    await browseTitleLink.blur();
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.equal(await page.locator("main > .eden-digital-landscape + .eden-homepage__content > #what-is-enor").count(), 1, "the full-width hero precedes the introduction");
    assert.deepEqual(await page.locator(".uxms-stat__number").allTextContents(), ["16", "308", "$33.6B"]);
    const stats = await page.locator(".eden-homepage__metrics .uxms-stat").evaluateAll(elements => elements.map(element => ({
      border: getComputedStyle(element).borderTopWidth,
      top: element.getBoundingClientRect().top,
      valueTop: element.querySelector(".uxms-stat__value").getBoundingClientRect().top,
      labelTop: element.querySelector(".uxms-stat__label").getBoundingClientRect().top,
    })));
    assert.ok(stats.every(stat => stat.border === "0px"), "stats are borderless");
    for (const key of ["top", "valueTop", "labelTop"]) assert.ok(stats.every(stat => Math.abs(stat[key] - stats[0][key]) < 1), `stats ${key} align at ${width}px`);
    const metricLayout = await page.locator(".eden-homepage__metrics").evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const numbers = [...element.querySelectorAll(".uxms-stat__number")].map(number => number.getBoundingClientRect());
      const value = element.querySelector(".uxms-stat__value");
      const style = getComputedStyle(element);
      return {
        left: bounds.left, right: bounds.right, numbers: numbers.map(({ left, right }) => ({ left, right })),
        size: parseFloat(getComputedStyle(value).fontSize), weight: getComputedStyle(value).fontWeight,
        before: parseFloat(style.marginBlockStart), after: parseFloat(style.marginBlockEnd),
      };
    });
    assert.ok(Math.abs(metricLayout.numbers[0].left - metricLayout.left) < 1 &&
      Math.abs(metricLayout.numbers[2].right - metricLayout.right) < 1 &&
      Math.abs((metricLayout.numbers[1].left + metricLayout.numbers[1].right - metricLayout.left - metricLayout.right) / 2) < 1,
    `${width}px: numbers span the row with the middle number centered`);
    assert.ok(metricLayout.numbers.every(number => number.left >= metricLayout.left && number.right <= metricLayout.right + 1), `${width}px: enlarged numbers fit the row`);
    assert.ok(metricLayout.size >= (width < 768 ? 28 : 60) && metricLayout.weight === "300", `${width}px: metric values are larger and lighter`);
    assert.ok(metricLayout.before >= 48 && metricLayout.after >= 96, `${width}px: metrics have increased spacing above and below`);
    const rtlMetrics = await page.locator(".eden-homepage__metrics").evaluate(element => {
      element.dir = "rtl";
      const bounds = element.getBoundingClientRect();
      const numbers = [...element.querySelectorAll(".uxms-stat__number")].map(number => number.getBoundingClientRect());
      const aligned = Math.abs(numbers[0].right - bounds.right) < 1 &&
        Math.abs(numbers[2].left - bounds.left) < 1 &&
        Math.abs((numbers[1].left + numbers[1].right - bounds.left - bounds.right) / 2) < 1;
      element.removeAttribute("dir");
      return aligned;
    });
    assert.ok(rtlMetrics, `${width}px: metric alignment mirrors in RTL`);
    assert.ok(await page.locator(".eden-homepage__section, .eden-homepage__footer footer").evaluateAll(elements => elements.every(element => getComputedStyle(element).borderTopWidth === "0px")), "page blocks have no dividing rules");
    const footerGaps = await page.locator(".eden-homepage__footer nav").evaluateAll(navs => navs.map(nav => {
      const [heading, first, second] = nav.children;
      return {
        heading: first.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
        links: second.getBoundingClientRect().top - first.getBoundingClientRect().bottom,
      };
    }));
    assert.ok(footerGaps.every(gap => gap.heading >= 16 && gap.heading > gap.links), `${width}px: footer headings have extra space before links`);
    const listings = page.locator(".eden-homepage__listings");
    const cards = listings.locator(".eden-homepage__listing.uxms-card");
    assert.equal(await cards.count(), 7);
    assert.equal(await cards.first().locator(".eden-homepage__origin").evaluate(element => getComputedStyle(element).fontWeight), "300", "listing body uses a lighter weight");
    assert.equal(await cards.filter({ hasText: "Listing placeholder" }).count(), 2);
    assert.deepEqual(await cards.locator(".eden-homepage__territory").allTextContents(), ["New York", "Belgium", "Benin", "Territory not supplied", "Afghanistan", "Cambodia", "Territory not supplied"]);
    assert.equal(await listings.locator(":scope > :last-child").textContent(), "Browse all ENORs");
    assert.equal(await listings.getByRole("link", { name: "Browse all ENORs" }).count(), 1);
    assert.equal(await listings.getByRole("link", { name: "Browse all ENORs" }).evaluate(element => getComputedStyle(element).backgroundColor), "rgba(0, 0, 0, 0)");
    const layout = await listings.evaluate(row => ({
      scrollable: row.scrollWidth > row.clientWidth,
      edgeStart: row.getBoundingClientRect().left,
      edgeEnd: row.getBoundingClientRect().right,
      titleStart: document.querySelector("#eden-featured-title").getBoundingClientRect().left,
      cards: [...row.querySelectorAll(".eden-homepage__listing")].map(card => {
        const bounds = card.getBoundingClientRect();
        const media = card.querySelector(".uxms-card__media").getBoundingClientRect();
        const logo = card.querySelector(".eden-homepage__brand-media").getBoundingClientRect();
        const title = card.querySelector(".uxms-card__title").getBoundingClientRect();
        const origin = card.querySelector(".eden-homepage__origin").getBoundingClientRect();
        const territory = card.querySelector(".eden-homepage__territory").getBoundingClientRect();
        return { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height, mediaWidth: media.width, mediaHeight: media.height,
          logoBottom: logo.bottom, titleTop: title.top, titleBottom: title.bottom, originTop: origin.top,
          originBottom: origin.bottom, territoryTop: territory.top,
          divider: getComputedStyle(card.querySelector(".eden-homepage__territory")).borderTopWidth,
          fade: getComputedStyle(card.querySelector(".uxms-card__media .uxms-media__overlay")).backgroundImage };
      }),
    }));
    assert.equal(layout.scrollable, true, "featured cards scroll horizontally");
    assert.equal(await listings.evaluate(row => getComputedStyle(row).scrollbarWidth), "none", "the horizontal scrollbar is hidden");
    assert.equal(await listings.evaluate(row => getComputedStyle(row, "::-webkit-scrollbar").display), "none", "the scrollbar is hidden in WebKit");
    assert.ok(Math.abs(layout.edgeStart) < 1 && Math.abs(layout.edgeEnd - width) < 1, "scrolling area reaches both viewport edges");
    assert.ok(Math.abs(layout.cards[0].left - layout.titleStart) < 1, "first card aligns with the title");
    assert.ok(layout.cards.every(card => Math.abs(card.top - layout.cards[0].top) < 1), "cards stay on one row");
    for (const card of layout.cards) {
      assert.ok(Math.abs(card.width / card.height - 0.75) < 0.01, "cards are portrait 3:4");
      assert.ok(Math.abs(card.mediaWidth - card.width) < 3 && Math.abs(card.mediaHeight - card.height) < 3, "media fills the card");
      assert.ok(card.logoBottom <= card.titleTop && card.originTop - card.titleBottom >= 12 && card.originBottom < card.territoryTop, "logo, title, originator and territory are spaced in order");
      assert.equal(card.divider, "1px");
      assert.match(card.fade, /rgba\(0, 0, 0, 0\) 33%/);
    }
    if (width === 1440) {
      await listings.focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => document.querySelector(".eden-homepage__listings").scrollLeft > 0);
      await listings.evaluate(row => { row.scrollLeft = 0; row.blur(); });
    }
    assert.equal(await page.locator("section.eden-homepage__audience").count(), 2);
    const benefits = [
      ["for-sellers", [
        "Raise capital without debt, nor interest.",
        "Finance growth without selling shares or diluting ownership.",
        "Maintain brand integrity and ownership.",
        "Set prices and list assets for free.",
        "No negotiations, no expensive legal fees – just streamlined transactions with standard-form English law agreements.",
      ], "Turn dormant Non-Operating Rights into capital for your next stage of growth, while maintaining ownership and protecting the integrity of your brand."],
      ["for-buyers", [
        "Gain a competitive edge with exclusive ownership of these unique assets.",
        "Take the first step towards your next venture.",
        "Browse listings anonymously & for free.",
        "Easily resell your assets on the EdenMountain platform.",
      ], "Explore Non-Operating Rights in successful trends and emerging markets. Gain a competitive edge and take the first step towards your next venture."],
    ];
    for (const [id, copy, subtitle] of benefits) {
      const section = page.locator(`#${id}`);
      assert.deepEqual(await section.locator(".uxms-list-item__label").allTextContents(), copy);
      assert.equal(await section.locator(".eden-homepage__audience-subtitle").textContent(), subtitle);
      assert.ok(await section.evaluate(element => {
        const subtitle = element.querySelector(".eden-homepage__audience-subtitle");
        const benefit = element.querySelector(".uxms-list-item__label");
        return parseFloat(getComputedStyle(subtitle).fontSize) > parseFloat(getComputedStyle(benefit).fontSize);
      }), "subtitle is larger than the benefits text");
      assert.equal(await section.locator("ul[role=list][data-divided]").count(), 1, "benefits are unnumbered semantic lists");
      assert.ok(await section.evaluate(element => {
        const copy = element.querySelector(".eden-homepage__audience-copy").getBoundingClientRect();
        const list = element.querySelector(".eden-homepage__benefits").getBoundingClientRect();
        return Math.abs(list.width - copy.width) < 1;
      }), `${id}: benefit list fills the copy width at ${width}px`);
      assert.equal(await section.locator("ol, .eden-homepage__benefit-number").count(), 0);
      assert.equal(await section.locator(".uxms-list-item__icon svg[aria-hidden=true]").count(), copy.length, "each benefit has a decorative library icon");
      assert.equal(await section.locator(".uxms-list-item__icon svg").evaluateAll(icons => icons.every(icon => icon.childElementCount > 0)), true, "all benefit icons resolve to visible glyphs");
      assert.ok(await section.locator(".uxms-list-item__icon svg").evaluateAll(icons => icons.every(icon =>
        icon.getBoundingClientRect().width >= 30 && icon.dataset.iconWeight === "light" &&
        [...icon.querySelectorAll("[stroke-width]")].every(part => getComputedStyle(part).strokeWidth === "1px"))),
      "benefit icons are larger and use thin strokes");
      assert.equal(await section.locator(".uxms-list-item__icon").first().evaluate(icon => {
        const styles = getComputedStyle(icon);
        const color = styles.color;
        if (!styles.getPropertyValue("--uxms-brand-accent-400").trim()) return false;
        const sample = document.createElement("span");
        sample.style.color = "var(--uxms-brand-accent-400)";
        icon.append(sample);
        const expected = getComputedStyle(sample).color;
        sample.remove();
        return color === expected;
      }), true, "benefit icons use the darker brand shade");
      assert.equal(await section.locator(".uxms-list-item").evaluateAll(items => items.every(item => {
        const icon = item.querySelector(".uxms-list-item__icon").getBoundingClientRect();
        const text = item.querySelector(".uxms-list-item__label").getBoundingClientRect();
        return icon.right < text.left && Math.abs(icon.top - text.top) < 10;
      })), true, "icons align with the benefit text without overlap");
      assert.equal(await section.getByRole("button", { name: "Register", exact: true }).count(), 1);
      assert.equal(await section.getByRole("button", { name: "Register", exact: true }).getAttribute("data-size"), "lg");
      const cta = await section.getByRole("button", { name: "Register", exact: true }).evaluate(button => {
        const standard = button.cloneNode(true);
        standard.classList.remove("eden-homepage__audience-cta");
        standard.dataset.size = "md";
        button.parentElement.append(standard);
        const result = {
          fontSize: getComputedStyle(button).fontSize,
          standardFontSize: getComputedStyle(standard).fontSize,
          width: button.getBoundingClientRect().width,
          height: button.getBoundingClientRect().height,
          standardWidth: standard.getBoundingClientRect().width,
          standardHeight: standard.getBoundingClientRect().height,
          paddingBlock: parseFloat(getComputedStyle(button).paddingBlockStart),
          paddingInline: parseFloat(getComputedStyle(button).paddingInlineStart),
        };
        standard.remove();
        return result;
      });
      assert.equal(cta.fontSize, cta.standardFontSize, "larger CTA retains the original label size");
      assert.ok(cta.width > cta.standardWidth && cta.height > cta.standardHeight, "CTA has a more generous surface than the standard button");
      assert.ok(cta.paddingBlock >= 20 && cta.paddingInline / cta.paddingBlock <= 1.6, "CTA padding is generous and balanced");
      const layout = await section.evaluate(element => {
        const text = element.querySelector(".eden-homepage__audience-copy").getBoundingClientRect();
        const image = element.querySelector(".eden-homepage__audience-media").getBoundingClientRect();
        const items = [...element.querySelectorAll(".uxms-list-item")];
        return {
          text: { left: text.left, right: text.right, bottom: text.bottom },
          image: { left: image.left, right: image.right, top: image.top },
          dividers: items.map(item => getComputedStyle(item).borderTopWidth),
        };
      });
      assert.equal(layout.dividers[0], "0px");
      assert.ok(layout.dividers.slice(1).every(border => border === "1px"), "subtle dividers separate benefits");
      assert.ok((await section.locator(".eden-homepage__audience-media img").getAttribute("src")).includes(`enor-${id.slice(4)}`),
        `${id} uses its supplied image`);
      assert.equal(await section.locator(".eden-homepage__stock-label").textContent(), "Illustrative image");
      if (width >= 768) {
        assert.ok(id === "for-sellers" ? layout.text.right < layout.image.left : layout.image.right < layout.text.left, `${id} has the intended desktop column order`);
      } else assert.ok(layout.text.bottom < layout.image.top, `${id} stacks copy before its image on mobile`);
    }
    const introduction = page.locator("#what-is-enor");
    assert.equal(await page.locator("#what-is-enor + #for-sellers + #for-buyers + #enors").count(), 1, "separate seller/buyer blocks sit between introductory text and featured ENORs");
    assert.equal(await introduction.locator(".uxms-feature-card, #for-sellers, #for-buyers").count(), 0, "audience cards are outside the introduction");
    assert.equal(await introduction.locator(".eden-homepage__eyebrow").textContent(), "A new asset class");
    assert.deepEqual(await introduction.locator(".eden-homepage__prose p").allTextContents(), [
      "Every business possesses these Non-Operating Rights, yet they are often unaware of them and will rarely ever use them. These latent assets have remained hidden, unrecognised, and unmonetised—until now. The ability to transact Non-Operating Rights has opened new avenues for businesses.",
      "For Sellers, it means converting dormant assets into capital to propel growth.",
      "For Buyers, it presents an opportunity to partake in successful trends and emerging markets. With the advent of ENOR transactions, EdenMountain's marketplace facilitates global monetisation of assets, expansion of market share, and exploration of growth opportunities for both Sellers and Buyers.",
    ]);
    assert.equal(await cards.locator(".uxms-card__media img").count(), 7, "each listing has an illustrative image");
    assert.equal(await cards.locator(".eden-homepage__stock-label").count(), 7, "listing images are labeled as illustrative");
    const listingSources = [
      "768dc463b307798f", "aa16bc73a7f37273", "25aa0f3e98685b92", "6a0db4eb962b56d2",
      "5fb0bf42536df1b8", "3402ae1a9dec5e23", "bf96cec661a6eb95",
    ];
    for (const [index, source] of listingSources.entries()) {
      const item = page.locator(".eden-homepage__listing-item").nth(index);
      const imageSource = await item.locator(".uxms-card__media img").getAttribute("src");
      assert.ok(imageSource.includes(source), `listing ${index + 1} uses its supplied image`);
      assert.equal(await item.locator(".eden-homepage__listing-glow img").getAttribute("src"), imageSource, "listing glow uses the same image");
    }
    assert.ok((await page.locator(".eden-homepage__success-media img").getAttribute("src")).includes("53e98abbbfda2e72"), "success story uses the supplied bakery image");
    assert.equal(await cards.locator('.eden-homepage__brand-media[data-fallback="placeholder"]').count(), 7, "unsupplied brand logos remain placeholders");
    const homepageImages = page.locator(".eden-homepage__audience-media img, .eden-homepage__listing .uxms-card__media img, .eden-homepage__testimonial-media img, .eden-homepage__success-media img");
    assert.equal(await homepageImages.count(), 11);
    assert.ok(await homepageImages.evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)), "homepage images load successfully");
    assert.equal(await page.locator(".eden-home__hero, .eden-home__world").count(), 0, "the saved animated hero stays separate");
    const testimonial = page.locator(".eden-homepage__testimonial");
    const activeSlide = testimonial.locator('.eden-homepage__testimonial-slide[data-active]');
    assert.equal(await testimonial.locator(".uxms-card").count(), 0, "testimonial copy is not enclosed in a card");
    assert.match(await activeSlide.locator("blockquote").innerText(), /raise funds without diluting the shareholders/);
    assert.equal(await activeSlide.locator(".eden-homepage__testimonial-author").textContent(), "Name not supplied · Entrepreneur & venture capitalist");
    assert.equal(await activeSlide.locator(".eden-homepage__testimonial-country").textContent(), "Germany");
    assert.equal(await testimonial.getByText("Illustrative image, not the author").count(), 1);
    const testimonialLayout = await testimonial.evaluate(section => {
      const bounds = selector => section.querySelector(selector).getBoundingClientRect();
      const heading = bounds("h2");
      const quote = bounds("blockquote");
      const author = bounds(".eden-homepage__testimonial-author");
      const country = bounds(".eden-homepage__testimonial-country");
      const image = bounds(".eden-homepage__testimonial-media");
      const style = getComputedStyle(section.querySelector("blockquote"));
      return { heading: { left: heading.left, bottom: heading.bottom }, quote: { left: quote.left, top: quote.top, bottom: quote.bottom },
        author: { top: author.top, bottom: author.bottom }, country: { top: country.top }, image: { left: image.left, top: image.top },
        fontSize: parseFloat(style.fontSize), fontWeight: Number(style.fontWeight) };
    });
    assert.ok(Math.abs(testimonialLayout.heading.left - testimonialLayout.quote.left) < 1 && testimonialLayout.heading.bottom < testimonialLayout.quote.top, "testimonial begins under the aligned title");
    assert.ok(testimonialLayout.quote.bottom <= testimonialLayout.author.top && testimonialLayout.author.bottom <= testimonialLayout.country.top, "quote, author and country appear in order");
    assert.ok(testimonialLayout.fontSize > 16 && testimonialLayout.fontSize <= 24 && testimonialLayout.fontWeight < 400, "testimonial copy is smaller and light");
    if (width >= 768) assert.ok(testimonialLayout.image.left > testimonialLayout.quote.left + 100, "author image sits to the right of the copy");
    else assert.ok(testimonialLayout.image.top > testimonialLayout.country.top, "author image follows the copy on mobile");
    const controls = testimonial.locator(".eden-homepage__testimonial-controls");
    const controlsLayout = await controls.evaluate(element => {
      const buttons = [...element.querySelectorAll("button")];
      const [first, second] = buttons.map(button => button.getBoundingClientRect());
      const number = element.querySelector("span").getBoundingClientRect();
      const progress = element.querySelector('[role="progressbar"]').getBoundingClientRect();
      const fill = element.querySelector(".uxms-progress-bar__fill");
      const style = getComputedStyle(buttons[0]);
      return { size: first.width, height: first.height, gap: second.left - first.right, numberGap: number.left - second.right,
        radius: style.borderRadius, border: style.borderTopWidth, buttonCount: buttons.length,
        width: element.clientWidth, progressWidth: progress.width, progressHeight: progress.height,
        progressLeft: progress.left, progressCenter: (progress.top + progress.bottom) / 2, numberRight: number.right,
        numberCenter: (number.top + number.bottom) / 2, trackColor: getComputedStyle(fill.parentElement).backgroundColor,
        fillColor: getComputedStyle(fill).backgroundColor };
    });
    assert.ok(controlsLayout.size >= 56 && controlsLayout.size === controlsLayout.height && controlsLayout.radius === "50%" && controlsLayout.border === "1px", "arrows have large, thin circular outlines");
    assert.ok(controlsLayout.gap > 0 && controlsLayout.numberGap > controlsLayout.gap, "arrows are adjacent with a larger gap before the number");
    assert.equal(controlsLayout.buttonCount, 2, "only the navigation arrows are shown");
    assert.ok(controlsLayout.progressLeft > controlsLayout.numberRight && Math.abs(controlsLayout.progressCenter - controlsLayout.numberCenter) < 1,
      "progress line follows the slide number on the same row");
    assert.ok(controlsLayout.progressWidth <= controlsLayout.width / 3 + 1 && controlsLayout.progressWidth >= controlsLayout.width / 4,
      "progress line is approximately one third of the copy width");
    assert.equal(controlsLayout.progressHeight, 2, "progress is a thin line");
    assert.notEqual(controlsLayout.trackColor, controlsLayout.fillColor, "progress fill is distinct from its track");
    const controlsTop = () => testimonial.locator(".eden-homepage__testimonial-navigation").evaluate(element => element.getBoundingClientRect().top -
      element.closest(".eden-homepage__testimonial").getBoundingClientRect().top);
    const textBottom = () => testimonial.evaluate(section => section.querySelector(".eden-homepage__testimonial-slide[data-active] .eden-homepage__testimonial-country").getBoundingClientRect().bottom -
      section.getBoundingClientRect().top);
    const initialControlsTop = await controlsTop();
    const initialTextBottom = await textBottom();
    assert.ok(Math.abs(initialControlsTop - initialTextBottom) < 1, "testimonial text sits directly above the bottom controls");
    await testimonial.getByRole("button", { name: "Next testimonial" }).click();
    assert.ok(Math.abs(await controlsTop() - initialControlsTop) < 1, "controls stay at the bottom when the slide changes");
    assert.ok(Math.abs(await textBottom() - initialTextBottom) < 1, "testimonial text stays bottom-aligned when the slide changes");
    if (width >= 768) {
      assert.ok(await testimonial.evaluate(section => Math.abs(section.querySelector(".eden-homepage__testimonial-controls").getBoundingClientRect().bottom -
        section.querySelector(".eden-homepage__testimonial-media").getBoundingClientRect().bottom) < 1), "desktop arrows align with the bottom of the image");
    }
    const success = page.locator(".eden-homepage__success");
    assert.match(await success.innerText(), /Japan, the UAE, and the Kingdom of Saudi Arabia/);
    assert.equal(await success.locator(".uxms-card, button").count(), 0, "success story has no card or carousel controls");
    assert.equal(await success.locator(".eden-homepage__success-backdrop").getAttribute("aria-hidden"), "true");
    const successLayout = await success.evaluate(section => {
      const bounds = section.getBoundingClientRect();
      const copy = section.querySelector(".eden-homepage__success-copy").getBoundingClientRect();
      const quote = getComputedStyle(section.querySelector("blockquote"));
      const testimonialQuote = getComputedStyle(document.querySelector(".eden-homepage__testimonial-slide[data-active] blockquote"));
      return { sectionLeft: bounds.left, sectionWidth: bounds.width, copyLeft: copy.left, copyWidth: copy.width,
        font: [quote.fontSize, quote.fontWeight, quote.lineHeight],
        testimonialFont: [testimonialQuote.fontSize, testimonialQuote.fontWeight, testimonialQuote.lineHeight] };
    });
    assert.deepEqual(successLayout.font, successLayout.testimonialFont, "success story matches testimonial typography");
    if (width >= 768) assert.ok(successLayout.copyLeft >= successLayout.sectionLeft + successLayout.sectionWidth / 2, "success story text is in the right column");
    else assert.ok(Math.abs(successLayout.copyLeft - successLayout.sectionLeft) < 1 && Math.abs(successLayout.copyWidth - successLayout.sectionWidth) < 1, "success story uses the full column on mobile");
    assert.ok(await success.evaluate(section => {
      const label = section.querySelector(".eden-homepage__story-image-note").getBoundingClientRect();
      const nora = document.querySelector(".eden-homepage__nora").getBoundingClientRect();
      return label.right <= nora.left || label.left >= nora.right || label.bottom <= nora.top || label.top >= nora.bottom;
    }), "story image label does not overlap Ask Nora");
    const depth = page.locator("#platform-depth");
    const depthCards = depth.locator(".eden-homepage__depth-card");
    assert.deepEqual(await depthCards.locator(".uxms-card__link").allTextContents(), ["How it works", "FAQ", "Support", "Contact Us"]);
    assert.equal(await depthCards.locator(".uxms-card__leading svg").count(), 4, "every quick link has an icon");
    assert.equal(await depthCards.locator(".uxms-card__link svg").count(), 4, "every quick link has a directional cue");
    assert.ok((await depthCards.locator(".uxms-card__body").allTextContents()).every(text => text.trim().length > 20), "each card has a brief description");
    const depthBounds = await depthCards.evaluateAll(elements => elements.map(element => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const icon = element.querySelector(".uxms-card__leading svg");
      const body = element.querySelector(".uxms-card__body").getBoundingClientRect();
      return { left, right, top, bottom, iconWidth: icon.getBoundingClientRect().width, iconWeight: icon.dataset.iconWeight,
        surface: element.dataset.surface, blur: getComputedStyle(element).backdropFilter,
        borderGradient: getComputedStyle(element, "::before").backgroundImage, bodyBottom: body.bottom };
    }));
    assert.ok(depthBounds.every(bounds => bounds.left >= 0 && bounds.right <= width), "quick-link cards fit the viewport");
    assert.ok(depthBounds.every(bounds => Math.abs((bounds.bottom - bounds.top) / (bounds.right - bounds.left) - 1.6) < 0.02),
      "quick-link cards are approximately 1.6 times as tall as they are wide");
    assert.ok(depthBounds.every(bounds => Math.abs(bounds.iconWidth - 80) < 1 && bounds.iconWeight === "light"),
      "quick-link icons are twice their former size and use the light weight");
    assert.ok(depthBounds.every(bounds => bounds.surface === "surface.glass" && bounds.blur !== "none" && bounds.borderGradient.includes("linear-gradient")),
      "quick links use the shared glass treatment and gradient border");
    assert.ok(depthBounds.every(bounds => bounds.bodyBottom <= bounds.bottom), "card descriptions fit inside their cards");
    assert.ok(depthBounds.every(bounds => bounds.bottom - bounds.bodyBottom < 40), "card text is aligned near the bottom");
    if (width >= 1440) assert.ok(depthBounds.every(bounds => bounds.top === depthBounds[0].top), "quick links share a row on desktop");
    if (width < 768) assert.ok(depthBounds.every((bounds, index) => !index || bounds.top >= depthBounds[index - 1].bottom), "quick links stack on mobile");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no horizontal overflow at ${width}px`);
  }

  {
    const metricsPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const numbers = metricsPage.locator(".eden-homepage__metrics .uxms-stat__number");
    const showMetrics = async () => {
      await metricsPage.locator(".eden-homepage__metrics").evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
    };
    const reels = metricsPage.locator(".eden-homepage__metric-reel");
    await metricsPage.goto(home, { waitUntil: "networkidle" });
    await showMetrics();
    await reels.first().waitFor({ state: "visible" });
    for (const name of ["Brands: 16", "ENORs Listed: 308", "Value of Business ENORs: $33.6B"]) {
      assert.equal(await metricsPage.getByRole("group", { name, exact: true }).count(), 1, "accessible metric values remain stable while rolling");
    }
    assert.deepEqual(await numbers.allTextContents(), ["16", "308", "$33.6B"], "actual metric values remain unchanged during the animation");
    assert.equal(await reels.count(), 8, "each digit has its own reel");
    assert.ok(await reels.evaluateAll(elements => elements.every(element => element.children.length === 3)),
      "each reel travels only two digits for a gentle roll");
    assert.deepEqual(await metricsPage.locator(".eden-homepage__metric-roll").evaluateAll(rolls =>
      rolls.map(roll => [...roll.querySelectorAll(".eden-homepage__metric-reel")].map(reel => reel.lastElementChild.textContent).join(""))
    ), ["16", "308", "336"], "reels end on the correct digits");
    const initialOffset = await reels.first().evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42);
    await metricsPage.waitForTimeout(300);
    const movingOffset = await reels.first().evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42);
    assert.ok(movingOffset < initialOffset - 1, "digits roll vertically");
    assert.equal(await reels.first().evaluate(element => element.getAnimations()[0].effect.getComputedTiming().duration), 1600, "reels complete their faster roll in 1.6 seconds");
    assert.ok(await reels.evaluateAll(elements => elements.every(element => {
      const animation = element.getAnimations()[0];
      animation.pause();
      animation.currentTime = 800;
      const progress = -new DOMMatrixReadOnly(getComputedStyle(element).transform).m42 / (element.parentElement.getBoundingClientRect().height * 2);
      animation.currentTime = 1580;
      const aligned = Math.abs(element.lastElementChild.getBoundingClientRect().top - element.parentElement.getBoundingClientRect().top) < 2;
      animation.play();
      return progress > 0.6 && progress < 1 && aligned;
    })), "each reel eases naturally to its final digit");
    await reels.first().waitFor({ state: "hidden", timeout: 5000 });
    await metricsPage.evaluate(() => scrollTo(0, 0));
    await showMetrics();
    await metricsPage.waitForTimeout(150);
    assert.equal(await reels.count(), 0, "metrics roll only once");
    await metricsPage.goto(home, { waitUntil: "networkidle" });
    await showMetrics();
    await reels.first().waitFor({ state: "visible" });
    await metricsPage.emulateMedia({ reducedMotion: "reduce" });
    await metricsPage.waitForTimeout(100);
    assert.equal(await reels.count(), 0, "enabling reduced motion stops a running roll");
    await metricsPage.goto(home, { waitUntil: "networkidle" });
    await showMetrics();
    await metricsPage.waitForTimeout(150);
    assert.equal(await reels.count(), 0, "reduced motion prevents rolling");
    assert.deepEqual(await numbers.allTextContents(), ["16", "308", "$33.6B"], "reduced motion shows the final values");
    await metricsPage.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
    await metricsPage.goto(home, { waitUntil: "networkidle" });
    await showMetrics();
    await metricsPage.waitForTimeout(150);
    assert.equal(await reels.count(), 0, "forced colors prevents rolling");
    await metricsPage.emulateMedia({ forcedColors: "none" });
    await metricsPage.setViewportSize({ width: 320, height: 900 });
    for (const direction of ["ltr", "rtl"]) {
      await metricsPage.goto(home, { waitUntil: "networkidle" });
      await metricsPage.locator(".eden-homepage").evaluate((element, value) => { element.dir = value; }, direction);
      await showMetrics();
      await reels.first().waitFor({ state: "visible" });
      assert.equal(await metricsPage.locator(".eden-homepage__metrics").evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const rolls = [...element.querySelectorAll(".eden-homepage__metric-roll")].map(roll => roll.getBoundingClientRect());
        return rolls.every(roll => roll.left >= bounds.left - 1 && roll.right <= bounds.right + 1) &&
          (rolls[0].right < rolls[1].left && rolls[1].right < rolls[2].left ||
           rolls[2].right < rolls[1].left && rolls[1].right < rolls[0].left);
      }), true, `${direction}: rolling digits fit without overlap on narrow screens`);
    }
    await metricsPage.close();
  }

  {
    const depthPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await depthPage.goto(home, { waitUntil: "networkidle" });
    const cards = depthPage.locator(".eden-homepage__depth-card");
    const active = cards.nth(1);
    await active.scrollIntoViewIfNeeded();
    await depthPage.mouse.move(0, 0);
    const state = () => cards.evaluateAll(elements => elements.map(element => {
      const card = element.getBoundingClientRect();
      const title = element.querySelector(".uxms-card__title").getBoundingClientRect();
      const body = element.querySelector(".uxms-card__body");
      return {
        x: card.x, y: card.y, bottom: card.bottom, titleBottom: title.bottom,
        bodyHeight: body.getBoundingClientRect().height, bodyOpacity: Number(getComputedStyle(body).opacity),
        overlay: Number(getComputedStyle(element, "::after").opacity),
        underline: getComputedStyle(element.querySelector(".uxms-card__link")).textDecorationLine,
      };
    }));
    const initial = await state();
    assert.ok(initial.every(card => card.bodyOpacity === 0 && card.bottom - card.titleBottom < 40),
      "desktop descriptions are initially hidden and titles align near the bottom");
    assert.ok(await cards.locator(".uxms-card__leading .uxms-icon [stroke-width]").evaluateAll(elements =>
      elements.every(element => getComputedStyle(element).strokeWidth === "1px")),
    "support icons use a lighter stroke");
    await active.hover();
    await depthPage.waitForTimeout(400);
    const hovered = await state();
    assert.ok(hovered[1].bodyOpacity === 1 && hovered[1].bodyHeight > 0 && hovered[1].overlay === 0,
      "hover reveals the description and original glass surface");
    assert.ok(hovered[1].titleBottom < initial[1].titleBottom && hovered[1].underline === "none",
      "the text slides upward without underlining the title");
    assert.ok(hovered[1].y <= initial[1].y - 3 && hovered[0].x <= initial[0].x - 5 && hovered[2].x >= initial[2].x + 5,
      "hover lifts the card and nudges its neighbors");
    await depthPage.mouse.move(0, 0);
    await depthPage.waitForTimeout(400);
    await active.locator(".uxms-card__link").focus();
    await depthPage.waitForTimeout(400);
    assert.equal((await state())[1].bodyOpacity, 1, "keyboard focus also reveals the description");
    await depthPage.emulateMedia({ reducedMotion: "reduce" });
    await depthPage.waitForTimeout(50);
    assert.equal(await active.evaluate(element => getComputedStyle(element).transform), "matrix(1, 0, 0, 1, 0, 0)",
      "reduced motion prevents card movement");
    await depthPage.emulateMedia({ reducedMotion: "no-preference" });
    await depthPage.evaluate(() => { document.activeElement.blur(); document.querySelector(".eden-homepage").dir = "rtl"; });
    await depthPage.waitForTimeout(400);
    const rtlInitial = await state();
    await active.hover();
    await depthPage.waitForTimeout(400);
    const rtlHover = await state();
    assert.ok(rtlHover[0].x >= rtlInitial[0].x + 5 && rtlHover[2].x <= rtlInitial[2].x - 5,
      "neighbor nudges follow the RTL layout");
    await depthPage.close();

    const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const touchPage = await touchContext.newPage();
    await touchPage.goto(home, { waitUntil: "networkidle" });
    assert.ok(await touchPage.locator(".eden-homepage__depth-card .uxms-card__body").evaluateAll(elements =>
      elements.every(element => Number(getComputedStyle(element).opacity) === 1 && element.getBoundingClientRect().height > 0)),
    "descriptions remain visible on touch devices");
    await touchContext.close();
  }

  {
    const storyPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await storyPage.goto(home, { waitUntil: "networkidle" });
    const story = storyPage.locator(".eden-homepage__success");
    const backdrop = story.locator(".eden-homepage__success-backdrop");
    const media = story.locator(".eden-homepage__success-media");
    const storyImage = media.locator("img");
    await storyImage.evaluate(async image => {
      image.src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/></svg>')}`;
      await image.decode();
    });
    const luminance = channels => channels.map(value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const settle = () => storyPage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const moveEdge = (edge, target) => storyPage.evaluate(({ edge, target }) => {
      const bounds = document.querySelector(".eden-homepage__success").getBoundingClientRect();
      scrollBy(0, bounds[edge] - target);
    }, { edge, target });
    const brightness = (image, x, y) => {
      const offset = (y * image.width + x) * 4;
      return image.data[offset] + image.data[offset + 1] + image.data[offset + 2];
    };
    for (const width of [1440, 768, 390, 320]) {
      await storyPage.setViewportSize({ width, height: 900 });
      await moveEdge("top", 400);
      await settle();
      const geometry = await story.evaluate(section => {
        const bounds = section.getBoundingClientRect();
        const frame = section.querySelector(".eden-homepage__success-backdrop").getBoundingClientRect();
        const image = section.querySelector(".eden-homepage__success-media").getBoundingClientRect();
        return { top: bounds.top, bottom: bounds.bottom, frame: frame.toJSON(), image: image.toJSON() };
      });
      assert.ok(Math.abs(geometry.frame.top - geometry.top) < 1 && Math.abs(geometry.frame.bottom - geometry.bottom) < 1 &&
        Math.abs(geometry.frame.left) < 1 && Math.abs(geometry.frame.right - width) < 1,
      `${width}px: the full-bleed image mask matches the story block`);
      assert.ok(geometry.image.top === 0 && geometry.image.left === 0 && geometry.image.width === width && geometry.image.height === 900,
        `${width}px: the image remains fixed to the viewport`);
      const entry = PNG.sync.read(await storyPage.screenshot());
      const top = Math.round(geometry.top);
      assert.ok(brightness(entry, 10, top + 5) > brightness(entry, 10, top - 5) + 60,
        `${width}px: the image starts sharply at the story's top edge`);
      const entryScale = await storyImage.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m11);
      await moveEdge("bottom", 500);
      await settle();
      const exit = PNG.sync.read(await storyPage.screenshot());
      const bottom = Math.round(await story.evaluate(element => element.getBoundingClientRect().bottom));
      assert.ok(brightness(exit, 10, bottom - 5) > brightness(exit, 10, bottom + 5) + 60,
        `${width}px: the image ends sharply at the story's bottom edge`);
      const exitScale = await storyImage.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m11);
      assert.ok(exitScale > entryScale && exitScale <= 1.08, `${width}px: the image zooms subtly while scrolling down`);
      assert.equal((await media.boundingBox()).y, 0, `${width}px: the image remains anchored during zoom`);
      await moveEdge("top", 400);
      await settle();
      const reversedScale = await storyImage.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m11);
      assert.ok(Math.abs(reversedScale - entryScale) < 0.001, `${width}px: scrolling back reverses the zoom`);
      await story.locator("blockquote").evaluate(element => scrollBy(0, element.getBoundingClientRect().top - 300));
      await settle();
      const sample = await story.locator("blockquote").evaluate(element => {
        const rect = element.getBoundingClientRect();
        return { x: Math.floor(rect.left - 4), y: Math.floor(rect.top + 5),
          color: getComputedStyle(element).color.match(/[\d.]+/g).slice(0, 3).map(Number) };
      });
      const image = PNG.sync.read(await storyPage.screenshot());
      const offset = (sample.y * image.width + sample.x) * 4;
      assert.ok((luminance(sample.color) + 0.05) /
        (luminance([...image.data.subarray(offset, offset + 3)]) + 0.05) >= 4.5,
      `${width}px: story text remains legible over a bright image`);
    }
    await storyPage.setViewportSize({ width: 1440, height: 900 });
    await storyPage.evaluate(() => { document.querySelector(".eden-homepage").dir = "rtl"; });
    assert.equal(await story.evaluate(section => section.querySelector(".eden-homepage__success-copy").getBoundingClientRect().right <=
      section.getBoundingClientRect().left + section.getBoundingClientRect().width / 2), true, "success text moves to the start column in RTL");
    assert.match(await backdrop.evaluate(element => getComputedStyle(element, "::after").backgroundImage), /to left/, "overlay mirrors in RTL");
    await storyPage.emulateMedia({ reducedMotion: "reduce" });
    await moveEdge("top", 400);
    await settle();
    assert.equal(await storyImage.evaluate(element => getComputedStyle(element).transform), "none",
      "reduced motion disables the image zoom");
    await storyPage.emulateMedia({ forcedColors: "active" });
    assert.equal(await backdrop.evaluate(element => getComputedStyle(element).display), "none", "forced colors hides the decorative backdrop");
    await storyPage.close();
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(home, { waitUntil: "networkidle" });
  const testimonials = page.locator(".eden-homepage__testimonial");
  const slide = testimonials.locator('[aria-roledescription="slide"][data-active]');
  const previous = testimonials.getByRole("button", { name: "Previous testimonial" });
  const next = testimonials.getByRole("button", { name: "Next testimonial" });
  assert.equal(await testimonials.locator('[aria-live="polite"]').count(), 1);
  assert.equal(await previous.locator("svg").getAttribute("data-icon-glyph"), "arrow-left");
  assert.equal(await next.locator("svg").getAttribute("data-icon-glyph"), "arrow-right");
  assert.equal(await testimonials.getByRole("group").count(), 1, "only the active testimonial is accessible");
  assert.equal(await slide.getAttribute("aria-label"), "1 of 5");
  const testimonialEntering = async () => slide.evaluate(element => {
    const media = element.closest(".eden-homepage__testimonial").querySelector(".eden-homepage__testimonial-media-frame");
    return [...element.children, media].map(part => {
      const animation = part.getAnimations()[0];
      if (!animation) return null;
      animation.pause();
      animation.currentTime = 50;
      const style = getComputedStyle(part);
      return { x: new DOMMatrixReadOnly(style.transform).m41, opacity: Number(style.opacity), duration: animation.effect.getTiming().duration, delay: animation.effect.getTiming().delay };
    });
  });
  const testimonialExiting = async () => testimonials.locator(".eden-homepage__testimonial-slide[data-exiting]").evaluate(element => {
    const visibility = getComputedStyle(element).visibility;
    return {
      visibility,
      hidden: element.getAttribute("aria-hidden"),
      parts: [...element.children].map(part => {
        const animation = part.getAnimations()[0];
        if (!animation) return null;
        animation.pause();
        animation.currentTime = 100;
        const style = getComputedStyle(part);
        return { x: new DOMMatrixReadOnly(style.transform).m41, opacity: Number(style.opacity), duration: animation.effect.getTiming().duration };
      }),
    };
  });
  await next.click();
  const forwardExit = await testimonialExiting();
  assert.equal(forwardExit.visibility, "visible", "outgoing testimonial remains visible during the transition");
  assert.equal(forwardExit.hidden, "true", "outgoing testimonial is hidden from assistive technology");
  assert.ok(forwardExit.parts.every(part => part && part.x < 0 && part.opacity > 0 && part.opacity < 1), "next moves the outgoing text left while fading it out");
  assert.equal(new Set(forwardExit.parts.map(part => part.duration)).size, 3, "outgoing text elements move at different speeds");
  assert.equal(await testimonials.getByRole("group").count(), 1, "only the incoming testimonial is accessible during a transition");
  const forward = await testimonialEntering();
  assert.ok(forward.slice(0, 3).every(part => part.delay >= Math.max(...forwardExit.parts.map(exit => exit.duration))),
    "incoming text waits for outgoing text to clear");
  assert.ok(forward.every(part => part && part.x > 0 && part.opacity < 1), "next testimonial elements fade in from the right");
  assert.ok(forward[0].x > forward[1].x && forward[1].x > forward[2].x && forward[3].x > forward[0].x, "elements travel different, more pronounced distances");
  assert.equal(new Set(forward.map(part => part.duration)).size, 4, "testimonial elements move at different speeds");
  assert.ok(await slide.locator("blockquote").evaluate(element => {
    const animation = element.getAnimations()[0];
    animation.currentTime = 450;
    const opacity = Number(getComputedStyle(element).opacity);
    return opacity > 0 && opacity < 1;
  }), "incoming text fades in after the exit");
  await previous.click();
  const backwardExit = await testimonialExiting();
  assert.ok(backwardExit.parts.every(part => part && part.x > 0 && part.opacity > 0 && part.opacity < 1), "previous moves the outgoing text right while fading it out");
  const backward = await testimonialEntering();
  assert.ok(backward.every(part => part && part.x < 0 && part.opacity < 1), "previous testimonial elements fade in from the left");
  const expectedTestimonialImages = [
    "Gemini_Generated_Image_660a215f0195c35a",
    "Gemini_Generated_Image_4b3ad600f0fc8aa3",
    "Gemini_Generated_Image_7840aed7466187be",
    "Gemini_Generated_Image_ad33cebcf7793500",
    "Gemini_Generated_Image_b31865ef2f376172",
  ];
  const firstTestimonialImage = testimonials.locator(".eden-homepage__testimonial-media img");
  assert.ok((await firstTestimonialImage.getAttribute("src")).includes(expectedTestimonialImages[0]), "the first supplied portrait is displayed");
  const testimonialImages = new Set([await firstTestimonialImage.getAttribute("src")]);
  for (let index = 2; index <= 5; index++) {
    await next.click();
    assert.equal(await slide.getAttribute("aria-label"), `${index} of 5`);
    assert.ok((await slide.locator("blockquote").textContent()).length > 20, "illustrative testimonial has placeholder copy");
    assert.match(await slide.locator(".eden-homepage__testimonial-author").textContent(), /^Illustrative example/);
    assert.equal(await slide.locator(".eden-homepage__testimonial-country").textContent(), "Country not supplied");
    const image = testimonials.locator(".eden-homepage__testimonial-media img");
    await image.evaluate(element => element.decode());
    const source = await image.getAttribute("src");
    assert.ok(source.includes(expectedTestimonialImages[index - 1]), `slide ${index} uses its supplied portrait`);
    testimonialImages.add(source);
    assert.equal(await testimonials.getByText("Illustrative image, not the author").count(), 1);
  }
  assert.equal(testimonialImages.size, 5, "each testimonial has a distinct illustrative image");
  await next.click();
  assert.equal(await slide.getAttribute("aria-label"), "1 of 5", "next wraps to the first testimonial");
  await page.keyboard.press("Shift+Tab");
  assert.equal(await previous.evaluate(button => button === document.activeElement), true);
  assert.notEqual(await previous.evaluate(button => getComputedStyle(button).outlineStyle), "none", "testimonial controls show keyboard focus");
  await page.keyboard.press("Enter");
  assert.equal(await slide.getAttribute("aria-label"), "5 of 5", "previous wraps to the last testimonial by keyboard");
  await next.focus();
  await page.keyboard.press("Space");
  assert.equal(await slide.getAttribute("aria-label"), "1 of 5", "next works by keyboard");
  await page.evaluate(() => { document.querySelector(".eden-homepage").dir = "rtl"; });
  assert.equal(await testimonials.evaluate(section => section.querySelector(".eden-homepage__testimonial-media").getBoundingClientRect().right <
    section.querySelector(".eden-homepage__testimonial-copy").getBoundingClientRect().left), true, "testimonial columns follow RTL direction");
  assert.equal(await testimonials.evaluate(section => section.querySelector('[role="progressbar"]').getBoundingClientRect().right <
    section.querySelector(".eden-homepage__testimonial-controls > span").getBoundingClientRect().left), true, "progress follows the number in RTL");
  await next.click();
  assert.equal(await slide.getAttribute("aria-label"), "2 of 5", "controls remain functional in RTL");
  const rtlForward = await testimonialEntering();
  assert.ok(rtlForward.every(part => part && part.x < 0), "next testimonial elements enter from the left in RTL");
  const rtlExit = await testimonialExiting();
  assert.ok(rtlExit.parts.every(part => part && part.x > 0 && part.opacity > 0 && part.opacity < 1), "outgoing text moves right in RTL");
  assert.ok(await previous.locator("svg").evaluate(icon => new DOMMatrixReadOnly(getComputedStyle(icon).transform).a < 0), "arrows mirror in RTL");
  await page.evaluate(() => { document.querySelector(".eden-homepage").removeAttribute("dir"); });
  await page.emulateMedia({ forcedColors: "active" });
  await page.keyboard.press("Shift+Tab");
  assert.equal(await previous.evaluate(button => button === document.activeElement), true);
  assert.notEqual(await previous.evaluate(button => getComputedStyle(button).outlineStyle), "none", "testimonial keyboard focus remains visible in high contrast");
  await page.keyboard.press("Enter");
  assert.equal(await slide.getAttribute("aria-label"), "1 of 5", "controls work in high contrast");
  await page.emulateMedia({ forcedColors: "none" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await next.click();
  assert.equal(await slide.evaluate(element => element.getAnimations({ subtree: true }).length), 0, "reduced motion disables testimonial transitions");
  assert.equal(await testimonials.locator(".eden-homepage__testimonial-slide[data-exiting]").evaluate(element => getComputedStyle(element).visibility), "hidden", "reduced motion hides outgoing text immediately");
  assert.equal(await testimonials.locator(".eden-homepage__testimonial-media-frame").evaluate(element => element.getAnimations().length), 0, "reduced motion disables the image transition");
  assert.equal(await slide.locator(":scope > :first-child").evaluate(element => getComputedStyle(element).opacity), "1", "reduced motion shows the new testimonial immediately");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  {
    const imagePage = await browser.newPage();
    for (const width of [320, 390, 768, 1440]) {
      await imagePage.setViewportSize({ width, height: 900 });
      await imagePage.goto(home, { waitUntil: "networkidle" });
      for (const direction of ["ltr", "rtl"]) {
        await imagePage.evaluate(value => { document.querySelector(".eden-homepage").dir = value; }, direction);
        for (const action of ["Next testimonial", "Previous testimonial"]) {
          await imagePage.getByRole("button", { name: action }).click();
          const bounds = await imagePage.locator(".eden-homepage__testimonial-media-frame").evaluate(frame => {
            const animation = frame.getAnimations()[0];
            animation.pause();
            animation.currentTime = 20;
            const outer = frame.getBoundingClientRect();
            const inner = frame.querySelector(".eden-homepage__testimonial-media").getBoundingClientRect();
            return {
              frameLeft: outer.left, frameRight: outer.right, imageLeft: inner.left, imageRight: inner.right,
              viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth,
            };
          });
          assert.ok(Math.abs(bounds.frameLeft - bounds.imageLeft) < 1 && Math.abs(bounds.frameRight - bounds.imageRight) < 1,
            `${width}px ${direction} ${action}: image moves with its frame without being clipped`);
          assert.ok(bounds.frameLeft >= -0.5 && bounds.frameRight <= bounds.viewport + 0.5 && bounds.scrollWidth <= bounds.viewport,
            `${width}px ${direction} ${action}: animated image stays within the viewport`);
        }
      }
    }
    await imagePage.close();
  }

  {
    const autoPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await autoPage.clock.install();
    await autoPage.goto(home, { waitUntil: "networkidle" });
    const carousel = autoPage.locator(".eden-homepage__testimonial");
    const active = carousel.locator('[aria-roledescription="slide"][data-active]');
    const progress = carousel.getByRole("progressbar");
    const value = async () => Number(await progress.getAttribute("aria-valuenow"));
    await autoPage.clock.runFor(5000);
    assert.equal(await value(), 0, "rotation does not run offscreen");
    await carousel.scrollIntoViewIfNeeded();
    await autoPage.waitForFunction(() => document.querySelector(".eden-homepage__testimonial-slides")?.getAttribute("aria-live") === "off");
    await autoPage.clock.runFor(5000);
    assert.ok(await value() >= 30 && await value() <= 40, "progress advances while visible");
    await carousel.locator(".eden-homepage__testimonial-copy").hover();
    const hoveredProgress = await value();
    await autoPage.clock.runFor(3000);
    assert.equal(await value(), hoveredProgress, "hovering the text column preserves progress");
    await carousel.locator(".eden-homepage__testimonial-media-frame").hover();
    await autoPage.clock.runFor(1000);
    assert.ok(await value() > hoveredProgress, "hovering the image resumes rotation");
    await autoPage.mouse.move(0, 0);
    await autoPage.clock.runFor(9500);
    assert.equal(await active.getAttribute("aria-label"), "2 of 5", "rotation advances after 15 seconds");
    assert.equal(await carousel.locator(".eden-homepage__testimonial-slide[data-exiting]").count(), 1, "automatic rotation transitions the outgoing testimonial");
    await autoPage.clock.runFor(400);
    assert.equal(await carousel.locator(".eden-homepage__testimonial-slide[data-exiting]").count(), 0, "outgoing slide is cleared after the transition");
    assert.ok(await value() < 10, "progress resets on automatic advance");
    await autoPage.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hiddenProgress = await value();
    await autoPage.clock.runFor(2000);
    assert.equal(await value(), hiddenProgress, "hidden document pauses progress");
    await autoPage.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
      window.scrollTo(0, 0);
    });
    await autoPage.waitForFunction(() => document.querySelector(".eden-homepage__testimonial-slides")?.getAttribute("aria-live") === "polite");
    const offscreenProgress = await value();
    await autoPage.clock.runFor(2000);
    assert.equal(await value(), offscreenProgress, "leaving the viewport pauses progress");
    await carousel.scrollIntoViewIfNeeded();
    await autoPage.waitForFunction(() => document.querySelector(".eden-homepage__testimonial-slides")?.getAttribute("aria-live") === "off");
    const nextAuto = carousel.getByRole("button", { name: "Next testimonial" });
    assert.match(await nextAuto.getAttribute("title"), /stops automatic rotation/);
    await nextAuto.focus();
    assert.equal(await carousel.getByRole("progressbar", { name: "Automatic testimonial rotation stopped" }).count(), 1, "keyboard focus stops rotation");
    await autoPage.keyboard.press("Enter");
    assert.equal(await value(), 0, "manual navigation resets progress");
    await autoPage.clock.runFor(16000);
    assert.equal(await value(), 0, "rotation stays stopped after keyboard navigation");
    await autoPage.reload({ waitUntil: "networkidle" });
    await autoPage.mouse.move(0, 0);
    await carousel.scrollIntoViewIfNeeded();
    await autoPage.waitForFunction(() => document.querySelector(".eden-homepage__testimonial-slides")?.getAttribute("aria-live") === "off");
    await carousel.getByRole("button", { name: "Next testimonial" }).click();
    await autoPage.mouse.move(0, 0);
    await autoPage.clock.runFor(16000);
    assert.equal(await value(), 0, "using an arrow stops rotation after the pointer leaves");
    await autoPage.emulateMedia({ reducedMotion: "reduce" });
    await autoPage.reload({ waitUntil: "networkidle" });
    await carousel.scrollIntoViewIfNeeded();
    assert.equal(await carousel.getByRole("progressbar", { name: "Automatic testimonial rotation stopped" }).count(), 1, "reduced motion starts paused");
    await autoPage.clock.runFor(16000);
    assert.equal(await value(), 0, "reduced motion does not automatically rotate");
    await autoPage.close();
  }

  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    const lineCounts = await page.locator(".eden-homepage__audience-subtitle").evaluateAll(elements => elements.map(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    }));
    assert.deepEqual(lineCounts, [3, 3], `both expanded subtitles wrap naturally to three lines at ${width}px`);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(home, { waitUntil: "networkidle" });
  const footer = page.locator(".eden-homepage__footer");
  const logo = footer.getByRole("link", { name: "EdenMountain home" });
  assert.equal(await logo.getAttribute("href"), "#top");
  assert.equal(await logo.locator("img").evaluate(image => image.complete && image.naturalWidth > 0), true);
  assert.equal(await logo.locator("img").evaluate(image => image.src), await page.locator(".eden-home-nav__logo").evaluate(image => image.src), "footer uses the same EdenMountain logo as the header");
  const footerLinks = footer.locator("nav .uxms-link");
  assert.equal(await footerLinks.count(), 13);
  assert.equal(await footerLinks.evaluateAll(links => links.every(link => link.classList.contains("uxms-link--expand") && link.dataset.underline === "none")), true);
  const footerHeadings = await footer.locator("nav strong").evaluateAll(headings => headings.map(heading => ({
    text: heading.textContent, transform: getComputedStyle(heading).textTransform, color: getComputedStyle(heading).color,
  })));
  assert.deepEqual(footerHeadings.map(heading => heading.text), ["Platform", "Company", "Legal"]);
  const footerLinkColor = await footerLinks.first().evaluate(link => getComputedStyle(link).color);
  const accentColor = await footer.evaluate(element => {
    const sample = document.createElement("span");
    sample.style.color = "var(--eden-accent)";
    element.append(sample);
    const color = getComputedStyle(sample).color;
    sample.remove();
    return color;
  });
  assert.ok(footerHeadings.every(heading => heading.transform === "uppercase" && heading.color !== footerLinkColor), "footer categories use uppercase secondary text");
  const firstFooterLink = footerLinks.first();
  const line = () => firstFooterLink.locator(".uxms-link__label").evaluate(label => {
    const style = getComputedStyle(label, "::after");
    return {
      scale: new DOMMatrixReadOnly(style.transform).a,
      decoration: getComputedStyle(label).textDecorationLine,
      transition: style.transitionDuration,
      display: style.display,
    };
  });
  await page.mouse.move(0, 0);
  await firstFooterLink.scrollIntoViewIfNeeded();
  assert.deepEqual((await line()).scale, 0, "footer links have no line at rest");
  assert.equal((await line()).decoration, "none");
  await firstFooterLink.hover();
  await page.waitForTimeout(250);
  assert.equal((await line()).scale, 1, "line expands on hover");
  assert.equal(await firstFooterLink.evaluate(link => getComputedStyle(link).color), accentColor, "hovered footer link turns brand green");
  assert.equal(await footerLinks.nth(1).evaluate(link => getComputedStyle(link).color), footerLinkColor, "other footer links retain their default color");
  await page.mouse.move(0, 0);
  await logo.focus();
  await page.keyboard.press("Tab");
  assert.equal(await firstFooterLink.evaluate(link => link.matches(":focus-visible")), true);
  await page.waitForTimeout(250);
  assert.equal((await line()).scale, 1, "line expands for keyboard focus");
  assert.equal(await firstFooterLink.evaluate(link => getComputedStyle(link).color), accentColor, "focused footer link turns brand green");
  await footer.evaluate(element => element.setAttribute("data-uxms-motion", "reduce"));
  assert.equal((await line()).transition, "0s", "design-system reduced motion disables line animation");
  await footer.evaluate(element => element.removeAttribute("data-uxms-motion"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal((await line()).transition, "0s", "reduced motion disables line animation");
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal((await line()).display, "none");
  assert.equal((await line()).decoration, "underline", "forced colors uses a visible focus underline");
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "none" });
  await firstFooterLink.evaluate(link => link.blur());
  const scrollMetrics = async fraction => {
    await page.locator(".eden-homepage__metrics").evaluate((element, position) => {
      scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * position);
    }, fraction);
    await page.waitForTimeout(100);
    return page.locator(".eden-homepage__metrics").evaluate(element =>
      new DOMMatrixReadOnly(getComputedStyle(element).transform).m42
    );
  };
  const metricsEntering = await scrollMetrics(0.95);
  const metricsVisible = await scrollMetrics(0.45);
  assert.ok(metricsEntering > metricsVisible + 1 && metricsEntering <= 12, "metrics rise subtly as they enter the viewport");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await scrollMetrics(0.95), 0, "reduced motion keeps metrics static");
  await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
  assert.equal(await scrollMetrics(0.95), 0, "forced colors keeps metrics static");
  await page.emulateMedia({ forcedColors: "none" });
  const scrollIntroduction = async fraction => {
    await page.locator("#what-is-enor").evaluate((section, position) => {
      scrollTo(0, section.getBoundingClientRect().top + scrollY - innerHeight * position);
    }, fraction);
    await page.waitForTimeout(100);
    return page.locator("#what-is-enor").evaluate(section => {
      const elements = [section.querySelector(".eden-homepage__enor-heading"), ...section.querySelectorAll(".eden-homepage__prose p")];
      return elements.map(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42);
    });
  };
  const entering = await scrollIntroduction(0.7);
  const passing = await scrollIntroduction(0.2);
  assert.ok(passing[0] < entering[0] - 1, "heading drifts upward as the section is scrolled");
  const movement = passing.map((position, index) => position - entering[index]);
  assert.ok(movement[1] > 1 && movement[2] > movement[1] && movement[3] > movement[2], "paragraphs move at progressively different rates");
  assert.equal(await page.locator(".eden-homepage__prose").evaluate(element => {
    const paragraphs = [...element.children].map(child => child.getBoundingClientRect());
    return paragraphs.every((paragraph, index) => index === 0 || paragraph.top > paragraphs[index - 1].bottom);
  }), true, "parallax does not overlap paragraphs");
  await page.locator("#what-is-enor").screenshot({ path: "/tmp/eden-enor-section-desktop.png" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual(await scrollIntroduction(0.4), [0, 0, 0, 0], "reduced motion keeps all text blocks static");
  const introductionOffset = await page.locator("#what-is-enor").evaluate(section =>
    section.querySelector(".eden-homepage__prose").getBoundingClientRect().top -
    section.querySelector("h2").getBoundingClientRect().top
  );
  assert.ok(introductionOffset >= 96 && introductionOffset <= 128, "desktop explanation starts further below the title");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const audienceMotion = async (id, fraction) => {
    await page.locator(`#${id}`).evaluate((section, position) => {
      scrollTo(0, section.getBoundingClientRect().top + scrollY - innerHeight * position);
    }, fraction);
    await page.waitForTimeout(100);
    return page.locator(`#${id}`).evaluate(section => [".eden-homepage__audience-copy", ".eden-homepage__audience-media"].map(selector =>
      new DOMMatrixReadOnly(getComputedStyle(section.querySelector(selector)).transform).m42
    ));
  };
  for (const id of ["for-sellers", "for-buyers"]) {
    const start = await audienceMotion(id, 0.8);
    const end = await audienceMotion(id, 0.2);
    assert.ok(end[0] < start[0] - 0.5 && end[1] > start[1] + 0.5, `${id} text and media move in opposite directions`);
    assert.ok([...start, ...end].every(value => Math.abs(value) <= 16), `${id} parallax remains subtle`);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const id of ["for-sellers", "for-buyers"]) {
    assert.deepEqual(await audienceMotion(id, 0.4), [0, 0], `${id} respects reduced motion`);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.emulateMedia({ forcedColors: "active" });
  for (const id of ["for-sellers", "for-buyers"]) {
    assert.deepEqual(await audienceMotion(id, 0.4), [0, 0], `${id} remains static in forced colors`);
  }
  await page.emulateMedia({ forcedColors: "none" });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(home, { waitUntil: "networkidle" });
  const mobileEntering = await scrollIntroduction(0.7);
  const mobilePassing = await scrollIntroduction(0.2);
  assert.ok(mobilePassing[0] < mobileEntering[0] - 1, "mobile retains a subtle parallax feel");
  assert.ok(mobilePassing.every(position => Math.abs(position) <= 16), "mobile text movement is limited to 16px");
  assert.equal(await page.locator("#what-is-enor .eden-homepage__prose").evaluate(element => getComputedStyle(element).marginBlockStart), "0px", "mobile explanation retains its existing stacked spacing");
  for (const id of ["for-sellers", "for-buyers"]) {
    const start = await audienceMotion(id, 0.8);
    const end = await audienceMotion(id, 0.2);
    assert.ok(end[0] < start[0] - 0.5 && end[1] > start[1] + 0.5, `${id} parallax works on mobile`);
    assert.ok([...start, ...end].every(value => Math.abs(value) <= 8), `${id} mobile parallax is restrained`);
    assert.equal(await page.locator(`#${id}`).evaluate(section => section.querySelector(".eden-homepage__audience-copy").getBoundingClientRect().bottom < section.querySelector(".eden-homepage__audience-media").getBoundingClientRect().top), true, "mobile text and image do not overlap");
  }
  await page.locator("#what-is-enor").screenshot({ path: "/tmp/eden-enor-section-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(home, { waitUntil: "networkidle" });
  const lights = () => page.locator(".eden-homepage").evaluate(element => ["::before", "::after"].map(pseudo => ({
    background: getComputedStyle(element, pseudo).backgroundImage,
    y: new DOMMatrixReadOnly(getComputedStyle(element, pseudo).transform).m42,
  })));
  const lightSizes = (await lights()).flatMap(light => [...light.background.matchAll(/radial-gradient\(([\d.]+)px ([\d.]+)px/g)]
    .map(match => [Number(match[1]), Number(match[2])]));
  const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  assert.deepEqual(lightSizes, [[32, 23], [30, 28], [34, 25], [28, 26], [26, 22], [29, 24], [31, 27], [27, 20]]
    .map(size => size.map(value => value * 3 * rem)), "background lights are three times their original dimensions");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.4));
  await page.waitForTimeout(100);
  const litBackground = PNG.sync.read(await page.screenshot());
  const hideLights = await page.addStyleTag({ content: ".eden-homepage::before, .eden-homepage::after { visibility: hidden !important; }" });
  const unlitBackground = PNG.sync.read(await page.screenshot());
  await hideLights.evaluate(element => element.remove());
  const lightPixel = (450 * litBackground.width + 5) * 4;
  assert.ok(litBackground.data[lightPixel] - unlitBackground.data[lightPixel] >= 16, "background light visibly brightens the page");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  if (await page.evaluate(() => CSS.supports("animation-timeline: scroll()"))) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(100);
    const top = await lights();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
    const bottom = await lights();
    assert.ok(bottom[0].y < top[0].y && bottom[1].y < bottom[0].y, "background lights move upward at different speeds");
    assert.ok(await page.locator(".eden-homepage").evaluate(element => ["::before", "::after"].every(pseudo => {
      const style = getComputedStyle(element, pseudo);
      return new DOMMatrixReadOnly(style.transform).m42 - parseFloat(style.bottom) >= -1;
    })), "animated background layers cover the page bottom");
    assert.ok(await page.locator(".eden-homepage").evaluate(element => Math.abs(element.getBoundingClientRect().bottom - innerHeight) <= 1), "background layers do not extend the page scroll area");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.ok((await lights()).every(light => light.y === 0), "reduced motion keeps background lights static");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  {
    const glowPage = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    await glowPage.goto(home, { waitUntil: "networkidle" });
    await glowPage.locator("#what-is-enor").scrollIntoViewIfNeeded();
    const light = glowPage.locator(".eden-homepage__cursor-light");
    const glow = light.locator(".eden-homepage__cursor-glow");
    assert.equal(await light.getAttribute("aria-hidden"), "true");
    assert.equal(await light.evaluate(element => getComputedStyle(element).pointerEvents), "none");
    const before = PNG.sync.read(await glowPage.screenshot());
    await glowPage.mouse.move(20, 400);
    await glowPage.waitForTimeout(600);
    const after = PNG.sync.read(await glowPage.screenshot());
    const pixel = (400 * before.width + 20) * 4;
    assert.ok(after.data[pixel] + after.data[pixel + 1] + after.data[pixel + 2] >
      before.data[pixel] + before.data[pixel + 1] + before.data[pixel + 2], "cursor glow visibly lights the background");
    const center = () => glow.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    });
    assert.ok(Math.abs((await center()).x - 20) < 1, "glow starts at the pointer");
    await glowPage.mouse.move(1000, 400);
    await glowPage.waitForTimeout(120);
    const following = await center();
    assert.ok(following.x > 20 && following.x < 800, "glow follows the pointer with a visible lag");
    await glowPage.waitForTimeout(1300);
    assert.ok((await center()).x > 900, "glow eases towards the pointer");
    assert.equal(await glowPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "cursor glow does not cause overflow");
    await glowPage.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await light.evaluate(element => getComputedStyle(element).display), "none", "reduced motion hides cursor glow");
    await glowPage.waitForFunction(() => !document.querySelector(".eden-homepage__cursor-glow").hasAttribute("data-visible"));
    assert.equal(await glow.getAttribute("data-visible"), null, "reduced motion stops pointer tracking");
    await glowPage.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
    assert.equal(await light.evaluate(element => getComputedStyle(element).display), "none", "forced colors hides cursor glow");
    await glowPage.emulateMedia({ forcedColors: "none" });
    await glowPage.mouse.move(800, 400);
    await glowPage.waitForFunction(() => document.querySelector(".eden-homepage__cursor-glow").hasAttribute("data-visible"));
    assert.notEqual(await glow.getAttribute("data-visible"), null, "glow returns after preferences are restored");
    await glowPage.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await glow.getAttribute("data-visible"), null, "hidden document stops cursor glow");
    await glowPage.close();
    const touchContext = await browser.newContext({ hasTouch: true, isMobile: true });
    const touchPage = await touchContext.newPage();
    await touchPage.goto(home, { waitUntil: "networkidle" });
    assert.equal(await touchPage.locator(".eden-homepage__cursor-light").evaluate(element => getComputedStyle(element).display), "none", "touch devices hide cursor glow");
    await touchContext.close();
  }
  const hoverCards = page.locator(".eden-homepage__listing");
  await hoverCards.nth(1).scrollIntoViewIfNeeded();
  await hoverCards.nth(1).evaluate(card => scrollBy(0, card.getBoundingClientRect().top - 200));
  await page.mouse.move(0, 0);
  const cardState = () => hoverCards.evaluateAll(cards => cards.slice(0, 3).map(card => {
    const rect = card.getBoundingClientRect();
    const style = getComputedStyle(card);
    return { x: rect.x, y: rect.y, border: style.borderColor, glow: getComputedStyle(card.previousElementSibling).opacity };
  }));
  const resting = await cardState();
  await hoverCards.nth(1).hover();
  await page.waitForTimeout(350);
  const hovered = await cardState();
  assert.ok(hovered[1].y < resting[1].y - 3, "hovered card lifts subtly");
  assert.ok(hovered[0].x < resting[0].x - 5 && hovered[2].x > resting[2].x + 5, "adjacent cards ease away");
  assert.equal(hovered[1].border, resting[1].border, "hover does not change the subtle border");
  assert.ok(Number(hovered[1].glow) > Number(resting[1].glow), "hover reveals the image-based ambient light");
  assert.equal(await hoverCards.nth(1).locator(".uxms-card__link").evaluate(link => getComputedStyle(link).textDecorationLine), "none", "hover does not underline the title");
  const originalGlow = await hoverCards.nth(1).evaluate(card => card.previousElementSibling.innerHTML);
  const glowColor = async color => {
    await hoverCards.nth(1).evaluate((card, fill) => {
      const glow = card.previousElementSibling;
      const image = document.createElement("img");
      image.className = "uxms-media__image";
      image.alt = "";
      image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="${fill}"/></svg>`)}`;
      glow.replaceChildren(image);
    }, color);
    await hoverCards.nth(1).evaluate(card => card.previousElementSibling.querySelector("img").decode());
    const bounds = await hoverCards.nth(1).boundingBox();
    const screenshot = PNG.sync.read(await page.screenshot());
    const offset = (Math.floor(bounds.y - 8) * screenshot.width + Math.floor(bounds.x + bounds.width / 2)) * 4;
    return [...screenshot.data.subarray(offset, offset + 3)];
  };
  const redGlow = await glowColor("red");
  const blueGlow = await glowColor("blue");
  assert.ok(redGlow[0] > blueGlow[0] + 5 && blueGlow[2] > redGlow[2] + 5, "ambient light reflects the image colors");
  await hoverCards.nth(1).evaluate((card, content) => { card.previousElementSibling.innerHTML = content; }, originalGlow);
  const imageContrast = await hoverCards.nth(1).evaluate(async card => {
    const media = card.querySelector(".uxms-card__media");
    const original = media.innerHTML;
    const image = document.createElement("img");
    image.className = "uxms-media__image";
    image.alt = "";
    image.src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/></svg>')}`;
    media.querySelector(".uxms-media__image").replaceWith(image);
    await image.decode();
    const title = card.querySelector(".uxms-card__title");
    return { original, titleY: title.getBoundingClientRect().top + 2, right: card.getBoundingClientRect().right - 8,
      color: getComputedStyle(title).color.match(/[\d.]+/g).slice(0, 3).map(Number) };
  });
  const brightImage = PNG.sync.read(await page.screenshot());
  const pixel = (Math.floor(imageContrast.titleY) * brightImage.width + Math.floor(imageContrast.right)) * 4;
  const luminance = channels => channels.map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (luminance(imageContrast.color) + 0.05) / (luminance([...brightImage.data.subarray(pixel, pixel + 3)]) + 0.05);
  assert.ok(contrast >= 4.5, "card title stays legible against a bright image");
  await hoverCards.nth(1).evaluate((card, content) => { card.querySelector(".uxms-card__media").innerHTML = content; }, imageContrast.original);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(350);
  const returned = await cardState();
  assert.ok(returned.every((card, index) => Math.abs(card.x - resting[index].x) < 1 && Math.abs(card.y - resting[index].y) < 1), "cards ease back after hover");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await hoverCards.nth(1).hover();
  const reduced = await cardState();
  assert.ok(reduced.every((card, index) => Math.abs(card.x - resting[index].x) < 1 && Math.abs(card.y - resting[index].y) < 1), "reduced motion keeps cards stationary");
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(".eden-homepage", { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
    return results.violations.map(violation => ({ id: violation.id, nodes: violation.nodes.map(node => node.target) }));
  });
  assert.deepEqual(violations, [], "homepage passes scoped accessibility checks");
  for (const direction of ["ltr", "rtl"]) {
    await page.evaluate(dir => {
      document.activeElement.blur();
      document.querySelector(".eden-homepage").dir = dir;
      document.querySelector(".eden-homepage__listings").scrollLeft = 0;
    }, direction);
    assert.equal(await page.locator(".eden-homepage__depth-card .uxms-card__link svg").first().evaluate(icon =>
      new DOMMatrixReadOnly(getComputedStyle(icon).transform).m11), direction === "rtl" ? -1 : 1,
    `${direction}: quick-link arrows follow the reading direction`);
    assert.ok(await page.locator(".eden-homepage__benefits .uxms-list-item").evaluateAll(items => items.every(item => {
      const icon = item.querySelector(".uxms-list-item__icon").getBoundingClientRect();
      const label = item.querySelector(".uxms-list-item__label").getBoundingClientRect();
      return getComputedStyle(item).direction === "rtl" ? icon.left > label.right : icon.right < label.left;
    })), `${direction}: benefit icons remain on the leading side without overlapping text`);
    const row = page.locator(".eden-homepage__listings");
    assert.equal(await row.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const title = document.querySelector("#eden-featured-title").getBoundingClientRect();
      const first = element.querySelector(".eden-homepage__listing").getBoundingClientRect();
      return Math.abs(bounds.left) < 1 && Math.abs(bounds.right - innerWidth) < 1 &&
        Math.abs((getComputedStyle(element).direction === "rtl" ? first.right - title.right : first.left - title.left)) < 1;
    }), true, `${direction}: row reaches viewport edges with the first card aligned to the heading`);
    await row.locator(".eden-homepage__listing .uxms-card__link").nth(1).focus();
    await page.waitForTimeout(350);
    const shifts = await row.locator(".eden-homepage__listing-item").evaluateAll(cards => cards.slice(0, 3).map(card => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform);
      return [matrix.m41, matrix.m42];
    }));
    const sign = direction === "rtl" ? -1 : 1;
    assert.ok(shifts[0][0] * sign < -5 && shifts[2][0] * sign > 5 && shifts[1][1] < -3, `${direction}: focused card lifts and neighbors ease outward`);
    const lastListing = row.locator(".eden-homepage__listing .uxms-card__link").last();
    const browseAll = row.getByRole("link", { name: "Browse all ENORs" });
    await lastListing.focus();
    await page.keyboard.press("Tab");
    assert.equal(await browseAll.evaluate(element => element === document.activeElement), true, `${direction}: browse link follows listings by keyboard`);
    assert.equal(await browseAll.evaluate(element => {
      const link = element.getBoundingClientRect();
      const row = element.parentElement.getBoundingClientRect();
      return link.left >= row.left - 1 && link.right <= row.right + 1;
    }), true, `${direction}: keyboard focus scrolls browse link into view`);
  }
  await page.evaluate(() => { document.querySelector(".eden-homepage").removeAttribute("dir"); });
  const listingCard = page.locator(".eden-homepage__listing").first();
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal(await page.locator(".eden-homepage").evaluate(element => getComputedStyle(element, "::before").display), "none", "high contrast hides decorative background lights");
  assert.equal(await listingCard.locator(".uxms-card__content").evaluate(element => getComputedStyle(element).backgroundColor), "rgb(255, 255, 255)", "high contrast uses a solid content surface");
  await listingCard.hover();
  assert.equal(await listingCard.evaluate(element => getComputedStyle(element.previousElementSibling).display), "none", "high contrast disables ambient glow");
  await page.mouse.move(0, 0);
  await page.emulateMedia({ forcedColors: "none" });
  const heroRegister = page.locator(".eden-digital-landscape__register");
  await heroRegister.click();
  await page.getByRole("dialog", { name: "Register" }).waitFor();
  await page.keyboard.press("Escape");
  await page.waitForURL(url => url.hash === "");
  assert.ok((await page.locator(".eden-digital-landscape__link").getAttribute("href")).includes("how-it-works"), "hero links to the how-it-works preview");
  for (const id of ["for-sellers", "for-buyers"]) {
    const registerButton = page.locator(`#${id}`).getByRole("button", { name: "Register", exact: true });
    await registerButton.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Register" });
    await dialog.waitFor();
    assert.equal(await dialog.getByText("This service is not connected in the prototype.").isVisible(), true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.querySelector(".uxms-dialog__title")?.textContent === "");
    assert.equal(await registerButton.evaluate(element => element === document.activeElement), true, "closing registration restores focus to its audience button");
  }
  await page.locator(".eden-home-nav").getByRole("link", { name: "ENORs", exact: true }).click();
  assert.equal(new URL(page.url()).hash, "#enors");
  assert.ok(await page.evaluate(() => scrollY > 0));
  const nora = page.getByRole("button", { name: "Ask Nora" });
  await nora.click();
  await page.getByRole("dialog", { name: "Ask Nora" }).waitFor();
  assert.equal(await page.getByText("This service is not connected in the prototype.").isVisible(), true);
  await page.keyboard.press("Escape");
  assert.equal(await nora.evaluate(element => element === document.activeElement), true);
  await page.evaluate(() => scrollTo(0, 0));
  const register = page.locator(".eden-home-nav").getByRole("link", { name: "Register", exact: true });
  await register.click();
  await page.getByRole("dialog", { name: "Register" }).waitFor();
  await page.keyboard.press("Escape");
  await page.waitForURL(url => url.hash === "");
  assert.equal(new URL(page.url()).hash, "");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.locator(".eden-homepage__listing").first().evaluate(element => getComputedStyle(element).transitionDuration), "0s");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  for (const [label, dialogTitle] of [["FAQ", "FAQs"], ["Support", "Support"], ["Contact Us", "Contact EdenMountain"]]) {
    const quickLink = page.locator("#platform-depth").getByRole("link", { name: label, exact: true });
    await quickLink.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: dialogTitle });
    await dialog.waitFor();
    assert.equal(await dialog.getByText("This service is not connected in the prototype.").isVisible(), true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.querySelector(".uxms-dialog__title")?.textContent === "");
    assert.equal(await quickLink.evaluate(element => element === document.activeElement), true, "closing a quick-link notice restores focus");
  }
  await page.locator(".eden-homepage__depth-card").nth(2).click({ position: { x: 20, y: 20 } });
  const supportDialog = page.getByRole("dialog", { name: "Support" });
  await supportDialog.waitFor();
  await page.keyboard.press("Escape");
  await supportDialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelector(".uxms-dialog__title")?.textContent === "");
  const howItWorksCard = page.locator("#platform-depth").getByRole("link", { name: "How it works", exact: true });
  assert.equal(await howItWorksCard.getAttribute("target"), "_top");
  await howItWorksCard.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/path=.*how-it-works/);
  await page.goto(home, { waitUntil: "networkidle" });

  const listingLink = page.locator(".eden-homepage__listing .uxms-card__link").first();
  assert.equal(await listingLink.getAttribute("target"), "_top", "Card preserves native top-level preview navigation");
  await listingLink.click();
  await page.waitForURL(/path=.*browse-eno-rs/);
  await page.goto(home, { waitUntil: "networkidle" });
  for (const selector of [".eden-homepage__section-head", ".eden-homepage__listings"]) {
    await page.locator(selector).getByRole("link", { name: "Browse all ENORs", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(/path=.*browse-eno-rs/);
    await page.goto(home, { waitUntil: "networkidle" });
  }
  await page.getByRole("link", { name: "Browse Tech ENORs", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/path=.*browse-eno-rs/);
  await page.goto(home, { waitUntil: "networkidle" });
  await page.locator(".eden-homepage__footer").getByRole("link", { name: "How it works", exact: true }).click();
  await page.waitForURL(/path=.*how-it-works/);

  await page.goto(`${origin}/iframe.html?id=studio-2-primitives-card--playground&viewMode=story`, { waitUntil: "networkidle" });
  const card = page.locator(".uxms-card").first();
  await card.waitFor();
  const surface = () => card.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.color, style.borderRadius, style.borderTopWidth];
  });
  const original = await surface();
  await card.evaluate(element => element.parentElement.classList.add("eden-editorial"));
  const editorial = await surface();
  assert.notDeepEqual(editorial, original, "the shared Card gains the editorial treatment only when opted in");
  await card.evaluate(element => element.parentElement.classList.remove("eden-editorial"));
  assert.deepEqual(await surface(), original, "default component appearance is preserved");
  assert.deepEqual(errors, []);
  console.log("Eden Mountain editorial homepage verified.");
} finally {
  await browser.close();
  await server?.close();
}
