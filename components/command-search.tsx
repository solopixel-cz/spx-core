"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Users,
  SquareKanban,
  BookUser,
  Receipt,
  Globe,
  Loader2,
  Search,
  Plus,
  UserPlus,
  Target,
  type LucideIcon,
} from "lucide-react";
import { navGroups, navItemVisible, type NavFeature, type UserRole } from "@/lib/nav";
import { QUICK_ACTIONS } from "@/lib/hotkeys";
import { invoiceStatus, prospectStatus, ticketStatus } from "@/lib/status";
import { formatCurrency, formatDate } from "@/lib/format";

interface SearchResults {
  clients: Array<{ id: string; name: string; company?: string }>;
  tickets: Array<{ id: string; title: string; status: string }>;
  prospects: Array<{ id: string; name: string; company?: string; status: string }>;
  invoices: Array<{ id: string; number: string | null; clientName: string | null; amount: number; status: string }>;
  domains: Array<{ id: string; name: string; renewalAt: string | null }>;
}

const EMPTY: SearchResults = { clients: [], tickets: [], prospects: [], invoices: [], domains: [] };

/** Výsledek napříč typy: typ ukazuje ikona, pod názvem typ · detail. */
interface Hit {
  key: string;
  href: string;
  icon: LucideIcon;
  title: string;
  sub: string;
}

const ACTION_ICONS: Record<string, LucideIcon> = { F: Plus, K: UserPlus, O: Target };

