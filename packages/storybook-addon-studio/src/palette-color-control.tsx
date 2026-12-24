import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { UndoIcon } from "@storybook/icons";
import { HexColorPicker } from "react-colorful";
import { formatColorInput, parseColorInput, type ColorFormat } from "./color-input.js";

export function PaletteColorControl({ label, name = "", value, onNameChange, onChange, onResetName, nameless = false, describedBy }: {
  label: string; name?: string; value: string; onNameChange?: (value: string) => void; onChange: (value: string) => void;
  onResetName?: () => void;
  /** Swatch and color field only (no editable label), for colors that belong to another token such as a shadow layer. */
  nameless?: boolean;
  /** Id of a message outside the control (for example a non-blocking warning) the color field is described by. */
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState(value);
  const [format, setFormat] = useState<ColorFormat>("HEX");
  const [draftName, setDraftName] = useState(name);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLInputElement>(null);
  const swatch = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const nameErrorId = `${dialogId}-name-error`;
  // Colors handed to the parent that its `value` has not echoed yet. A drag submits many colors per frame and the value
  // comes back late (and one frame at a time for foundation-bound seeds), so an older echo must never overwrite the
  // text of a newer submission: only a value that is not one of ours (a reset, an import) replaces the field.
  const submitted = useRef<string[]>([]);
  useEffect(() => {
    const index = submitted.current.indexOf(value);
    if (index >= 0) submitted.current.splice(0, index + 1);
    else {
      submitted.current = [];
      setHex(formatColorInput(value, format));
    }
    setError("");
  }, [value, format]);
  useEffect(() => { setDraftName(name); }, [name]);
  useLayoutEffect(() => {
    if (!open || !picker.current) return;
    const panel = picker.current;
    const position = () => {
      if (!trigger.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const { width, height } = panel.getBoundingClientRect();
      const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8));
      const below = anchor.bottom + 8;
      const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, anchor.top - height - 8);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !panel.contains(event.target) && !field.current?.contains(event.target) && !swatch.current?.contains(event.target)) setOpen(false);
    };
    const toggle = () => { if (!panel.matches(":popover-open")) setOpen(false); };
    panel.setAttribute("popover", "auto");
    panel.showPopover?.();
    position();
    panel.addEventListener("toggle", toggle);
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(position);
    observer?.observe(panel);
    if (trigger.current) observer?.observe(trigger.current);
    return () => {
      panel.removeEventListener("toggle", toggle);
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      observer?.disconnect();
    };
  }, [open]);
  const choose = (next: string) => {
    setHex(next);
    const parsed = parseColorInput(next, format);
    if (!parsed) {
      setError(format === "HEX" ? "Enter a six-digit HEX color, for example #3986eb." : format === "RGB"
        ? "Enter (0,0,0) with RGB channels from 0 to 255."
        : "Enter (0,0,0) with HSL hue from 0 to 360 and saturation/lightness from 0 to 100.");
      return;
    }
    setError("");
    submitted.current.push(parsed);
    onChange(parsed);
  };
  return <div className={`designer-color-control${nameless ? " designer-color-control-nameless" : ""}`} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) { setOpen(false); (opener.current ?? trigger.current)?.focus(); event.stopPropagation(); }
  }}>
    <button ref={swatch} type="button" className="designer-color-chip" style={{ background: value }} aria-label={`${label} swatch: ${value}`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? dialogId : undefined}
      onClick={event => { opener.current = event.currentTarget; setOpen(true); }} />
    {!nameless && <div className="designer-color-name-field">
    <input className="designer-color-name" aria-label={`${label} label`} title={draftName} value={draftName} maxLength={80}
      aria-invalid={!draftName.trim()} aria-describedby={!draftName.trim() ? nameErrorId : undefined} onChange={event => {
        const next = event.target.value;
        setDraftName(next);
        if (next.trim()) onNameChange?.(next);
      }} onBlur={() => { if (!draftName.trim()) setDraftName(name); }} />
    {onResetName && <button className="designer-reset designer-name-reset" type="button" aria-label={`Reset ${label.toLowerCase()} label`}
      title={`Reset ${label.toLowerCase()} label`} onClick={onResetName}><UndoIcon aria-hidden="true" /></button>}
    </div>}
    <div ref={field} className={`designer-hex-field designer-color-field-${format.toLowerCase()}`}>
      <span className="designer-color-format-label" aria-hidden="true"><span>{format}</span><svg viewBox="0 0 12 12"><path d="m3 4.5 3 3 3-3" /></svg></span>
      <select className="designer-color-format" aria-label={`${label} color format`} value={format} onChange={event => {
        const next = event.target.value;
        if (next !== "HEX" && next !== "HSL" && next !== "RGB") return;
        submitted.current = [];
        setFormat(next);
        setHex(formatColorInput(value, next));
        setError("");
        trigger.current?.focus();
      }}>
        <option value="HEX">HEX</option><option value="HSL">HSL</option><option value="RGB">RGB</option>
      </select>
      <input className="designer-color-hex" ref={trigger} aria-label={`${label} ${format}`} value={hex} spellCheck={false}
        aria-haspopup="dialog" aria-controls={open ? dialogId : undefined}
        aria-invalid={Boolean(error)} aria-describedby={[describedBy, error && `${dialogId}-error`].filter(Boolean).join(" ") || undefined}
        onClick={event => { opener.current = event.currentTarget; setOpen(true); }} onChange={event => choose(event.target.value)}
        onKeyDown={event => { if (event.key === "ArrowDown" || event.key === "Enter") { event.preventDefault(); opener.current = event.currentTarget; setOpen(true); } }} />
    </div>
    {!nameless && !draftName.trim() && <span className="designer-color-error designer-error" id={nameErrorId} role="alert">Enter a color label.</span>}
    {error && <span className="designer-color-error designer-error" id={`${dialogId}-error`} role="alert">{error}</span>}
    {open && <div ref={picker} className="designer-color-picker" id={dialogId} role="dialog" aria-label={`${label} color picker`}>
      <HexColorPicker color={value} onChange={next => {
        submitted.current.push(next);
        setHex(formatColorInput(next, format));
        setError("");
        onChange(next);
      }} aria-label={`${label} spectrum`} />
      <button type="button" onClick={() => { setOpen(false); (opener.current ?? trigger.current)?.focus(); }}>Done</button>
    </div>}
  </div>;
}
