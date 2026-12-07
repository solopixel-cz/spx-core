"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Check, CheckCheck, ClipboardList, FileCheck2, FilePlus2, Globe, MessageSquare, Phone, Tag, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addDays, eventLabel, isOverdue, type CalendarEvent, type CalendarKind } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { toastWithUndo } from "@/lib/undo-toast";

/** Společné části kalendáře: barvy podle druhu, popisky dnů a řádek události (stránka i widget na dashboardu). */

export const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

/** Ikona podle druhu: nová faktura (vystavit) vs. bankovka (čeká se na platbu) atd. */
export const KIND_ICONS: Record<CalendarKind, typeof Banknote> = {
  issue: FilePlus2,
  issued: FileCheck2,
  due: Banknote,
  domain: Globe,
  promo: Tag,
  cost: Wallet,
  followup: Phone,
  reply: MessageSquare,
  submission: ClipboardList,
};

/**
 * Barva podle druhu (README, Kalendář): mint schůzky a follow-upy, navy fakturace,
 * jantar splatnosti, domény a platby. Po termínu vždy červená, hotové šedé.
 */
export type EventTone = "mint" | "navy" | "amber" | "red" | "gray";

export function tone(e: CalendarEvent, today: string): EventTone {
  if (isOverdue(e, today)) return "red";
  if (e.state === "done") return "gray";
  return (
    {
      issue: "navy",
      issued: "navy",
      due: "amber",
      domain: "amber",
      promo: "amber",
      cost: "amber",
      followup: "mint",
      reply: "mint",
      submission: "mint",
    } as const
  )[e.kind];
}

/** Pilulka události v mřížce měsíce (s tečkou v `before:`). */
export const CHIP: Record<EventTone, string> = {
  red: "bg-[var(--st-red-bg)] text-[var(--st-red-fg)] before:bg-[var(--st-red-dot)]",
  gray: "bg-muted text-muted-foreground line-through decoration-muted-foreground/40 before:bg-[var(--st-gray-dot)]",
  navy: "bg-emph text-emph-foreground before:bg-emph-mark dark:bg-foreground dark:text-background dark:before:bg-teal",
  amber: "bg-[var(--st-yellow-bg)] text-[var(--st-yellow-fg)] before:bg-[var(--st-yellow-dot)]",
  mint: "bg-mint-soft text-teal before:bg-mint",
};

export const ICON: Record<EventTone, string> = {
  red: "bg-[var(--st-red-bg)] text-[var(--st-red-fg)]",
  gray: "bg-muted text-muted-foreground",
  navy: "bg-emph text-emph-mark",
  amber: "bg-[var(--st-yellow-bg)] text-[var(--st-yellow-fg)]",
  mint: "bg-mint-soft text-teal",
};

/** Barva popisu druhu události. */
export const LABEL: Record<EventTone, string> = {
  red: "text-[var(--st-red-fg)]",
  gray: "text-muted-foreground",
  navy: "text-foreground",
  amber: "text-[var(--st-yellow-fg)]",
  mint: "text-teal",
};

export const DOT: Record<EventTone, string> = {
  red: "bg-[var(--st-red-dot)]",
  gray: "bg-[var(--st-gray-dot)]",
  navy: "bg-foreground",
  amber: "bg-[var(--st-yellow-dot)]",
  mint: "bg-mint",
};

export function dayLabel(day: string, today: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const text = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("cs-CZ", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    timeZone: "UTC",
  });
  if (day === today) return `Dnes, ${text}`;
  if (day === addDays(today, 1)) return `Zítra, ${text}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Krátký popis dne: Dnes, Zítra, st 25. 11. */
export function shortDay(day: string, today: string): string {
  if (day === today) return "Dnes";
  if (day === addDays(today, 1)) return "Zítra";
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });
}

/** Akce pod událostí: menší než běžné tlačítko, ať řádek zůstane klidný. */
const ACTION_SIZE = "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5";

/**
 * „Už vyfakturováno“: období předplatného se posune bez vystavení faktury (např.
 * faktura šla mimo předplatné). V toastu jde posun vrátit.
 */
function MarkInvoiced({ e }: { e: CalendarEvent }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function shift(method: "POST" | "DELETE") {
    const res = await fetch(`/api/subscriptions/${e.subscriptionId}/period`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ period: e.day }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error);
    router.refresh();
  }

  async function mark() {
    setBusy(true);
    try {
      await shift("POST");
      toastWithUndo({
        message: "Období označeno jako vyfakturované",
        undo: async () => {
          try {
            await shift("DELETE");
          } catch (error) {
            toast.error(error instanceof Error && error.message ? error.message : "Nepodařilo se vrátit");
          }
        },
      });
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "Nepodařilo se uložit");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="xs"
      variant="ghost"
      disabled={busy}
      onClick={mark}
      title="Posunout příští fakturaci o období bez vystavení faktury"
      className={cn(ACTION_SIZE, "text-muted-foreground hover:text-foreground")}
    >
      <CheckCheck />
      Už vyfakturováno
    </Button>
  );
}

/** Řádek události; `compact` = řádek na dashboardu (text na jeden řádek, akce vpravo). */
export function EventRow({ e, today, showDay, compact }: { e: CalendarEvent; today: string; showDay?: boolean; compact?: boolean }) {
  const t = tone(e, today);
  // Ikona vždy podle druhu (po termínu ji odliší červená barva), hotové fajfka.
  const Icon = e.state === "done" ? Check : KIND_ICONS[e.kind];
  const actions = (e.action || (e.subscriptionId && e.state === "todo")) && (
    <>
      {e.action && (
        <Button size="xs" variant="outline" className={ACTION_SIZE} render={<Link href={e.action.href} />} nativeButton={false}>
          {e.action.label}
        </Button>
      )}
      {e.subscriptionId && e.state === "todo" && <MarkInvoiced e={e} />}
    </>
  );

  if (compact) {
    return (
      <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 sm:flex-nowrap">
        <span className={cn("flex size-[38px] shrink-0 items-center justify-center rounded-xl", ICON[t])}>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            href={e.href}
            title={e.title}
            className={cn("block truncate text-sm leading-snug font-bold hover:underline", e.state === "done" && "text-muted-foreground line-through")}
          >
            {e.subject}
          </Link>
          <p className="truncate text-[13px] text-muted-foreground">
            <span className={cn("font-semibold", LABEL[t])}>{eventLabel(e, today)}</span>
            {e.detail && <> · {e.detail}</>}
          </p>
        </div>
        {showDay && (
          <span className={cn("shrink-0 text-[13px] font-bold tabular-nums", t === "red" && "text-[var(--st-red-fg)]")}>{shortDay(e.day, today)}</span>
        )}
        {actions && <div className="flex shrink-0 items-center gap-1.5 max-sm:basis-full max-sm:pl-[50px]">{actions}</div>}
      </li>
    );
  }

  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[10px]", ICON[t])}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs">
          <span className={cn("font-semibold", LABEL[t])}>{eventLabel(e, today)}</span>
          {showDay && <span className="text-muted-foreground"> · {dayLabel(e.day, today)}</span>}
        </p>
        <Link
          href={e.href}
          title={e.title}
          className={cn("block text-sm leading-snug font-bold hover:underline", e.state === "done" && "text-muted-foreground line-through")}
        >
          {e.subject}
        </Link>
        {e.detail && <p className="text-xs text-muted-foreground">{e.detail}</p>}
        {/* Akce pod textem, aby se text nelámal vedle tlačítek. */}
        {actions && <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{actions}</div>}
      </div>
    </li>
  );
}
