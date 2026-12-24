import { createElement, memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ICON_SIZES, type IconSize } from "@uxms/components-react";
import type { IconPack } from "@uxms/icon-engine";
import { CATALOG_STYLES, type CatalogIcon } from "./icon-catalog.js";

export function CatalogSvg({ icon, pack, size = "lg", label }: { icon: CatalogIcon; pack: IconPack; size?: IconSize; label?: string }) {
  const dimension = `var(--uxms-size-icon-${size}, ${ICON_SIZES[size]}px)`;
  return <svg className={`uxms-icon${icon.mirrorInRtl ? " uxms-icon--mirror" : ""}`}
    viewBox={icon.viewBox} width={dimension} height={dimension}
    data-icon={icon.token} data-icon-pack={pack} data-icon-glyph={icon.name} data-icon-weight={icon.style}
    {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    dangerouslySetInnerHTML={{ __html: icon.body }} />;
}

const CatalogCard = memo(function CatalogCard({ icon, pack, index, total, onSelect }: {
  icon: CatalogIcon; pack: IconPack; index: number; total: number; onSelect?: (name: string) => void;
}) {
  return <li className="typeface-card__face" data-catalog-icon={icon.name} aria-posinset={index + 1} aria-setsize={total}>
    <button className="icon-gallery__choose" type="button" aria-label={`Preview ${icon.token}`} onClick={() => onSelect?.(icon.name)} disabled={!onSelect}>
      <CatalogSvg icon={icon} pack={pack} />
    </button>
    <div className="icon-gallery__caption">
      <span className="icon-gallery__label">{createElement("typography-token", { token: icon.token }, icon.label)}</span>
      <small>{CATALOG_STYLES[pack][icon.style]}</small>
      {icon.mirrorInRtl && <small>Mirrors in RTL</small>}
    </div>
  </li>;
});

export function IconCatalogGrid({ icons, pack, onSelect }: { icons: CatalogIcon[]; pack: IconPack; onSelect?: (name: string) => void }) {
  const ref = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState({ start: 0, end: 100, columns: 1, rowHeight: 160 });
  const { start, end, columns, rowHeight } = layout;
  const totalRows = Math.ceil(icons.length / columns);
  const startRow = Math.floor(start / columns);
  const endRow = Math.ceil(Math.min(end, icons.length) / columns);
  useEffect(() => {
    const grid = ref.current;
    if (!grid || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = grid.getBoundingClientRect();
        const count = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
        const height = rowHeight + 12;
        const rows = Math.ceil(icons.length / count);
        const first = Math.max(0, Math.min(rows - 1, Math.floor((-bounds.top - 480) / height)));
        const last = Math.min(rows, Math.max(first + 1, Math.ceil((window.innerHeight - bounds.top + 480) / height)));
        const nextStart = first * count;
        const nextEnd = Math.min(icons.length, last * count);
        setLayout(current => current.start === nextStart && current.end === nextEnd && current.columns === count
          ? current : { ...current, start: nextStart, end: nextEnd, columns: count });
      });
    };
    const resize = new ResizeObserver(update);
    resize.observe(grid);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [icons.length, rowHeight]);
  useLayoutEffect(() => {
    const cards = ref.current?.children;
    if (!cards) return;
    const height = Math.max(160, ...Array.from(cards, card => {
      const style = getComputedStyle(card);
      const icon = card.querySelector(".icon-gallery__choose");
      const caption = card.querySelector(".icon-gallery__caption");
      return (icon?.getBoundingClientRect().height ?? 0) + (caption?.getBoundingClientRect().height ?? 0)
        + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.rowGap);
    }));
    if (height > rowHeight) setLayout(current => ({ ...current, rowHeight: Math.ceil(height) }));
  }, [start, end, rowHeight, icons]);
  return <ul ref={ref} className="icon-gallery__grid" aria-label="Library icon catalog"
    data-catalog-total={icons.length}
    style={{
      gridAutoRows: `${rowHeight}px`,
      paddingBlockStart: `${startRow * (rowHeight + 12)}px`,
      paddingBlockEnd: `${Math.max(0, totalRows - endRow) * (rowHeight + 12)}px`,
    }}>
    {icons.slice(start, end).map((icon, offset) => <CatalogCard key={`${pack}:${icon.name}`} icon={icon} pack={pack} index={start + offset} total={icons.length} onSelect={onSelect} />)}
  </ul>;
}
