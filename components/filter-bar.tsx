"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Jedna řada filtrů nad tabulkou (README, Filtry): čipy pro hlavní pohledy,
 * hledání a výběry pro další filtry. Na mobilu se zalamuje.
 */
export function FilterBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
    </div>
  );
}

export interface ChipOption<K extends string = string> {
  key: K;
  label: string;
  /** Počet položek v pohledu; když chybí, čip je bez počtu. */
  count?: number;
}

/** Čipy hlavních pohledů s počty („Moji 37“): aktivní navy s mint počtem. */
export function FilterChips<K extends string>({
  options,
  value,
  onChange,
  label = "Pohled",
  className,
}: {
  options: ChipOption<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Popis skupiny pro čtečky. */
  label?: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-foreground/80 hover:border-foreground/40 hover:text-foreground"
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <em className={cn("not-italic tabular-nums", on ? "text-mint dark:text-navy" : "text-muted-foreground")}>
                {o.count}
              </em>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Hledání v řadě filtrů (260 px, s lupou). */
export function FilterSearch({
  value,
  onChange,
  placeholder = "Hledat…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full sm:w-[260px]", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder.replace(/…$/, "")}
        className="h-9 rounded-lg border bg-card pl-9 text-sm md:text-sm"
      />
    </div>
  );
}

/**
 * Výběr dalšího filtru. Bez filtru ukazuje jen název („Stav“), s filtrem
 * název i hodnotu („Stav: Reaguje“) a navy okraj.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allValue = "all",
  allLabel,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  allValue?: string;
  /** Položka „vše“ v nabídce, výchozí podle názvu („Stav: vše“). */
  allLabel?: string;
  className?: string;
}) {
  const active = value !== allValue;
  const items: Record<string, string> = {
    [allValue]: label,
    ...Object.fromEntries(options.map((o) => [o.value, `${label}: ${o.label}`])),
  };
  return (
    <Select items={items} value={value} onValueChange={(v) => v !== null && onChange(v)}>
      <SelectTrigger
        size="sm"
        aria-label={label}
        className={cn(
          "h-9 max-w-[240px] rounded-lg border bg-card pr-2.5 pl-3 text-[13.5px] font-semibold",
          active && "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)] hover:border-foreground",
          className
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectItem value={allValue}>{allLabel ?? `${label}: vše`}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Přepínač pohledu (seznam / nástěnka, týden / měsíc): bílá pilulka, aktivní navy. */
export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Array<{ key: K; label: string; icon?: React.ComponentType<{ className?: string }> }>;
  value: K;
  onChange: (key: K) => void;
  /** Popis skupiny pro čtečky. */
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex gap-0.5 rounded-full border bg-card p-1", className)}>
      {options.map((o) => {
        const on = o.key === value;
        const Icon = o.icon;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            onClick={() => onChange(o.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
              on ? "bg-primary text-primary-foreground" : "hover:text-foreground"
            )}
          >
            {Icon && <Icon className="size-4" />}
            <span className={Icon ? "max-sm:hidden" : undefined}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
