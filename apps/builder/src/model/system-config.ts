import { createEmptyConfiguration, type StudioConfiguration } from "@uxms/validation-engine";

/**
 * Values belong to the design system. Until the config server answers (or when it is off), Builder
 * renders the system's own defaults; the live configuration replaces this as soon as it arrives.
 */
export function emptySystemConfiguration(systemId: string, name: string): StudioConfiguration {
  return { ...createEmptyConfiguration("studio", name), systemId };
}
