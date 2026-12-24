import type { ComponentType } from "react";
import { AppShell } from "./AppShell.js";
import { AuthLayout } from "./AuthLayout.js";
import { DashboardLayout } from "./DashboardLayout.js";
import { DetailLayout } from "./DetailLayout.js";
import { FormLayout } from "./FormLayout.js";
import { MarketingLayout } from "./MarketingLayout.js";
import { MarketingSection } from "./MarketingSection.js";

export { AppShell, APP_SHELL_COMPACT_BELOW, type AppShellHeaderState, type AppShellNavigationState, type AppShellNavToggleProps, type AppShellProps } from "./AppShell.js";
export { FormLayout, type FormLayoutProps, type FormLayoutWidth } from "./FormLayout.js";
export { DetailLayout, type DetailLayoutProps } from "./DetailLayout.js";
export { DashboardLayout, type DashboardLayoutProps, type DashboardWidget, type DashboardWidgetSpan } from "./DashboardLayout.js";
export { AuthLayout, type AuthLayoutProps, type AuthLayoutVariant } from "./AuthLayout.js";
export { MarketingLayout, type MarketingContainerWidth, type MarketingLayoutProps } from "./MarketingLayout.js";
export { MarketingSection, type MarketingSectionProps, type MarketingSectionTone } from "./MarketingSection.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const TEMPLATES_RENDERERS: Record<string, ComponentType<any>> = {
  "app-shell": AppShell,
  "form-layout": FormLayout,
  "detail-layout": DetailLayout,
  "dashboard-layout": DashboardLayout,
  "auth-layout": AuthLayout,
  "marketing-layout": MarketingLayout,
  "marketing-section": MarketingSection,
};
