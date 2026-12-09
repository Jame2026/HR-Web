/*
 * From Uiverse.io by elijahgummer - https://uiverse.io/elijahgummer/friendly-wombat-2
 * MIT License, Copyright (c) Farrel Putra - https://x.com/farrelput/status/1788771619344920729
 *
 * Styles live in "styles/uiverse-wipe-checkbox.css" as global CSS.
 * Checkmark and input must stay direct siblings so the CSS
 * "input:checked ~ .uiverse-wipe-checkmark" selectors keep working.
 */
import * as React from "react";
import { cn } from "@/lib/utils";

export interface WipeCheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Applied to the outer label that carries the global checkbox styles. */
  className?: string;
}

const WipeCheckbox = React.forwardRef<HTMLInputElement, WipeCheckboxProps>(
  ({ className, ...props }, ref) => (
    <label className={cn("uiverse-wipe-checkbox", className)}>
      <input ref={ref} type="checkbox" {...props} />
      <div className="uiverse-wipe-checkmark" aria-hidden="true" />
    </label>
  )
);
WipeCheckbox.displayName = "WipeCheckbox";

export { WipeCheckbox };
