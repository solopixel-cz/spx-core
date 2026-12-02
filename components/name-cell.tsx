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
 * a pod ním firma šedě. Jméno je odkaz na detail, když je `href`.
 */
export function NameCell({
  name,
  sub,
  href,
  className,
}: {
  name: string;
  sub?: React.ReactNode;
  href?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <InitialsAvatar name={name} />
      <div className="min-w-0 leading-tight">
        {href ? (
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
