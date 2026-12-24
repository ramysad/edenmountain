import { builderVisibilityCss, pageForPath, renderNodes, type SiteDocument } from "@uxms/builder-runtime";
import { StudioProvider } from "@uxms/components-react";
import type { StudioConfiguration } from "@uxms/validation-engine";
import { useEffect, useMemo, useState } from "react";
import { ConfigServerClient, configServerUrl, type LinkState } from "../model/persistence.js";
import { defaultThemeId, editorSystem, isEditorSystemId, systemContext, type EditorSystemId } from "../model/profiles.js";
import { emptySystemConfiguration } from "../model/system-config.js";

/**
 * The published site: the pages Builder published (with the library items they use pinned), rendered
 * with the same renderer as the Builder canvas. Values come from the design system: its published
 * configuration by default, or Studio's live draft with `?channel=live`. Pages are routed by hash
 * (`#/pricing`), so links between pages work without a server.
 */
const params = new URLSearchParams(window.location.search);
const requested = params.get("system");
const systemId: EditorSystemId = isEditorSystemId(requested) ? requested : "studio";
const liveChannel = params.get("channel") === "live";
const mode = params.get("mode") === "dark" ? "dark" : "light";
const dir = params.get("dir") === "rtl" ? "rtl" : "ltr";

const VISIBILITY_CSS = builderVisibilityCss("hide");

function currentPath(): string {
  return window.location.hash.replace(/^#/, "") || "/";
}

export function SiteApp() {
  const ctx = useMemo(() => systemContext(systemId), []);
  const client = useMemo(() => {
    const url = configServerUrl(window.localStorage);
    return url ? new ConfigServerClient(url) : undefined;
  }, []);
  const [site, setSite] = useState<SiteDocument | null | undefined>();
  const [configuration, setConfiguration] = useState<StudioConfiguration>(() => emptySystemConfiguration(systemId, editorSystem(systemId).label));
  const [link, setLink] = useState<LinkState>("connecting");
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onHash = () => {
      setPath(currentPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!client) {
      setLink("disabled");
      setSite(null);
      return;
    }
    let cancelled = false;
    const stops: Array<() => void> = [];
    const loadSite = async () => {
      const published = await client.getSite(systemId);
      if (!cancelled) setSite(published ?? null);
    };
    void (async () => {
      if (!(await client.health())) {
        if (!cancelled) {
          setLink("offline");
          setSite(null);
        }
        return;
      }
      setLink("live");
      try {
        const values = liveChannel ? await client.getLive(systemId) : await client.getPublishedConfiguration(systemId);
        if (!cancelled && values) setConfiguration(values);
        await loadSite();
      } catch {
        if (!cancelled) setSite(null);
      }
      if (cancelled) return;
      // A new site version or (on the live channel) a Studio edit shows up without a reload.
      stops.push(client.subscribeBuilder(systemId, (channel) => channel === "site" && void loadSite()));
      if (liveChannel) stops.push(client.subscribe(systemId, (next) => setConfiguration(next), () => {}));
    })();
    return () => {
      cancelled = true;
      for (const stop of stops) stop();
    };
  }, [client]);

  // Internal links (page paths) navigate within the site.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = anchor?.getAttribute("href") ?? "";
      if (!anchor || !href.startsWith("/") || href.startsWith("//")) return;
      event.preventDefault();
      window.location.hash = href;
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const page = site ? pageForPath(site.pages, path) : undefined;
  useEffect(() => {
    document.title = page ? `${page.name} · ${editorSystem(systemId).label}` : "Published site · UXMS Builder";
  }, [page]);

  if (site === undefined) return <p className="site-status">Loading the published site…</p>;
  if (!site || !page) {
    return (
      <main className="site-status">
        <h1>Nothing published yet</h1>
        <p>
          {link === "offline" || link === "disabled"
            ? "The config server is not reachable. Start it with npm run config-server, then reload."
            : `Publish the site from Builder to see it here (${editorSystem(systemId).label}).`}
        </p>
        <p>
          <a href="./">Open Builder</a>
        </p>
      </main>
    );
  }
  const themeId = ctx.themes.some((theme) => theme.id === site.themeId) ? site.themeId : defaultThemeId(ctx);
  return (
    <>
      <style>{VISIBILITY_CSS}</style>
      <StudioProvider context={ctx} theme={themeId} mode={mode} dir={dir} lang={dir === "rtl" ? "ar" : "en"} configuration={configuration} fontBaseUrl="./fonts/" className="site-root">
        <div className="site-page" data-site-version={site.version}>
          {renderNodes(page.nodes, { ctx, patterns: site.items, ...(client ? { assetBase: client.assetBase(systemId) } : {}) })}
        </div>
      </StudioProvider>
    </>
  );
}
