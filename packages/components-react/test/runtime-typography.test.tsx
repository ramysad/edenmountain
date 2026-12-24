// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { StudioProvider, typographyStyle } from "../src/index.js";
import { createDefaultStudioContext } from "@uxms/configuration-compiler";

afterEach(cleanup);
it("rounds generated style sizes to the nearest pixel", () => {
  const settings = { fontExpressive: "auto", fontInformative: "auto", typeScale: 1.25, baselineFont: 16 };
  const styles = typographyStyle(settings, "corporate", createDefaultStudioContext());
  expect(styles["--font-size-small"]).toBe("13px");
  expect(styles["--font-size-tiny"]).toBe("10px");
  expect(styles["--font-size-h4"]).toBe("31px");
  expect(styles["--uxms-semantic-font-size-2xl"]).toBe("31px");
  expect(styles["--uxms-type-step-3"]).toBe("31px");
});
it("keeps strong sizes bound to regular sizes and weight overrides independent", () => {
  const styles = typographyStyle({
    fontExpressive: "auto", fontInformative: "auto", typeScale: 1.25, baselineFont: 18,
    weights: { "body-strong": 700, body: 400 },
  }, "corporate", createDefaultStudioContext());
  expect(styles["--font-size-body-strong"]).toBe("var(--font-size-p)");
  expect(styles["--font-size-small-strong"]).toBe("var(--font-size-small)");
  expect(styles["--font-size-tiny-strong"]).toBe("var(--font-size-tiny)");
  expect(styles["--uxms-typography-weight-body-strong"]).toBe("700");
  expect(styles["--uxms-typography-weight-body"]).toBe("400");
});
const root = (container: HTMLElement) => container.querySelector<HTMLElement>(".uxms-root")!;

it("leaves the compiled typography scale in charge when nobody passes typography", () => {
  const { container } = render(<StudioProvider theme="corporate"><p>text</p></StudioProvider>);
  expect(root(container).getAttribute("style")).toBeNull();
});

it("writes typography variables for an explicit setting and lets nested providers inherit it", () => {
  const { container } = render(
    <StudioProvider theme="corporate" typography={{ fontExpressive: "auto", fontInformative: "auto", typeScale: 1.5, baselineFont: 20 }}>
      <StudioProvider theme="corporate"><p>nested</p></StudioProvider>
    </StudioProvider>,
  );
  const [outer, inner] = [...container.querySelectorAll<HTMLElement>(".uxms-root")];
  expect(outer!.style.getPropertyValue("--font-size-base")).toBe("20px");
  expect(outer!.style.getPropertyValue("--uxms-typography-ratio")).toBe("1.5");
  expect(inner!.style.getPropertyValue("--font-size-base")).toBe("20px");
});
