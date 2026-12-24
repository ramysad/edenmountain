// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Button, ButtonGroup } from "@uxms/components-react";
import { createEmptyConfiguration, type StudioConfiguration } from "@uxms/validation-engine";
import { EDIT_MODE_GLOBAL, EVENTS, GLOBALS, PARAM_KEY } from "../src/constants.js";
import { InspectionPreview } from "../src/inspection-preview.js";

const bus = vi.hoisted(() => {
  const handlers = new Map<string, Array<(payload: unknown) => void>>();
  return {
    channel: {
      on: (event: string, handler: (payload: unknown) => void) => { handlers.set(event, [...(handlers.get(event) ?? []), handler]); },
      off: (event: string, handler: (payload: unknown) => void) => { handlers.set(event, (handlers.get(event) ?? []).filter(candidate => candidate !== handler)); },
      emit: vi.fn(),
    },
    send: (event: string, payload: unknown) => (handlers.get(event) ?? []).forEach(handler => handler(payload)),
  };
});
vi.mock("storybook/preview-api", () => ({ addons: { getChannel: () => bus.channel } }));

const { withStudio, statePreviewArgs } = await import("../src/preview.js");
const { registerStatePreviewMetadata } = await import("../src/state-preview.js");
afterEach(cleanup);

const config = (previewTypography?: StudioConfiguration["previewTypography"]): StudioConfiguration => ({ ...createEmptyConfiguration("demo", "Demo"), ...(previewTypography ? { previewTypography } : {}) });
const frame = (systemId: string, globals: Record<string, unknown>) => withStudio(() => <p>story</p>, { globals: { [GLOBALS.theme]: "corporate", ...globals }, args: {}, parameters: { [PARAM_KEY]: { system: systemId } } });
const root = (container: HTMLElement) => container.querySelector<HTMLElement>(".uxms-root")!;

it("allows normal activation until Edit is enabled and clears highlights when it is disabled", async () => {
  const onClick = vi.fn();
  const Story = () => <ButtonGroup label="Nested actions"><Button label="Nested action" onClick={onClick} /></ButtonGroup>;
  const decorate = (editing = false) => withStudio(Story, {
    id: "nested-edit-tool--playground", viewMode: "story", args: {},
    globals: { [EDIT_MODE_GLOBAL]: editing }, parameters: {},
  });
  const { rerender } = render(decorate());
  const button = screen.getByRole("button", { name: "Nested action", exact: true });
  await waitFor(() => expect(button.hasAttribute("data-uxms-element-id")).toBe(true));
  bus.channel.emit.mockClear();
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(bus.channel.emit.mock.calls.some(([event]) => event === EVENTS.ELEMENT_PICK)).toBe(false);
  rerender(decorate(true));
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(bus.channel.emit).toHaveBeenCalledWith(EVENTS.ELEMENT_PICK, {
    storyId: "nested-edit-tool--playground", id: button.getAttribute("data-uxms-element-id"),
  });
  expect(button.getAttribute("data-uxms-element-selected")).toBe("true");
  rerender(decorate(false));
  await waitFor(() => expect(button.hasAttribute("data-uxms-element-selected")).toBe(false));
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(2);
});

it("keeps foundation demo interactions out of click-to-inspect without changing other stories", () => {
  const context = { id: "foundation-demo", viewMode: "story", globals: {}, args: {}, parameters: {} };
  expect(withStudio(() => <p>story</p>, context).type).toBe(InspectionPreview);
  const result = withStudio(() => <button>Continue</button>, { ...context, parameters: { [PARAM_KEY]: { inspection: false } } });
  expect(result.type).not.toBe(InspectionPreview);
  const { getByRole } = render(result);
  expect(getByRole("button", { name: "Continue" })).toBeTruthy();
});

describe("supported primitive state previews", () => {
  const argTypes = { studioState: { studioDefaultValue: "none", studioStateArgs: {
    none: {}, disabled: { disabled: true, loading: false }, loading: { disabled: false, loading: true },
  } } };

  it("keeps authored properties and removes preview-only args in No state", () => {
    const args = { studioState: "none", disabled: true, selected: true, label: "Action" };
    expect(statePreviewArgs(args, argTypes)).toEqual({ disabled: true, selected: true, label: "Action" });
    expect(args.studioState).toBe("none");
    expect(statePreviewArgs({ selected: true }, argTypes)).toEqual({ selected: true });
  });

  it("applies only the selected preset without modifying unrelated properties", () => {
    expect(statePreviewArgs({ studioState: "loading", disabled: true, selected: true }, argTypes))
      .toEqual({ disabled: false, loading: true, selected: true });
    expect(statePreviewArgs({ studioState: "unknown", disabled: true }, argTypes)).toEqual({ disabled: true });
    expect(statePreviewArgs({ statePreview: "hover" }, {})).toEqual({ statePreview: "hover" });
  });

  it("passes transformed arguments through the real Studio decorator", () => {
    const Story = ({ args }: { args?: Record<string, unknown> }) => <button disabled={args?.disabled === true} data-preview-arg={String(args?.studioState)}>Action</button>;
    registerStatePreviewMetadata("preview-state-test", argTypes.studioState);
    const context = {
      globals: {}, args: { studioState: "disabled" },
      parameters: { [PARAM_KEY]: { component: "preview-state-test" } },
    };
    Object.defineProperty(context, "argTypes", { get: () => { throw new Error("Story context argTypes must not be accessed."); } });
    const { container, rerender } = render(withStudio(Story, {
      ...context,
    }));
    expect(container.querySelector("button")!.disabled).toBe(true);
    expect(container.querySelector("button")!.dataset.previewArg).toBe("undefined");
    rerender(withStudio(Story, { ...context, args: { studioState: "none" } }));
    expect(container.querySelector("button")!.disabled).toBe(false);
  });
});

describe("the preview provider reads the system's own previewTypography", () => {
  it("uses toolbar globals until the configuration arrives, then the saved typography", () => {
    const { container } = render(frame("studio", { [GLOBALS.baselineFont]: 18 }));
    expect(root(container).style.getPropertyValue("--font-size-base")).toBe("18px");
    act(() => bus.send(EVENTS.CONFIG, { systemId: "studio", configuration: config({ fontExpressive: "auto", fontInformative: "auto", typeScale: 1.5, baselineFont: 22 }) }));
    expect(root(container).style.getPropertyValue("--font-size-base")).toBe("22px");
    expect(root(container).style.getPropertyValue("--font-ratio-active")).toBe("1.5");
  });

  it("keeps another system's typography out: each system reads only its own configuration", () => {
    act(() => bus.send(EVENTS.CONFIG, { systemId: "studio", configuration: config({ fontExpressive: "auto", fontInformative: "auto", typeScale: 1.5, baselineFont: 22 }) }));
    act(() => bus.send(EVENTS.CONFIG, { systemId: "solid", configuration: config({ fontExpressive: "auto", fontInformative: "auto", typeScale: 1.25, baselineFont: 14 }) }));
    const solid = render(frame("solid", { [GLOBALS.baselineFont]: 22 }));
    expect(root(solid.container).style.getPropertyValue("--font-size-base")).toBe("14px");
    solid.unmount();
    const studio = render(frame("studio", { [GLOBALS.baselineFont]: 14 }));
    expect(root(studio.container).style.getPropertyValue("--font-size-base")).toBe("22px");
  });
});
