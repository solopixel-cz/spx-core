import { cn } from "@/lib/utils";

/**
 * Logo SoloPixel (2026) — 3×3 zaoblené čtverečky, prázdný střed,
 * pravý horní mint (#5EEAD4) vyskočený nahoru doprava a pootočený o 4°.
 * Sedm čtverečků dědí barvu přes `currentColor` (navy na světlém, bílá na tmavém).
 * viewBox je o kousek větší než mřížka, aby se vyskočený pixel neořízl.
 */
export function PixelLogo({
  className,
  spin = false,
}: {
  className?: string;
  spin?: boolean;
}) {
  return (
    <svg
      viewBox="-1 -2.5 33 33"
      aria-hidden="true"
      className={cn(spin && "animate-[spin_1.6s_linear_infinite]", className)}
    >
      <g fill="currentColor">
        <rect x="0" y="0" width="10" height="10" rx="2" />
        <rect x="10" y="0" width="10" height="10" rx="2" />
        <rect x="0" y="10" width="10" height="10" rx="2" />
        <rect x="20" y="10" width="10" height="10" rx="2" />
        <rect x="0" y="20" width="10" height="10" rx="2" />
        <rect x="10" y="20" width="10" height="10" rx="2" />
        <rect x="20" y="20" width="10" height="10" rx="2" />
      </g>
      <rect
        x="20"
        y="0"
        width="10"
        height="10"
        rx="2"
        fill="#5EEAD4"
        transform="translate(0.8 -1.4) rotate(4 25 5)"
      />
    </svg>
  );
}
