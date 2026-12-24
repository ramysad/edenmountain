import type { CSSProperties, HTMLAttributes } from "react";
import { Icon } from "../Icon.js";
import { definedProps, useComponentProps } from "../runtime.js";
import { cx, mergeStyle } from "./internal.js";

export interface ProgressStep {
  label: string;
  description?: string;
}

export type ProgressStepState = "complete" | "current" | "upcoming";

export interface ProgressStepperProps extends HTMLAttributes<HTMLOListElement> {
  steps?: ProgressStep[];
  /** Current step, 1-based (overrides `currentStep`). A value past the last step marks every step complete. */
  current?: number;
  /** Schema property for the current step (1–8). */
  currentStep?: number;
  axis?: "vertical" | "horizontal";
  tone?: string;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Accessible name of the list. */
  label?: string;
  /** Visually hidden status text read after each step label. */
  statusLabels?: Partial<Record<ProgressStepState, string>>;
  recipe?: string;
}

export const DEFAULT_PROGRESS_STEPS: ProgressStep[] = [
  { label: "Cart", description: "3 items" },
  { label: "Shipping", description: "Address and delivery" },
  { label: "Payment", description: "Card or wallet" },
  { label: "Review", description: "Confirm and place order" },
];

const STATUS_LABELS: Record<ProgressStepState, string> = { complete: "completed", current: "current step", upcoming: "not started" };

/** Ordered list of steps; the current one carries aria-current="step" and each state has hidden status text. */
export function ProgressStepper({ steps = DEFAULT_PROGRESS_STEPS, current, currentStep, axis, tone, fullWidth, label, statusLabels, recipe, className, style, ...rest }: ProgressStepperProps) {
  const { values, style: tokens } = useComponentProps("progress-stepper", definedProps({ currentStep, axis, tone, label, fullWidth }), recipe);
  const active = Math.max(1, Math.floor(current ?? Number(values["currentStep"] ?? 1)));
  const status = { ...STATUS_LABELS, ...statusLabels };
  return (
    <div className={cx("uxms-progress-stepper", className)} style={mergeStyle(tokens, style)} data-axis={values["axis"] as string} data-full-width={values["fullWidth"] === true || undefined}>
      <ol {...rest} className="uxms-progress-stepper__list" aria-label={(values["label"] as string) || undefined} style={{ "--_count": steps.length } as CSSProperties}>
        {steps.map((step, index) => {
          const number = index + 1;
          const state: ProgressStepState = number < active ? "complete" : number === active ? "current" : "upcoming";
          return (
            <li key={`${number}-${step.label}`} className="uxms-progress-stepper__step" data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span className="uxms-progress-stepper__indicator" aria-hidden="true">
                {state === "complete" ? <Icon name="action.check" size="1.125em" /> : number}
              </span>
              <span className="uxms-progress-stepper__text">
                <span className="uxms-progress-stepper__label">
                  {step.label}
                  <span className="uxms-visually-hidden">, {status[state]}</span>
                </span>
                {step.description && <span className="uxms-progress-stepper__description">{step.description}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
