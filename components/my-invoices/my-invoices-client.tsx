"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlarmClock, Download, FileText, Plus, Settings, Stamp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableShell, TableSummary, TableKeysHint } from "@/components/ui/table";
import { FilterBar, FilterChips } from "@/components/filter-bar";
import { KpiCard, KpiGrid } from "@/components/kpi-card";
import { EntityCard, EntityCardEmpty, EntityCardList } from "@/components/entity-card";
import { PageHeader } from "@/components/page-header";
import { SortableHead } from "@/components/sortable-head";
import { StatusBadge } from "@/components/status-badge";
import { InvoiceDueCell, formatAmount, formatInvoiceDate, overdueRowClass } from "@/components/invoices/invoice-ui";
import { OwnInvoiceActions } from "@/components/my-invoices/own-invoice-actions";
import { invoiceStatus } from "@/lib/status";
import { useTableSort } from "@/lib/use-table-sort";

export interface OwnInvoiceRow {
  id: string;
  number: string | null;
  customerName: string;
  amount: number;
  issuedAt: string | null;
  dueAt: string | null;
  status: string; // zobrazovaný (vč. overdue)
}

const FILTERS = [
  { key: "all", label: "Vše", match: () => true },
  { key: "open", label: "Nezaplacené", match: (s: string) => s === "sent" || s === "overdue" },
  { key: "paid", label: "Zaplacené", match: (s: string) => s === "paid" },
  { key: "draft", label: "Koncepty", match: (s: string) => s === "draft" },
  { key: "cancelled", label: "Storno", match: (s: string) => s === "cancelled" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const statusOrder = ["draft", "sent", "overdue", "paid", "cancelled"];

/** Moje fakturace: seznam faktur pod vlastním IČO. */
export function MyInvoicesClient({
  invoices,
  stats,
  supplierName,
  nextNumber,
}: {
  invoices: OwnInvoiceRow[];
  stats: { openCount: number; openSum: number; issuedYearSum: number; paidYearSum: number; year: number };
  /** null = fakturační údaje ještě nejsou vyplněné. */
  supplierName: string | null;
  nextNumber: string;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.key, invoices.filter((i) => f.match(i.status)).length])
  ) as Record<FilterKey, number>;
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const filtered = useMemo(() => invoices.filter((i) => active.match(i.status)), [invoices, active]);
  const { sorted, sort, toggle } = useTableSort<OwnInvoiceRow, "customer" | "amount" | "issued" | "due" | "status">(
    filtered,
    {
      customer: (i) => i.customerName,
      amount: (i) => i.amount,
      issued: (i) => (i.issuedAt ? new Date(i.issuedAt) : null),
      due: (i) => (i.dueAt ? new Date(i.dueAt) : null),
      status: (i) => statusOrder.indexOf(i.status),
    },
    { key: "issued", dir: "desc" }
  );

  const invoiceWord = (n: number) => (n === 1 ? "faktura" : n >= 2 && n <= 4 ? "faktury" : "faktur");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Moje fakturace"
        description={
          supplierName ? (
            <>
              Vystavuje <span className="font-semibold text-foreground">{supplierName}</span> · příští číslo{" "}
              <span className="font-semibold text-foreground tabular-nums">{nextNumber}</span>
            </>
          ) : undefined
        }
        action={
          <>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/my-invoices/settings" />}>
              <Settings />
              Moje údaje
            </Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/my-invoices/export" />}>
              <Download />
              Export
            </Button>
            {supplierName && (
              <Button nativeButton={false} render={<Link href="/my-invoices/new" />}>
                <Plus />
                Nová faktura
              </Button>
            )}
          </>
        }
      />

      {!supplierName && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-semibold">Nejdřív vyplňte své fakturační údaje</p>
              <p className="text-sm text-muted-foreground">
                Jméno, adresa, IČO a účet se propíšou na každou fakturu. Fakturační údaje SoloPixelu v Nastavení zůstávají beze změny.
              </p>
            </div>
            <Button nativeButton={false} render={<Link href="/my-invoices/settings" />}>
              <Stamp />
              Vyplnit údaje
            </Button>
          </CardContent>
        </Card>
      )}

      <KpiGrid className="xl:grid-cols-3">
        <KpiCard
          icon={AlarmClock}
          label="Nezaplacené"
          value={formatAmount(stats.openSum)}
          sub={`${stats.openCount} ${invoiceWord(stats.openCount)}`}
          className="animate-rise [--delay:40ms]"
        />
        <KpiCard icon={FileText} label={`Vystaveno v roce ${stats.year}`} value={formatAmount(stats.issuedYearSum)} className="animate-rise [--delay:80ms]" />
        <KpiCard icon={Wallet} label={`Zaplaceno v roce ${stats.year}`} value={formatAmount(stats.paidYearSum)} className="animate-rise [--delay:120ms]" />
      </KpiGrid>

      <FilterBar>
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({ key: f.key, label: f.label, count: counts[f.key] }))}
        />
      </FilterBar>

      {/* Mobil: karty */}
      <EntityCardList>
        {filtered.length === 0 ? (
          <EntityCardEmpty>Žádné faktury</EntityCardEmpty>
        ) : (
          sorted.map((inv) => (
            <EntityCard
              key={inv.id}
              href={`/my-invoices/${inv.id}`}
              className={inv.status === "overdue" ? "border-l-4 border-l-destructive" : undefined}
              title={inv.customerName}
              badge={<span className="font-semibold tabular-nums">{formatAmount(inv.amount)}</span>}
              subtitle={<span className="font-semibold tabular-nums">{inv.number ?? "koncept"}</span>}
            >
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="space-y-2 text-sm">
                  <StatusBadge map={invoiceStatus} value={inv.status} />
                  <InvoiceDueCell dueAt={inv.dueAt} status={inv.status} />
                </div>
                <OwnInvoiceActions invoice={inv} className="relative z-10" />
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
              <SortableHead sortKey="customer" sort={sort} onSort={toggle}>Odběratel</SortableHead>
              <SortableHead sortKey="amount" sort={sort} onSort={toggle} className="text-right">Částka</SortableHead>
              <SortableHead sortKey="issued" sort={sort} onSort={toggle}>Vystaveno</SortableHead>
              <SortableHead sortKey="due" sort={sort} onSort={toggle}>Splatnost</SortableHead>
              <SortableHead sortKey="status" sort={sort} onSort={toggle}>Stav</SortableHead>
              <TableHead className="text-right"><span className="sr-only">Akce</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">Žádné faktury</TableCell>
              </TableRow>
            ) : (
              sorted.map((inv) => (
                <TableRow key={inv.id} href={`/my-invoices/${inv.id}`} className={overdueRowClass(inv.status)}>
                  <TableCell>
                    <Link href={`/my-invoices/${inv.id}`} className={inv.number ? "font-bold tabular-nums hover:underline" : "text-muted-foreground hover:underline"}>
                      {inv.number ?? "koncept"}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate font-bold">{inv.customerName}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{formatAmount(inv.amount)}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{formatInvoiceDate(inv.issuedAt)}</TableCell>
                  <TableCell>
                    <InvoiceDueCell dueAt={inv.dueAt} status={inv.status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge map={invoiceStatus} value={inv.status} />
                  </TableCell>
                  <TableCell>
                    <OwnInvoiceActions invoice={inv} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <TableSummary shown={sorted.length} total={invoices.length}>
        <TableKeysHint />
      </TableSummary>
    </div>
  );
}
