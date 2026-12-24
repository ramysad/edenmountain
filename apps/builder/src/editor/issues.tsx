import type { EditorIssue } from "../model/validation.js";
import type { Selection } from "../protocol.js";
import { Glyph } from "./ui.js";

/** Validation problems; each one selects the element it is about. */
export function IssueList({ issues, onSelect, empty }: { issues: readonly EditorIssue[]; onSelect(selection: Selection | null): void; empty?: string }) {
  if (!issues.length) return empty ? <p className="ed-muted ed-ok"><Glyph name="badge-check" size={14} /> {empty}</p> : null;
  return (
    <ul className="ed-issues">
      {issues.map((issue, index) => (
        <li key={`${issue.message}-${index}`} className={`ed-issue ed-issue--${issue.severity}`}>
          <Glyph name={issue.severity === "error" ? "circle-alert" : "triangle-alert"} size={14} />
          {issue.nodeId ? (
            <button type="button" className="ed-link" onClick={() => onSelect({ nodeId: issue.nodeId!, ...(issue.innerId ? { innerId: issue.innerId } : {}) })}>
              {issue.message}
            </button>
          ) : (
            <span>{issue.message}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
