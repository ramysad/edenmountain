import { DesignerControls, GLOBALS } from "@uxms/storybook-addon-studio/inspector";
import type { IconPack, IconWeight } from "@uxms/icon-engine";
import { useMemo } from "react";
import type { FieldSet } from "../model/controls.js";
import type { Workspace } from "../model/workspace.js";

export interface FieldControlsProps {
  set: FieldSet;
  workspace: Workspace;
  apply(next: Workspace, options?: { key?: string }): void;
  /** The edited element; typing in one field of it is one undo step, and the panel resets per element. */
  scope: string;
  dir: "ltr" | "rtl";
  iconContext?: { pack: IconPack; weight: IconWeight };
  category?: string;
  excludeCategory?: string;
  title?: string;
  collapsible?: boolean;
  hideSearch?: boolean;
  emptyMessage?: string;
  /** Every change and reset, including choices that only change the inspector. */
  onLocal?(key: string, value: unknown): void;
}

/**
 * A field set rendered by the Studio's own Controls (`DesignerControls`): the same rows, search, categories, switches,
 * segments, swatch menus, numeric inputs, Auto values and inline reset as the Studio inspector.
 */
export function FieldControls({ set, workspace, apply, scope, dir, iconContext, category, excludeCategory, title, collapsible = false, hideSearch = false, emptyMessage, onLocal }: FieldControlsProps) {
  const { fields, context } = set;
  const argTypes = useMemo(() => Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.type])), [fields]);
  const args: Record<string, unknown> = { ...context };
  const initialArgs: Record<string, unknown> = { ...context };
  const fieldErrors: Record<string, string> = {};
  for (const [key, field] of Object.entries(fields)) {
    args[key] = field.value;
    initialArgs[key] = field.initial;
    if (field.error) fieldErrors[key] = field.error;
  }
  const commit = (next: Workspace, typing?: string) => {
    if (next !== workspace) apply(next, typing ? { key: `field:${scope}:${typing}` } : {});
  };
  return (
    <DesignerControls
      key={scope}
      args={args}
      initialArgs={initialArgs}
      argTypes={argTypes}
      globals={{ [GLOBALS.dir]: dir }}
      {...(category ? { category, title: title ?? category, caption: "", hideCategoryHeadings: true } : {})}
      {...(excludeCategory ? { excludeCategory } : {})}
      {...(iconContext ? { iconContext } : {})}
      {...(emptyMessage ? { emptyMessage } : {})}
      collapsibleCategories={collapsible}
      hideSearch={hideSearch}
      hideResetAction
      fieldErrors={fieldErrors}
      validateField={(key, value) => fields[key]?.validate?.(value)}
      onChange={(patch) => {
        let next = workspace;
        let typing: string | undefined;
        for (const [key, value] of Object.entries(patch)) {
          const field = fields[key];
          if (!field) continue;
          onLocal?.(key, value);
          if (field.local?.(value)) continue;
          next = field.write(next, value);
          if (field.typing) typing = key;
        }
        commit(next, typing);
      }}
      onReset={(keys) => {
        let next = workspace;
        for (const key of keys ?? Object.keys(fields)) {
          const field = fields[key];
          if (!field) continue;
          onLocal?.(key, undefined);
          next = field.write(next, undefined);
        }
        commit(next);
      }}
    />
  );
}
