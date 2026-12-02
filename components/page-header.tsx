"use client";

import { usePathname } from "next/navigation";
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";
import { navMatch } from "@/lib/nav";

/** Nadpis stránky: Bricolage 800, 32 / 1.05, −1 px (na mobilu 28). */
export const pageTitleClass = "font-heading text-[28px] leading-[1.05] font-extrabold tracking-[-1px] md:text-[32px]";

interface PageHeaderProps {
  title: React.ReactNode;
  /** Jedna věta pod nadpisem: co tu je a proč. */
  description?: React.ReactNode;
  /** Vpravo: sekundární tlačítka + jedno primární. */
  action?: React.ReactNode;
  /**
   * Drobečky nad titulkem. Výchozí = sekce menu › stránka (podle cesty),
   * `false` = bez drobečků (stránka má vlastní `<Breadcrumbs>` nebo je to Dashboard).
   */
  crumbs?: Crumb[] | false;
  /** Pod titulkem: záložky, filtry (leží na plátně, ne v bílém povrchu). */
  children?: React.ReactNode;
  className?: string;
}

/** Hlavička stránky na plátně: drobečky, nadpis, věta pod ním a akce vpravo. */
export function PageHeader({ title, description, action, crumbs, children, className }: PageHeaderProps) {
  const pathname = usePathname();
  const items = crumbs === undefined ? sectionCrumbs(pathname) : crumbs;
  return (
    <div className={cn("animate-rise space-y-4", className)}>
      <div className="space-y-1.5">
        {items && items.length > 0 && <Breadcrumbs items={items} />}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className={pageTitleClass}>{title}</h1>
            {description && <p className="mt-1.5 max-w-[62ch] text-[15px] text-muted-foreground">{description}</p>}
          </div>
          {action && <div data-page-actions className="flex flex-wrap items-center gap-2.5">{action}</div>}
        </div>
      </div>
      {children}
    </div>
  );
}

function sectionCrumbs(pathname: string): Crumb[] | null {
  const match = navMatch(pathname);
  // Bez sekce (Nastavení) by drobeček jen opakoval titulek.
  if (!match?.group.title) return null;
  return [{ label: match.group.title }, { label: match.item.label, href: match.item.href }];
}
