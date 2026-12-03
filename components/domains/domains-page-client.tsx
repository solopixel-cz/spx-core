"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlarmClock, CalendarClock, ExternalLink, Pencil, Plus, Unlink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableShell,
  TableSummary,
} from "@/components/ui/table";
import { FilterBar, FilterChips, FilterSearch } from "@/components/filter-bar";
import { KpiCard, KpiGrid } from "@/components/kpi-card";
import { EntityCard, EntityCardEmpty, EntityCardList } from "@/components/entity-card";
import { SortableHead } from "@/components/sortable-head";
import { useTableSort } from "@/lib/use-table-sort";
import { domainHref, renewalLabel, renewalStatus, type RenewalStatus } from "@/lib/domain-renewal";
import { cn } from "@/lib/utils";
import type { DomainData } from "@/components/clients/domains-tab";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import type { ClientOption } from "@/lib/domains";

interface DomainRow extends DomainData {
  clientName: string | null;
}

type Row = DomainRow & { status: RenewalStatus };

// Po expiraci a „do 30 dnů" hlídají jen domény bez automatického obnovení
// (stejně jako připomínky v cronu a na detailu klienta).
const needsRenewal = (r: Row) => !r.autoRenew && r.status.days !== null;
const FILTERS = [
  { key: "all", label: "Vše", match: () => true },
  { key: "overdue", label: "Po expiraci", match: (r: Row) => needsRenewal(r) && r.status.days! < 0 },
  {
    key: "soon",
    label: "Do 30 dnů",
    match: (r: Row) => needsRenewal(r) && r.status.days! >= 0 && r.status.days! <= 30,
  },
  { key: "unassigned", label: "Bez klienta", match: (r: Row) => !r.clientId },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("cs-CZ");
}

/** Barva počtu dní podle naléhavosti; s automatickým obnovením vždy klidná. */
function expiryTone(r: Row): string {
  if (r.autoRenew) return "text-muted-foreground";
  switch (r.status.level) {
    case "overdue":
    case "urgent":
      return "font-semibold text-destructive";
    case "soon":
      return "font-semibold text-[var(--st-yellow-fg)]";
    default:
      return "text-muted-foreground";
  }
}

function Expiry({ row }: { row: Row }) {
  if (!row.renewalAt) return <div className="text-muted-foreground">Expirace nevyplněna</div>;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="tabular-nums">{fmtDate(row.renewalAt)}</span>
      <span className={cn("text-xs", expiryTone(row))} suppressHydrationWarning>
        {renewalLabel(row.status)}
      </span>
      {row.autoRenew && <Badge variant="secondary">auto</Badge>}
    </div>
  );
}

const NO_CLIENT = "__none__";

