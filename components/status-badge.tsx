"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { type StatusColor, getStatusColor, getStatusLabel, statusColorClasses, statusDotClasses } from "@/lib/status";

interface StatusBadgeProps {
  map: Record<string, { label: string; color: StatusColor }>;
  value: string;
  className?: string;
}

/**
 * Pilulka stavu se čtverečkem (zaoblení 8). Stav nikdy jen barvou, vždy s textem.
 * Při změně hodnoty pilulka krátce poskočí a čtvereček se pootočí (ne při načtení).
 */
export function StatusBadge({ map, value, className }: StatusBadgeProps) {
  const [shown, setShown] = useState(value);
  const [changes, setChanges] = useState(0);
  if (shown !== value) {
    setShown(value);
    setChanges((n) => n + 1);
  }
  const color = getStatusColor(map, value);
  const popped = changes > 0;
  return (
    <span
      key={changes}
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-md py-[3px] pr-2 pl-[7px] text-[12.5px] leading-[18px] font-bold whitespace-nowrap",
        statusColorClasses[color],
        popped && "animate-pop",
        className
      )}
    >
      <i
        aria-hidden="true"
        className={cn(
          "block size-[7px] shrink-0 rounded-[2px]",
          statusDotClasses[color],
          popped && "animate-pop-dot"
        )}
      />
      {getStatusLabel(map, value)}
    </span>
  );
}
