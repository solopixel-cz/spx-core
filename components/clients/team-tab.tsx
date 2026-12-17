"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { nanoid } from "nanoid";
import { closestCenter, DndContext, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Loader2, Pencil, Plus, UserPlus, UsersRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmButton } from "@/components/confirm-button";
import { StatusBadge } from "@/components/status-badge";
import { instanceStatus, type StatusColor } from "@/lib/status";
import { cn } from "@/lib/utils";
import { TEAM_PHOTO_MAX_BYTES, TEAM_PHOTO_TYPES, type ManualMember } from "@/lib/schemas/office-team";
import type { OfficeTeamView, TeamCandidate, TeamMemberView } from "@/lib/office-team-store";

const memberId = (m: TeamMemberView) => (m.kind === "card" ? m.clientId : m.id);

/** Stav mimo `instances.status`: člen, kterého web neukáže. */
const hiddenBadge: Record<string, { label: string; color: StatusColor }> = {
  archived: { label: "Archivovaný", color: "gray" },
  nocard: { label: "Bez aktivní vizitky", color: "gray" },
};

const cardClass = "rounded-2xl border bg-card p-5";
const headingClass = "font-heading text-lg font-extrabold tracking-[-0.3px]";

async function request(url: string, init: RequestInit) {
  const res = await fetch(url, init).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.error ?? "Nepodařilo se uložit");
  return data;
}

const putTeam = (leadId: string, name: string | null, members: TeamMemberView[]) =>
  request(`/api/clients/${leadId}/team`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      order: members.map(memberId),
      manual: members.filter((m) => m.kind === "manual").map(({ id, name, role, photoUrl, phone, email }) => ({ id, name, role, photoUrl, phone, email })),
    }),
  });

/** Nahraje fotku: `memberId` = ruční člen, `clientId` = fotka na web člena s vizitkou nebo ředitele. */
async function uploadPhoto(leadId: string, target: { memberId: string } | { clientId: string }, file: File): Promise<string> {
  const body = new FormData();
  body.set("file", file);
  for (const [key, value] of Object.entries(target)) body.set(key, value);
  return (await request(`/api/clients/${leadId}/team/photo`, { method: "POST", body })).url;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Nepodařilo se uložit");

/** Záložka Tým kanceláře: ředitel spravuje tým, člen vidí, kam patří. */
export function TeamTab({ clientId, view, readOnly }: { clientId: string; view: OfficeTeamView; readOnly: boolean }) {
  if (view.memberOf) return <MemberOf clientId={clientId} office={view.memberOf} readOnly={readOnly} />;
  if (!view.team) return <NotLead clientId={clientId} readOnly={readOnly} />;
  return <LeadTeam clientId={clientId} view={view} team={view.team} readOnly={readOnly} />;
}

function NotLead({ clientId, readOnly }: { clientId: string; readOnly: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      await putTeam(clientId, null, []);
      toast.success("Klient je ředitel kanceláře");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cardClass}>
      <h2 className={headingClass}>Tým kanceláře</h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Klient není v žádném týmu. Jako ředitel kanceláře dostane vlastní tým, který se ukáže na jeho webu.
      </p>
      {!readOnly && (
        <Button className="mt-4" onClick={create} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <UsersRound />}
          Nastavit jako ředitele kanceláře
        </Button>
      )}
    </div>
  );
}

