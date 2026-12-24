import type { ComponentType } from "react";
import { Alert } from "./Alert.js";
import { AvatarGroup } from "./AvatarGroup.js";
import { Banner } from "./Banner.js";
import { EmptyState } from "./EmptyState.js";
import { EmptyTableState } from "./EmptyTableState.js";
import { ErrorState } from "./ErrorState.js";
import { Stat } from "./Stat.js";
import { SuccessConfirmation } from "./SuccessConfirmation.js";

export { Alert, type AlertProps, type AlertStatus, type AlertVariant } from "./Alert.js";
export { Banner, type BannerProps } from "./Banner.js";
export { EmptyState, type EmptyStateProps } from "./EmptyState.js";
export { ErrorState, type ErrorStateProps } from "./ErrorState.js";
export { SuccessConfirmation, type SuccessConfirmationItem, type SuccessConfirmationProps } from "./SuccessConfirmation.js";
export { Stat, type StatProps, type StatTrend } from "./Stat.js";
export { AvatarGroup, type AvatarGroupPerson, type AvatarGroupProps } from "./AvatarGroup.js";
export { EmptyTableState, type EmptyTableReason, type EmptyTableStateProps } from "./EmptyTableState.js";
export type { FeedbackAction } from "./internal.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const COMPOSITES_FEEDBACK_RENDERERS: Record<string, ComponentType<any>> = {
  alert: Alert,
  banner: Banner,
  "empty-state": EmptyState,
  "error-state": ErrorState,
  "success-confirmation": SuccessConfirmation,
  stat: Stat,
  "avatar-group": AvatarGroup,
  "empty-table-state": EmptyTableState,
};
