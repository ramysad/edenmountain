export type FoundationSystem = "solid";

export interface FoundationGuideEntry {
  summary: string;
  source: string;
  story: string;
}

export interface ComponentFoundationEntry {
  foundations: string[];
  source: string;
  story: string;
}

export const FOUNDATION_GUIDES: Record<FoundationSystem, Record<string, FoundationGuideEntry>>;
export const COMPONENT_FOUNDATIONS: Record<FoundationSystem, Record<string, ComponentFoundationEntry>>;
export function foundationStoryDocumentation(system: FoundationSystem, category: string): string;
export function componentStoryDocumentation(system: FoundationSystem, name: string): string;