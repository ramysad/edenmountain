import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.STORYBOOK_URL ?? "http://127.0.0.1:6006";
const browser = await chromium.launch();
let checks = 0;
try {
  for (const width of [320, 375, 390, 768, 1280]) {
    for (const [mode, dir] of [["light", "ltr"], ["light", "rtl"], ["dark", "ltr"], ["dark", "rtl"]]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      for (const kind of ["card", "feature", "news", "package", "product", "user"]) {
        const id = kind === "card" ? "studio-2-primitives-card--playground"
          : `studio-3-composites-display-card-${kind}-card--playground`;
        await page.goto(`${origin}/iframe.html?id=${id}&viewMode=story&args=showChips:!true&globals=uxmsDir:${dir};uxmsMode:${mode}`);
        await page.waitForSelector(".uxms-card__content");
        await page.evaluate(() => document.fonts.ready);
        const result = await page.evaluate(() => {
          const root = document.querySelector(".uxms-card");
          const content = root.querySelector(".uxms-card__content");
          const style = getComputedStyle(content);
          const padding = Math.min(...["Top", "Right", "Bottom", "Left"].map(side => parseFloat(style[`padding${side}`])));
          const details = root.querySelector(".uxms-package-card__details, .uxms-product-card__details");
          const children = [...(details?.children ?? [])].filter(e => e.getBoundingClientRect().height > 0);
          const gaps = children.slice(1).map((child, i) => child.getBoundingClientRect().top - children[i].getBoundingClientRect().bottom);
          const footer = root.querySelector(".uxms-product-card__footer");
          if (footer?.previousElementSibling && footer.children.length) {
            const firstContentTop = Math.min(...[...footer.children].map(child => child.getBoundingClientRect().top));
            gaps.push(firstContentTop - footer.previousElementSibling.getBoundingClientRect().bottom);
          }
          const lockup = root.querySelector(".uxms-news-card__author-lockup");
          const author = lockup?.querySelector(".uxms-news-card__author");
          const publication = lockup?.querySelector(".uxms-news-card__publication");
          return {
            padding,
            gaps,
            overflow: document.documentElement.scrollWidth > innerWidth,
            direction: getComputedStyle(root).direction,
            avatar: Boolean(root.querySelector(".uxms-avatar")),
            lockupGap: author && publication ? publication.getBoundingClientRect().top - author.getBoundingClientRect().bottom : null,
          };
        });
        const label = `${kind} ${width}px ${mode} ${dir}`;
        assert.equal(result.overflow, false, `${label}: overflow`);
        assert.equal(result.direction, dir, `${label}: direction`);
        assert.equal(result.padding, kind === "product" ? 32 : 24, `${label}: default inset`);
        for (const gap of result.gaps) assert.ok(gap <= result.padding + 0.5, `${label}: ${gap}px gap > padding`);
        if (kind === "news") {
          assert.equal(result.avatar, true, `${label}: default avatar`);
          assert.equal(result.lockupGap, 4, `${label}: author lockup gap`);
        }
        checks++;
      }
      await page.close();
    }
  }
  const page = await browser.newPage({ viewport: { width: 320, height: 1000 } });
  for (const [density, gap] of [["compact", 12], ["default", 16], ["relaxed", 24]]) {
    await page.goto(`${origin}/iframe.html?id=studio-3-composites-display-card-package-card--playground&viewMode=story&args=packageDensity:${density}`);
    await page.waitForSelector(`.uxms-package-card[data-density="${density}"]`);
    const result = await page.evaluate(() => {
      const root = document.querySelector(".uxms-package-card");
      const content = getComputedStyle(root.querySelector(".uxms-card__content"));
      return {
        outer: parseFloat(content.rowGap),
        inner: parseFloat(getComputedStyle(root.querySelector(".uxms-package-card__details")).rowGap),
        padding: parseFloat(content.paddingTop),
        dividerMargin: getComputedStyle(root.querySelector(".uxms-package-card__divider")).marginTop,
      };
    });
    assert.equal(result.outer, gap);
    assert.equal(result.inner, gap);
    assert.ok(gap <= result.padding);
    assert.equal(result.dividerMargin, "0px");
    checks++;
  }
  await page.close();
  console.log(`${checks} card spacing and responsive checks passed.`);
} finally {
  await browser.close();
}
