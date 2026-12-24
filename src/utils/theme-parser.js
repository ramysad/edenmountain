/** Resolve raw, legacy and DTCG token aliases without silently leaking references. */
export function resolveTokenReference(data, value, trail = []) {
  if (value && typeof value === "object") {
    if ("$value" in value) return resolveTokenReference(data, value.$value, trail);
    if ("value" in value) return resolveTokenReference(data, value.value, trail);
    return value;
  }
  if (typeof value !== "string") return value;
  return value.replace(/\{([^{}]+)\}/g, (_, path) => {
    if (trail.includes(path)) throw new Error(`Token reference cycle: ${[...trail, path].join(" → ")}`);
    let target = data;
    for (const key of path.split(".")) {
      if (!target || !Object.hasOwn(target, key)) throw new Error(`Missing token reference: ${path}`);
      target = target[key];
    }
    const resolved = resolveTokenReference(data, target, [...trail, path]);
    if (resolved && typeof resolved === "object") throw new Error(`Token reference is not a scalar CSS value: ${path}`);
    return String(resolved);
  });
}

export function generateThemeCSS(tokenData, mode = "light") {
  const semantics = tokenData.semantic?.[mode];
  if (!semantics) throw new Error(`Theme mode "${mode}" not found in tokens`);
  const variables = {};
  function flatten(node, path = []) {
    if (node && typeof node === "object" && !("value" in node) && !("$value" in node)) {
      for (const [key, value] of Object.entries(node)) flatten(value, [...path, key]);
    } else variables[`--${path.join("-")}`] = resolveTokenReference(tokenData, node);
  }
  flatten(semantics);
  return variables;
}