/** Bez diakritiky a velikosti písmen (stejně jako /api/search). */
function norm(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

const groupClass =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-muted-foreground";

const kbdClass =
  "rounded-[6px] border bg-card px-1.5 py-px font-sans text-[11px] font-bold text-muted-foreground tabular-nums";

function hitsFrom(r: SearchResults): Hit[] {
  return [
    ...r.clients.map((c) => ({
      key: `client-${c.id}`,
      href: `/clients/${c.id}`,
      icon: Users,
      title: c.name,
      sub: ["Klient", c.company].filter(Boolean).join(" · "),
    })),
    ...r.prospects.map((p) => ({
      key: `prospect-${p.id}`,
      href: `/prospects/${p.id}`,
      icon: BookUser,
      title: p.name,
      sub: ["Oslovení", p.company, prospectStatus[p.status]?.label.toLowerCase()].filter(Boolean).join(" · "),
    })),
    ...r.invoices.map((i) => ({
      key: `invoice-${i.id}`,
      href: `/invoices/${i.id}`,
      icon: Receipt,
      title: i.number ? `Faktura ${i.number}` : "Koncept faktury",
      sub: [i.clientName, formatCurrency(i.amount), invoiceStatus[i.status]?.label.toLowerCase()].filter(Boolean).join(" · "),
    })),
    ...r.domains.map((d) => ({
      key: `domain-${d.id}`,
      href: `/domains/${d.id}/edit`,
      icon: Globe,
      title: d.name,
      sub: ["Doména", d.renewalAt && `obnova ${formatDate(d.renewalAt)}`].filter(Boolean).join(" · "),
    })),
    ...r.tickets.map((t) => ({
      key: `ticket-${t.id}`,
      href: `/backlog/${t.id}`,
      icon: SquareKanban,
      title: t.title,
      sub: ["Backlog", ticketStatus[t.status]?.label.toLowerCase()].filter(Boolean).join(" · "),
    })),
  ];
}

/**
 * ⌘K (README, Okno, panel, toast, ⌘K): výsledky napříč klienty, oslovením,
 * fakturami, doménami a tickety (typ ikonou), pod nimi akce se zkratkami
 * a bez dotazu rychlý přechod na stránky z menu.
 */
export function CommandSearch({
  open,
  onOpenChange,
  role,
  features,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: UserRole;
  features: NavFeature[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResults>(EMPTY);
  // Vybraná položka: po načtení výsledků první výsledek, ne akce, která se ukázala dřív.
  const [selected, setSelected] = useState("");

  const search = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults(EMPTY);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const next: SearchResults = { ...EMPTY, ...(await res.json()) };
        setResults(next);
        const first = hitsFrom(next)[0];
        if (first) setSelected(first.key);
      }
    } catch { /* ignore */ } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => search(query), 200);
    return () => clearTimeout(timeout);
  }, [query, search]);

  const q = norm(query.trim());
  const hits = useMemo(() => hitsFrom(results), [results]);

  // Stránky z menu (podle role), filtrované dotazem.
  const pages = useMemo(
    () =>
      navGroups
        .flatMap((g) => g.items.map((item) => ({ ...item, section: g.title })))
        .filter((item) => navItemVisible(item, role, features))
        .filter((item) => !q || norm(item.label).includes(q)),
    [q, role, features]
  );

  // Akce jsou vidět vždy pod výsledky (README: pod nimi akce se zkratkami).
  const actions = QUICK_ACTIONS.filter((a) => !a.finance || role !== "sales");

  function navigate(path: string) {
    onOpenChange(false);
    setQuery("");
    router.push(path);
  }

  const hasResults = hits.length > 0 || pages.length > 0 || actions.length > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Po zavření začíná hledání znovu od prázdného pole.
        if (!next) setQuery("");
        onOpenChange(next);
      }}
    >
      <DialogContent
        // Nahoře místo uprostřed: výsledky rostou dolů a okno neposkakuje.
        className="overflow-hidden p-0 sm:top-[12vh] sm:max-w-[560px] sm:translate-y-0 sm:rounded-[20px] sm:pb-0 sm:data-starting-style:translate-y-0 sm:data-ending-style:translate-y-0"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Hledání a příkazy</DialogTitle>
        <Command shouldFilter={false} loop value={selected} onValueChange={setSelected}>
          <div className="flex items-center gap-3 border-b px-[18px]">
            <Search className="size-[18px] shrink-0 text-foreground" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Klient, oslovení, faktura, doména nebo stránka…"
              className="flex h-14 w-full bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground"
            />
            {searching ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
            ) : (
              <kbd className={kbdClass}>Esc</kbd>
            )}
          </div>
          <Command.List className="max-h-[min(60vh,30rem)] overflow-y-auto p-2">
            {query.length >= 2 && !searching && !hasResults && (
              <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
                Nic nenalezeno. Zkus jméno, firmu, číslo faktury nebo doménu.
              </Command.Empty>
            )}

            {hits.length > 0 && (
              <Command.Group heading="Výsledky" className={groupClass}>
                {hits.map((hit) => (
                  <Command.Item
                    key={hit.key}
                    value={hit.key}
                    onSelect={() => navigate(hit.href)}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 aria-selected:bg-mint-soft"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-mint-soft text-teal group-aria-selected:bg-mint group-aria-selected:text-navy">
                      <hit.icon className="size-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{hit.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{hit.sub}</span>
                    </span>
                    <kbd className={`${kbdClass} hidden group-aria-selected:inline`}>Enter</kbd>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {actions.length > 0 && (
              <Command.Group heading="Akce" className={groupClass}>
                {actions.map((a) => {
                  const Icon = ACTION_ICONS[a.key];
                  return (
                    <Command.Item
                      key={`action-${a.key}`}
                      value={`action-${a.key}`}
                      onSelect={() => navigate(a.href)}
                      className="group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-mint-soft"
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground group-aria-selected:text-foreground" />
                      <span className="flex-1">{a.label}</span>
                      <kbd className={kbdClass} aria-label={`Shift ${a.key}`}>⇧ {a.key}</kbd>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {pages.length > 0 && (
              <Command.Group heading={q ? "Stránky" : "Přejít na"} className={groupClass}>
                {pages.map((item) => (
                  <Command.Item
                    key={`page-${item.href}`}
                    value={`page-${item.href}`}
                    onSelect={() => navigate(item.href)}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-mint-soft"
                  >
                    <item.icon className="size-4 shrink-0 text-muted-foreground group-aria-selected:text-foreground" />
                    <span>{item.label}</span>
                    {item.section && <span className="text-xs text-muted-foreground">{item.section}</span>}
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t bg-table-head px-[18px] py-2.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>↑↓</kbd> výběr
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>Enter</kbd> otevřít
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className={kbdClass}>Esc</kbd> zavřít
            </span>
            <span className="ml-auto hidden sm:inline">Akce i mimo hledání: Shift + písmeno</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
