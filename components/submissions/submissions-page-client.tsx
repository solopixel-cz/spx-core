"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
  TableShell,
  TableSummary,
  TableKeysHint,
} from "@/components/ui/table";
import { FilterBar, FilterChips } from "@/components/filter-bar";
import { NameCell } from "@/components/name-cell";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import {
  EntityCard,
  EntityCardEmpty,
  EntityCardList,
} from "@/components/entity-card";
import { useRefresh } from "@/components/refresh-context";
import type { SubmissionView } from "@/lib/submission-view-model";
import { SortableHead } from "@/components/sortable-head";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { useTableSort } from "@/lib/use-table-sort";

interface Submission extends SubmissionView {
  id: string;
  clientId?: string;
  clientName?: string;
  createdAt: string | null;
  processedAt: string | null;
  processedBy?: string;
}

const TAB_STORAGE_KEY = "submissions:tab";

export function SubmissionsPageClient() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"new" | "processed">("new");

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/submissions");
      if (res.ok) setSubmissions(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Záložka přežije návrat z detailu.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(TAB_STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "new" || saved === "processed") setTab(saved);
    } catch {
      // ignore
    }
  }, []);

  function changeTab(next: "new" | "processed") {
    setTab(next);
    try {
      sessionStorage.setItem(TAB_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  useRefresh(fetchData);

  const newSubmissions = submissions.filter((s) => !s.processedAt);
  const processedSubmissions = submissions.filter((s) => s.processedAt);
  const rows = tab === "new" ? newSubmissions : processedSubmissions;
  // Řazení (hook musí běžet před early returnem); výchozí abecedně podle klienta.
  const { sorted, sort, toggle } = useTableSort<Submission, "name" | "email" | "client" | "created">(
    rows,
    {
      name: (s) => s.fullName,
      email: (s) => s.email,
      client: (s) => s.clientName,
      created: (s) => (s.createdAt ? new Date(s.createdAt) : null),
    },
    { key: "client", dir: "asc" },
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Podklady" />
        <Skeleton className="h-9 w-64 rounded-full" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Podklady" />

      <FilterBar>
        <FilterChips
          value={tab}
          onChange={changeTab}
          options={[
            { key: "new", label: "Nové", count: newSubmissions.length },
            { key: "processed", label: "Zpracované", count: processedSubmissions.length },
          ]}
        />
      </FilterBar>

      {tab === "new" && rows.length === 0 ? (
        <EmptyState
          title="Žádné nové podklady"
          description="Když klient pošle fotky a texty přes HUB, objeví se tady a v Kalendáři."
          action={
            <Button variant="outline" nativeButton={false} render={<Link href="/clients" />}>
              <Users />
              Klienti
            </Button>
          }
        />
      ) : (
        <>
        {/* Mobil: karty */}
        <EntityCardList>
          {rows.length === 0 ? (
            <EntityCardEmpty>
              {tab === "new" ? "Žádné nové podklady" : "Žádné zpracované podklady"}
            </EntityCardEmpty>
          ) : (
            sorted.map((s) => (
              <EntityCard
                key={s.id}
                href={`/submissions/${s.id}`}
                title={s.fullName}
                subtitle={s.email}
                meta={
                  <>
                    {s.clientName && <span>{s.clientName}</span>}
                    {s.createdAt && (
                      <span>
                        {new Date(s.createdAt).toLocaleDateString("cs-CZ")}
                      </span>
                    )}
                  </>
                }
              />
            ))
          )}
        </EntityCardList>

        {/* Desktop: tabulka */}
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead sortKey="name" sort={sort} onSort={toggle}>Jméno</SortableHead>
                <SortableHead sortKey="email" sort={sort} onSort={toggle}>E-mail</SortableHead>
                <SortableHead sortKey="client" sort={sort} onSort={toggle}>Klient</SortableHead>
                <SortableHead sortKey="created" sort={sort} onSort={toggle}>Odesláno</SortableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {tab === "new" ? "Žádné nové podklady" : "Žádné zpracované podklady"}
                  </TableCell>
                </TableRow>
              ) : (
                sorted.map((s) => (
                  <TableRow key={s.id} href={`/submissions/${s.id}`}>
                    <TableCell>
                      <NameCell name={s.fullName || s.email || "?"} href={`/submissions/${s.id}`} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{s.email}</TableCell>
                    <TableCell>
                      {s.clientName ? (
                        <Link href={`/clients/${s.clientId}`} className="font-semibold hover:underline">
                          {s.clientName}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {s.createdAt
                        ? new Date(s.createdAt).toLocaleDateString("cs-CZ")
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableShell>

        <TableSummary shown={sorted.length} total={submissions.length}>
          <TableKeysHint />
        </TableSummary>
        </>
      )}
    </div>
  );
}
