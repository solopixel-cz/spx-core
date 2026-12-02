"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { NameCell } from "@/components/name-cell";
import { QuickPreview } from "@/components/quick-preview";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  EntityCard,
  EntityCardEmpty,
  EntityCardList,
} from "@/components/entity-card";
import { FilterBar, FilterChips, FilterSearch, FilterSelect } from "@/components/filter-bar";
import { cn } from "@/lib/utils";
import type { WebInquiry } from "./web-inquiry-card";
import {
  attributionSummary,
  listSourceKey,
  listSourceLabel,
  type Attribution,
} from "@/lib/attribution";
import { listPlaceKey, listPlaceLabel } from "@/lib/web-places";
import { ArchiveNotice, ArchiveToggle } from "@/components/archive-toggle";
import {
  BulkArchiveBar,
  bulkButtonClass,
  RowCheckbox,
  SelectAllCheckbox,
} from "@/components/bulk-archive-bar";
import { useRowSelection } from "@/lib/hooks/use-row-selection";
import { useTableSort } from "@/lib/use-table-sort";
import { SortableHead } from "@/components/sortable-head";
import { prospectStatus, outreachEmailStatus } from "@/lib/status";
import type { OutreachContent } from "@/lib/email-templates/outreach-content";
import { formatDateTime, formatDueDay, formatRelativeDay } from "@/lib/format";
import {
  Clock,
  ExternalLink,
  Globe,
  Hand,
  Mail,
  MailOpen,
  Monitor,
  MoreHorizontal,
  MousePointerClick,
  Phone,
  Plus,
  Tag,
  Upload,
  UserRound,
} from "lucide-react";
import Link from "next/link";

export interface ProspectRow {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  category: string | null;
  portalUrl: string | null;
  demoUrl: string | null;
  status: string;
  ownerUid: string | null;
  leadId: string | null; // historické (leady zrušené)
  clientId?: string | null; // klient vytvořený z kontaktu
  source: string;
  importBatchId: string | null;
  inquiry?: WebInquiry | null; // jen poptávky z webu (source=web)
  attribution?: Attribution | null;
  claimedAt: string | null;
  lastTouchAt: string | null;
  nextFollowUpAt: string | null;
  lastEmailStatus: string | null;
  wasCalled: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt?: string | null;
  outreachContent?: OutreachContent | null;
}

export interface UserOption {
  id: string;
  displayName: string;
  email: string;
}

const statusLabels: Record<string, string> = {
  new: "Nový",
  contacted: "Osloven",
  responding: "Reaguje",
  not_interested: "Nemá zájem",
  unreachable: "Nedostupný",
  converted: "Klient",
};

const TERMINAL = ["converted", "not_interested", "unreachable"];

// Řazení podle stavu: pořadí pipeline (nový → … → klient).
const statusRank: Record<string, number> = Object.fromEntries(
  Object.keys(statusLabels).map((k, i) => [k, i]),
);

/** Datum jako číslo pro řazení (prázdné → null, řadí se na konec). */
function toTime(v: string | null | undefined) {
  return v ? new Date(v).getTime() : null;
}

