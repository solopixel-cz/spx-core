import { cn } from "@/lib/utils";

/** Pozice 3 × 3 mřížky: střed prázdný, pravý horní je mint pixel, který vyskočí. */
const CELLS = [0, 1, 3, 5, 6, 7, 8];

/** Ilustrace prázdného stavu: SoloPixel mřížka s vyskočeným mint pixelem. */
export function PixelGrid({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative grid size-[84px] grid-cols-3 gap-[7px]", className)}>
      {CELLS.map((i) => (
        <span
          key={i}
          className="rounded-[7px] bg-[#E4E9E7] dark:bg-[#1F2A3F]"
          style={{ gridRow: Math.floor(i / 3) + 1, gridColumn: (i % 3) + 1 }}
        />
      ))}
      <span className="animate-pixel-pop col-start-3 row-start-1 rounded-[7px] bg-mint" />
    </span>
  );
}

interface EmptyStateProps {
  title: string;
  /** Jedna věta: co tu bude. */
  description?: React.ReactNode;
  /** První krok (tlačítko). */
  action?: React.ReactNode;
  className?: string;
}

/**
 * Prázdný stav (README, Prázdný stav): mřížka 3 × 3 s vyskočeným pixelem,
 * nadpis, jedna věta, co tu bude, a tlačítko, jak začít.
 */
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex animate-rise flex-col items-center rounded-[20px] border bg-card px-6 py-10 text-center", className)}>
      <PixelGrid />
      <h3 className="mt-6 font-heading text-xl font-extrabold tracking-[-0.4px] text-balance">{title}</h3>
      {description && <p className="mt-2 max-w-[44ch] text-sm leading-relaxed text-balance text-muted-foreground">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
