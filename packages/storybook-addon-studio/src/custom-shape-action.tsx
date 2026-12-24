import React, { useEffect, useId, useRef, useState } from "react";
import { StudioProvider, Tooltip } from "@uxms/components-react";

const ABOUT = "Keeps the current Radius, Chamfer and Slant as a new named shape. It appears under Custom shapes in every shape menu, such as Button's Corner Radius, and the shared shape scale stays as saved. Use Save changes to change the scale for everyone instead.";

/**
 * "Add new shape": the alternative to Save changes. It reveals a name field; adding turns the edited factors into a
 * named custom shape instead of changing the global ones. `onAdd` returns an error message, or undefined on success.
 */
export function AddShapeAction({ onAdd }: { onAdd: (label: string) => string | undefined }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const id = useId();

  useEffect(() => {
    if (open) input.current?.focus();
    else if (restoreFocus.current) { restoreFocus.current = false; toggle.current?.focus(); }
  }, [open]);

  const close = () => { restoreFocus.current = true; setOpen(false); setName(""); setError(""); };
  const submit = () => {
    const problem = onAdd(name);
    if (problem) { setError(problem); input.current?.focus(); return; }
    setOpen(false); setName(""); setError("");
  };

  if (!open) return <div className="designer-add-shape">
    <div className="designer-color-actions">
      <StudioProvider className="designer-info-scope">
        <Tooltip label={ABOUT} placement="top" delay={1000}>
          <button ref={toggle} type="button" className="designer-add-color" onClick={() => setOpen(true)}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25"><circle cx="8" cy="8" r="6" /><path d="M8 5v6M5 8h6" /></svg>Add new shape
          </button>
        </Tooltip>
      </StudioProvider>
    </div>
  </div>;
  return <div className="designer-add-shape" role="group" aria-labelledby={`${id}-label`}>
    <label id={`${id}-label`} className="designer-visually-hidden" htmlFor={`${id}-name`}>New shape name</label>
    <div className="designer-add-shape-form">
      <input ref={input} id={`${id}-name`} type="text" value={name} placeholder="Shape name" maxLength={48} autoComplete="off"
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => { setName(event.target.value); if (error) setError(""); }}
        onKeyDown={event => {
          if (event.key === "Enter") { event.preventDefault(); submit(); }
          else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
        }} />
      <button type="button" className="designer-category-save" disabled={!name.trim()} onClick={submit}>Add</button>
      <button type="button" className="designer-category-reset" onClick={close}>Cancel</button>
    </div>
    {error && <p id={`${id}-error`} className="designer-error" role="alert">{error}</p>}
  </div>;
}