export function ProspektiPageClient({
  initialProspects,
  initialHasMore = false,
  users,
  currentUid,
  userRole,
  archived = false,
  webOnly = false,
}: {
  initialProspects: ProspectRow[];
  initialHasMore?: boolean;
  users: UserOption[];
  currentUid: string;
  userRole: string;
  /** Tabulka archivovaných kontaktů (`?archived=1`) — detail archivovaného kontaktu neexistuje, řádky se neotevírají. */
  archived?: boolean;
  /** Pohled „Poptávky z webu" (`?source=web`): všechny webové poptávky + souhrn podle zdroje. */
  webOnly?: boolean;
}) {
  const router = useRouter();
  const [prospects, setProspects] = useState(initialProspects);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [tab, setTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [globalFilter, setGlobalFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [placeFilter, setPlaceFilter] = useState("all");
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [claiming, setClaiming] = useState<string | null>(null);

  // Resync ze serveru po globálním Obnovit — úprava stavu během renderu
  // (router.refresh přinese nové `initialProspects`).
  const [prevInitialProspects, setPrevInitialProspects] = useState(initialProspects);
  if (prevInitialProspects !== initialProspects) {
    setPrevInitialProspects(initialProspects);
    setProspects(initialProspects);
    setHasMore(initialHasMore);
  }

  // Souhrn webových poptávek podle zdroje a kampaně (z celého pohledu, ne z filtru).
  function countBy(keyOf: (p: ProspectRow) => string | null, labelOf: (k: string) => string) {
    const counts = new Map<string, number>();
    for (const p of prospects) {
      const k = keyOf(p);
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([key, count]) => ({ key, label: labelOf(key), count }))
      .sort((a, b) => b.count - a.count);
  }
  const sourceGroups = webOnly ? countBy((p) => listSourceKey(p.attribution), listSourceLabel) : [];
  const campaignGroups = webOnly ? countBy((p) => p.attribution?.utmCampaign ?? null, (k) => k) : [];
  const placeGroups = webOnly ? countBy((p) => listPlaceKey(p.inquiry), listPlaceLabel) : [];

  // Filter prospects client-side
  let filtered = prospects;

  // Tab filter
  if (tab === "free") {
    filtered = filtered.filter((p) => !p.ownerUid);
  } else if (tab === "mine") {
    filtered = filtered.filter((p) => p.ownerUid === currentUid);
  }

  // Status filter
  if (statusFilter !== "all") {
    filtered = filtered.filter((p) => p.status === statusFilter);
  }

  // Owner filter
  if (ownerFilter !== "all") {
    filtered = filtered.filter((p) => p.ownerUid === ownerFilter);
  }

  // Category filter
  if (categoryFilter !== "all") {
    filtered = filtered.filter((p) => p.category === categoryFilter);
  }

  // Zdroj a kampaň (jen pohled Poptávky z webu)
  if (webOnly && sourceFilter !== "all") {
    filtered = filtered.filter((p) => listSourceKey(p.attribution) === sourceFilter);
  }
  if (webOnly && campaignFilter !== "all") {
    filtered = filtered.filter((p) => (p.attribution?.utmCampaign ?? "") === campaignFilter);
  }
  if (webOnly && placeFilter !== "all") {
    filtered = filtered.filter((p) => listPlaceKey(p.inquiry) === placeFilter);
  }

  // Text filter
  if (globalFilter) {
    const q = globalFilter.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.company?.toLowerCase().includes(q) ||
        p.city?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q)
    );
  }

  // Exclude terminal statuses from default views
  if (tab !== "all") {
    filtered = filtered.filter((p) => !["converted", "not_interested", "unreachable"].includes(p.status));
  }

  async function handleClaim(prospectId: string) {
    setClaiming(prospectId);
    try {
      const res = await fetch(`/api/prospects/${prospectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim" }),
      });

      if (res.status === 409) {
        toast.error("Už zabráno kolegou");
        router.refresh();
        return;
      }
      if (!res.ok) throw new Error();

      // Optimistic update
      setProspects((prev) =>
        prev.map((p) =>
          p.id === prospectId
            ? { ...p, ownerUid: currentUid, claimedAt: new Date().toISOString() }
            : p
        )
      );
      toast.success("Kontakt zabrán");
    } catch {
      toast.error("Nepodařilo se zabrat kontakt");
    } finally {
      setClaiming(null);
    }
  }

  async function loadMore() {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const lastId = prospects[prospects.length - 1]?.id;
      const res = await fetch(`/api/prospects?cursor=${lastId}&tab=all`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setProspects((prev) => [...prev, ...data.prospects]);
      setHasMore(data.hasMore);
    } catch {
      toast.error("Nepodařilo se načíst další");
    } finally {
      setLoadingMore(false);
    }
  }

  // Řazení kliknutím na hlavičku (načtené + vyfiltrované řádky), výchozí abecedně podle jména.
  const { sorted, sort, toggle } = useTableSort(
    filtered,
    {
      name: (p) => p.name,
      company: (p) =>
        webOnly
          ? attributionSummary(p.attribution) || listSourceLabel(listSourceKey(p.attribution))
          : p.company,
      city: (p) => p.city,
      category: (p) => p.category,
      status: (p) => statusRank[p.status] ?? 99,
      owner: (p) => users.find((u) => u.id === p.ownerUid)?.displayName,
      lastTouch: (p) => toTime(archived ? p.deletedAt : p.lastTouchAt),
      followUp: (p) => toTime(p.nextFollowUpAt),
    },
    { key: "name", dir: "asc" },
  );

  const isAdminOrMember = userRole === "admin" || userRole === "member";
  const visibleIds = useMemo(() => filtered.map((p) => p.id), [filtered]);
  const selection = useRowSelection(visibleIds, archived ? "prospects:archive" : "prospects");

  // Collect unique cities for filter
  const cities = [...new Set(prospects.map((p) => p.city).filter(Boolean))] as string[];

  // Collect unique categories for filter
  const categories = [...new Set(prospects.map((p) => p.category).filter(Boolean))].sort((a, b) =>
    a!.localeCompare(b!, "cs")
  ) as string[];

  // Počty v čipech (z načtených kontaktů, stejná pravidla jako filtr pohledu).
  const active = (p: ProspectRow) => !TERMINAL.includes(p.status);
  const tabCounts = {
    free: prospects.filter((p) => !p.ownerUid && active(p)).length,
    mine: prospects.filter((p) => p.ownerUid === currentUid && active(p)).length,
    all: prospects.length,
  };

  // Hromadné akce přes existující akce kontaktu (stejné jako na detailu).
  const [bulkBusy, setBulkBusy] = useState(false);
  async function runBulk(action: "not_interested" | "unreachable" | "claim" | "release", done: string) {
    const ids = selection.selectedIds;
    setBulkBusy(true);
    const results = await Promise.all(
      ids.map((id) =>
        fetch(`/api/prospects/${id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }).then((r) => r.ok, () => false)
      )
    );
    setBulkBusy(false);
    const ok = results.filter(Boolean).length;
    if (ok > 0) toast.success(`${done}: ${ok}`);
    if (ok < ids.length) toast.error(`Nepodařilo se u ${ids.length - ok} z ${ids.length}`);
    selection.clear();
    router.refresh();
  }

  const preview = previewId ? prospects.find((p) => p.id === previewId) : undefined;
  const ownerName = (uid: string | null) => {
    const u = users.find((x) => x.id === uid);
    if (!u) return null;
    const [first, ...rest] = u.displayName.split(" ");
    return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
  };
  const subOf = (p: ProspectRow) =>
    webOnly ? attributionSummary(p.attribution) || listSourceLabel(listSourceKey(p.attribution)) : p.company;
  const canClaimRow = (p: ProspectRow) => !archived && !p.ownerUid && active(p);
  const colCount = (isAdminOrMember ? 1 : 0) + 8;

  return (
    <div className="space-y-5">
      <PageHeader
        title={archived ? "Archiv oslovení" : webOnly ? "Poptávky z webu" : "Oslovení"}
        action={
          <>
            {!archived && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={webOnly ? "/prospects" : "/prospects?source=web"} />}>
                <Globe />
                {webOnly ? "Všechny kontakty" : "Poptávky z webu"}
              </Button>
            )}
            {isAdminOrMember && !webOnly && <ArchiveToggle archived={archived} />}
            {isAdminOrMember && !archived && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/prospects/import" />}>
                <Upload />
                CSV Import
              </Button>
            )}
            {!archived && (
              <Button nativeButton={false} render={<Link href="/prospects/new" />}>
                <Plus />
                Přidat kontakt
              </Button>
            )}
          </>
        }
      />

      {archived && <ArchiveNotice count={prospects.length} />}

      {/* Poptávky z webu: počty podle místa na webu, zdroje a kampaně, klik = filtr */}
      {webOnly && (
        <div className="space-y-3 rounded-2xl border bg-card p-5">
          {[
            { title: "Podle místa", groups: placeGroups, value: placeFilter, set: setPlaceFilter },
            { title: "Podle zdroje", groups: sourceGroups, value: sourceFilter, set: setSourceFilter },
            { title: "Podle kampaně", groups: campaignGroups, value: campaignFilter, set: setCampaignFilter },
          ]
            .filter((g) => g.groups.length > 0)
            .map((g) => (
              <div key={g.title} className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 text-xs font-semibold text-muted-foreground">{g.title}</span>
                <FilterChips
                  label={g.title}
                  value={g.value}
                  onChange={(k) => g.set(g.value === k ? "all" : k)}
                  options={g.groups.map(({ key, label, count }) => ({ key, label, count }))}
                />
              </div>
            ))}
          {sourceGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">Zatím žádné poptávky z webu.</p>
          )}
        </div>
      )}

      {/* Filtry: čipy pohledů, hledání, výběry */}
      <FilterBar>
        {!archived && (
          <FilterChips
            value={tab as "free" | "mine" | "all"}
            onChange={setTab}
            options={[
              { key: "free", label: "Volní", count: tabCounts.free },
              { key: "mine", label: "Moji", count: tabCounts.mine },
              { key: "all", label: "Všichni", count: tabCounts.all },
            ]}
          />
        )}
        <FilterSearch value={globalFilter} onChange={setGlobalFilter} placeholder="Hledat jméno, firmu, město…" />
        <FilterSelect
          label="Stav"
          value={statusFilter}
          onChange={setStatusFilter}
          options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
        />
        <FilterSelect
          label="Vlastník"
          value={ownerFilter}
          onChange={setOwnerFilter}
          options={users.map((u) => ({ value: u.id, label: u.displayName }))}
        />
        {categories.length > 0 && (
          <FilterSelect
            label="Kategorie"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
        )}
        {cities.length > 0 && (
          <FilterSelect
            label="Město"
            value={globalFilter && cities.includes(globalFilter) ? globalFilter : "all"}
            onChange={(val) => setGlobalFilter(val === "all" ? "" : val)}
            options={cities.sort((x, y) => x.localeCompare(y, "cs")).map((c) => ({ value: c, label: c }))}
          />
        )}
      </FilterBar>

      {/* Mobil: karty */}
      <EntityCardList>
        {filtered.length === 0 ? (
          <EntityCardEmpty>{archived ? "Archiv je prázdný" : "Žádné kontakty k oslovení"}</EntityCardEmpty>
        ) : (
          sorted.map((prospect) => {
            const due = formatDueDay(prospect.nextFollowUpAt);
            const canClaim = canClaimRow(prospect);

            return (
              <EntityCard
                key={prospect.id}
                onClick={selection.active ? () => selection.toggle(prospect.id) : archived ? undefined : () => router.push(`/prospects/${prospect.id}`)}
                leading={isAdminOrMember ? <RowCheckbox selection={selection} id={prospect.id} /> : undefined}
                title={prospect.name}
                badge={<StatusBadge map={prospectStatus} value={prospect.status} />}
                subtitle={[subOf(prospect), prospect.city, prospect.category].filter(Boolean).join(" · ")}
                meta={
                  <>
                    <span>{ownerName(prospect.ownerUid) ?? "Volný"}</span>
                    {prospect.lastTouchAt && <span>{formatDateTime(prospect.lastTouchAt)}</span>}
                    {due && (
                      <span className={cn(due.tone === "overdue" && "font-semibold text-destructive", due.tone === "today" && "font-semibold text-foreground")}>
                        Follow-up: {due.label}
                      </span>
                    )}
                  </>
                }
              >
                {(prospect.lastEmailStatus || prospect.wasCalled || canClaim) && (
                  <div className="mt-2 flex items-center gap-2">
                    {prospect.lastEmailStatus && <StatusBadge map={outreachEmailStatus} value={prospect.lastEmailStatus} />}
                    {prospect.wasCalled && (
                      <span title="Voláno">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                      </span>
                    )}
                    {canClaim && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="relative ml-auto"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClaim(prospect.id);
                        }}
                        disabled={claiming === prospect.id}
                      >
                        <Hand />
                        Zabrat
                      </Button>
                    )}
                  </div>
                )}
              </EntityCard>
            );
          })
        )}
      </EntityCardList>

      {/* Desktop: tabulka. Pod 1440 px bez kategorie a posledního kontaktu, ať se vejde i na 1280 px. */}
      <TableShell>
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              {isAdminOrMember && (
                <TableHead className="w-12">
                  <SelectAllCheckbox selection={selection} />
                </TableHead>
              )}
              <SortableHead sortKey="name" sort={sort} onSort={toggle} className="w-[26%]">Jméno</SortableHead>
              <SortableHead sortKey="city" sort={sort} onSort={toggle} className="w-[13%]">Město</SortableHead>
              <SortableHead sortKey="category" sort={sort} onSort={toggle} className="hidden w-[11%] min-[1440px]:table-cell">Kategorie</SortableHead>
              <SortableHead sortKey="status" sort={sort} onSort={toggle} className="w-[19%]">Stav</SortableHead>
              <SortableHead sortKey="followUp" sort={sort} onSort={toggle} className="w-[13%]">Follow-up</SortableHead>
              <SortableHead sortKey="lastTouch" sort={sort} onSort={toggle} className="hidden w-[13%] min-[1440px]:table-cell">
                {archived ? "Archivováno" : "Poslední kontakt"}
              </SortableHead>
              <SortableHead sortKey="owner" sort={sort} onSort={toggle} className="w-[11%]">Vlastník</SortableHead>
              <TableHead className="w-[132px]"><span className="sr-only">Akce</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colCount} className="text-center text-muted-foreground">
                  {archived ? "Archiv je prázdný" : "Žádné kontakty k oslovení"}
                </TableCell>
              </TableRow>
            ) : (
              sorted.map((prospect) => {
                const owner = ownerName(prospect.ownerUid);
                const due = formatDueDay(prospect.nextFollowUpAt);
                const canClaim = canClaimRow(prospect);
                const emailLabel = prospect.lastEmailStatus ? outreachEmailStatus[prospect.lastEmailStatus]?.label : null;

                return (
                  <TableRow
                    key={prospect.id}
                    href={archived ? undefined : `/prospects/${prospect.id}`}
                    onRowClick={selection.active ? () => selection.toggle(prospect.id) : undefined}
                    data-state={selection.isSelected(prospect.id) ? "selected" : undefined}
                  >
                    {isAdminOrMember && (
                      <TableCell>
                        <RowCheckbox selection={selection} id={prospect.id} />
                      </TableCell>
                    )}
                    <TableCell>
                      <NameCell
                        name={prospect.name}
                        sub={subOf(prospect)}
                        href={archived ? undefined : `/prospects/${prospect.id}`}
                        onPreview={archived ? undefined : () => setPreviewId(prospect.id)}
                      />
                    </TableCell>
                    <TableCell className="truncate">{prospect.city || "—"}</TableCell>
                    <TableCell className="hidden truncate text-muted-foreground min-[1440px]:table-cell">{prospect.category || "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <StatusBadge map={prospectStatus} value={prospect.status} />
                        {/* Signály: demo vizitka, e-mail a volání jako ikony s popiskem */}
                        {prospect.demoUrl && (
                          <a
                            href={prospect.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Demo vizitka"
                            aria-label="Demo vizitka"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Monitor className="size-4" />
                          </a>
                        )}
                        {emailLabel && (
                          <span
                            title={`E-mail: ${emailLabel}`}
                            className={cn(
                              "inline-flex",
                              prospect.lastEmailStatus === "clicked" || prospect.lastEmailStatus === "opened"
                                ? "text-teal"
                                : ["bounced", "complained", "failed"].includes(prospect.lastEmailStatus!)
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                            )}
                          >
                            {prospect.lastEmailStatus === "clicked" ? <MousePointerClick className="size-4" /> : prospect.lastEmailStatus === "opened" ? <MailOpen className="size-4" /> : <Mail className="size-4" />}
                            <span className="sr-only">E-mail: {emailLabel}</span>
                          </span>
                        )}
                        {prospect.wasCalled && (
                          <span title="Voláno" className="inline-flex text-muted-foreground">
                            <Phone className="size-4" />
                            <span className="sr-only">Voláno</span>
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell title={prospect.nextFollowUpAt ? formatDateTime(prospect.nextFollowUpAt) : undefined}>
                      {due ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5",
                            due.tone === "overdue" && "font-semibold text-destructive",
                            due.tone === "today" && "font-bold",
                            due.tone === "later" && "text-muted-foreground"
                          )}
                        >
                          <Clock className="size-3.5" />
                          {due.label}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground min-[1440px]:table-cell">
                      {formatRelativeDay(archived ? prospect.deletedAt ?? null : prospect.lastTouchAt)}
                    </TableCell>
                    <TableCell className="truncate text-muted-foreground">{owner ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {canClaim && (
                          <Button variant="outline" size="xs" onClick={() => handleClaim(prospect.id)} disabled={claiming === prospect.id}>
                            <Hand />
                            Zabrat
                          </Button>
                        )}
                        {!archived && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={<Button variant="ghost" size="icon-xs" aria-label={`Akce: ${prospect.name}`} />}
                            >
                              <MoreHorizontal />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => router.push(`/prospects/${prospect.id}`)}>
                                <ExternalLink /> Otevřít detail
                              </DropdownMenuItem>
                              {prospect.demoUrl && (
                                <DropdownMenuItem onClick={() => window.open(prospect.demoUrl!, "_blank", "noopener")}>
                                  <Monitor /> Demo vizitka
                                </DropdownMenuItem>
                              )}
                              {canClaim && (
                                <DropdownMenuItem onClick={() => handleClaim(prospect.id)}>
                                  <Hand /> Zabrat
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableShell>

      <TableSummary shown={sorted.length} total={prospects.length}>
        {hasMore && <span>načteno prvních {prospects.length}</span>}
        <TableKeysHint select={isAdminOrMember} preview={!archived} />
      </TableSummary>

      {preview && (
        <QuickPreview
          open={!!previewId}
          onOpenChange={(open) => !open && setPreviewId(null)}
          name={preview.name}
          sub={subOf(preview)}
          badge={<StatusBadge map={prospectStatus} value={preview.status} />}
          href={`/prospects/${preview.id}`}
          rows={[
            { label: "E-mail", value: preview.email, copy: preview.email },
            { label: "Telefon", value: preview.phone, copy: preview.phone },
            { label: "Město", value: preview.city },
            { label: "Kategorie", value: preview.category },
            { label: "Vlastník", value: ownerName(preview.ownerUid) },
            { label: "Follow-up", value: preview.nextFollowUpAt ? formatDateTime(preview.nextFollowUpAt) : null },
            { label: "Poslední kontakt", value: preview.lastTouchAt ? formatRelativeDay(preview.lastTouchAt) : null },
          ]}
          actions={
            <>
              {preview.email && (
                <Button variant="outline" size="sm" nativeButton={false} render={<a href={`mailto:${preview.email}`} />}>
                  <Mail />
                  Napsat e-mail
                </Button>
              )}
              {preview.phone && (
                <Button variant="outline" size="sm" nativeButton={false} render={<a href={`tel:${preview.phone.replace(/\s/g, "")}`} />}>
                  <Phone />
                  Zavolat
                </Button>
              )}
              {preview.demoUrl && (
                <Button variant="outline" size="sm" nativeButton={false} render={<a href={preview.demoUrl} target="_blank" rel="noopener noreferrer" />}>
                  <Monitor />
                  Demo vizitka
                </Button>
              )}
            </>
          }
        />
      )}

      {isAdminOrMember && (
        <BulkArchiveBar
          collection="prospects"
          selection={selection}
          noun={["kontakt", "kontakty", "kontaktů"]}
          mode={archived ? "restore" : "archive"}
          onDone={(ids) => setProspects((prev) => prev.filter((p) => !ids.includes(p.id)))}
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button size="sm" variant="ghost" className={bulkButtonClass} disabled={bulkBusy} />}>
                  <Tag />
                  Změnit stav
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top" className="w-44">
                  <DropdownMenuItem onClick={() => runBulk("not_interested", "Nemá zájem")}>Nemá zájem</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => runBulk("unreachable", "Nedostupný")}>Nedostupný</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button size="sm" variant="ghost" className={bulkButtonClass} disabled={bulkBusy} />}>
                  <UserRound />
                  Přiřadit
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top" className="w-44">
                  <DropdownMenuItem onClick={() => runBulk("claim", "Zabráno")}>Mně (zabrat volné)</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => runBulk("release", "Uvolněno")}>Uvolnit</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />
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
