"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { DOT, EventRow, tone, WEEKDAYS } from "@/components/calendar/calendar-event";
import { addDays, isOverdue, type CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

const WEEK = 7;

function Section({
  title,
  events,
  today,
  limit,
  showDay,
  accent,
  moreHref,
}: {
  title: string;
  events: CalendarEvent[];
  today: string;
  limit: number;
  showDay?: boolean;
  accent?: string;
  moreHref?: string;
}) {
  if (!events.length) return null;
  const hidden = events.length - limit;
  return (
    <section>
      <h3 className={cn("flex items-baseline gap-1.5 pt-1 font-sans text-xs font-bold text-muted-foreground", accent)}>
        {title}
        <span className="font-semibold tabular-nums">{events.length}</span>
      </h3>
      <ul className="divide-y">
        {events.slice(0, limit).map((e) => (
          <EventRow key={e.id} e={e} today={today} showDay={showDay} compact />
        ))}
      </ul>
      {hidden > 0 &&
        (moreHref ? (
          <Link href={moreHref} className="inline-flex items-center gap-1 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
            a další {hidden} <ArrowRight className="h-3 w-3" />
          </Link>
        ) : (
          <p className="py-1 text-xs text-muted-foreground">a další {hidden}</p>
        ))}
    </section>
  );
}

/**
 * „Na dnešek“ na dashboardu: týden od dneška s tečkami událostí a pod ním co je
 * po termínu, dnes, co čeká na odpověď a co přijde. Na mobilu první věc na stránce.
 */
export function TodayCard({
  agenda,
  inbox,
  today,
  calendarHref,
  className,
  style,
}: {
  agenda: CalendarEvent[];
  inbox: CalendarEvent[];
  today: string;
  /** Odkaz do kalendáře (obchodník kalendář nemá). */
  calendarHref?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const days = Array.from({ length: WEEK }, (_, i) => addDays(today, i));
  const weekEnd = days.at(-1)!;
  const overdue = agenda.filter((e) => isOverdue(e, today));
  const todays = agenda.filter((e) => e.day === today && e.state !== "done");
  const soon = agenda.filter((e) => e.day > today && e.day <= weekEnd && e.state !== "done");
  const replies = inbox.filter((e) => e.kind === "reply");
  const empty = !overdue.length && !todays.length && !inbox.length && !soon.length;

  return (
    <section id="dnes" className={cn("min-w-0 rounded-2xl border bg-card p-5", className)} style={style}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-lg leading-tight font-extrabold tracking-[-0.3px]">Na dnešek</h2>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground">Úkoly, follow-upy a faktury, které čekají na tebe</p>
        </div>
        {calendarHref && (
          <Link href={calendarHref} className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-sm font-bold text-teal hover:underline">
            Kalendář <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>

      {/* Týden od dneška. */}
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const list = [...agenda.filter((e) => e.day === day && e.state !== "done"), ...(day === today ? inbox : [])];
          const weekday = WEEKDAYS[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7];
          const isToday = day === today;
          const cell = (
            <>
              <span className={cn("text-[11px] font-bold lowercase", isToday ? "text-emph-mark" : "text-muted-foreground")}>{weekday}</span>
              <span className="text-[17px] leading-none font-extrabold tabular-nums">{Number(day.slice(8))}</span>
              <span className="flex h-1.5 items-center gap-0.5">
                {list.slice(0, 4).map((e) => (
                  <span key={e.id} className={cn("size-1.5 rounded-[2px]", isToday ? "bg-mint" : DOT[tone(e, today)])} />
                ))}
              </span>
            </>
          );
          const cls = cn(
            "flex flex-col items-center gap-1.5 rounded-[14px] py-2.5 transition-colors duration-150",
            isToday ? "bg-emph text-emph-foreground dark:bg-transparent dark:text-foreground dark:shadow-[inset_0_0_0_1.5px_var(--mint)]" : calendarHref && "hover:bg-hover"
          );
          return calendarHref ? (
            <Link key={day} href={`${calendarHref}?d=${day}`} title={list.map((e) => e.title).join("\n") || "Nic"} className={cls}>
              {cell}
            </Link>
          ) : (
            <div key={day} className={cls}>
              {cell}
            </div>
          );
        })}
      </div>

      {empty ? (
        <p className="flex items-center gap-2 pt-5 pb-1 text-sm text-muted-foreground">
          <CircleCheck className="size-4 text-teal" />
          Nic nehoří. Na dnešek ani na příští dny nic není.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <Section title="Po termínu" events={overdue} today={today} limit={4} showDay accent="text-[var(--st-red-fg)]" moreHref={calendarHref} />
          <Section title="Na dnešek" events={todays} today={today} limit={5} moreHref={calendarHref ? `${calendarHref}?d=${today}` : undefined} />
          <Section
            title="Čeká na tebe"
            events={inbox}
            today={today}
            limit={4}
            moreHref={replies.length >= inbox.length - replies.length ? "/backlog" : "/submissions"}
          />
          <Section title="Příští dny" events={soon} today={today} limit={3} showDay moreHref={calendarHref} />
        </div>
      )}
    </section>
  );
}
