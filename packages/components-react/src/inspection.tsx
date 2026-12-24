import { createContext, type ReactNode } from "react";
import type { PropertyValues } from "@uxms/property-registry";

export interface InspectionInstance {
  id: string;
  component: string;
  values: PropertyValues;
  authored: PropertyValues;
}

export interface StudioInspectionOptions {
  overrides: Record<string, PropertyValues>;
  onRegister: (instance: InspectionInstance) => void;
  onUnregister: (id: string) => void;
}

export const StudioInspectionContext = createContext<StudioInspectionOptions | undefined>(undefined);

export function StudioInspectionProvider({ value, children }: { value: StudioInspectionOptions; children?: ReactNode }) {
  return <StudioInspectionContext.Provider value={value}>{children}</StudioInspectionContext.Provider>;
}