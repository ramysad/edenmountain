import type { ComponentType } from "react";
import { Accordion } from "./Accordion.js";
import { Breadcrumb } from "./Breadcrumb.js";
import { ContextMenu } from "./ContextMenu.js";
import { Disclosure } from "./Disclosure.js";
import { DropdownMenu } from "./DropdownMenu.js";
import { Menu } from "./Menu.js";
import { NavigationItem } from "./NavigationItem.js";
import { Pagination } from "./Pagination.js";
import { Popover } from "./Popover.js";
import { ProgressStepper } from "./ProgressStepper.js";
import { SortControl } from "./SortControl.js";
import { Toast } from "./Toast.js";
import { Tooltip } from "./Tooltip.js";

export { Breadcrumb, DEFAULT_BREADCRUMB_ITEMS, type BreadcrumbItem, type BreadcrumbProps } from "./Breadcrumb.js";
export { Pagination, getPaginationRange, type PaginationLabels, type PaginationProps, type PaginationRangeItem } from "./Pagination.js";
export { NavigationItem, type NavigationItemProps } from "./NavigationItem.js";
export { ProgressStepper, DEFAULT_PROGRESS_STEPS, type ProgressStep, type ProgressStepState, type ProgressStepperProps } from "./ProgressStepper.js";
export { Tooltip, type TooltipDensity, type TooltipProps } from "./Tooltip.js";
export { Popover, type PopoverProps } from "./Popover.js";
export {
  Menu,
  DEFAULT_MENU_ITEMS,
  flattenMenuItems,
  initialMenuChecked,
  type MenuActionItem,
  type MenuCheckboxItem,
  type MenuCloseReason,
  type MenuEntry,
  type MenuGroupItem,
  type MenuItem,
  type MenuProps,
  type MenuRadioItem,
  type MenuSelectableItem,
  type MenuSeparatorItem,
} from "./Menu.js";
export { DropdownMenu, type DropdownMenuProps } from "./DropdownMenu.js";
export { ContextMenu, DEFAULT_CONTEXT_MENU_ITEMS, type ContextMenuProps } from "./ContextMenu.js";
export { Accordion, DEFAULT_ACCORDION_ITEMS, type AccordionItem, type AccordionProps } from "./Accordion.js";
export { Disclosure, type DisclosureProps } from "./Disclosure.js";
export {
  Toast,
  Toaster,
  ToastProvider,
  useToast,
  type ToastApi,
  type ToastOptions,
  type ToastProps,
  type ToastProviderProps,
  type ToastStatus,
  type ToasterProps,
  type ToasterToast,
} from "./Toast.js";
export { SortControl, DEFAULT_SORT_OPTIONS, type SortControlOption, type SortControlProps, type SortControlValue } from "./SortControl.js";
export type { OverlaySide } from "./internal.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const PRIMITIVES_NAVIGATION_RENDERERS: Record<string, ComponentType<any>> = {
  breadcrumb: Breadcrumb,
  pagination: Pagination,
  "navigation-item": NavigationItem,
  "progress-stepper": ProgressStepper,
  tooltip: Tooltip,
  popover: Popover,
  menu: Menu,
  "dropdown-menu": DropdownMenu,
  "context-menu": ContextMenu,
  accordion: Accordion,
  disclosure: Disclosure,
  toast: Toast,
  "sort-control": SortControl,
};