function MemberOf({ clientId, office, readOnly }: { clientId: string; office: NonNullable<OfficeTeamView["memberOf"]>; readOnly: boolean }) {
  const router = useRouter();

  async function leave() {
    try {
      const lead = (await request(`/api/clients/${office.clientId}/team`, { method: "GET" })) as OfficeTeamView;
      if (lead.team) {
        await putTeam(office.clientId, lead.team.name, lead.team.members.filter((m) => memberId(m) !== clientId));
      }
      toast.success("Odebráno z týmu");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  return (
    <div className={cn(cardClass, "flex flex-wrap items-center justify-between gap-3")}>
      <p className="text-sm">
        V týmu kanceláře:{" "}
        <Link href={`/clients/${office.clientId}?tab=tym`} className="font-bold text-teal hover:underline">
          {office.name}
        </Link>
        {office.teamName && <span className="text-muted-foreground"> · {office.teamName}</span>}
        {office.archived && <span className="text-muted-foreground"> · archivovaný</span>}
      </p>
      {!readOnly && (
        <ConfirmButton variant="outline" question="Odebrat z týmu?" confirmLabel="Odebrat" onConfirm={leave}>
          Odebrat z týmu
        </ConfirmButton>
      )}
    </div>
  );
}

/** Ředitel nebo člen s vizitkou, kterému se mění fotka na web. */
type PhotoTarget = { clientId: string; name: string; webPhotoUrl: string | null };

type Panel = { kind: "add-card" } | { kind: "manual"; member: ManualMember | null } | { kind: "web-photo"; target: PhotoTarget } | null;

/** „1 člena“, „5 členů“ */
const membersCount = (n: number) => `${n} ${n === 1 ? "člena" : n < 5 && n > 0 ? "členy" : "členů"}`;

function LeadTeam({
  clientId,
  view,
  team,
  readOnly,
}: {
  clientId: string;
  view: OfficeTeamView;
  team: NonNullable<OfficeTeamView["team"]>;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [members, setMembers] = useState(team.members);
  const [name, setName] = useState(team.name ?? "");
  const [panel, setPanel] = useState<Panel>(null);
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  // Čerstvá data ze serveru (router.refresh po uložení) přepíšou místní stav.
  const [loaded, setLoaded] = useState(team);
  const [reordering, setReordering] = useState(false);
  if (loaded !== team) {
    setLoaded(team);
    // Rozdělané pořadí se teprve uloží, starší data ze serveru ho nesmí vrátit.
    if (!reordering) setMembers(team.members);
    setName(team.name ?? "");
  }

  const focusId = useRef<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Přesun v DOM sebere úchytu fokus, vrátit ho, ať jdou šipky mačkat dál.
  useEffect(() => {
    if (focusId.current) listRef.current?.querySelector<HTMLElement>(`[data-handle="${focusId.current}"]`)?.focus();
    focusId.current = null;
  }, [members]);

  // Šipkami se pořadí mění po jednom: uloží se až po chvilce klidu.
  const orderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (orderTimer.current && clearTimeout(orderTimer.current)), []);

  /** Uloží celý tým. Když to nejde, vrátí stav ze serveru. */
  async function save(next: TeamMemberView[], success: string, nextName = name): Promise<boolean> {
    if (orderTimer.current) clearTimeout(orderTimer.current);
    orderTimer.current = null;
    setReordering(false);
    setSaving(true);
    setMembers(next);
    try {
      await putTeam(clientId, nextName.trim() || null, next);
      toast.success(success);
      router.refresh();
      return true;
    } catch (error) {
      setMembers(team.members);
      toast.error(errorText(error));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function move(from: number, to: number, delay: number) {
    if (from < 0 || to < 0 || to >= members.length || from === to) return;
    const next = arrayMove(members, from, to);
    setMembers(next);
    setReordering(true);
    setAnnouncement(`${members[from].name}: ${to + 1}. z ${members.length}`);
    if (orderTimer.current) clearTimeout(orderTimer.current);
    orderTimer.current = setTimeout(() => void save(next, "Pořadí uloženo"), delay);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } })
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    const index = (id: unknown) => members.findIndex((m) => memberId(m) === id);
    move(index(active.id), index(over.id), 0);
  }

  async function disband() {
    try {
      await request(`/api/clients/${clientId}/team`, { method: "DELETE" });
      toast.success("Tým zrušen");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  const nameChanged = name.trim() !== (team.name ?? "");

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className={cardClass}>
        <div className="flex items-center justify-between gap-3">
          <h2 className={headingClass}>Členové týmu</h2>
          {saving && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Ukládám" />}
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-xl bg-mint-soft px-3 py-2.5 text-sm">
          <MemberPhoto name={view.lead.name} url={view.lead.webPhotoUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{view.lead.name}</span>
            <span className="block truncate text-[13px] text-muted-foreground">
              Ředitel, vždy první{view.lead.cardSlug ? ` · ${view.lead.cardSlug}` : " · bez vizitky"}
              {view.lead.webPhotoUrl && OWN_PHOTO}
            </span>
          </span>
          {!readOnly && <WebPhotoButton name={view.lead.name} busy={saving} onClick={() => setPanel({ kind: "web-photo", target: view.lead })} />}
        </div>

        {members.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Tým zatím nemá žádné členy.</p>
        ) : (
          <>
            <DndContext id="office-team" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={members.map(memberId)} strategy={verticalListSortingStrategy}>
                <ul ref={listRef} className="mt-1">
                  {members.map((member, index) => (
                    <MemberRow
                      key={memberId(member)}
                      member={member}
                      readOnly={readOnly}
                      busy={saving}
                      onArrow={(step) => {
                        focusId.current = memberId(member);
                        move(index, index + step, 700);
                      }}
                      onEdit={() => setPanel(member.kind === "manual" ? { kind: "manual", member } : { kind: "web-photo", target: member })}
                      onRemove={() =>
                        save(members.filter((m) => m !== member), `${member.name} už v týmu není`).then(() => undefined)
                      }
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
            {!readOnly && members.length > 1 && (
              <p className="mt-3 text-[13px] text-muted-foreground">Pořadí změníte přetažením za úchyt, nebo na něm šipkami nahoru a dolů.</p>
            )}
          </>
        )}
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </section>

      <div className="space-y-4">
        {!readOnly && panel === null && (
          <div className={cn(cardClass, "flex flex-col items-start gap-2.5")}>
            <h2 className={headingClass}>Přidat do týmu</h2>
            <Button size="sm" onClick={() => setPanel({ kind: "add-card" })} disabled={saving}>
              <UserPlus />
              Přidat poradce s vizitkou
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPanel({ kind: "manual", member: null })} disabled={saving}>
              <Plus />
              Přidat člena bez vizitky
            </Button>
          </div>
        )}
        {!readOnly && panel?.kind === "add-card" && (
          <CandidatePicker
            clientId={clientId}
            exclude={members.map(memberId)}
            busy={saving}
            onClose={() => setPanel(null)}
            onPick={(c) =>
              save(
                [...members, { kind: "card", clientId: c.clientId, name: c.name, cardSlug: c.cardSlug, cardStatus: c.cardStatus, webPhotoUrl: null, archived: false }],
                `${c.name} je v týmu`
              )
            }
          />
        )}
        {!readOnly && panel?.kind === "manual" && (
          <ManualForm
            key={panel.member?.id ?? "new"}
            clientId={clientId}
            member={panel.member}
            onClose={() => setPanel(null)}
            onSave={async (m) => {
              const item: TeamMemberView = { kind: "manual", ...m };
              const exists = members.some((x) => memberId(x) === m.id);
              const next = exists ? members.map((x) => (memberId(x) === m.id ? item : x)) : [...members, item];
              if (await save(next, exists ? "Uloženo" : `${m.name} je v týmu`)) setPanel(null);
            }}
          />
        )}

        {!readOnly && panel?.kind === "web-photo" && (
          <WebPhotoForm
            key={panel.target.clientId}
            leadId={clientId}
            target={panel.target}
            onClose={() => setPanel(null)}
            onDone={(message) => {
              toast.success(message);
              setPanel(null);
              router.refresh();
            }}
          />
        )}

        <div className={cardClass}>
          <h2 className={headingClass}>Kancelář</h2>
          <form
            className="mt-3 space-y-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void save(members, "Název uložen");
            }}
          >
            <Label htmlFor="team-name">Název týmu (jen pro nás)</Label>
            <div className="flex gap-2">
              <Input id="team-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Kancelář Hořovice" disabled={readOnly} />
              {nameChanged && !readOnly && (
                <Button type="submit" variant="outline" disabled={saving}>
                  Uložit
                </Button>
              )}
            </div>
          </form>
          <p className="mt-3 text-[13px] text-muted-foreground">
            {view.webs.length > 0
              ? `Tým se ukazuje na webu ${view.webs.join(", ")}. Když změnu neuvidíte hned, projeví se do 15 minut.`
              : "Ředitel u nás zatím nemá web, tým vidíme jen tady."}
          </p>
        </div>

        {!readOnly && (
          <div className="flex justify-end">
            <ConfirmButton
              variant="ghost"
              question={members.length > 0 ? `Zrušit tým a uvolnit ${membersCount(members.length)}?` : "Zrušit prázdný tým?"}
              confirmLabel="Zrušit tým"
              onConfirm={disband}
              disabled={saving}
              className="text-muted-foreground"
            >
              Zrušit tým
            </ConfirmButton>
          </div>
        )}
      </div>
    </div>
  );
}

function MemberRow({
  member,
  readOnly,
  busy,
  onArrow,
  onEdit,
  onRemove,
}: {
  member: TeamMemberView;
  readOnly: boolean;
  busy: boolean;
  onArrow: (step: -1 | 1) => void;
  onEdit: () => void;
  onRemove: () => Promise<void>;
}) {
  const id = memberId(member);
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({ id, disabled: readOnly });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-center gap-2.5 border-b bg-card py-2.5 last:border-b-0", isDragging && "relative z-10 rounded-xl shadow-lg")}
    >
      {!readOnly && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          data-handle={id}
          {...listeners}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            onArrow(e.key === "ArrowUp" ? -1 : 1);
          }}
          aria-label={`Změnit pořadí: ${member.name}. Šipkami nahoru a dolů.`}
          className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring/35 active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
      )}
      <MemberPhoto name={member.name} url={member.kind === "manual" ? member.photoUrl : member.webPhotoUrl} />
      <span className="min-w-0 flex-1 text-sm">
        {member.kind === "card" ? (
          <Link href={`/clients/${member.clientId}`} className="block truncate font-bold hover:underline">
            {member.name}
          </Link>
        ) : (
          <span className="block truncate font-bold">{member.name}</span>
        )}
        <span className="block truncate text-[13px] text-muted-foreground">
          {member.kind === "card" ? (member.cardSlug ?? "bez slugu") : [member.role, "bez vizitky"].filter(Boolean).join(" · ")}
          {member.kind === "card" && member.webPhotoUrl && OWN_PHOTO}
        </span>
      </span>
      {member.kind === "card" &&
        (member.archived || !member.cardStatus ? (
          <StatusBadge map={hiddenBadge} value={member.archived ? "archived" : "nocard"} />
        ) : (
          <StatusBadge map={instanceStatus} value={member.cardStatus} />
        ))}
      {!readOnly && member.kind === "card" && <WebPhotoButton name={member.name} busy={busy} onClick={onEdit} />}
      {!readOnly && member.kind === "manual" && (
        <Button variant="ghost" size="icon-xs" onClick={onEdit} disabled={busy} aria-label={`Upravit: ${member.name}`} title="Upravit">
          <Pencil />
        </Button>
      )}
      {!readOnly && (
        <ConfirmButton variant="ghost" question="Odebrat z týmu?" confirmLabel="Odebrat" onConfirm={onRemove} disabled={busy}>
          <X aria-hidden />
          <span className="sr-only">Odebrat z týmu: {member.name}</span>
        </ConfirmButton>
      )}
    </li>
  );
}

