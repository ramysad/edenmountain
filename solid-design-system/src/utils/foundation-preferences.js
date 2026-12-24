const storageKey = "solid-design-system:foundation-overrides";
const variableNamePattern = /^--[a-z0-9-]+$/;

export const readFoundationOverrides = () => {
  const storedValue = localStorage.getItem(storageKey);
  if (storedValue === null) return {};

  const overrides = JSON.parse(storedValue);
  if (
    overrides === null ||
    typeof overrides !== "object" ||
    Array.isArray(overrides)
  ) {
    throw new Error("Saved foundation overrides must be an object.");
  }

  for (const [name, value] of Object.entries(overrides)) {
    if (!variableNamePattern.test(name) || typeof value !== "string") {
      throw new Error(`Invalid saved foundation override: ${name}`);
    }
  }

  return overrides;
};

export const applyFoundationOverrides = (overrides, element) => {
  for (const [name, value] of Object.entries(overrides)) {
    element.style.setProperty(name, value);
  }
};

export const saveFoundationOverrides = (overrides) => {
  localStorage.setItem(storageKey, JSON.stringify(overrides));
};

export const clearFoundationOverrides = (element) => {
  const overrides = readFoundationOverrides();
  for (const name of Object.keys(overrides)) {
    element.style.removeProperty(name);
  }
  localStorage.removeItem(storageKey);
};
