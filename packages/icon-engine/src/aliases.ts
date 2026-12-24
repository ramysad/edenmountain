/**
 * Semantic icon aliases. Each alias names the equivalent glyph in every supported library.
 * Adding an alias requires re-running `npm run icons:generate -w @uxms/icon-engine`.
 */
export type IconPack = "lucide" | "material" | "phosphor" | "heroicons" | "tabler" | "carbon";
export type IconWeight = "light" | "regular" | "bold" | "fill";

export interface IconAliasDefinition {
  alias: string;
  label: string;
  keywords: string[];
  /** Directional glyphs flip horizontally in RTL layouts. */
  mirrorInRtl: boolean;
  names: Record<IconPack, string>;
}

type PackNames = [lucide: string, material: string, phosphor: string, heroicons: string, tabler: string, carbon: string];
const a = (alias: string, label: string, [lucide, material, phosphor, heroicons, tabler, carbon]: PackNames, keywords: string[] = [], mirrorInRtl = false): IconAliasDefinition => ({
  alias,
  label,
  keywords,
  mirrorInRtl,
  names: { lucide, material, phosphor, heroicons, tabler, carbon },
});

export const ICON_ALIASES: readonly IconAliasDefinition[] = [
  a("action.add", "Add", ["plus", "add", "plus", "plus", "plus", "add"], ["create", "new"]),
  a("action.close", "Close", ["x", "close", "x", "x-mark", "x", "close"], ["dismiss", "cancel"]),
  a("action.search", "Search", ["search", "search", "magnifying-glass", "magnifying-glass", "search", "search"], ["find"]),
  a("action.arrow-forward", "Arrow forward", ["arrow-right", "arrow-forward", "arrow-right", "arrow-right", "arrow-right", "arrow-right"], ["next", "continue"], true),
  a("action.arrow-back", "Arrow back", ["arrow-left", "arrow-back", "arrow-left", "arrow-left", "arrow-left", "arrow-left"], ["previous", "back"], true),
  a("action.check", "Check", ["check", "check", "check", "check", "check", "checkmark"], ["confirm", "done"]),
  a("action.download", "Download", ["download", "download", "download-simple", "arrow-down-tray", "download", "download"], ["save"]),
  a("action.external", "External link", ["external-link", "open-in-new", "arrow-square-out", "arrow-top-right-on-square", "external-link", "launch"], ["open", "new window"], true),
  a("action.delete", "Delete", ["trash-2", "delete", "trash", "trash", "trash", "trash-can"], ["remove", "bin"]),
  a("action.settings", "Settings", ["settings", "settings", "gear", "cog-6-tooth", "settings", "settings"], ["preferences"]),
  a("action.loading", "Loading", ["loader-circle", "progress-activity", "spinner", "arrow-path", "loader-2", "in-progress"], ["busy", "spinner"]),
  a("status.info", "Information", ["info", "info", "info", "information-circle", "info-circle", "information"], ["help"]),
  a("status.warning", "Warning", ["triangle-alert", "warning", "warning", "exclamation-triangle", "alert-triangle", "warning-alt"], ["caution"]),
  a("status.error", "Error", ["circle-alert", "error", "warning-circle", "exclamation-circle", "alert-circle", "warning"], ["problem"]),
  a("status.success", "Success", ["circle-check", "check-circle", "check-circle", "check-circle", "circle-check", "checkmark-outline"], ["ok"]),
  a("object.mail", "Mail", ["mail", "mail", "envelope-simple", "envelope", "mail", "email"], ["email", "message"]),
  a("object.phone", "Phone", ["phone", "call", "phone", "phone", "phone", "phone"], ["call", "telephone"]),
  a("object.user", "User", ["user", "person", "user", "user", "user", "user"], ["account", "profile"]),
  a("object.calendar", "Calendar", ["calendar", "calendar-month", "calendar-blank", "calendar", "calendar", "calendar"], ["date", "event"]),
  a("object.star", "Star", ["star", "star", "star", "star", "star", "star"], ["favorite", "rating"]),
  a("object.heart", "Heart", ["heart", "favorite", "heart", "heart", "heart", "favorite"], ["like", "love"]),
  a("object.lock", "Lock", ["lock", "lock", "lock", "lock-closed", "lock", "locked"], ["secure", "private"]),
  a("object.cart", "Cart", ["shopping-cart", "shopping-cart", "shopping-cart", "shopping-cart", "shopping-cart", "shopping-cart"], ["basket", "shop", "checkout"]),
  a("object.globe", "Globe", ["globe", "language", "globe", "globe-alt", "world", "earth"], ["world", "language"]),
  a("object.location", "Location", ["map-pin", "location-on", "map-pin", "map-pin", "map-pin", "location"], ["address", "map", "place", "pin"]),
  a("nav.menu", "Menu", ["menu", "menu", "list", "bars-3", "menu-2", "menu"], ["hamburger"]),
  a("nav.chevron-down", "Chevron down", ["chevron-down", "keyboard-arrow-down", "caret-down", "chevron-down", "chevron-down", "chevron-down"], ["expand"]),
  a("nav.chevron-up", "Chevron up", ["chevron-up", "keyboard-arrow-up", "caret-up", "chevron-up", "chevron-up", "chevron-up"], ["collapse"]),
  a("nav.chevron-back", "Chevron back", ["chevron-left", "chevron-left", "caret-left", "chevron-left", "chevron-left", "chevron-left"], ["previous", "left"], true),
  a("nav.chevron-forward", "Chevron forward", ["chevron-right", "chevron-right", "caret-right", "chevron-right", "chevron-right", "chevron-right"], ["next", "right"], true),
  a("nav.first", "First page", ["chevrons-left", "keyboard-double-arrow-left", "caret-double-left", "chevron-double-left", "chevrons-left", "page-first"], ["start"], true),
  a("nav.last", "Last page", ["chevrons-right", "keyboard-double-arrow-right", "caret-double-right", "chevron-double-right", "chevrons-right", "page-last"], ["end"], true),
  a("nav.more", "More", ["ellipsis", "more-horiz", "dots-three", "ellipsis-horizontal", "dots", "overflow-menu-horizontal"], ["overflow", "ellipsis", "actions"]),
  a("nav.home", "Home", ["house", "home", "house", "home", "home", "home"], ["house", "start"]),
  a("nav.sidebar", "Sidebar", ["panel-left", "side-navigation", "sidebar", "view-columns", "layout-sidebar", "side-panel-open"], ["panel", "navigation"], true),
  a("action.copy", "Copy", ["copy", "content-copy", "copy", "document-duplicate", "copy", "copy"], ["duplicate", "clipboard"]),
  a("action.edit", "Edit", ["pencil", "edit", "pencil-simple", "pencil", "pencil", "edit"], ["pencil", "change"]),
  a("action.filter", "Filter", ["funnel", "filter-alt", "funnel", "funnel", "filter", "filter"], ["funnel", "refine"]),
  a("action.sort", "Sort", ["arrow-up-down", "swap-vert", "arrows-down-up", "arrows-up-down", "arrows-sort", "arrows-vertical"], ["order"]),
  a("action.sort-ascending", "Sort ascending", ["arrow-up", "arrow-upward", "arrow-up", "arrow-up", "arrow-up", "arrow-up"], ["up"]),
  a("action.sort-descending", "Sort descending", ["arrow-down", "arrow-downward", "arrow-down", "arrow-down", "arrow-down", "arrow-down"], ["down"]),
  a("action.upload", "Upload", ["upload", "upload", "upload-simple", "arrow-up-tray", "upload", "upload"], ["attach", "import"]),
  a("action.remove", "Remove", ["minus", "remove", "minus", "minus", "minus", "subtract"], ["minus", "decrement"]),
  a("action.drag", "Drag handle", ["grip-vertical", "drag-indicator", "dots-six-vertical", "ellipsis-vertical", "grip-vertical", "draggable"], ["grip", "reorder"]),
  a("action.refresh", "Refresh", ["refresh-cw", "refresh", "arrow-clockwise", "arrow-path", "refresh", "renew"], ["reload", "retry"]),
  a("action.show", "Show", ["eye", "visibility", "eye", "eye", "eye", "view"], ["eye", "visible", "reveal"]),
  a("action.hide", "Hide", ["eye-off", "visibility-off", "eye-slash", "eye-slash", "eye-off", "view-off"], ["eye", "invisible", "conceal"]),
  a("action.sign-out", "Sign out", ["log-out", "logout", "sign-out", "arrow-right-start-on-rectangle", "logout", "logout"], ["logout", "exit"], true),
  a("action.undo", "Undo", ["undo-2", "undo", "arrow-counter-clockwise", "arrow-uturn-left", "arrow-back-up", "undo"], ["revert", "back"], true),
  a("object.file", "File", ["file", "description", "file", "document", "file", "document"], ["document"]),
  a("object.folder", "Folder", ["folder", "folder", "folder", "folder", "folder", "folder"], ["directory"]),
  a("object.image", "Image", ["image", "image", "image", "photo", "photo", "image"], ["photo", "picture"]),
  a("object.bell", "Notifications", ["bell", "notifications", "bell", "bell", "bell", "notification"], ["bell", "alert"]),
  a("object.dashboard", "Dashboard", ["layout-dashboard", "dashboard", "squares-four", "squares-2x2", "layout-dashboard", "dashboard"], ["overview", "grid"]),
  a("object.chart", "Chart", ["chart-column", "bar-chart", "chart-bar", "chart-bar", "chart-bar", "chart-bar"], ["analytics", "report"]),
  a("object.tag", "Tag", ["tag", "sell", "tag", "tag", "tag", "tag"], ["label", "category"]),
  a("object.clock", "Time", ["clock", "schedule", "clock", "clock", "clock", "time"], ["clock", "schedule"]),
  a("object.link", "Link", ["link", "link", "link", "link", "link", "link"], ["url", "chain"]),
  a("action.share", "Share", ["share", "ios-share", "export", "arrow-up-on-square", "share-2", "share"], ["send", "export"]),
  a("object.bookmark", "Bookmark", ["bookmark", "bookmark", "bookmark", "bookmark", "bookmark", "bookmark"], ["save", "favorite"]),
  a("object.team", "Team", ["users", "group", "users", "user-group", "users", "user-multiple"], ["users", "people", "members"]),
  a("object.code", "Code", ["code", "code", "code", "code-bracket", "code", "code"], ["developer", "source"]),
  a("object.inbox", "Inbox", ["inbox", "inbox", "tray", "inbox", "inbox", "email"], ["messages", "tray"]),
  a("object.command", "Command", ["command", "keyboard-command-key", "command", "command-line", "command", "terminal"], ["shortcut", "keyboard"]),
  a("status.help", "Help", ["circle-help", "help", "question", "question-mark-circle", "help", "help"], ["question", "support"]),
  a("status.empty", "Empty", ["package-open", "inventory-2", "package", "archive-box", "package", "box"], ["box", "nothing", "no results"]),
];
