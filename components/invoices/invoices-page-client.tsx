"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableShell,
  TableSummary,
  TableKeysHint,
} from "@/components/ui/table";
import { AlarmClock, Download, FileText, Plus, Wallet } from "lucide-react";
import { FilterBar, FilterChips, FilterSearch } from "@/components/filter-bar";
import { KpiCard, KpiGrid } from "@/components/kpi-card";
import {
  EntityCard,
  EntityCardEmpty,
  EntityCardList,
} from "@/components/entity-card";
import { SortableHead } from "@/components/sortable-head";
import { useTableSort } from "@/lib/use-table-sort";
import { PageHeader } from "@/components/page-header";
import {
  InvoiceActions,
  InvoiceDueCell,
  InvoiceStatusCell,
  formatAmount,
  formatInvoiceDate,
  invoiceStatusLabels,
  overdueRowClass,
} from "@/components/invoices/invoice-ui";

interface InvoiceRow {
  id: string;
  clientId: string;
  clientName: string;
  number: string;
  amount: number;
  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
  status: string;
  emailStatus: string | null;
}

// Filtr jako záložky s počty. „Otevřené" = odeslané i po splatnosti.
const FILTERS = [
  { key: "all", label: "Vše", match: () => true },
  { key: "open", label: "Otevřené", match: (s: string) => s === "sent" || s === "overdue" },
  { key: "overdue", label: "Po splatnosti", match: (s: string) => s === "overdue" },
  { key: "paid", label: "Zaplacené", match: (s: string) => s === "paid" },
  { key: "draft", label: "Koncepty", match: (s: string) => s === "draft" },
  { key: "cancelled", label: "Storno", match: (s: string) => s === "cancelled" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

// Stav řadíme podle životního cyklu (pořadí v invoiceStatusLabels), neznámé na konec.
const statusOrder = Object.keys(invoiceStatusLabels);
function statusRank(status: string): number | null {
  const i = statusOrder.indexOf(status);
  return i === -1 ? null : i;
}

export function InvoicesPageClient({
  invoices,
  stats,
}: {
  invoices: InvoiceRow[];
  stats: {
    overdueCount: number;
    overdueSum: number;
    issuedThisMonthSum: number;
    paidThisMonthSum: number;
  };
}) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.key, invoices.filter((i) => f.match(i.status)).length]),
  ) as Record<FilterKey, number>;
  const activeFilter = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const filtered = useMemo(() => invoices.filter((i) => activeFilter.match(i.status)), [invoices, activeFilter]);
  // Řazení po filtru; výchozí od posledně vystavené faktury.
  const { sorted, sort, toggle } = useTableSort<InvoiceRow, "client" | "amount" | "issued" | "due" | "status">(
    filtered,
    {
      client: (i) => i.clientName,
      amount: (i) => i.amount,
      issued: (i) => (i.issuedAt ? new Date(i.issuedAt) : null),
      due: (i) => (i.dueAt ? new Date(i.dueAt) : null),
      status: (i) => statusRank(i.status),
    },
    { key: "issued", dir: "desc" },
  );

  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? sorted.filter((i) => i.number.toLowerCase().includes(q) || i.clientName.toLowerCase().includes(q)) : sorted;
  const invoiceWord = (n: number) => (n === 1 ? "faktura" : n >= 2 && n <= 4 ? "faktury" : "faktur");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fakturace"
        action={
          <>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/invoices/export" />}>
              <Download />
              Export
            </Button>
            <Button nativeButton={false} render={<Link href="/invoices/new" />}>
              <Plus />
              Nová faktura
            </Button>
          </>
        }
      />

      <KpiGrid className="xl:grid-cols-3">
        <KpiCard
          icon={AlarmClock}
          label="Po splatnosti"
          tone={stats.overdueCount > 0 ? "alert" : "default"}
          value={formatAmount(stats.overdueSum)}
          sub={`${stats.overdueCount} ${invoiceWord(stats.overdueCount)}`}
          className="animate-rise [--delay:40ms]"
        />
        <KpiCard
          icon={FileText}
          label="Vystaveno tento měsíc"
          value={formatAmount(stats.issuedThisMonthSum)}
          className="animate-rise [--delay:80ms]"
        />
        <KpiCard
          icon={Wallet}
          label="Zaplaceno tento měsíc"
          value={formatAmount(stats.paidThisMonthSum)}
          className="animate-rise [--delay:120ms]"
        />
      </KpiGrid>

      <FilterBar>
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({ key: f.key, label: f.label, count: counts[f.key] }))}
        />
        <FilterSearch value={query} onChange={setQuery} placeholder="Číslo, klient…" className="sm:ml-auto" />
      </FilterBar>

      {/* Mobil: karty */}
      <EntityCardList>
        {shown.length === 0 ? (
          <EntityCardEmpty>Žádné faktury</EntityCardEmpty>
        ) : (
          shown.map((inv) => (
            <EntityCard
              key={inv.id}
              href={`/invoices/${inv.id}`}
              className={inv.status === "overdue" ? "border-l-4 border-l-destructive" : undefined}
              title={inv.clientName}
              badge={<span className="font-semibold tabular-nums">{formatAmount(inv.amount)}</span>}
              subtitle={<span className="font-semibold tabular-nums">{inv.number}</span>}
            >
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="space-y-2 text-sm">
                  <InvoiceStatusCell status={inv.status} emailStatus={inv.emailStatus} />
                  <InvoiceDueCell dueAt={inv.dueAt} status={inv.status} />
                </div>
                <InvoiceActions invoice={inv} className="relative z-10" />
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
              <TableHead>Číslo</TableHead>
              <SortableHead sortKey="client" sort={sort} onSort={toggle}>Klient</SortableHead>
              <SortableHead sortKey="amount" sort={sort} onSort={toggle} className="text-right">Částka</SortableHead>
              <SortableHead sortKey="issued" sort={sort} onSort={toggle}>Vystaveno</SortableHead>
              <SortableHead sortKey="due" sort={sort} onSort={toggle}>Splatnost</SortableHead>
              <SortableHead sortKey="status" sort={sort} onSort={toggle}>Stav</SortableHead>
              <TableHead className="text-right"><span className="sr-only">Akce</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">Žádné faktury</TableCell>
              </TableRow>
            ) : (
              shown.map((inv) => (
                <TableRow key={inv.id} href={`/invoices/${inv.id}`} className={overdueRowClass(inv.status)}>
                  <TableCell>
                    <Link href={`/invoices/${inv.id}`} className="font-bold tabular-nums hover:underline">
                      {inv.number}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate font-bold">{inv.clientName}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{formatAmount(inv.amount)}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{formatInvoiceDate(inv.issuedAt)}</TableCell>
                  <TableCell>
                    <InvoiceDueCell dueAt={inv.dueAt} status={inv.status} />
                  </TableCell>
                  <TableCell>
                    <InvoiceStatusCell status={inv.status} emailStatus={inv.emailStatus} />
                  </TableCell>
                  <TableCell>
                    <InvoiceActions invoice={inv} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <TableSummary shown={shown.length} total={invoices.length}>
        <TableKeysHint />
      </TableSummary>
    </div>
  );
}
