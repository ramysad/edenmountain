import type { ComponentType } from "react";
import { ActionPanel } from "./ActionPanel.js";
import { CommandPalette } from "./CommandPalette.js";
import { ConfirmDialog } from "./ConfirmDialog.js";
import { Drawer } from "./Drawer.js";
import { Footer } from "./Footer.js";
import { MainNavigation } from "./MainNavigation.js";
import { PageHeader } from "./PageHeader.js";
import { SideNavigation } from "./SideNavigation.js";
import { Toolbar } from "./Toolbar.js";
import { TopBar } from "./TopBar.js";

export { SideNavigation, DEFAULT_SIDE_NAVIGATION_SECTIONS, type SideNavigationItem, type SideNavigationProps, type SideNavigationSection } from "./SideNavigation.js";
export { TopBar, DEFAULT_TOP_BAR_LINKS, DEFAULT_TOP_BAR_USER, DEFAULT_USER_MENU_ITEMS, type TopBarLink, type TopBarProps, type TopBarUser } from "./TopBar.js";
export {
  MainNavigation,
  DEFAULT_MAIN_NAVIGATION_ITEMS,
  DEFAULT_MAIN_NAVIGATION_UTILITY_LINKS,
  DEFAULT_MAIN_NAVIGATION_UTILITY_ACTIONS,
  readMainNavigationUtilityActions,
  type MainNavigationFeatured,
  type MainNavigationItem,
  type MainNavigationLayout,
  type MainNavigationLink,
  type MainNavigationLinkAlign,
  type MainNavigationProps,
  type MainNavigationSearchStyle,
  type MainNavigationSection,
  type MainNavigationUtilityAction,
} from "./MainNavigation.js";
export { EdenMainNavigation, DEFAULT_EDEN_MAIN_NAVIGATION_ITEMS, type EdenMainNavigationProps } from "./EdenMainNavigation.js";
export { Footer, DEFAULT_FOOTER_GROUPS, DEFAULT_FOOTER_LEGAL_LINKS, type FooterAppearance, type FooterGroup, type FooterProps } from "./Footer.js";
export { PageHeader, type PageHeaderAction, type PageHeaderMeta, type PageHeaderProps } from "./PageHeader.js";
export { Toolbar, DEFAULT_TOOLBAR_ITEMS, type ToolbarItem, type ToolbarProps } from "./Toolbar.js";
export { Drawer, type DrawerProps, type DrawerSide } from "./Drawer.js";
export { CommandPalette, DEFAULT_COMMANDS, filterCommands, type CommandPaletteCommand, type CommandPaletteProps } from "./CommandPalette.js";
export { ActionPanel, DEFAULT_ACTION_PANEL_SECTIONS, type ActionPanelAction, type ActionPanelProps, type ActionPanelSection } from "./ActionPanel.js";
export { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const COMPLEX_NAVIGATION_RENDERERS: Record<string, ComponentType<any>> = {
  "side-navigation": SideNavigation,
  "top-bar": TopBar,
  "main-navigation": MainNavigation,
  footer: Footer,
  "page-header": PageHeader,
  toolbar: Toolbar,
  drawer: Drawer,
  "command-palette": CommandPalette,
  "action-panel": ActionPanel,
  "confirm-dialog": ConfirmDialog,
};
