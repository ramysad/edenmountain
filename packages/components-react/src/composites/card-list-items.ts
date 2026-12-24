export interface CardTextItem {
  id: string;
  label: string;
  /** Optional semantic icon alias (Package card highlights). */
  icon?: string;
  /** Optional short value shown with the label (User card stats: "4.5" with "Rating"). */
  value?: string;
}

export type CardTextItemsResult =
  | { items: CardTextItem[] }
  | { items: []; error: string };

export function readCardTextItems(value: string, group: string): CardTextItemsResult {
  if (!value.trim()) return { items: [] };

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;
    return { items: [], error: `${group} must be a valid list of labels.` };
  }

  if (!Array.isArray(parsed)) return { items: [], error: `${group} must be a list of labels.` };

  const items: CardTextItem[] = [];
  const ids = new Set<string>();
  for (const item of parsed) {
    if (!item || typeof item !== "object" || !("id" in item) || !("label" in item)
      || typeof item.id !== "string" || !item.id.trim() || typeof item.label !== "string") {
      return { items: [], error: `${group} entries need a unique id and a text label.` };
    }
    if ("icon" in item && item.icon !== undefined && typeof item.icon !== "string") {
      return { items: [], error: `${group} icons must be icon names.` };
    }
    if ("value" in item && item.value !== undefined && typeof item.value !== "string") {
      return { items: [], error: `${group} values must be text.` };
    }
    if (ids.has(item.id)) return { items: [], error: `${group} entries need unique ids.` };
    ids.add(item.id);
    const icon = "icon" in item && typeof item.icon === "string" && item.icon !== "none" ? item.icon : undefined;
    const text = "value" in item && typeof item.value === "string" ? item.value : undefined;
    items.push({ id: item.id, label: item.label, ...(icon ? { icon } : {}), ...(text !== undefined ? { value: text } : {}) });
  }
  return { items };
}
