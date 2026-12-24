import type { ComponentType } from "react";
import { Autocomplete } from "./Autocomplete.js";
import { BulkActionBar } from "./BulkActionBar.js";
import { ButtonGroup } from "./ButtonGroup.js";
import { Combobox } from "./Combobox.js";
import { ContactDetails } from "./ContactDetails.js";
import { FeatureCard } from "./FeatureCard.js";
import { FormField } from "./FormField.js";
import { LinkGroup } from "./LinkGroup.js";
import { MultiSelect } from "./MultiSelect.js";
import { NewsCard } from "./NewsCard.js";
import { ProductCard } from "./ProductCard.js";
import { PackageCard } from "./PackageCard.js";
import { SavedViewSelector } from "./SavedViewSelector.js";
import { SearchInput } from "./SearchInput.js";
import { SegmentedControl } from "./SegmentedControl.js";
import { SocialLinks } from "./SocialLinks.js";
import { UserCard } from "./UserCard.js";
import { TagInput } from "./TagInput.js";

export { FormField, type FormFieldControlProps, type FormFieldProps } from "./FormField.js";
export { SearchInput, type SearchInputProps } from "./SearchInput.js";
export { Combobox, type ComboboxOption, type ComboboxProps } from "./Combobox.js";
export { Autocomplete, type AutocompleteOption, type AutocompleteProps } from "./Autocomplete.js";
export { MultiSelect, type MultiSelectOption, type MultiSelectProps } from "./MultiSelect.js";
export { NewsCard, type NewsCardProps } from "./NewsCard.js";
export { ProductCard, type ProductCardProps } from "./ProductCard.js";
export { PackageCard, type PackageCardProps } from "./PackageCard.js";
export { TagInput, type TagInputProps } from "./TagInput.js";
export { SegmentedControl, type SegmentedControlOption, type SegmentedControlProps } from "./SegmentedControl.js";
export { ButtonGroup, type ButtonGroupProps } from "./ButtonGroup.js";
export { SavedViewSelector, type SavedView, type SavedViewSelectorProps } from "./SavedViewSelector.js";
export { BulkActionBar, type BulkAction, type BulkActionBarProps } from "./BulkActionBar.js";
export { LinkGroup, DEFAULT_LINK_GROUP_LINKS, type LinkGroupHeadingLevel, type LinkGroupLink, type LinkGroupProps } from "./LinkGroup.js";
export { SocialLinks, DEFAULT_SOCIAL_LINKS, readSocialLinks, type SocialLink, type SocialLinksProps, type SocialPlatform } from "./SocialLinks.js";
export { SOCIAL_PLATFORMS } from "./social-glyphs.js";
export { ContactDetails, type ContactDetailsProps } from "./ContactDetails.js";
export { FeatureCard, type FeatureCardProps } from "./FeatureCard.js";
export { UserCard, type UserCardProps } from "./UserCard.js";

/** Registry component id → React component, used by Layout Studio and generic renderers. */
export const COMPOSITES_RENDERERS: Record<string, ComponentType<any>> = {
  "form-field": FormField,
  "search-input": SearchInput,
  combobox: Combobox,
  autocomplete: Autocomplete,
  "multi-select": MultiSelect,
  "news-card": NewsCard,
  "product-card": ProductCard,
  "package-card": PackageCard,
  "feature-card": FeatureCard,
  "user-card": UserCard,
  "tag-input": TagInput,
  "segmented-control": SegmentedControl,
  "button-group": ButtonGroup,
  "saved-view-selector": SavedViewSelector,
  "bulk-action-bar": BulkActionBar,
  "link-group": LinkGroup,
  "social-links": SocialLinks,
  "contact-details": ContactDetails,
};
