"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Menu, Search, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { useRefreshControls } from "@/components/refresh-context";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BrandMark, MobileSidebar } from "@/components/app-sidebar";
import { CommandSearch } from "@/components/command-search";
import { NotificationBell } from "@/components/notifications/notification-bell";
import type { MenuUser } from "@/components/user-menu";
import type { NavFeature } from "@/lib/nav";
import type { NavCounts } from "@/lib/nav-counts";

const noopSubscribe = () => () => {};

/**
 * Horní lišta 68 px, přilepená nad obsahem (mírně průhledná s rozmazáním):
 * vlevo ⌘K hledání, vpravo Obnovit, Tmavý režim a Upozornění. Uživatel je dole v bočním panelu.
 */
export function AppTopbar({
  user,
  features,
  counts,
}: {
  user: MenuUser;
  features: NavFeature[];
  counts: NavCounts;
}) {
  const pathname = usePathname();
  const { refresh, isRefreshing } = useRefreshControls();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Zkratka podle systému (Mac ⌘K, jinde Ctrl K); server vykreslí ⌘K.
  const shortcut = useSyncExternalStore(
    noopSubscribe,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"),
    () => "⌘K",
  );

  // Po přechodu na jinou stránku zavři mobilní menu (jinak přes celou šířku
  // překryje obsah). Úprava stavu během renderu — stejný vzor jako jinde v appce.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center gap-2.5 border-b bg-background/85 px-4 backdrop-blur-[10px] md:px-8">
        {/* Mobile menu */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" className="hover:bg-card md:hidden" aria-label="Menu" />}
          >
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent
            side="left"
            className="data-[side=left]:w-full data-[side=left]:max-w-none data-[side=left]:sm:max-w-none p-0"
          >
            <SheetTitle className="flex h-16 items-center gap-2.5 border-b px-4">
              <BrandMark className="size-7 shrink-0" />
              <span className="font-heading text-[21px] font-extrabold tracking-[-0.5px]">SoloPixel</span>
              <span className="rounded-md bg-navy px-[7px] py-[3px] font-sans text-[11px] leading-none font-bold text-mint dark:bg-mint/15">Core</span>
            </SheetTitle>
            <MobileSidebar role={user.role} features={features} counts={counts} user={user} />
          </SheetContent>
        </Sheet>

        {/* Hledání: hlavní prvek lišty (⌘K), na mobilu ikona. */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="hidden h-10 w-full max-w-[440px] items-center gap-2.5 rounded-xl border bg-card px-3 text-left text-sm text-[#8A949C] transition-[border-color,box-shadow] duration-150 outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/35 md:flex dark:text-muted-foreground"
        >
          <Search className="size-[17px] shrink-0" />
          <span className="flex-1 truncate">Hledat klienta, doménu, ticket…</span>
          <kbd className="rounded-[7px] border bg-[#F7F9F8] px-[7px] py-0.5 font-sans text-[11.5px] font-bold text-muted-foreground dark:bg-navy">
            {shortcut}
          </kbd>
        </button>

        <div className="flex-1" />

        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-card md:hidden"
          onClick={() => setSearchOpen(true)}
          aria-label="Hledat"
        >
          <Search className="size-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-card"
          onClick={refresh}
          title="Obnovit data"
          aria-label="Obnovit"
        >
          <RefreshCw className={`size-[18px] ${isRefreshing ? "animate-spin" : ""}`} />
        </Button>

        <ThemeToggle />

        <NotificationBell uid={user.uid} />
      </header>

      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} role={user.role} features={features} />
    </>
  );
}
