"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Plus, Settings, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Moje fakturace"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/my-invoices/settings" />}>
              <Settings className="mr-2 h-4 w-4" />
              Moje údaje
            </Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/my-invoices/export" />}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            {supplierName && (
              <Button size="sm" nativeButton={false} render={<Link href="/my-invoices/new" />}>
                <Plus className="mr-2 h-4 w-4" />
                Nová faktura
              </Button>
            )}
          </div>
        }
      />

      {supplierName ? (
        <p className="-mt-3 text-sm text-muted-foreground">
          Vystavuje <span className="font-medium text-foreground">{supplierName}</span> · příští číslo{" "}
          <span className="font-mono">{nextNumber}</span>
        </p>
      ) : (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
            <div className="space-y-1">
              <p className="font-medium">Nejdřív vyplňte své fakturační údaje</p>
              <p className="text-sm text-muted-foreground">
                Jméno, adresa, IČO a účet se propíšou na každou fakturu. Fakturační údaje SoloPixelu v Nastavení zůstávají beze změny.
              </p>
            </div>
            <Button nativeButton={false} render={<Link href="/my-invoices/settings" />}>
              <Stamp className="mr-2 h-4 w-4" />
              Vyplnit údaje
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Nezaplacené</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatAmount(stats.openSum)}</p>
            <p className="text-sm text-muted-foreground">
              {stats.openCount === 1 ? "1 faktura" : stats.openCount >= 2 && stats.openCount <= 4 ? `${stats.openCount} faktury` : `${stats.openCount} faktur`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vystaveno v roce {stats.year}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{formatAmount(stats.issuedYearSum)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Zaplaceno v roce {stats.year}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums text-green-600">{formatAmount(stats.paidYearSum)}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
        <TabsList>
          {FILTERS.map((f) => (
            <TabsTrigger key={f.key} value={f.key}>
              {f.label} <span className="ml-1 tabular-nums opacity-60">{counts[f.key]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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
              subtitle={<span className="font-mono text-xs">{inv.number ?? "koncept"}</span>}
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
      <div className="hidden rounded-xl border bg-card px-2 md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead sortKey="customer" sort={sort} onSort={toggle}>Odběratel / číslo</SortableHead>
              <SortableHead sortKey="amount" sort={sort} onSort={toggle} className="text-right">Částka</SortableHead>
              <SortableHead sortKey="issued" sort={sort} onSort={toggle}>Vystaveno</SortableHead>
              <SortableHead sortKey="due" sort={sort} onSort={toggle}>Splatnost</SortableHead>
              <SortableHead sortKey="status" sort={sort} onSort={toggle}>Stav</SortableHead>
              <TableHead className="text-right">Akce</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">Žádné faktury</TableCell>
              </TableRow>
            ) : (
              sorted.map((inv) => (
                <TableRow key={inv.id} href={`/my-invoices/${inv.id}`} className={overdueRowClass(inv.status)}>
                  <TableCell>
                    <Link href={`/my-invoices/${inv.id}`} className="font-medium hover:underline">
                      {inv.customerName}
                    </Link>
                    <div className="font-mono text-xs text-muted-foreground">{inv.number ?? "koncept"}</div>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatAmount(inv.amount)}</TableCell>
                  <TableCell className="tabular-nums">{formatInvoiceDate(inv.issuedAt)}</TableCell>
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
      </div>
    </div>
  );
}
