// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { placeTip, readTip, TIP_DELAY, TooltipLayer } from "../src/editor/tooltips.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const hover = (element: Element) => {
  fireEvent.pointerOver(element);
  act(() => {
    vi.advanceTimersByTime(TIP_DELAY);
  });
};

describe("Builder tooltips", () => {
  it("shows a title after a short hover, stays while the tooltip is hovered and gives the title back", () => {
    vi.useFakeTimers();
    render(<><TooltipLayer /><button type="button" aria-label="Undo" title="Undo (⌘Z)">↶</button><p>Away</p></>);
    const button = screen.getByRole("button", { name: "Undo" });
    fireEvent.pointerOver(button);
    // Taken over at once, so the browser's slower tooltip never doubles it.
    expect(button.hasAttribute("title")).toBe(false);
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(TIP_DELAY);
    });
    const tip = screen.getByRole("tooltip");
    expect(tip.textContent).toBe("Undo (⌘Z)");
    expect(button.getAttribute("aria-describedby")).toBe(tip.id);
    fireEvent.pointerOver(tip);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("tooltip")).toBe(tip);
    fireEvent.pointerOver(screen.getByText("Away"));
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(button.getAttribute("title")).toBe("Undo (⌘Z)");
    expect(button.hasAttribute("aria-describedby")).toBe(false);
  });

  it("closes on Escape without passing that Escape on, and stays closed until the pointer leaves", () => {
    vi.useFakeTimers();
    const onKeyDown = vi.fn();
    render(<div onKeyDown={onKeyDown}><TooltipLayer /><button type="button" data-tip="Publish the library and the site">Publish</button><p>Away</p></div>);
    const button = screen.getByRole("button", { name: "Publish" });
    hover(button);
    expect(screen.getByRole("tooltip").textContent).toBe("Publish the library and the site");
    fireEvent.keyDown(button, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(onKeyDown).not.toHaveBeenCalled();
    hover(button);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.pointerOver(screen.getByText("Away"));
    hover(button);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(button, { key: "Escape" });
    fireEvent.keyDown(button, { key: "Escape" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it("shows at once on keyboard focus but not when a click focuses, and a click closes it", () => {
    vi.useFakeTimers();
    render(<><TooltipLayer /><button type="button" aria-label="Export" title="Export">E</button></>);
    const button = screen.getByRole("button", { name: "Export" });
    fireEvent.pointerDown(button);
    act(() => button.focus());
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => button.blur());
    fireEvent.keyDown(document.body, { key: "Tab" });
    act(() => button.focus());
    expect(screen.getByRole("tooltip").textContent).toBe("Export");
    // The tooltip repeats the name, so it is not added as a description.
    expect(button.hasAttribute("aria-describedby")).toBe(false);
    act(() => button.blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
    hover(button);
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerDown(button);
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(button.getAttribute("title")).toBe("Export");
  });

  it("names a title-only icon button while its title is away, and follows a title that changes", async () => {
    vi.useFakeTimers();
    render(<><TooltipLayer /><button type="button" title="Hide the left panel"><svg aria-hidden="true" /></button></>);
    const button = screen.getByRole("button", { name: "Hide the left panel" });
    hover(button);
    expect(screen.getByRole("button", { name: "Hide the left panel" })).toBe(button);
    await act(async () => {
      button.setAttribute("title", "Show the left panel");
      await Promise.resolve();
    });
    expect(screen.getByRole("tooltip").textContent).toBe("Show the left panel");
    expect(button.hasAttribute("title")).toBe(false);
    expect(button.getAttribute("aria-label")).toBe("Show the left panel");
    fireEvent.pointerDown(button);
    expect(button.getAttribute("title")).toBe("Show the left panel");
    expect(button.hasAttribute("aria-label")).toBe(false);
  });

  it("renders documentation cards on the preferred side, and limits a scoped layer to its chrome", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <>
        <TooltipLayer />
        <div data-tip-placement="right">
          <div role="treeitem" aria-selected="false" tabIndex={0} data-tip="Image or video box" data-tip-title="Media" data-tip-meta="2 Primitives · Display · Beta" data-tip-hint="Click to insert">Media</div>
        </div>
      </>,
    );
    const row = screen.getByRole("treeitem");
    expect(readTip(row)?.side).toBe("right");
    hover(row);
    const tip = screen.getByRole("tooltip");
    expect(tip.className).toContain("ed-tip--doc");
    expect([...tip.children].map((child) => child.textContent)).toEqual(["Media", "2 Primitives · Display · Beta", "Image or video box", "Click to insert"]);
    unmount();

    render(<><TooltipLayer scope=".edc-toolbar" /><abbr title="Page content keeps its own title">PC</abbr><div className="edc-toolbar"><button type="button" aria-label="Delete" title="Delete">x</button></div></>);
    hover(screen.getByText("PC"));
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(screen.getByText("PC").getAttribute("title")).toBe("Page content keeps its own title");
    hover(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("tooltip").textContent).toBe("Delete");
  });

  it("places tooltips on the preferred side, flips when there is no room and stays inside the viewport", () => {
    const list = document.createElement("div");
    list.setAttribute("role", "listbox");
    list.innerHTML = `<div role="option" aria-selected="false" title="Approved radius">Md</div>`;
    expect(readTip(list.firstElementChild!)).toEqual({ text: "Approved radius", side: "right" });
    const viewport = { width: 1000, height: 800 };
    expect(placeTip({ left: 100, top: 100, right: 300, bottom: 130 }, { width: 200, height: 60 }, "right", viewport)).toEqual({ side: "right", left: 308, top: 85 });
    expect(placeTip({ left: 800, top: 100, right: 990, bottom: 130 }, { width: 200, height: 60 }, "right", viewport)).toMatchObject({ side: "left", left: 592 });
    expect(placeTip({ left: 10, top: 5, right: 40, bottom: 35 }, { width: 120, height: 30 }, "top", viewport)).toEqual({ side: "bottom", left: 8, top: 43 });
    // A tall card starts level with its row; a zoomed canvas counter-scales the size and gaps.
    expect(placeTip({ left: 0, top: 200, right: 300, bottom: 230 }, { width: 320, height: 190 }, "right", viewport)).toEqual({ side: "right", left: 308, top: 196 });
    expect(placeTip({ left: 0, top: 200, right: 100, bottom: 230 }, { width: 100, height: 20 }, "right", viewport, 2)).toEqual({ side: "right", left: 116, top: 195 });
  });
});
