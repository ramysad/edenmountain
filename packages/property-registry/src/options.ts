/** Enum options whose labels are the capitalised values. */
export const seg = (...values: string[]) => values.map((v) => ({ value: v, label: v[0]!.toUpperCase() + v.slice(1) }));
