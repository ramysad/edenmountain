// File: src/utils/theme-parser.js

/**
 * Parses our nested token JSON and outputs a flat object of CSS variables.
 * @param {Object} tokenData - The full imported color.json object
 * @param {String} mode - 'light' or 'dark'
 */
export const generateThemeCSS = (tokenData, mode = "light") => {
  const cssVariables = {};

  // Helper to traverse the JSON path and resolve {primitive.X.Y} references
  const resolveReference = (val) => {
    if (typeof val === "string" && val.startsWith("{") && val.endsWith("}")) {
      const path = val.slice(1, -1).split(".");
      let current = tokenData;
      for (const key of path) {
        current = current[key];
        if (!current) return val; // Fallback if path breaks
      }
      return current;
    }
    return val;
  };

  const flattenPrimitiveScale = (group, prefix) => {
    if (!group) return;

    for (const [tokenName, val] of Object.entries(group)) {
      if (typeof val === "object" && val !== null) {
        const nextPrefix = prefix ? `${prefix}-${tokenName}` : tokenName;
        flattenPrimitiveScale(val, nextPrefix);
      } else {
        cssVariables[`--${prefix}-${tokenName}`] = val;
      }
    }
  };

  flattenPrimitiveScale(tokenData.primitive?.solid, "");
  flattenPrimitiveScale(tokenData.primitive?.alpha, "alpha");

  // Target the specific semantic mode (light or dark)
  const semantics = tokenData.semantic[mode];

  if (!semantics) {
    console.error(`Theme mode "${mode}" not found in tokens.`);
    return {};
  }

  // Loop through Contexts (neutral, danger) -> Categories (surface, text) -> Tokens
  for (const [context, categories] of Object.entries(semantics)) {
    for (const [category, tokens] of Object.entries(categories)) {
      // Handle nested structures vs flat strings (like overlay.scrim)
      if (typeof tokens === "object") {
        for (const [tokenName, val] of Object.entries(tokens)) {
          // Generates: --neutral-surface-primary
          const cssVarName = `--${context}-${category}-${tokenName}`;
          cssVariables[cssVarName] = resolveReference(val);
        }
      } else {
        // Generates: --overlay-scrim
        const cssVarName = `--${context}-${category}`;
        cssVariables[cssVarName] = resolveReference(tokens);
      }
    }
  }

  return cssVariables;
};
