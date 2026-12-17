"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import Link from "next/link";
import { CalendarDays, GitPullRequest, MessageSquare, MoreHorizontal, Plus } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getStatusColor, statusDotClasses, ticketPriority, ticketStatus, ticketType, type StatusColor } from "@/lib/status";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { TagChip } from "@/components/tickets/ticket-tags";
import {
  TICKET_STATUSES,
  ticketColumn,
  ticketPriorityLabels,
  ticketStatusLabels,
} from "@/lib/ticket-labels";

export interface BoardTicket {
  id: string;
  clientId: string | null;
  clientName: string;
  type: string;
  title: string;
  priority: string;
  status: string;
  assigneeUid?: string;
  /** Počet odkazů na pull requesty. */
  prCount?: number;
  /** Počet zpráv v chatu. */
  commentCount?: number;
  tags?: string[];
  fromHub?: boolean;
  unread?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

// Hotovo ukazuje jen čerstvě hotové, starší jsou pod tlačítkem.
const DONE_RECENT_DAYS = 14;
const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

const unreadBadge: Record<string, { label: string; color: StatusColor }> = { new: { label: "Nové", color: "mint" } };
const hubBadge: Record<string, { label: string; color: StatusColor }> = { hub: { label: "HUB", color: "navy" } };

function initials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** V každém sloupci: nejvyšší priorita nahoře, uvnitř priority nejstarší první. */
function byPriorityThenAge(a: BoardTicket, b: BoardTicket): number {
  const p = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  if (p !== 0) return p;
  return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
}

/**
 * Kanban Backlogu: Úkoly, Zpracovává se, Code review, Čekání na klienta, Hotovo. Kartu jde přetáhnout
 * do jiného sloupce (myší hned, na dotyk po podržení) nebo přesunout přes menu
 * na kartě. Změna se ukáže hned a uloží přes PATCH /api/tickets/[id].
 */
export function BacklogBoard({
  tickets,
  userNames,
}: {
  tickets: BoardTicket[];
  userNames: Record<string, string>;
}) {
  const router = useRouter();
  // Přesunuté karty do doby, než se stránka obnoví ze serveru.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showOldDone, setShowOldDone] = useState(false);
  const [now] = useState(() => Date.now());
  const justDragged = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } })
  );

  const columns = useMemo(() => {
    const byColumn: Record<string, BoardTicket[]> = Object.fromEntries(TICKET_STATUSES.map((s) => [s, []]));
    for (const t of tickets) {
      byColumn[ticketColumn(moved[t.id] ?? t.status)].push(t);
    }
    for (const list of Object.values(byColumn)) list.sort(byPriorityThenAge);
    return byColumn;
  }, [tickets, moved]);

  const doneCutoff = now - DONE_RECENT_DAYS * 86400000;
  const isOldDone = (t: BoardTicket) =>
    !moved[t.id] && !!t.updatedAt && new Date(t.updatedAt).getTime() < doneCutoff;
  const oldDoneCount = columns.resolved.filter(isOldDone).length;

  async function move(id: string, status: string) {
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket || ticketColumn(moved[id] ?? ticket.status) === status) return;
    setMoved((m) => ({ ...m, [id]: status }));
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setMoved((m) => {
        const next = { ...m };
        delete next[id];
        return next;
      });
      toast.error("Nepodařilo se přesunout ticket");
    }
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    // Puštění myši po tažení vyvolá i klik na kartu, ten nesmí otevřít detail.
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 0);
    if (e.over) move(String(e.active.id), String(e.over.id));
  }

  const open = (id: string) => {
    if (!justDragged.current) router.push(`/backlog/${id}`);
  };

  const active = activeId ? tickets.find((t) => t.id === activeId) : null;
  const activeFrom = active ? ticketColumn(moved[active.id] ?? active.status) : null;

  return (
    <DndContext id="backlog-board" sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      {/* Sloupce se roztáhnou na celou šířku, nejméně 20rem; co se nevejde, scrolluje do strany. */}
      <div className="-mx-4 flex snap-x snap-mandatory items-start gap-3.5 overflow-x-auto px-4 pb-2 md:mx-0 md:snap-none md:px-0">
        {TICKET_STATUSES.map((status) => {
          const all = columns[status];
          const visible = status === "resolved" && !showOldDone ? all.filter((t) => !isOldDone(t)) : all;
          return (
            <Column key={status} status={status} count={all.length} dragFrom={activeFrom}>
              {visible.length === 0 && (
                <p data-empty className="px-1 py-5 text-center text-[13px] text-muted-foreground">Nic tu není</p>
              )}
              {visible.map((t) => (
                <DraggableCard
                  key={t.id}
                  ticket={t}
                  status={ticketColumn(moved[t.id] ?? t.status)}
                  assigneeName={t.assigneeUid ? userNames[t.assigneeUid] : undefined}
                  onOpen={() => open(t.id)}
                  onMove={(s) => move(t.id, s)}
                />
              ))}
              {status === "resolved" && oldDoneCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground"
                  onClick={() => setShowOldDone((v) => !v)}
                >
                  {showOldDone ? "Skrýt starší" : `Zobrazit starší (${oldDoneCount})`}
                </Button>
              )}
            </Column>
          );
        })}
      </div>
      <DragOverlay>
        {active && (
          <CardBody
            ticket={active}
            assigneeName={active.assigneeUid ? userNames[active.assigneeUid] : undefined}
            className="-translate-y-1 rotate-2 border-foreground shadow-[0_22px_40px_-24px_rgba(11,17,33,.5)]"
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  count,
  dragFrom,
  children,
}: {
  status: string;
  count: number;
  /** Sloupec, ze kterého se právě táhne (tam se „Pusť sem“ neukazuje). */
  dragFrom: string | null;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const color = getStatusColor(ticketStatus, status);
  const dropHere = isOver && dragFrom !== null && dragFrom !== status;
  return (
    <section
      ref={setNodeRef}
      className={cn(dropHere && "[&>[data-empty]]:hidden", "flex min-h-40 w-[82vw] max-w-sm shrink-0 snap-start flex-col gap-2.5 self-start rounded-[20px] bg-column p-2.5 md:w-auto md:min-w-64 md:max-w-none md:grow md:basis-0")}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1">
        <i aria-hidden className={cn("block size-2 shrink-0 rotate-[8deg] rounded-[2px]", statusDotClasses[color])} />
        <h2 className="truncate font-sans text-sm font-bold">{ticketStatusLabels[status]}</h2>
        <span className="text-[13px] text-muted-foreground tabular-nums">{count}</span>
        <Link
          href="/backlog/new"
          aria-label={`Nový ticket`}
          className="ml-auto flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 outline-none hover:bg-card hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/35"
        >
          <Plus className="size-4" />
        </Link>
      </header>
      {children}
      {dropHere && (
        <div className="flex h-20 items-center justify-center rounded-[14px] border-2 border-dashed border-foreground bg-mint-soft text-[13px] font-bold text-teal">
          Pusť sem
        </div>
      )}
    </section>
  );
}

function DraggableCard({
  ticket,
  status,
  assigneeName,
  onOpen,
  onMove,
}: {
  ticket: BoardTicket;
  status: string;
  assigneeName?: string;
  onOpen: () => void;
  onMove: (status: string) => void;
}) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: ticket.id });
  return (
    // Menu „Přesunout“ leží vedle přetahovatelné karty, ne v ní (tlačítko nesmí být v tlačítku).
    <div className={cn("relative transition-transform duration-150 hover:-translate-y-0.5", isDragging && "opacity-40")}>
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen();
        }}
        className="touch-manipulation rounded-[14px] outline-none focus-visible:ring-4 focus-visible:ring-ring/35"
      >
        <CardBody ticket={ticket} assigneeName={assigneeName} menu={<span aria-hidden="true" className="size-6 shrink-0" />} />
      </div>
      <div className="absolute top-3 right-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="shrink-0 text-muted-foreground"
                aria-label="Přesunout"
                // Menu nesmí spustit tažení ani otevřít detail.
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              />
            }
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>Přesunout do</DropdownMenuLabel>
            {TICKET_STATUSES.filter((s) => s !== status).map((s) => (
              <DropdownMenuItem
                key={s}
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(s);
                }}
              >
                {ticketStatusLabels[s]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function CardBody({
  ticket,
  assigneeName,
  menu,
  className,
}: {
  ticket: BoardTicket;
  assigneeName?: string;
  menu?: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("cursor-pointer rounded-[14px] border bg-card p-3.5 select-none", className)}>
      {/* Typ a priorita, menu vpravo */}
      <div className="flex items-start gap-1.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {ticket.unread && <StatusBadge map={unreadBadge} value="new" />}
          <StatusBadge map={ticketType} value={ticket.type} />
          {(ticket.priority === "high" || ticket.priority === "urgent") && (
            <StatusBadge map={ticketPriority} value={ticket.priority} />
          )}
          {ticket.fromHub && <StatusBadge map={hubBadge} value="hub" />}
        </div>
        {menu}
      </div>

      <p className="mt-2 line-clamp-3 text-[14.5px] leading-snug font-bold">{ticket.title}</p>
      <p className={cn("mt-1 truncate text-[13px]", ticket.clientId ? "text-muted-foreground" : "text-muted-foreground italic")}>
        {ticket.clientName}
      </p>

      {!!ticket.tags?.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {ticket.tags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums" title="Založeno">
          <CalendarDays className="size-3.5" />
          {formatDate(ticket.createdAt)}
        </span>
        {ticket.priority === "low" || ticket.priority === "medium" ? (
          <span className="min-w-0 truncate">{ticketPriorityLabels[ticket.priority]}</span>
        ) : null}
        <span className="flex-1" />
        {!!ticket.commentCount && (
          <span title="Zprávy v chatu" className="flex shrink-0 items-center gap-0.5 tabular-nums">
            <MessageSquare className="size-3.5" />
            {ticket.commentCount}
          </span>
        )}
        {!!ticket.prCount && (
          <span title="Pull requesty" className="flex shrink-0 items-center gap-0.5 tabular-nums">
            <GitPullRequest className="size-3.5" />
            {ticket.prCount}
          </span>
        )}
        {assigneeName ? (
          <span
            title={assigneeName}
            className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-emph text-[11px] font-bold text-emph-mark"
          >
            {initials(assigneeName)}
          </span>
        ) : (
          <span
            title="Nikdo nemá na starosti"
            className="size-8 shrink-0 rounded-[10px] border-[1.5px] border-dashed border-muted-foreground/40"
          />
        )}
      </div>
    </article>
  );
}
