import type { ComponentType } from "react";
import { Cluster } from "./Cluster.js";
import { Container } from "./Container.js";
import { Divider } from "./Divider.js";
import { Grid } from "./Grid.js";
import { Inline } from "./Inline.js";
import { Spacer } from "./Spacer.js";
import { Stack } from "./Stack.js";
import { VisuallyHidden } from "./VisuallyHidden.js";

export { Stack, type StackProps } from "./Stack.js";
export { Inline, type InlineProps } from "./Inline.js";
export { Cluster, type ClusterProps } from "./Cluster.js";
export { Grid, type GridProps } from "./Grid.js";
export { Container, type ContainerProps } from "./Container.js";
export { Divider, type DividerProps } from "./Divider.js";
export { Spacer, type SpacerProps } from "./Spacer.js";
export { VisuallyHidden, type VisuallyHiddenProps } from "./VisuallyHidden.js";
export type { LayoutAlign, LayoutElement, LayoutJustify } from "./internal.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const PRIMITIVES_LAYOUT_RENDERERS: Record<string, ComponentType<any>> = {
  stack: Stack,
  inline: Inline,
  cluster: Cluster,
  grid: Grid,
  container: Container,
  divider: Divider,
  spacer: Spacer,
  "visually-hidden": VisuallyHidden,
};
