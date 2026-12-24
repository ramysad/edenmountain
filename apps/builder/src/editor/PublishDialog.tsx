import { createLibraryDocument, createSiteDocument, usedPatterns, type PageDocument, type PatternDocument } from "@uxms/builder-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConfigServerClient, LinkState, PublishChannel, PublishedVersion } from "../model/persistence.js";
import type { Workspace } from "../model/workspace.js";
import { Glyph, TextInput } from "./ui.js";

/**
 * Publishing: the library goes into the design system (Studio shows it under 5 Patterns) and the
 * site publishes the pages with the library items they use. Every publish is a numbered version on
 * the config server; restoring an older one publishes it again as the newest, so history is never
 * rewritten.
 */
export interface PublishCheck {
  /** Errors per page or library item; publishing is blocked while any exist. */
  errors: ReadonlyArray<{ name: string; count: number }>;
}

export interface PublishDialogProps {
  client: ConfigServerClient | undefined;
  link: LinkState;
  systemId: string;
  systemLabel: string;
  themeId: string;
  workspace: Workspace;
  check(channel: PublishChannel): PublishCheck;
  onClose(): void;
  toast(text: string, tone?: "info" | "success" | "error"): void;
}

const when = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

export function PublishDialog({ client, link, systemId, systemLabel, themeId, workspace, check, onClose, toast }: PublishDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [versions, setVersions] = useState<Record<PublishChannel, PublishedVersion[]>>({ library: [], site: [] });
  const [busy, setBusy] = useState<PublishChannel | undefined>();
  const [notes, setNotes] = useState<Record<PublishChannel, string>>({ library: "", site: "" });
  const online = Boolean(client) && link === "live";

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  const refresh = useCallback(async () => {
    if (!client || !online) return;
    try {
      const [library, site] = await Promise.all([client.versions(systemId, "library"), client.versions(systemId, "site")]);
      setVersions({ library, site });
    } catch {
      toast("Could not read the version history.", "error");
    }
  }, [client, online, systemId, toast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const items = workspace.patterns;
  const components = items.filter((entry) => entry.kind === "component").length;
  const sections = items.length - components;

  const publish = async (channel: PublishChannel) => {
    if (!client) return;
    const problems = check(channel).errors;
    if (problems.length) {
      toast(`Fix the problems first: ${problems.map((entry) => `${entry.name} (${entry.count})`).join(", ")}.`, "error");
      return;
    }
    setBusy(channel);
    try {
      const note = notes[channel].trim();
      const document = channel === "library" ? createLibraryDocument(systemId, items, note) : createSiteDocument(systemId, themeId, workspace.pages, sitePatterns(workspace.pages, items), note);
      const version = await client.publish(systemId, channel, document);
      toast(channel === "library" ? `Published the library to ${systemLabel} as v${version}. Studio shows it under 5 Patterns.` : `Published the site as v${version}.`, "success");
      setNotes((current) => ({ ...current, [channel]: "" }));
      await refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Publishing failed.", "error");
    } finally {
      setBusy(undefined);
    }
  };

  const restore = async (channel: PublishChannel, version: number) => {
    if (!client) return;
    setBusy(channel);
    try {
      const next = await client.restore(systemId, channel, version);
      toast(`Restored v${version} as v${next}.`, "success");
      await refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Restoring failed.", "error");
    } finally {
      setBusy(undefined);
    }
  };

  const channelCard = (channel: PublishChannel, title: string, summary: string, action: string) => {
    const history = [...versions[channel]].reverse();
    const problems = check(channel).errors;
    return (
      <section className="ed-publish" aria-labelledby={`publish-${channel}`}>
        <div className="ed-publish__head">
          <h3 id={`publish-${channel}`} className="ed-publish__title">{title}</h3>
          <span className="ed-list__meta">{history[0] ? `Current: v${history[0].version}` : "Not published yet"}</span>
        </div>
        <p className="ed-muted">{summary}</p>
        {problems.length ? (
          <p className="ed-field-error" role="alert">
            Fix {problems.reduce((sum, entry) => sum + entry.count, 0)} problem{problems.length === 1 && problems[0]!.count === 1 ? "" : "s"} first: {problems.map((entry) => entry.name).join(", ")}.
          </p>
        ) : null}
        <div className="ed-publish__row">
          <TextInput label={`${title} note`} value={notes[channel]} maxLength={240} placeholder="What changed (optional)" onChange={(next) => setNotes((current) => ({ ...current, [channel]: next }))} />
          <button type="button" className="ed-button ed-button--primary" disabled={!online || busy !== undefined || problems.length > 0} onClick={() => void publish(channel)}>
            <Glyph name="upload" size={14} /> {busy === channel ? "Publishing…" : action}
          </button>
        </div>
        {history.length ? (
          <ol className="ed-versions" aria-label={`${title} versions`}>
            {history.slice(0, 8).map((entry, index) => (
              <li key={entry.version} className="ed-versions__item">
                <span className="ed-versions__version">v{entry.version}</span>
                <span className="ed-versions__text">
                  <span>{entry.note || (entry.restoredFrom ? `Restored v${entry.restoredFrom}` : "No note")}</span>
                  <span className="ed-list__meta">{when(entry.publishedAt)} · {channel === "library" ? `${entry.items} item${entry.items === 1 ? "" : "s"}` : `${entry.pages} page${entry.pages === 1 ? "" : "s"}`}</span>
                </span>
                {index === 0 ? <span className="ed-chip">Current</span> : (
                  <button type="button" className="ed-button ed-button--small" disabled={!online || busy !== undefined} onClick={() => void restore(channel, entry.version)}>
                    <Glyph name="rotate-ccw" size={12} /> Restore
                  </button>
                )}
              </li>
            ))}
          </ol>
        ) : null}
      </section>
    );
  };

  return (
    <dialog ref={ref} className="ed-dialog ed-dialog--wide" aria-labelledby="publish-title" onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <h2 id="publish-title" className="ed-dialog__title">Publish to {systemLabel}</h2>
      {!online ? (
        <p className="ed-note" role="status">
          <Glyph name="wifi-off" size={12} /> Publishing needs the config server. Start it with <code>npm run config-server</code>, then reopen this dialog. Your work is saved on this device meanwhile.
        </p>
      ) : null}
      {channelCard("library", "Library", `${components} component${components === 1 ? "" : "s"} and ${sections} section${sections === 1 ? "" : "s"} become part of ${systemLabel}. Studio lists them under 5 Patterns and renders them with the system’s live values.`, "Publish library")}
      {channelCard("site", "Site", `${workspace.pages.length} page${workspace.pages.length === 1 ? "" : "s"} with the library items they use. The published site always takes its values from ${systemLabel}.`, "Publish site")}
      <div className="ed-dialog__actions ed-dialog__actions--spread">
        <a className="ed-button" href={`./site.html?system=${encodeURIComponent(systemId)}`} target="_blank" rel="noopener noreferrer">
          <Glyph name="external-link" size={14} /> Open published site
        </a>
        <button type="button" className="ed-button ed-button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}

/** The library items a site's pages use (including items used inside them). */
export function sitePatterns(pages: readonly PageDocument[], items: readonly PatternDocument[]): PatternDocument[] {
  return usedPatterns(items, pages.flatMap((page) => page.nodes));
}