const OWN_PHOTO = " · vlastní fotka na web";

function WebPhotoButton({ name, busy, onClick }: { name: string; busy: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon-xs" onClick={onClick} disabled={busy} aria-label={`Fotka na web: ${name}`} title="Fotka na web">
      <ImagePlus />
    </Button>
  );
}

function MemberPhoto({ name, url }: { name: string; url?: string | null }) {
  if (url) {
    // Fotka je už zmenšená na 600×600, optimalizace obrázků není potřeba.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="size-10 shrink-0 rounded-xl object-cover" />;
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint-soft text-xs font-bold text-teal">
      {initials}
    </span>
  );
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function CandidatePicker({
  clientId,
  exclude,
  busy,
  onPick,
  onClose,
}: {
  clientId: string;
  exclude: string[];
  busy: boolean;
  onPick: (candidate: TeamCandidate) => void;
  onClose: () => void;
}) {
  const [candidates, setCandidates] = useState<TeamCandidate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    request(`/api/clients/${clientId}/team/candidates`, { method: "GET" })
      .then((data) => active && setCandidates(data.candidates))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [clientId]);

  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = (candidates ?? []).filter((c) => {
    const text = fold(`${c.name} ${c.cardSlug}`);
    return !exclude.includes(c.clientId) && words.every((w) => text.includes(w));
  });

  return (
    <div className={cardClass}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={headingClass}>Přidat poradce s vizitkou</h2>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Hotovo
        </Button>
      </div>
      <Input
        autoFocus
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Jméno nebo slug vizitky"
        aria-label="Hledat poradce s vizitkou"
        className="mt-3"
      />
      {failed ? (
        <p className="mt-3 text-sm text-muted-foreground">Klienty se nepodařilo načíst. Zavřete výběr a zkuste to znovu.</p>
      ) : candidates === null ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Načítám klienty
        </p>
      ) : found.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nikdo s aktivní vizitkou neodpovídá.</p>
      ) : (
        <ul className="mt-2 max-h-80 overflow-y-auto">
          {found.map((c) => (
            <li key={c.clientId}>
              <button
                type="button"
                disabled={!!c.taken || busy}
                onClick={() => onPick(c)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm outline-none transition-colors duration-150 hover:bg-hover focus-visible:ring-4 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:text-muted-foreground"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{c.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">{c.taken ?? c.cardSlug}</span>
                </span>
                {!c.taken && <StatusBadge map={instanceStatus} value={c.cardStatus} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const FIELDS = [
  { key: "role", label: "Role", type: "text", placeholder: "Asistentka kanceláře", max: 120 },
  { key: "phone", label: "Telefon", type: "tel", placeholder: "", max: 40 },
  { key: "email", label: "E-mail", type: "email", placeholder: "", max: 120 },
] as const;

/** Vybraná, ještě nenahraná fotka s náhledem. */
function usePhotoFile() {
  const [file, setFile] = useState<{ file: File; preview: string } | null>(null);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.preview)), [file]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (!TEAM_PHOTO_TYPES.includes(picked.type)) return void toast.error("Nahrajte fotku ve formátu JPG, PNG nebo WebP");
    if (picked.size > TEAM_PHOTO_MAX_BYTES) return void toast.error("Fotka může mít nejvýš 2 MB");
    setFile({ file: picked, preview: URL.createObjectURL(picked) });
  }

  return { file, pick, clear: () => setFile(null) };
}

/** Fotka jen na web kanceláře. Bez ní web bere fotku z vizitky. */
function WebPhotoForm({
  leadId,
  target,
  onDone,
  onClose,
}: {
  leadId: string;
  target: PhotoTarget;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { file, pick } = usePhotoFile();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      onDone(message);
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (file) void run(() => uploadPhoto(leadId, { clientId: target.clientId }, file.file), "Fotka na web uložena");
      }}
      className={cn(cardClass, "space-y-3.5")}
    >
      <h2 className={headingClass}>Fotka na web: {target.name}</h2>
      <p className="text-sm text-muted-foreground">
        Ukáže se jen na webu kanceláře místo fotky z vizitky. Vizitka se nezmění.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="web-photo">
          Fotka <span className="font-normal text-muted-foreground">JPG, PNG nebo WebP do 2 MB</span>
        </Label>
        <div className="flex items-center gap-3">
          <MemberPhoto name={target.name} url={file?.preview ?? target.webPhotoUrl} />
          <Input id="web-photo" autoFocus type="file" accept={TEAM_PHOTO_TYPES.join(",")} onChange={pick} className="py-[3px]" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" size="sm" disabled={busy || !file}>
          {busy && <Loader2 className="animate-spin" />}
          Uložit
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
          Zrušit
        </Button>
        {target.webPhotoUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(
                () => request(`/api/clients/${leadId}/team/photo?clientId=${encodeURIComponent(target.clientId)}`, { method: "DELETE" }),
                "Na webu bude zase fotka z vizitky"
              )
            }
          >
            Vrátit fotku z vizitky
          </Button>
        )}
      </div>
    </form>
  );
}

