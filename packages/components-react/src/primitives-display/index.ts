import type { ComponentType } from "react";
import { Avatar } from "./Avatar.js";
import { Badge } from "./Badge.js";
import { CodeBlock } from "./CodeBlock.js";
import { DescriptionList } from "./DescriptionList.js";
import { KeyValueRow } from "./KeyValueRow.js";
import { Link } from "./Link.js";
import { List } from "./List.js";
import { Media } from "./Media.js";
import { Price } from "./Price.js";
import { Rating } from "./Rating.js";
import { ListItem } from "./ListItem.js";
import { ProgressBar } from "./ProgressBar.js";
import { Skeleton } from "./Skeleton.js";
import { Spinner } from "./Spinner.js";
import { Table } from "./Table.js";
import { Tag } from "./Tag.js";

export { Link, type LinkProps } from "./Link.js";
export { Badge, type BadgeProps } from "./Badge.js";
export { Tag, type TagProps } from "./Tag.js";
export { Avatar, avatarInitials, type AvatarPresence, type AvatarProps, type AvatarSize } from "./Avatar.js";
export { Media, type MediaAspect, type MediaFit, type MediaOverlayType, type MediaProps, type VideoPlayback } from "./Media.js";
export { Price, type PriceProps } from "./Price.js";
export { Rating, type RatingProps } from "./Rating.js";
export { Spinner, type SpinnerProps } from "./Spinner.js";
export { ProgressBar, type ProgressBarProps } from "./ProgressBar.js";
export { Skeleton, type SkeletonProps } from "./Skeleton.js";
export { List, type ListProps } from "./List.js";
export { ListItem, type ListItemProps } from "./ListItem.js";
export { KeyValueRow, type KeyValueRowProps } from "./KeyValueRow.js";
export { DescriptionList, type DescriptionListItem, type DescriptionListProps } from "./DescriptionList.js";
export { CodeBlock, type CodeBlockProps } from "./CodeBlock.js";
export { Table, type SimpleTableColumn, type SimpleTableProps, type SimpleTableRow } from "./Table.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const PRIMITIVES_DISPLAY_RENDERERS: Record<string, ComponentType<any>> = {
  link: Link,
  badge: Badge,
  tag: Tag,
  avatar: Avatar,
  media: Media,
  price: Price,
  rating: Rating,
  spinner: Spinner,
  "progress-bar": ProgressBar,
  skeleton: Skeleton,
  list: List,
  "list-item": ListItem,
  "key-value-row": KeyValueRow,
  "description-list": DescriptionList,
  "code-block": CodeBlock,
  "simple-table": Table,
};
