import { cn } from "@/lib/utils";

/**
 * KPI karta (README, KPI karta): ikona + popisek, velké číslo, pod ním změna nebo věta.
 * - `tone="alert"`: problém (po splatnosti), světle červený podklad,
 * - `tone="mint"`: chce akci, nejvýš jedna na obrazovku a jen když je co dělat.
 */
export function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = "default",
  className,
  style,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "default" | "alert" | "mint";
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={style}
      className={cn(
        "relative min-w-0 overflow-hidden rounded-2xl border bg-card px-[18px] py-4",
        tone === "alert" && "border-[color-mix(in_oklab,var(--st-red-dot)_35%,transparent)] bg-[var(--st-red-bg)]",
        tone === "mint" && "border-mint bg-mint text-navy",
        className
      )}
    >
      <p
        className={cn(
          "flex items-center gap-[7px] text-[13px] font-semibold text-muted-foreground",
          tone === "alert" && "text-[var(--st-red-fg)]",
          tone === "mint" && "text-navy"
        )}
      >
        {Icon && <Icon className="size-4 shrink-0" />}
        {label}
      </p>
      <p
        className={cn(
          "mt-2.5 mb-1.5 truncate font-heading text-[30px] leading-none font-extrabold tracking-[-1px] tabular-nums",
          tone === "alert" && "text-[var(--st-red-fg)]"
        )}
      >
        {value}
      </p>
      {sub && (
        <div className={cn("truncate text-[13px] text-muted-foreground", tone === "mint" && "font-semibold text-navy")}>{sub}</div>
      )}
    </div>
  );
}

/** Mřížka KPI karet: 4 (nebo méně) vedle sebe, na mobilu pod sebou. */
export function KpiGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4", className)}>{children}</div>;
}
