import { Tag } from "../primitives-display/Tag.js";
import { readCardTextItems } from "./card-list-items.js";

/** Optional row of display-only Tag chips shared by the card compositions. */
export function CardChips({ show, value }: { show: boolean; value: string }) {
  if (!show) return null;
  const chips = readCardTextItems(value, "Chips");
  if ("error" in chips) return <p className="uxms-card-chips__error" role="alert">{chips.error}</p>;
  const items = chips.items.filter((item) => item.label.trim());
  if (!items.length) return null;
  return (
    <ul className="uxms-card-chips">
      {items.map((item) => <li key={item.id}><Tag label={item.label.trim()} size="sm" /></li>)}
    </ul>
  );
}
