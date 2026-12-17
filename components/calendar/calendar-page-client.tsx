"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { CalendarSettingsDialog } from "@/components/calendar/calendar-settings-dialog";
import { CHIP, DOT, dayLabel, EventRow, tone, WEEKDAYS, type EventTone } from "@/components/calendar/calendar-event";

const LEGEND: Array<{ label: string; tone: EventTone }> = [
  { label: "Follow-upy, odpovědi a podklady", tone: "mint" },
  { label: "Fakturace", tone: "navy" },
  { label: "Splatnosti, domény a platby služeb", tone: "amber" },
  { label: "Po termínu", tone: "red" },
  { label: "Hotovo", tone: "gray" },
];
import { addDays, isOverdue, type CalendarEvent } from "@/lib/calendar";
import { SOON_DAYS } from "@/lib/calendar-digest";
import { cn } from "@/lib/utils";

function monthTitle(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const text = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("cs-CZ", { month: "long", year: "numeric", timeZone: "UTC" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

function EventList({ title, events, today, showDay, empty, accent, delay = 0 }: { title: string; events: CalendarEvent[]; today: string; showDay?: boolean; empty?: string; accent?: string; delay?: number }) {
  if (!events.length && !empty) return null;
  return (
    <section className="animate-rise rounded-2xl border bg-card p-5" style={{ "--delay": `${delay}ms` } as React.CSSProperties}>
      <h2 className={cn("font-heading text-lg leading-tight font-extrabold tracking-[-0.3px] first-letter:uppercase", accent)}>{title}</h2>
      {events.length > 0 && <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">
        {events.length === 1 ? "1 položka" : events.length <= 4 ? `${events.length} položky` : `${events.length} položek`}
      </p>}
      {events.length ? (
        <ul className="mt-2 divide-y">
          {events.map((e) => (
            <EventRow key={e.id} e={e} today={today} showDay={showDay} />
          ))}
        </ul>
      ) : (
        <p className="pt-2 text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

/**
 * Kalendář CRM: měsíc s událostmi (fakturace, splatnosti, domény, akce,
 * platby služeb) a vedle seznam toho, co je po termínu, vybraný den a nejbližší
 * týden. Vše se počítá z dat CRM (lib/calendar.ts).
 */
export function CalendarPageClient({
  month,
  initialDay,
  today,
  days,
  events,
  feedToken,
  digestEmail,
  email,
  lastRunAt,
}: {
  month: string;
  initialDay: string | null;
  today: string;
  days: string[];
  events: CalendarEvent[];
  feedToken: string | null;
  digestEmail: boolean;
  email: string | null;
  lastRunAt: string | null;
}) {
  const [selected, setSelected] = useState(initialDay ?? (today.startsWith(month) ? today : `${month}-01`));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const router = useRouter();

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) map.set(e.day, [...(map.get(e.day) ?? []), e]);
    return map;
  }, [events]);

  const overdue = events.filter((e) => isOverdue(e, today));
  const dayEvents = (byDay.get(selected) ?? []).filter((e) => !isOverdue(e, today));
  const soonEnd = addDays(today, SOON_DAYS);
  const soon = events.filter((e) => e.day > today && e.day <= soonEnd && e.state !== "done" && e.day !== selected);

  // Týden (po–ne) s vybraným dnem pro mobilní pás.
  const [sy, sm, sd] = selected.split("-").map(Number);
  const monday = addDays(selected, -((new Date(Date.UTC(sy, sm - 1, sd)).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  /** Přejde na den; mimo načtenou mřížku načte jeho měsíc. */
  function goTo(day: string) {
    if (days.includes(day)) setSelected(day);
    else router.push(`/calendar?m=${day.slice(0, 7)}&d=${day}`);
  }

  // Ranní kontrola běží kolem 6:00 (v létě 7:00); po 9. hodině bez dnešního běhu varujeme.
  const lastRun = lastRunAt ? new Date(lastRunAt) : null;
  const ranToday = lastRun?.toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" }) === today;
  const pragueHour = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/Prague", hour: "2-digit", hour12: false }));
  const runLate = !ranToday && pragueHour >= 9;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kalendář"
        description="Fakturace, splatnosti, obnovy domén a follow-upy z Oslovení na jednom místě."
        action={
          <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
            <Settings2 />
            Google Kalendář a souhrn
          </Button>
        }
      >
        <p className={cn("-mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground", runLate && "font-semibold text-[var(--st-yellow-fg)]")}>
          {runLate && <AlertTriangle className="h-3.5 w-3.5" />}
          {lastRun
            ? `Ranní kontrola: ${lastRun.toLocaleString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}`
            : "Ranní kontrola zatím neproběhla"}
          {runLate && " · dnes ještě neproběhla, zkontrolujte cron na Vercelu"}
          <span aria-hidden="true">·</span>
          <span className={cn(runLate && "font-normal text-muted-foreground")}>{digestEmail ? "souhrn chodí i e-mailem" : "souhrn jen v CRM a na zařízení"}</span>
        </p>
      </PageHeader>

      {/* Mobil: jen vybraný den, šipkami po dnech a týdenní pás; měsíc až na větším displeji. */}
      <div className="space-y-2 rounded-2xl border bg-card p-2 sm:hidden">
        <div className="flex items-center justify-between gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Předchozí den" onClick={() => goTo(addDays(selected, -1))}>
            <ChevronLeft />
          </Button>
          <h2 className="min-w-0 truncate font-sans text-sm font-bold">{dayLabel(selected, today)}</h2>
          <div className="flex items-center">
            {selected !== today && (
              <Button variant="ghost" size="xs" onClick={() => goTo(today)}>
                Dnes
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="Další den" onClick={() => goTo(addDays(selected, 1))}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {week.map((day, i) => {
            const list = byDay.get(day) ?? [];
            const isSelected = day === selected;
            return (
              <button
                key={day}
                type="button"
                onClick={() => goTo(day)}
                aria-pressed={isSelected}
                aria-label={`${dayLabel(day, today)}, ${list.length} událostí`}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl py-1.5 transition-colors",
                  isSelected ? "bg-primary text-primary-foreground" : "hover:bg-hover",
                  !isSelected && day === today && "text-teal"
                )}
              >
                <span className={cn("text-[11px] font-semibold", !isSelected && "text-muted-foreground")}>{WEEKDAYS[i]}</span>
                <span className="text-sm font-bold tabular-nums">{Number(day.slice(8))}</span>
                <span className="flex h-1.5 gap-0.5">
                  {list.slice(0, 3).map((e) => (
                    <span key={e.id} className={cn("size-1.5 rounded-[2px]", isSelected ? "bg-mint" : DOT[tone(e, today)])} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Měsíc v kartě */}
        <section className="hidden min-w-0 animate-rise overflow-hidden rounded-2xl border bg-card [--delay:40ms] sm:block">
          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">{monthTitle(month)}</h2>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="Předchozí měsíc" render={<Link href={`/calendar?m=${shiftMonth(month, -1)}`} />} nativeButton={false}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="xs" render={<Link href="/calendar" />} nativeButton={false} disabled={today.startsWith(month)}>
                Dnes
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Další měsíc" render={<Link href={`/calendar?m=${shiftMonth(month, 1)}`} />} nativeButton={false}>
                <ChevronRight />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-y bg-table-head text-xs font-bold text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="px-2.5 py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day, i) => {
              const list = byDay.get(day) ?? [];
              const outside = !day.startsWith(month);
              const isToday = day === today;
              const isSelected = day === selected;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelected(day)}
                  aria-pressed={isSelected}
                  aria-label={`${dayLabel(day, today)}, ${list.length} událostí`}
                  className={cn(
                    "flex min-h-28 min-w-0 flex-col gap-1.5 border-b p-2 text-left transition-colors duration-150 outline-none hover:bg-hover focus-visible:ring-4 focus-visible:ring-ring/35 focus-visible:ring-inset",
                    i % 7 !== 6 && "border-r",
                    i >= days.length - 7 && "border-b-0",
                    outside && "bg-table-head",
                    isSelected && "bg-mint-soft hover:bg-mint-soft"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-lg text-[13px] font-bold tabular-nums",
                      outside && "font-semibold text-muted-foreground",
                      isToday && "bg-emph text-emph-mark"
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    {list.slice(0, 3).map((e) => (
                      <span
                        key={e.id}
                        title={`${e.title} · ${e.detail}`}
                        className={cn(
                          "flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-[3px] text-[11.5px] leading-4 font-bold before:block before:size-1.5 before:shrink-0 before:rounded-[2px]",
                          CHIP[tone(e, today)]
                        )}
                      >
                        <span className="truncate">{e.subject}</span>
                      </span>
                    ))}
                    {list.length > 3 && <span className="px-1 text-[11px] font-semibold text-muted-foreground">+{list.length - 3} další</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Panel vpravo: vybraný den, po termínu, nejbližší dny, legenda */}
        <div className="space-y-4">
          <EventList title={dayLabel(selected, today)} events={dayEvents} today={today} empty="Na tento den nic není." delay={80} />
          <EventList title="Po termínu" events={overdue} today={today} showDay accent="text-[var(--st-red-fg)]" delay={120} />
          {selected === today && <EventList title={`Příštích ${SOON_DAYS} dní`} events={soon} today={today} showDay delay={160} />}
          <section className="hidden animate-rise rounded-2xl border bg-card p-5 [--delay:200ms] sm:block">
            <h2 className="mb-3 font-heading text-lg font-extrabold tracking-[-0.3px]">Legenda</h2>
            <ul className="space-y-2 text-sm">
              {LEGEND.map((l) => (
                <li key={l.label} className="flex items-center gap-2.5">
                  <span className={cn("size-3 shrink-0 rounded-[3px]", DOT[l.tone])} />
                  {l.label}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <CalendarSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        feedToken={feedToken}
        digestEmail={digestEmail}
        email={email}
      />
    </div>
  );
}
