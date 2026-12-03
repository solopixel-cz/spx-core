"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Monitor, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { EntityCard, EntityCardEmpty, EntityCardList } from "@/components/entity-card";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { attributionSummary, DIRECT_SOURCE, sourceLabel } from "@/lib/attribution";
import { durationLabel, FEEDBACK_REASONS, reasonLabel, type WebFeedbackRow } from "@/lib/web-feedback";

function fmtDate(iso: string | null): string {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function sourceText(r: WebFeedbackRow): string {
  return attributionSummary(r.attribution) || sourceLabel(DIRECT_SOURCE);
}

function DeviceIcon({ device }: { device: WebFeedbackRow["device"] }) {
  const Icon = device === "mobile" ? Smartphone : Monitor;
  return <Icon className="h-4 w-4 text-muted-foreground" aria-label={device === "mobile" ? "Mobil" : "Počítač"} />;
}

/** Text odpovědi a kontakt (u kontaktu odkaz na kontakt v Oslovení). */
function Answer({ row }: { row: WebFeedbackRow }) {
  if (!row.message && !row.contact) return <span className="text-muted-foreground">–</span>;
  return (
    <div className="space-y-1">
      {row.message && <p className="whitespace-pre-wrap break-words">{row.message}</p>}
      {row.contact && (
        <p className="text-sm">
          <span className="text-muted-foreground">Kontakt: </span>
          {row.prospectId ? (
            <Link href={`/prospects/${row.prospectId}`} className="relative text-primary hover:underline">
              {row.contact}
            </Link>
          ) : (
            row.contact
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Zpětná vazba z dotazu při odchodu z webu: počty podle důvodu (klik = filtr),
 * odpovědi s textem zvlášť, tabulka na desktopu a karty na mobilu.
 */
export function WebFeedbackPageClient({ rows }: { rows: WebFeedbackRow[] }) {
  const [reason, setReason] = useState("all");
  const [textOnly, setTextOnly] = useState(false);
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
    return Object.keys(FEEDBACK_REASONS)
      .map((key) => ({ key, label: reasonLabel(key), count: counts.get(key) ?? 0 }))
      .filter((g) => g.count > 0);
  }, [rows]);
  const withText = rows.filter((r) => r.message).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (reason === "all" || r.reason === reason) &&
        (!textOnly || !!r.message) &&
        (!q ||
          (r.message ?? "").toLowerCase().includes(q) ||
          (r.contact ?? "").toLowerCase().includes(q) ||
          (r.page ?? "").toLowerCase().includes(q)),
    );
  }, [rows, reason, textOnly, query]);


  if (rows.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title="Zpětná vazba z webu" />
        <EmptyState
          title="Web zatím nic nehlásil"
          description="Odchodový dotaz se na webu ukáže, když návštěvník odchází (jednou za 30 dní). Odpovědi se objeví tady."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Zpětná vazba z webu" />

      {rows.length > 0 && (
        <FilterBar>
          <FilterChips
            label="Podle důvodu"
            value={reason}
            onChange={(k) => setReason(reason === k && k !== "all" ? "all" : k)}
            options={[{ key: "all", label: "Vše", count: rows.length }, ...groups]}
          />
          <FilterChips
            label="Odpověď"
            value={textOnly ? "text" : "any"}
            onChange={() => setTextOnly(!textOnly)}
            options={[{ key: "text", label: "Jen s textem", count: withText }]}
          />
          <FilterSearch value={query} onChange={setQuery} placeholder="Hledat v textu, kontaktu, stránce…" className="sm:ml-auto" />
        </FilterBar>
      )}

      {/* Mobil: karty */}
      <EntityCardList>
        {filtered.length === 0 ? (
          <EntityCardEmpty>Žádné odpovědi</EntityCardEmpty>
        ) : (
          filtered.map((r) => (
            <EntityCard
              key={r.id}
              title={reasonLabel(r.reason)}
              badge={<DeviceIcon device={r.device} />}
              subtitle={r.page ?? undefined}
              meta={
                <>
                  <span suppressHydrationWarning>{fmtDate(r.createdAt)}</span>
                  <span>{sourceText(r)}</span>
                  <span>na webu {durationLabel(r.seconds)}</span>
                </>
              }
            >
              {(r.message || r.contact) && (
                <div className="mt-2 text-sm">
                  <Answer row={r} />
                </div>
              )}
            </EntityCard>
          ))
        )}
      </EntityCardList>

      {/* Desktop: tabulka */}
      <TableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-36">Kdy</TableHead>
              <TableHead>Důvod</TableHead>
              <TableHead className="w-[32%]">Text a kontakt</TableHead>
              <TableHead>Stránka</TableHead>
              <TableHead>Zdroj</TableHead>
              <TableHead className="text-right">Na webu</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">Žádné odpovědi</TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id} className="align-top">
                  <TableCell className="tabular-nums text-muted-foreground" suppressHydrationWarning>
                    {fmtDate(r.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <DeviceIcon device={r.device} />
                      {r.reason === "jine" ? <Badge variant="secondary">{reasonLabel(r.reason)}</Badge> : <span className="font-semibold">{reasonLabel(r.reason)}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <Answer row={r} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.page ?? "–"}</TableCell>
                  <TableCell className="text-muted-foreground">{sourceText(r)}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {durationLabel(r.seconds)}
                    {r.pages !== null && <div className="text-xs">{r.pages} str.</div>}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableShell>

      <TableSummary shown={filtered.length} total={rows.length} />
    </div>
  );
}