function ManualForm({
  clientId,
  member,
  onSave,
  onClose,
}: {
  clientId: string;
  member: ManualMember | null;
  onSave: (member: ManualMember) => Promise<void>;
  onClose: () => void;
}) {
  // Id vzniká tady: fotka se podle něj ukládá ještě před uložením člena.
  const [id] = useState(() => member?.id ?? nanoid());
  const [values, setValues] = useState({
    name: member?.name ?? "",
    role: member?.role ?? "",
    phone: member?.phone ?? "",
    email: member?.email ?? "",
  });
  const [photoUrl, setPhotoUrl] = useState(member?.photoUrl);
  const { file, pick, clear } = usePhotoFile();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let url = photoUrl;
      if (file) {
        url = await uploadPhoto(clientId, { memberId: id }, file.file);
        setPhotoUrl(url);
        clear();
      }
      const clean = (v: string) => v.trim() || undefined;
      await onSave({ id, name: values.name.trim(), role: clean(values.role), phone: clean(values.phone), email: clean(values.email), photoUrl: url });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const shown = file?.preview ?? photoUrl;

  return (
    <form onSubmit={submit} className={cn(cardClass, "space-y-3.5")}>
      <h2 className={headingClass}>{member ? `Upravit: ${member.name}` : "Přidat člena bez vizitky"}</h2>
      <div className="space-y-1.5">
        <Label htmlFor="member-name">Jméno</Label>
        <Input
          id="member-name"
          autoFocus
          required
          maxLength={120}
          value={values.name}
          onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
        />
      </div>
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={`member-${f.key}`}>
            {f.label} <span className="font-normal text-muted-foreground">nepovinné</span>
          </Label>
          <Input
            id={`member-${f.key}`}
            type={f.type}
            maxLength={f.max}
            placeholder={f.placeholder}
            value={values[f.key]}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
          />
        </div>
      ))}
      <div className="space-y-1.5">
        <Label htmlFor="member-photo">
          Fotka <span className="font-normal text-muted-foreground">nepovinná, JPG, PNG nebo WebP do 2 MB</span>
        </Label>
        <div className="flex items-center gap-3">
          <MemberPhoto name={values.name || "?"} url={shown} />
          <Input id="member-photo" type="file" accept={TEAM_PHOTO_TYPES.join(",")} onChange={pick} className="py-[3px]" />
          {shown && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                clear();
                setPhotoUrl(undefined);
              }}
            >
              Odebrat
            </Button>
          )}
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {member ? "Uložit" : "Přidat do týmu"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
          Zrušit
        </Button>
      </div>
    </form>
  );
}
