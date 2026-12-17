"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Minus } from "lucide-react";

interface CheckboxProps {
  checked?: boolean;
  /** Mezistav (část položek vybraná) — např. „vybrat vše" v hlavičce tabulky. */
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
}

/** Zaškrtávátko 17 px: zaškrtnuté navy s mint fajfkou (v tmavém režimu naopak). */
const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ checked = false, indeterminate = false, onCheckedChange, className, disabled, ...props }, ref) => {
    const on = checked || indeterminate;
    return (
      <button
        ref={ref}
        type="button"
        role="checkbox"
        aria-checked={indeterminate ? "mixed" : checked}
        disabled={disabled}
        onClick={() => onCheckedChange?.(!checked)}
        className={cn(
          "peer inline-flex size-[17px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] border-[#C9D3CF] bg-card transition-[background-color,border-color,box-shadow] duration-150 hover:border-foreground/50 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/35 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-input",
          on && "border-check bg-check text-check-foreground hover:border-check",
          className
        )}
        {...props}
      >
        {indeterminate ? (
          <Minus className="size-3" strokeWidth={3} />
        ) : (
          checked && (
            <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
              <path d="M2.2 6.4 4.8 9l5-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )
        )}
      </button>
    );
  }
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
