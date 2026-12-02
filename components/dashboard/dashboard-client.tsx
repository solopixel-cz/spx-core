"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  FileText,
  Handshake,
  Plus,
  Target,
  TicketCheck,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard, KpiGrid } from "@/components/kpi-card";
import { StatusBadge } from "@/components/status-badge";
import { pageTitleClass } from "@/components/page-header";
import { prospectStatus } from "@/lib/status";
import { formatCurrency } from "@/lib/format";
import { isOverdue, type CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import type { ChartSeries } from "./trend-tiles";
import { TodayCard } from "./today-card";

export interface DashboardData {
  /** Křestní jméno v 5. pádě („Lukáši“), prázdné když ho neznáme. */
  name: string;
  /** Dnešek v Praze, YYYY-MM-DD. */
  today: string;
  isSales: boolean;
  /** Kalendář (admin/member) nebo domény (sales) + follow-upy. */
  agenda: CalendarEvent[];
  /** Čeká na odpověď: zprávy klientů z HUBu, nezpracované podklady. */
  inbox: CalendarEvent[];
  money: {
    mrr: number;
    invoiced: number;
    paid: number;
    costs: number;
    costsPlan: number;
    unpaidCount: number;
    unpaidSum: number;
    overdueCount: number;
    overdueSum: number;
  } | null;
  clients: {
    active: number;
    onboarding: number;
    paused: number;
    newThisMonth: number;
    subscriptions: number | null;
    promoEnding: number | null;
  };
  sales: {
    followUpsDue: number;
    followUpsOverdue: number;
    fresh: number;
    inProgress: number;
    /** Oslovení podle stavu (průběh obchodu). */
    byStatus: { new: number; contacted: number; responding: number; converted: number };
    openProjects: number;
    openProjectsValue: number;
  };
  ops: {
    open: number;
    byStatus: { open: number; in_progress: number; code_review: number; waiting_client: number };
    mine: number;
    urgent: number;
    awaitingReply: number;
    submissions: number;
    domainsSoon: number;
    websWithoutTracking: number;
  } | null;
  chartSeries: ChartSeries[];
}

/** 1 věc, 2 věci, 5 věcí. */
function plural(n: number, one: string, few: string, many: string): string {
  return n === 1 ? one : n >= 2 && n <= 4 ? few : many;
}

function dateHeading(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** Nástup prvku se zpožděním (krok 70 ms), viz `animate-rise` v globals.css. */
const rise = (step: number) => ({ className: "animate-rise", style: { "--delay": `${step * 70}ms` } as React.CSSProperties });

type Tone = "default" | "good" | "warn" | "bad";
const TONE_TEXT: Record<Tone, string> = {
  default: "",
  good: "text-[var(--st-green-fg)]",
  warn: "text-[var(--st-yellow-fg)]",
  bad: "text-[var(--st-red-fg)]",
};

/** Řádek přehledu: popis vlevo, hodnota vpravo, volitelně odkaz a doplněk pod popisem. */
function Row({ label, value, hint, tone = "default", href }: { label: string; value: React.ReactNode; hint?: string; tone?: Tone; href?: string }) {
  // dt a dd přímo v řádku (platný seznam pro čtečky), odkaz se roztáhne přes celý řádek.
  return (
    <div
      className={cn(
        "relative flex items-center justify-between gap-3 py-2",
        href && "group/row -mx-2 rounded-lg px-2 transition-colors duration-150 hover:bg-hover has-focus-visible:ring-2 has-focus-visible:ring-ring"
      )}
    >
      <dt className="min-w-0 text-sm text-muted-foreground">
        {href ? (
          <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-lg">
            {label}
          </Link>
        ) : (
          label
        )}
        {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
      </dt>
      <dd className="flex shrink-0 items-center gap-1">
        <span className={cn("text-sm font-bold tabular-nums", TONE_TEXT[tone])}>{value}</span>
        {href && <ArrowRight className="h-3 w-3 -translate-x-1 text-muted-foreground opacity-0 transition-all group-hover/row:translate-x-0 group-hover/row:opacity-100" />}
      </dd>
    </div>
  );
}

interface Segment {
  label: string;
  value: number;
  className: string;
}

/** Proužek rozdělený podle stavů s legendou (klienti, Backlog). */
function Meter({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const visible = segments.filter((s) => s.value > 0);
  return (
    <div className="space-y-2">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {total > 0 &&
          visible.map((s, i) => (
            <span
              key={s.label}
              className={cn("animate-meter h-full first:rounded-l-full last:rounded-r-full", s.className)}
              style={{ width: `${(s.value / total) * 100}%`, "--delay": `${220 + i * 90}ms` } as React.CSSProperties}
            />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-[2px]", s.className)} />
            {s.label}
            <span className="font-bold text-foreground tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Podíl (zaplaceno z vyfakturovaného), s popiskem a procenty. */
function Progress({ value, max, label, className }: { value: number; max: number; label: string; className: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="font-bold text-foreground tabular-nums">{max > 0 ? `${pct} %` : "–"}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {pct > 0 && <span className={cn("animate-meter block h-full rounded-full", className)} style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
}

/** Nadpis karty (Bricolage 18) s větou pod ním a odkazem vpravo. */
function CardHead({ title, sub, href, linkLabel, aside }: { title: string; sub?: string; href?: string; linkLabel?: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-heading text-lg leading-tight font-extrabold tracking-[-0.3px]">{title}</h2>
        {sub && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{sub}</p>}
      </div>
      {aside}
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-sm font-bold text-teal hover:underline">
          {linkLabel} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

/** Oblast přehledu pod hlavními kartami: hlavní číslo, vizuál a řádky. */
function Area({
  title,
  icon: Icon,
  href,
  lead,
  leadLabel,
  visual,
  step,
  children,
}: {
  title: string;
  icon: LucideIcon;
  href?: string;
  lead: React.ReactNode;
  leadLabel: React.ReactNode;
  visual?: React.ReactNode;
  step: number;
  children: React.ReactNode;
}) {
  const r = rise(step);
  return (
    <section className={cn("min-w-0 space-y-3 rounded-2xl border bg-card p-5", r.className)} style={r.style}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold tracking-[-0.3px]">
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-mint-soft text-teal">
            <Icon className="size-4" />
          </span>
          {title}
        </h2>
        {href && (
          <Link href={href} aria-label={`Otevřít ${title}`} className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground">
            <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
      <div>
        <p className="font-heading text-[28px] leading-tight font-extrabold tracking-[-1px] tabular-nums">{lead}</p>
        <p className="text-[13px] text-muted-foreground">{leadLabel}</p>
      </div>
      {visual}
      <dl className="divide-y border-t">{children}</dl>
    </section>
  );
}

/** Změna proti minulému měsíci: ↗ teal, ↘ oranžová (README, KPI karta). */
function Trend({ delta, children }: { delta: number; children: React.ReactNode }) {
  const up = delta >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span>
      <span className={cn("inline-flex items-center gap-0.5 font-bold", up ? "text-teal" : "text-[#B4532A] dark:text-orange-300")}>
        <Icon className="size-3.5" />
        {children}
      </span>{" "}
    </span>
  );
}

const SHORT_MONTHS = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];

/** Měsíční příjem: přijaté platby za posledních 6 měsíců, aktuální měsíc mint. */
function IncomeChart({ series, className, style }: { series: ChartSeries; className?: string; style?: React.CSSProperties }) {
  const data = series.data.slice(-6);
  const max = Math.max(...data.map((d) => d.value), 1);
  const current = data.at(-1)?.value ?? 0;
  const prev = data.at(-2)?.value ?? 0;
  const pct = prev > 0 ? Math.round(((current - prev) / prev) * 100) : null;
  const thousands = (v: number) => (v / 1000).toLocaleString("cs-CZ", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)} style={style}>
      <CardHead
        title="Měsíční příjem"
        sub="Přijaté platby po měsících, tis. Kč"
        aside={pct !== null && <Trend delta={pct}>{Math.abs(pct)} %</Trend>}
      />
      <div className="flex h-44 items-end gap-2.5" role="img" aria-label={data.map((d) => `${d.month}: ${formatCurrency(d.value)}`).join(", ")}>
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-xs font-bold text-muted-foreground tabular-nums">{thousands(d.value)}</span>
              <span
                className={cn("animate-grow block w-full rounded-t-[10px] rounded-b-[4px]", last ? "bg-mint" : "bg-navy dark:bg-[#24324b]")}
                style={{ height: `${Math.max((d.value / max) * 100, 3)}%`, "--delay": `${200 + i * 50}ms` } as React.CSSProperties}
              />
              <span className="text-xs text-muted-foreground">{SHORT_MONTHS[Number(d.month.split("/")[0]) - 1]}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const DEAL_STEPS = [
  { key: "new", fill: "bg-[var(--st-blue-dot)]" },
  { key: "contacted", fill: "bg-[var(--st-yellow-dot)]" },
  { key: "responding", fill: "bg-mint" },
  { key: "converted", fill: "bg-navy dark:bg-mint" },
] as const;

/** Obchod: oslovení podle stavu (Nový → Osloven → Reaguje → Klient). */
function DealsCard({ sales, className, style }: { sales: DashboardData["sales"]; className?: string; style?: React.CSSProperties }) {
  const max = Math.max(...DEAL_STEPS.map((s) => sales.byStatus[s.key]), 1);
  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)} style={style}>
      <CardHead title="Obchod" sub="Oslovení podle stavu" href="/prospects" linkLabel="Oslovení" />
      <ul className="space-y-3.5">
        {DEAL_STEPS.map((s, i) => {
          const n = sales.byStatus[s.key];
          return (
            <li key={s.key} className="grid grid-cols-[96px_minmax(0,1fr)_32px] items-center gap-3">
              <StatusBadge map={prospectStatus} value={s.key} />
              <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                {n > 0 && (
                  <span
                    className={cn("animate-meter block h-full rounded-full", s.fill)}
                    style={{ width: `${(n / max) * 100}%`, "--delay": `${260 + i * 90}ms` } as React.CSSProperties}
                  />
                )}
              </span>
              <span className="text-right font-heading text-lg leading-none font-extrabold tabular-nums">{n}</span>
            </li>
          );
        })}
      </ul>
      {(sales.openProjects > 0 || sales.followUpsDue > 0) && (
        <dl className="mt-4 divide-y border-t">
          {sales.openProjects > 0 && (
            <Row
              label={`${sales.openProjects} ${plural(sales.openProjects, "rozpracovaná zakázka", "rozpracované zakázky", "rozpracovaných zakázek")} k vyfakturování`}
              value={formatCurrency(sales.openProjectsValue)}
            />
          )}
          <Row
            label="Follow-upy k vyřízení"
            value={sales.followUpsDue}
            hint={sales.followUpsOverdue ? `${sales.followUpsOverdue} po termínu` : undefined}
            tone={sales.followUpsOverdue ? "bad" : "default"}
            href="/prospects"
          />
        </dl>
      )}
    </section>
  );
}

/**
 * Dashboard (README, CoreDashboard): pozdrav a souhrn, KPI (mint jen když je co
 * oslovit), Na dnešek s týdnem, měsíční příjem a obchod podle stavu. Pod tím
 * přehled peněz, klientů a provozu.
 */
export function DashboardClient({ data }: { data: DashboardData }) {
  const { today, isSales, agenda, inbox, money, clients, sales, ops } = data;

  const overdue = agenda.filter((e) => isOverdue(e, today)).length;
  const todayTodo = agenda.filter((e) => e.day === today && e.state === "todo").length;
  const todo = overdue + todayTodo + inbox.length;

  const summary = [
    todo === 0 ? "Dnes nemáš nic k vyřízení." : `Dnes máš ${todo} ${plural(todo, "věc", "věci", "věcí")} k vyřízení.`,
    money &&
      (money.invoiced > 0
        ? `Tento měsíc přišlo ${formatCurrency(money.paid)} z ${formatCurrency(money.invoiced)} vyfakturovaných.`
        : `Tento měsíc přišlo ${formatCurrency(money.paid)}.`),
  ]
    .filter(Boolean)
    .join(" ");
  const date = dateHeading(today);

  // Primární akce: faktura (obchodník oslovení), ostatní sekundární.
  const primary = isSales ? { label: "Oslovení", href: "/prospects/new" } : { label: "Faktura", href: "/invoices/new" };
  const secondary = [
    ...(!isSales ? [{ label: "Oslovení", href: "/prospects/new", icon: Target }] : []),
    { label: "Klient", href: "/clients/new", icon: UserPlus },
    { label: "Úkol", href: "/backlog/new", icon: TicketCheck },
  ];

  const series = (key: string) => data.chartSeries.find((s) => s.key === key);
  const monthDelta = (key: string) => {
    const d = series(key)?.data;
    return d && d.length > 1 ? d[d.length - 1].value - d[d.length - 2].value : null;
  };
  const invoicedDelta = monthDelta("invoiced");
  const revenue = series("revenue");
  const result = money ? money.paid - money.costs : 0;
  const headerRise = rise(0);

  return (
    <div className="space-y-4">
      {/* Hlavička: pozdrav s ruční poznámkou, souhrn dne, akce vpravo */}
      <header className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-3", headerRise.className)} style={headerRise.style}>
        <div className="min-w-0">
          <h1 className={cn(pageTitleClass, "flex flex-wrap items-baseline gap-x-4")}>
            {data.name ? `Ahoj ${data.name}` : "Ahoj"}
            {todo === 0 && (
              <span className="inline-block -rotate-[4deg] font-hand text-[26px] leading-none font-bold tracking-normal whitespace-nowrap text-teal">
                nic nehoří
              </span>
            )}
          </h1>
          <p className="mt-1.5 max-w-[70ch] text-[15px] text-muted-foreground">
            {date.charAt(0).toUpperCase() + date.slice(1)}. {summary}
          </p>
        </div>
        <nav aria-label="Rychlé akce" data-page-actions className="flex flex-wrap items-center gap-2.5">
          {secondary.map((a) => (
            <Button key={a.href} variant="outline" size="sm" nativeButton={false} render={<Link href={a.href} />}>
              <a.icon />
              {a.label}
            </Button>
          ))}
          <Button nativeButton={false} render={<Link href={primary.href} />}>
            <Plus />
            {isSales ? primary.label : "Nová faktura"}
          </Button>
        </nav>
      </header>

      {/* KPI: dnešní čísla, „K oslovení dnes“ mint jen když je > 0 */}
      <KpiGrid>
        {money ? (
          <>
            <KpiCard
              icon={FileText}
              label="Vystaveno tento měsíc"
              value={formatCurrency(money.invoiced)}
              sub={
                invoicedDelta !== null && invoicedDelta !== 0 ? (
                  <>
                    <Trend delta={invoicedDelta}>{formatCurrency(Math.abs(invoicedDelta))}</Trend>proti minulému měsíci
                  </>
                ) : (
                  "stejně jako minulý měsíc"
                )
              }
              {...rise(1)}
            />
            <KpiCard
              icon={Wallet}
              label="Zaplaceno"
              value={formatCurrency(money.paid)}
              sub={
                money.unpaidCount > 0
                  ? `${money.unpaidCount} ${plural(money.unpaidCount, "faktura čeká", "faktury čekají", "faktur čeká")}`
                  : "vše zaplaceno"
              }
              {...rise(2)}
            />
          </>
        ) : (
          <>
            <KpiCard icon={Handshake} label="V jednání" value={sales.inProgress} sub="osloveno nebo reaguje" {...rise(1)} />
            <KpiCard icon={Briefcase} label="K oslovení" value={sales.fresh} sub="nové kontakty" {...rise(2)} />
          </>
        )}
        <KpiCard
          icon={Users}
          label="Aktivní klienti"
          value={clients.active}
          sub={
            clients.newThisMonth > 0 ? (
              <>
                <Trend delta={1}>{clients.newThisMonth}</Trend>tento měsíc
              </>
            ) : (
              "bez nových tento měsíc"
            )
          }
          {...rise(3)}
        />
        <Link href="/prospects" className="animate-rise block rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-ring/35 [&>div]:h-full" style={rise(4).style}>
          <KpiCard
            icon={Target}
            label="K oslovení dnes"
            tone={sales.followUpsDue > 0 ? "mint" : "default"}
            value={sales.followUpsDue}
            sub={
              sales.followUpsOverdue > 0
                ? `${sales.followUpsOverdue} ${plural(sales.followUpsOverdue, "follow-up", "follow-upy", "follow-upů")} po termínu`
                : sales.followUpsDue > 0
                  ? "follow-upy na dnešek"
                  : "žádný follow-up"
            }
          />
        </Link>
      </KpiGrid>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
        <TodayCard
          agenda={agenda}
          inbox={inbox}
          today={today}
          calendarHref={isSales ? undefined : "/calendar"}
          {...rise(5)}
        />

        <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
          {revenue && revenue.data.length > 1 && <IncomeChart series={revenue} {...rise(6)} />}
          <DealsCard sales={sales} {...rise(7)} />
        </div>
      </div>

      {/* Přehled pro řízení: peníze, klienti, provoz */}
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {money && (
          <Area
            title="Peníze"
            icon={Wallet}
            href="/invoices"
            step={8}
            lead={formatCurrency(money.mrr)}
            leadLabel={<>pravidelně měsíčně (MRR), ročně {formatCurrency(money.mrr * 12)}</>}
            visual={<Progress value={money.paid} max={money.invoiced} label="Zaplaceno z vyfakturovaného tento měsíc" className="bg-[var(--st-green-dot)]" />}
          >
            <Row
              label="Náklady tento měsíc"
              value={formatCurrency(money.costs)}
              hint={`plán ${formatCurrency(money.costsPlan)}`}
              tone={money.costs > money.costsPlan ? "warn" : "default"}
              href="/costs"
            />
            <Row label="Zůstává (zaplaceno − náklady)" value={formatCurrency(result)} tone={result >= 0 ? "good" : "bad"} />
            <Row
              label="Nezaplacené faktury"
              value={money.unpaidCount ? formatCurrency(money.unpaidSum) : "0 Kč"}
              hint={
                money.unpaidCount
                  ? `${money.unpaidCount} ${plural(money.unpaidCount, "faktura", "faktury", "faktur")}${money.overdueCount ? `, ${money.overdueCount} po splatnosti` : ""}`
                  : "vše zaplaceno"
              }
              tone={money.overdueCount ? "bad" : "default"}
              href="/invoices"
            />
          </Area>
        )}

        <Area
          title="Klienti"
          icon={Users}
          href="/clients"
          step={9}
          lead={clients.active}
          leadLabel={`${plural(clients.active, "aktivní klient", "aktivní klienti", "aktivních klientů")}${isSales ? " (tvoji)" : ""}`}
          visual={
            <Meter
              segments={[
                { label: "Aktivní", value: clients.active, className: "bg-[var(--st-green-dot)]" },
                { label: "V přípravě", value: clients.onboarding, className: "bg-[var(--st-yellow-dot)]" },
                { label: "Pozastavení", value: clients.paused, className: "bg-[var(--st-gray-dot)]" },
              ]}
            />
          }
        >
          <Row label="Noví tento měsíc" value={clients.newThisMonth} tone={clients.newThisMonth ? "good" : "default"} href="/clients" />
          {clients.subscriptions !== null && <Row label="Aktivní předplatná" value={clients.subscriptions} />}
          {!!clients.promoEnding && <Row label="Končí akce do 30 dní" value={clients.promoEnding} hint="další faktura v plné ceně" tone="warn" href="/calendar" />}
        </Area>

        {ops && (
          <Area
            title="Provoz"
            icon={Wrench}
            href="/backlog"
            step={10}
            lead={ops.open}
            leadLabel={`${plural(ops.open, "otevřený úkol", "otevřené úkoly", "otevřených úkolů")} v Backlogu`}
            visual={
              <Meter
                segments={[
                  { label: "K řešení", value: ops.byStatus.open, className: "bg-[var(--st-blue-dot)]" },
                  { label: "Rozpracováno", value: ops.byStatus.in_progress, className: "bg-mint" },
                  { label: "Review", value: ops.byStatus.code_review, className: "bg-navy dark:bg-[var(--st-gray-dot)]" },
                  { label: "Čeká na klienta", value: ops.byStatus.waiting_client, className: "bg-[var(--st-yellow-dot)]" },
                ]}
              />
            }
          >
            <Row label="Na mně" value={ops.mine} href="/backlog" />
            {ops.urgent > 0 && <Row label="Urgentní" value={ops.urgent} tone="bad" href="/backlog" />}
            <Row label="Klient čeká na odpověď" value={ops.awaitingReply} tone={ops.awaitingReply ? "warn" : "default"} href="/backlog" />
            <Row label="Nezpracované podklady" value={ops.submissions} tone={ops.submissions ? "warn" : "default"} href="/submissions" />
            <Row label="Domény k obnovení do 30 dní" value={ops.domainsSoon} tone={ops.domainsSoon ? "warn" : "default"} href="/domains" />
            {ops.websWithoutTracking > 0 && <Row label="Weby bez měření" value={ops.websWithoutTracking} tone="warn" href="/clients" />}
          </Area>
        )}
      </div>
    </div>
  );
}
