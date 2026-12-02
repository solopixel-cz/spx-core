"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { FilterBar, FilterChips, FilterSelect } from "@/components/filter-bar";
import { cn } from "@/lib/utils";
import {
  MessageSquare,
  ArrowRightLeft,
  Phone,
  Mail,
  Bot,
  History,
} from "lucide-react";

export interface ActivityRow {
  id: string;
  actorUid: string;
  actor: string;
  entityType: string;
  entityId: string;
  kind: string;
  text: string;
  href: string;
  createdAt: string | null;
}

interface UserOption {
  id: string;
  displayName: string;
}

const entityTypeLabels: Record<string, string> = {
  client: "Klient",
  lead: "Lead",
  ticket: "Ticket",
  invoice: "Faktura",
  prospect: "Oslovení",
};

const kindIcons: Record<string, React.ReactNode> = {
  note: <MessageSquare className="h-4 w-4" />,
  status_change: <ArrowRightLeft className="h-4 w-4" />,
  call: <Phone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  system: <Bot className="h-4 w-4" />,
};

/** Čtverec s ikonou podle druhu: mint = kontakt s člověkem, navy = změna stavu, jinak mint-soft. */
const kindTone: Record<string, string> = {
  call: "bg-mint text-navy",
  email: "bg-mint-soft text-teal",
  note: "bg-mint-soft text-teal",
  status_change: "bg-navy text-mint dark:bg-mint dark:text-navy",
  system: "bg-muted text-muted-foreground",
};

/** Den pro skupinu na časové ose: „Dnes“, „Včera“, jinak datum. */
function dayKey(dateStr: string | null): string {
  return dateStr ? new Date(dateStr).toLocaleDateString("sv-SE") : "";
}
function dayLabel(key: string): string {
  if (!key) return "Bez data";
  const today = new Date().toLocaleDateString("sv-SE");
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === today) return "Dnes";
  if (key === y.toLocaleDateString("sv-SE")) return "Včera";
  return new Date(key + "T12:00:00").toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
}
function formatTime(dateStr: string | null): string {
  return dateStr ? new Date(dateStr).toLocaleTimeString("cs-CZ", { hour: "numeric", minute: "2-digit" }) : "";
}

export function AktivitaPageClient({
  initialActivities,
  users,
  userRole,
}: {
  initialActivities: ActivityRow[];
  users: UserOption[];
  userRole: string;
}) {
  const [activities, setActivities] = useState(initialActivities);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(initialActivities.length >= 50);

  // Resync ze serveru po globálním Obnovit — úprava stavu během renderu
  // (router.refresh přinese nové `initialActivities`).
  const [prevInitialActivities, setPrevInitialActivities] = useState(initialActivities);
  if (prevInitialActivities !== initialActivities) {
    setPrevInitialActivities(initialActivities);
    setActivities(initialActivities);
    setHasMore(initialActivities.length >= 50);
  }
  const [userFilter, setUserFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const isSales = userRole === "sales";

  // Filter client-side
  let filtered = activities;
  if (userFilter !== "all") {
    filtered = filtered.filter((a) => a.actorUid === userFilter);
  }
  if (entityFilter !== "all") {
    filtered = filtered.filter((a) => a.entityType === entityFilter);
  }
  if (dateFrom) {
    const from = new Date(dateFrom).getTime();
    filtered = filtered.filter((a) => a.createdAt && new Date(a.createdAt).getTime() >= from);
  }
  if (dateTo) {
    const to = new Date(dateTo).getTime() + 86400000; // end of day
    filtered = filtered.filter((a) => a.createdAt && new Date(a.createdAt).getTime() < to);
  }

  async function loadMore() {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const lastId = activities[activities.length - 1]?.id;
      if (!lastId) return;
      const res = await fetch(`/api/activity/list?cursor=${lastId}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setActivities((prev) => [...prev, ...data.activities]);
      setHasMore(data.hasMore);
    } catch {
      toast.error("Nepodařilo se načíst další");
    } finally {
      setLoadingMore(false);
    }
  }

  const entityTypes = isSales
    ? Object.entries(entityTypeLabels).filter(([k]) => k !== "invoice")
    : Object.entries(entityTypeLabels);

  // Časová osa po dnech (pořadí ze serveru je od nejnovějšího).
  const days: Array<{ key: string; items: ActivityRow[] }> = [];
  for (const a of filtered) {
    const key = dayKey(a.createdAt);
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(a);
    else days.push({ key, items: [a] });
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Aktivita" />

      {/* Filtry: typy jako čipy, uživatel a období vpravo */}
      <FilterBar>
        <FilterChips
          label="Typ"
          value={entityFilter}
          onChange={setEntityFilter}
          options={[{ key: "all", label: "Vše" }, ...entityTypes.map(([key, label]) => ({ key, label }))]}
        />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <FilterSelect
            label="Uživatel"
            value={userFilter}
            onChange={setUserFilter}
            allLabel="Všichni uživatelé"
            options={users.map((u) => ({ value: u.id, label: u.displayName }))}
          />
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            Od
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-36 text-sm md:text-sm" />
          </label>
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            Do
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-36 text-sm md:text-sm" />
          </label>
        </div>
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="Žádná aktivita"
          description="Nenalezeny žádné záznamy pro zvolené filtry."
        />
      ) : (
        <div className="max-w-[900px] space-y-5">
          {days.map((day) => (
            <section key={day.key} className="space-y-2">
              <h2 className="px-1 font-sans text-xs font-bold text-muted-foreground first-letter:uppercase">{dayLabel(day.key)}</h2>
              <ul className="rounded-2xl border bg-card px-5">
                {day.items.map((a) => (
                  <li key={a.id} className="border-b last:border-b-0">
                    <Link
                      href={a.href}
                      className="-mx-2 flex items-center gap-3.5 rounded-xl px-2 py-3.5 outline-none transition-colors duration-150 hover:bg-hover focus-visible:ring-4 focus-visible:ring-ring/35"
                    >
                      <span
                        className={cn(
                          "flex size-[38px] shrink-0 items-center justify-center rounded-xl [&_svg]:size-[18px]",
                          kindTone[a.kind] ?? kindTone.system
                        )}
                      >
                        {kindIcons[a.kind] ?? kindIcons.system}
                      </span>
                      <p className="min-w-0 flex-1 text-sm">
                        <span className="font-bold">{a.actor}</span>{" "}
                        <span className="text-muted-foreground">{a.text}</span>
                      </p>
                      <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
                        {entityTypeLabels[a.entityType] ?? a.entityType}
                      </Badge>
                      <span className="w-12 shrink-0 text-right text-[13px] whitespace-nowrap text-muted-foreground tabular-nums" title={a.createdAt ? new Date(a.createdAt).toLocaleString("cs-CZ") : undefined}>
                        {formatTime(a.createdAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Load more */}
      {hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Načítám..." : "Načíst další"}
          </Button>
        </div>
      )}
    </div>
  );
}