/** Klient domény: odkaz na detail, u nepřiřazené rovnou výběr klienta. */
function ClientCell({ row, clients }: { row: Row; clients: ClientOption[] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  if (row.clientId) {
    return (
      <Link href={`/clients/${row.clientId}?tab=domeny`} className="relative font-semibold hover:underline">
        {row.clientName}
      </Link>
    );
  }

  async function assign(clientId: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/domains/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast.success(`Doména ${row.name} přiřazena`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Nepodařilo se přiřadit klienta");
      setSaving(false);
    }
  }

  return (
    <Select
      items={{ [NO_CLIENT]: "Přiřadit klienta", ...Object.fromEntries(clients.map((c) => [c.id, c.name])) }}
      value={NO_CLIENT}
      disabled={saving}
      onValueChange={(val) => {
        if (val && val !== NO_CLIENT) assign(String(val));
      }}
    >
      <SelectTrigger size="sm" className="relative w-full max-w-56 text-muted-foreground">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {clients.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function DomainsPageClient({
  domains,
  clients,
}: {
  domains: DomainRow[];
  clients: ClientOption[];
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");

  const rows = useMemo<Row[]>(
    () => domains.map((d) => ({ ...d, status: renewalStatus(d.renewalAt) })),
    [domains],
  );
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.key, rows.filter((r) => f.match(r)).length]),
  ) as Record<FilterKey, number>;

  const filtered = useMemo(() => {
    const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        active.match(r) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          (r.clientName ?? "").toLowerCase().includes(q) ||
          (r.registrar ?? "").toLowerCase().includes(q)),
    );
  }, [rows, filter, query]);

  // Výchozí řazení: nejdřív to, co expiruje nejdřív; bez data na konci.
  const { sorted, sort, toggle } = useTableSort(
    filtered,
    {
      name: (r) => r.name,
      client: (r) => r.clientName,
      registrar: (r) => r.registrar,
      renewalAt: (r) => (r.renewalAt ? new Date(r.renewalAt) : null),
    },
    { key: "renewalAt", dir: "asc" },
  );

  const stats = [
    { key: "overdue" as const, label: "Po expiraci", icon: AlarmClock, alert: true },
    { key: "soon" as const, label: "Expiruje do 30 dnů", icon: CalendarClock, alert: false },
    { key: "unassigned" as const, label: "Bez klienta", icon: Unlink, alert: false },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Domény"
        action={
          <Button nativeButton={false} render={<Link href="/domains/new" />}>
            <Plus />
            Nová doména
          </Button>
        }
      />

      {/* KPI: klik nastaví stejný filtr jako čip */}
      <KpiGrid className="grid-cols-1 sm:grid-cols-3 xl:grid-cols-3">
        {stats.map((st, i) => (
          <button
            key={st.key}
            type="button"
            onClick={() => setFilter(st.key)}
            aria-pressed={filter === st.key}
            className="rounded-2xl text-left outline-none focus-visible:ring-4 focus-visible:ring-ring/35"
          >
            <KpiCard
              icon={st.icon}
              label={st.label}
              value={counts[st.key]}
              tone={st.alert && counts[st.key] > 0 ? "alert" : "default"}
              className={cn(
                "h-full animate-rise transition-colors duration-150 hover:border-foreground/30",
                filter === st.key && "border-foreground shadow-[inset_0_0_0_1px_var(--foreground)]"
              )}
              style={{ "--delay": `${40 * (i + 1)}ms` } as React.CSSProperties}
            />
          </button>
        ))}
      </KpiGrid>

      <FilterBar>
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((fl) => ({ key: fl.key, label: fl.label, count: counts[fl.key] }))}
        />
        <FilterSearch value={query} onChange={setQuery} placeholder="Hledat doménu, klienta…" className="sm:ml-auto" />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          title="Zatím žádné domény"
          description="Přidej doménu a 30 dní před obnovou ti připomeneme platbu i klienta."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/domains/new" />}>
              <Plus />
              Přidat doménu
            </Button>
          }
        />
      ) : (
        <>
        {/* Mobil: karty */}
        <EntityCardList>
          {sorted.length === 0 ? (
            <EntityCardEmpty>Žádné domény</EntityCardEmpty>
          ) : (
            sorted.map((r) => (
              <EntityCard
                key={r.id}
                href={`/domains/${r.id}/edit`}
                className={
                  !r.autoRenew && (r.status.level === "overdue" || r.status.level === "urgent")
                    ? "border-l-4 border-l-destructive"
                    : undefined
                }
                title={r.name}
                subtitle={r.registrar ?? undefined}
              >
                <div className="mt-3 space-y-2 text-sm">
                  <Expiry row={r} />
                  <ClientCell row={r} clients={clients} />
                </div>
              </EntityCard>
            ))
          )}
        </EntityCardList>

        {/* Desktop: tabulka */}
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead sortKey="name" sort={sort} onSort={toggle}>Doména</SortableHead>
                <SortableHead sortKey="client" sort={sort} onSort={toggle}>Klient</SortableHead>
                <SortableHead sortKey="registrar" sort={sort} onSort={toggle}>Registrátor</SortableHead>
                <SortableHead sortKey="renewalAt" sort={sort} onSort={toggle}>Expirace</SortableHead>
                <TableHead className="w-16"><span className="sr-only">Akce</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">Žádné domény</TableCell>
                </TableRow>
              ) : (
                sorted.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <a
                        href={domainHref(r.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-bold hover:underline"
                      >
                        {r.name}
                        <ExternalLink className="h-3 w-3 text-muted-foreground" />
                      </a>
                    </TableCell>
                    <TableCell>
                      <ClientCell row={r} clients={clients} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.registrar || "—"}</TableCell>
                    <TableCell>
                      <Expiry row={r} />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        nativeButton={false}
                        aria-label={`Upravit ${r.name}`}
                        render={<Link href={`/domains/${r.id}/edit`} />}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableShell>

        <TableSummary shown={sorted.length} total={rows.length} />
        </>
      )}
    </div>
  );
}
