export interface StatePreviewMetadata {
  studioDefaultValue?: unknown;
  studioStateArgs?: Record<string, Record<string, unknown>>;
}

const statePreviewByComponent = new Map<string, StatePreviewMetadata>();

export function registerStatePreviewMetadata(componentId: string, metadata: StatePreviewMetadata | undefined): void {
  if (!metadata?.studioStateArgs) return;
  const previous = statePreviewByComponent.get(componentId);
  statePreviewByComponent.set(componentId, {
    studioDefaultValue: metadata.studioDefaultValue ?? previous?.studioDefaultValue,
    studioStateArgs: { ...previous?.studioStateArgs, ...metadata.studioStateArgs },
  });
}

export function statePreviewArgTypesFor(componentId: string | undefined) {
  const metadata = componentId ? statePreviewByComponent.get(componentId) : undefined;
  return metadata ? { studioState: metadata } : undefined;
}