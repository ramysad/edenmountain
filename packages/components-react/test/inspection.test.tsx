// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useState } from "react";
import { renderToString } from "react-dom/server";
import axe from "axe-core";
import type { PropertyValues } from "@uxms/property-registry";
import { Button } from "../src/Button.js";
import { ButtonGroup } from "../src/composites/ButtonGroup.js";
import { StudioProvider, useComponentProps } from "../src/runtime.js";
import { StudioInspectionProvider, type InspectionInstance, type StudioInspectionOptions } from "../src/inspection.js";

afterEach(cleanup);

const marker = (element: HTMLElement) => element.style.getPropertyValue("--uxms-inspection-instance");
const latest = (register: ReturnType<typeof vi.fn>, id: string) => register.mock.calls.map(([instance]) => instance as InspectionInstance).filter(instance => instance.id === id).at(-1)!;
async function axeViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.map(violation => violation.id);
}

describe("Studio inspection", () => {
  it("does not register or unregister during server rendering", async () => {
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    const html = renderToString(<StudioInspectionProvider value={{ overrides: {}, onRegister, onUnregister }}><Button>Server action</Button></StudioInspectionProvider>);
    expect(onRegister).not.toHaveBeenCalled();
    expect(onUnregister).not.toHaveBeenCalled();
    expect(html).toContain("--uxms-inspection-instance:");
    expect(renderToString(<Button>Production action</Button>)).not.toContain("--uxms-inspection-instance");
    const { container } = render(<div dangerouslySetInnerHTML={{ __html: html }} />);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("edits one Button in sibling groups, ignores native props and callbacks, and resets literal labels", async () => {
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    const onClick = vi.fn();
    const injectedClick = vi.fn();
    const options: StudioInspectionOptions = { overrides: {}, onRegister, onUnregister };
    const tree = () => <StudioInspectionProvider value={options}>
      <ButtonGroup label="First"><Button label="Unused" onClick={onClick}>First action</Button></ButtonGroup>
      <ButtonGroup label="Second"><Button>Second action</Button></ButtonGroup>
    </StudioInspectionProvider>;
    const { container, rerender } = render(tree());
    const first = screen.getByRole("button", { name: "First action" });
    const second = screen.getByRole("button", { name: "Second action" });
    const id = marker(first);
    expect(id).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(marker(second)).not.toBe(id);
    expect(latest(onRegister, id).authored["label"]).toBe("First action");
    const nativeEvent: Record<string, unknown> = {};
    nativeEvent["self"] = nativeEvent;
    options.overrides = { [id]: { label: "Edited", size: "lg", role: "link", onClick: injectedClick, onKeyDown: injectedClick, event: nativeEvent } as unknown as PropertyValues };
    rerender(tree());
    expect(screen.getByRole("button", { name: "Edited" })).toBe(first);
    expect(first.getAttribute("data-size")).toBe("lg");
    expect(second.getAttribute("data-size")).toBe("md");
    expect(latest(onRegister, id).values).not.toHaveProperty("onClick");
    expect(latest(onRegister, id).values).not.toHaveProperty("role");
    fireEvent.click(first);
    fireEvent.keyDown(first, { key: "Enter" });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(injectedClick).not.toHaveBeenCalled();
    options.overrides = {};
    rerender(tree());
    expect(screen.getByRole("button", { name: "First action" })).toBe(first);
    expect(latest(onRegister, id).values["label"]).toBe("First action");
    expect(container.children).toHaveLength(2);
    const registrations = onRegister.mock.calls.length;
    rerender(tree());
    expect(onRegister).toHaveBeenCalledTimes(registrations);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("preserves parent-required disabled and arbitrary child structure", async () => {
    const onRegister = vi.fn();
    const options: StudioInspectionOptions = { overrides: {}, onRegister, onUnregister: vi.fn() };
    const tree = () => <StudioInspectionProvider value={options}><fieldset disabled><Button disabled><strong>Required action</strong></Button></fieldset></StudioInspectionProvider>;
    const { container, rerender } = render(tree());
    const button = screen.getByRole("button", { name: "Required action" }) as HTMLButtonElement;
    const child = button.querySelector("strong");
    const id = marker(button);
    options.overrides = { [id]: { disabled: false, label: "Do not replace structure" } };
    rerender(tree());
    expect(button.disabled).toBe(true);
    expect(button.querySelector("strong")).toBe(child);
    expect(button.textContent).toBe("Required action");
    expect(latest(onRegister, id).authored["disabled"]).toBe(true);
    expect(latest(onRegister, id).values["disabled"]).toBe(true);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("survives nested StudioProviders and unregisters each mounted instance", async () => {
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    const { container, unmount } = render(<StudioInspectionProvider value={{ overrides: {}, onRegister, onUnregister }}>
      <StudioProvider injectCss={false}><StudioProvider injectCss={false} mode="dark"><Button>Nested</Button></StudioProvider></StudioProvider>
    </StudioInspectionProvider>);
    const id = marker(screen.getByRole("button", { name: "Nested" }));
    expect(latest(onRegister, id).component).toBe("button");
    expect(container.querySelectorAll("button")).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
    unmount();
    expect(onUnregister).toHaveBeenCalledExactlyOnceWith(id);
  });

  it("emits no marker or registration outside inspection and supports provider activation", async () => {
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    function Probe({ active }: { active: boolean }) {
      return <StudioInspectionProvider value={active ? { overrides: {}, onRegister, onUnregister } : undefined as unknown as StudioInspectionOptions}><Button>Action</Button></StudioInspectionProvider>;
    }
    const { container, rerender } = render(<Button>Action</Button>);
    expect(marker(screen.getByRole("button"))).toBe("");
    rerender(<Probe active={false} />);
    expect(marker(screen.getByRole("button"))).toBe("");
    expect(onRegister).not.toHaveBeenCalled();
    rerender(<Probe active />);
    const id = marker(screen.getByRole("button"));
    expect(id).not.toBe("");
    rerender(<Probe active={false} />);
    expect(marker(screen.getByRole("button"))).toBe("");
    expect(onUnregister).toHaveBeenCalledExactlyOnceWith(id);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("deduplicates unchanged snapshots when registration updates the parent", async () => {
    const onRegister = vi.fn();
    function Harness() {
      const [instances, setInstances] = useState<InspectionInstance[]>([]);
      return <StudioInspectionProvider value={{ overrides: {}, onRegister: instance => { onRegister(instance); setInstances(previous => [...previous.filter(entry => entry.id !== instance.id), instance]); }, onUnregister: vi.fn() }}>
        <Button data-registered={instances.length}>Action</Button>
      </StudioInspectionProvider>;
    }
    const { container } = render(<Harness />);
    expect(onRegister).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("returns only declared inspection overrides after authored instance values", async () => {
    let overridden: string[] | undefined;
    function Probe() {
      const result = useComponentProps("button", { label: "Authored", size: "sm", disabled: true });
      overridden = result.inspection?.overridden;
      return <button style={result.style}>{String(result.values["label"])}</button>;
    }
    const onRegister = vi.fn();
    const options: StudioInspectionOptions = { overrides: {}, onRegister, onUnregister: vi.fn() };
    const { container, rerender } = render(<StudioInspectionProvider value={options}><Probe /></StudioInspectionProvider>);
    const id = marker(screen.getByRole("button"));
    options.overrides = { [id]: { size: "lg", disabled: false, unknown: "ignored" } };
    rerender(<StudioInspectionProvider value={options}><Probe /></StudioInspectionProvider>);
    expect(overridden).toEqual(["size"]);
    expect(latest(onRegister, id).values["size"]).toBe("lg");
    expect(latest(onRegister, id).authored["size"]).toBe("sm");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("balances StrictMode registration replay and unregisters a removed sibling without losing the survivor", async () => {
    const onRegister = vi.fn();
    const onUnregister = vi.fn();
    const options: StudioInspectionOptions = { overrides: {}, onRegister, onUnregister };
    const tree = (showFirst: boolean) => <StrictMode><StudioInspectionProvider value={options}>
      {showFirst && <Button key="first" label="First" />}
      <Button key="second" label="Second" />
    </StudioInspectionProvider></StrictMode>;
    const { container, rerender, unmount } = render(tree(true));
    const firstId = marker(screen.getByRole("button", { name: "First" }));
    const second = screen.getByRole("button", { name: "Second" });
    const secondId = marker(second);
    expect(onRegister.mock.calls.filter(([instance]) => instance.id === firstId)).toHaveLength(2);
    expect(onUnregister.mock.calls.filter(([id]) => id === firstId)).toHaveLength(1);
    rerender(tree(false));
    expect(screen.getByRole("button", { name: "Second" })).toBe(second);
    expect(marker(second)).toBe(secondId);
    expect(onUnregister.mock.calls.filter(([id]) => id === firstId)).toHaveLength(2);
    options.overrides = { [secondId]: { label: "Edited label prop" } };
    rerender(tree(false));
    expect(screen.getByRole("button", { name: "Edited label prop" })).toBe(second);
    expect(await axeViolations(container)).toEqual([]);
    unmount();
    expect(onUnregister.mock.calls.filter(([id]) => id === secondId)).toHaveLength(2);
  });
});