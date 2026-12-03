import Link from "next/link";
import { cn } from "@/lib/utils";

/** Iniciály ze jména („Jana Malá“ → JM). */
export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name.slice(0, 2) || "?").toUpperCase();
}

/** Avatar s iniciálami: zaoblení 10, mint-soft podklad, teal text. */
export function InitialsAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-mint-soft text-xs font-bold text-teal",
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/**
 * První sloupec tabulky (README, Tabulka): avatar s iniciálami, jméno tučně
 * a pod ním firma šedě. Jméno je odkaz na detail, když je `href`, nebo
 * otevře rychlý náhled, když je `onPreview` (README: klik na jméno).
 */
export function NameCell({
  name,
  sub,
  href,
  onPreview,
  className,
}: {
  name: string;
  sub?: React.ReactNode;
  href?: string;
  onPreview?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <InitialsAvatar name={name} />
      <div className="min-w-0 leading-tight">
        {onPreview ? (
          <PreviewName name={name} onPreview={onPreview} className="block max-w-full truncate" />
        ) : href ? (
          <Link href={href} className="block truncate font-bold hover:underline">
            {name}
          </Link>
        ) : (
          <span className="block truncate font-bold">{name}</span>
        )}
        {sub && <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{sub}</span>}
      </div>
    </div>
  );
}

/** Jméno jako tlačítko rychlého náhledu; mezerník na řádku tabulky ho najde přes `data-quick-preview`. */
export function PreviewName({ name, onPreview, className }: { name: string; onPreview: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-quick-preview
      onClick={onPreview}
      title="Rychlý náhled (mezerník)"
      className={cn("rounded-sm text-left font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      {name}
    </button>
  );
}
