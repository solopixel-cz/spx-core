"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AppVersion } from "@/components/app-version";
import { UserMenu, type MenuUser } from "@/components/user-menu";
import { navGroups, navItemVisible, type NavFeature, type NavItem, type UserRole } from "@/lib/nav";
import type { NavCounts } from "@/lib/nav-counts";

/** Logo SoloPixel: mřížka 3 × 3 bez středu, mint pixel vpravo nahoře vyskočený (při najetí víc). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="-1 -2.5 33 33" aria-hidden="true" className={className}>
      <g className="fill-navy dark:fill-white">
        <rect x="0" y="0" width="10" height="10" rx="2" />
        <rect x="10" y="0" width="10" height="10" rx="2" />
        <rect x="0" y="10" width="10" height="10" rx="2" />
        <rect x="20" y="10" width="10" height="10" rx="2" />
        <rect x="0" y="20" width="10" height="10" rx="2" />
        <rect x="10" y="20" width="10" height="10" rx="2" />
        <rect x="20" y="20" width="10" height="10" rx="2" />
      </g>
      <g className="origin-[25px_5px] transition-transform duration-200 ease-(--ease-pixel) group-hover/brand:translate-x-[1.4px] group-hover/brand:-translate-y-[1.6px] group-hover/brand:rotate-[5deg]">
        <rect x="20" y="0" width="10" height="10" rx="2" fill="#5EEAD4" transform="translate(0.8 -1.4) rotate(4 25 5)" />
      </g>
    </svg>
  );
}

/** Logo + štítek Core (světlá teal s tmavým textem, v tmavém mint na navy). */
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="SPX Core, dashboard"
      className={cn("group/brand flex items-center gap-2.5 rounded-xl px-2 py-1 text-foreground outline-none focus-visible:ring-4 focus-visible:ring-ring/35", compact && "justify-center px-0")}
    >
      <BrandMark className="size-7 shrink-0" />
      {!compact && (
        <>
          <b className="font-heading text-[21px] font-extrabold tracking-[-0.5px] dark:text-white">SoloPixel</b>
          <span className="rounded-md bg-emph px-[7px] py-[3px] text-[11px] leading-none font-bold text-emph-mark dark:bg-mint/15">Core</span>
        </>
      )}
    </Link>
  );
}

function NavLink({
  item,
  pathname,
  count,
  collapsible,
}: {
  item: NavItem;
  pathname: string;
  count?: number;
  /** Pod 1024 px jen ikona (sbalený panel na tabletu). */
  collapsible: boolean;
}) {
  const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  const hasCount = !!count && count > 0;

  return (
    <Link
      href={item.href}
      title={collapsible ? item.label : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-[11px] rounded-[11px] px-2.5 py-2 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
        collapsible && "max-lg:justify-center max-lg:px-0 max-lg:py-2.5",
        isActive
          ? "bg-sidebar-primary font-bold text-sidebar-primary-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      )}
    >
      <item.icon className="size-[18px] shrink-0" strokeWidth={2} />
      <span className={cn("min-w-0 flex-1 truncate", collapsible && "max-lg:sr-only")}>{item.label}</span>
      {hasCount && (
        <span
          className={cn(
            "rounded-full px-2 py-px text-xs font-bold tabular-nums",
            isActive ? "bg-mint text-navy" : "bg-[var(--sidebar-badge)] text-[var(--sidebar-badge-foreground)]",
            collapsible && "max-lg:absolute max-lg:top-0.5 max-lg:right-0.5 max-lg:px-1.5 max-lg:text-[10px]"
          )}
        >
          {count}
          <span className="sr-only"> čeká</span>
        </span>
      )}
      {/* Aktivní položka: mint čtvereček vpravo, jako vyskočený pixel z loga */}
      {isActive && !hasCount && (
        <i
          aria-hidden="true"
          className={cn("-mt-1 block size-[9px] shrink-0 rotate-[8deg] rounded-[2px] bg-teal", collapsible && "max-lg:hidden")}
        />
      )}
    </Link>
  );
}

function SidebarNav({
  role,
  features,
  counts,
  collapsible,
}: {
  role: UserRole;
  features: NavFeature[];
  counts: NavCounts;
  collapsible: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-3">
      {navGroups.map((group, gi) => {
        const visibleItems = group.items.filter((item) => navItemVisible(item, role, features));
        if (visibleItems.length === 0) return null;

        return (
          <div key={gi} className="flex flex-col gap-0.5">
            {group.title && (
              <p className={cn("px-2.5 pb-1 text-[11.5px] font-semibold text-[var(--sidebar-muted)]", collapsible && "max-lg:sr-only")}>
                {group.title}
              </p>
            )}
            {visibleItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} count={counts[item.href]} collapsible={collapsible} />
            ))}
          </div>
        );
      })}
    </div>
  );
}

interface SidebarProps {
  role: UserRole;
  features: NavFeature[];
  counts: NavCounts;
  user: MenuUser;
}

/** Boční panel 248 px (pod 1024 px sbalený na ikony): logo, menu po skupinách, uživatel dole. */
export function AppSidebar({ role, features, counts, user }: SidebarProps) {
  return (
    <aside className="relative flex h-full w-[76px] flex-col gap-3.5 overflow-hidden border-r border-sidebar-border bg-sidebar px-3 pt-[18px] text-sidebar-foreground lg:w-[248px] lg:px-3.5">
      {/* Dekorace: mřížka zaoblených čtverců z loga v dolním rohu (globals.css) */}
      <span aria-hidden="true" className="sidebar-grid" />
      <div className="hidden lg:block">
        <Brand />
      </div>
      <div className="lg:hidden">
        <Brand compact />
      </div>
      <nav aria-label="Hlavní menu" className="relative -mx-1 flex-1 overflow-y-auto px-1 pb-2 [scrollbar-width:thin]">
        <SidebarNav role={role} features={features} counts={counts} collapsible />
      </nav>
      <div className="relative border-t border-sidebar-border pt-2">
        <div className="hidden lg:block">
          <UserMenu user={user} />
        </div>
        <div className="lg:hidden">
          <UserMenu user={user} compact />
        </div>
        <AppVersion className="px-1.5 py-2 max-lg:hidden" />
      </div>
    </aside>
  );
}

/** Menu ve vysouvacím panelu na mobilu: stejné položky, uživatel a verze dole. */
export function MobileSidebar({ role, features, counts, user }: SidebarProps) {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <nav aria-label="Hlavní menu" className="flex-1 overflow-y-auto p-3">
        <SidebarNav role={role} features={features} counts={counts} collapsible={false} />
      </nav>
      <div className="border-t px-3 pt-2">
        <UserMenu user={user} />
        <AppVersion className="px-1.5 py-2" />
      </div>
    </div>
  );
}
