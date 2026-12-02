"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface ActivityData {
  id: string;
  kind: string;
  text: string;
  actorUid: string;
  createdAt: string | null;
}

const kindLabels: Record<string, string> = {
  note: "Poznámka",
  status_change: "Změna stavu",
  call: "Hovor",
  email: "E-mail",
  system: "Systém",
};

/** Čtvereček na časové ose: mint = kontakt s člověkem, navy = změna stavu, prázdný = ostatní. */
const markerClass: Record<string, string> = {
  call: "border-mint bg-mint",
  status_change: "border-foreground bg-foreground",
};

const FILTERS = [
  { key: "all", label: "Vše", kinds: null },
  { key: "note", label: "Poznámky", kinds: ["note"] },
  { key: "email", label: "E-maily", kinds: ["email"] },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

/** „dnes 9:12“, „včera 18:40“, jinak „28. 11.“ (v jiném roce i s rokem). */
function formatWhen(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString("cs-CZ", { hour: "numeric", minute: "2-digit" });
  const day = d.toDateString();
  if (day === now.toDateString()) return `dnes ${time}`;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (day === y.toDateString()) return `včera ${time}`;
  return d.toLocaleDateString("cs-CZ", d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "numeric" } : undefined);
}

/** „Kontakt (Telefon): poznámka“ → titulek a text pod ním. */
function splitText(text: string): { title: string; body: string | null } {
  const i = text.indexOf(": ");
  if (i <= 0 || i > 80) return { title: text, body: null };
  return { title: text.slice(0, i), body: text.slice(i + 2) };
}

/**
 * Aktivita v detailu (README, Aktivita): pole na poznámku (Enter uloží),
 * přepínač Vše / Poznámky / E-maily a časová osa se čtverečky.
 */
export function ActivityTab({
  entityType,
  entityId,
  activities,
  loading = false,
  users,
  onAdded,
  className,
}: {
  entityType: string;
  entityId: string;
  activities: ActivityData[];
  loading?: boolean;
  /** Jména autorů (podle uid); bez nich se autor neukazuje. */
  users?: Array<{ id: string; displayName: string }>;
  /** Po uložení poznámky (detail si aktivitu načítá sám). */
  onAdded?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const [noteText, setNoteText] = useState("");
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("all");

  async function handleAddNote() {
    if (!noteText.trim()) return;
    setSending(true);

    try {
      const res = await fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, entityId, text: noteText.trim() }),
      });

      if (!res.ok) throw new Error();
      setNoteText("");
      toast.success("Poznámka přidána");
      onAdded?.();
      router.refresh();
    } catch {
      toast.error("Nepodařilo se přidat poznámku");
    } finally {
      setSending(false);
    }
  }

  const kinds = FILTERS.find((f) => f.key === filter)?.kinds ?? null;
  const shown = kinds ? activities.filter((a) => (kinds as readonly string[]).includes(a.kind)) : activities;

  function actorName(uid: string): string | null {
    if (!uid || uid === "system") return "systém";
    const name = users?.find((u) => u.id === uid)?.displayName;
    if (!name) return null;
    const [first, ...rest] = name.split(" ");
    return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
  }

  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Aktivita</h2>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground">Hovory, e-maily a změny stavu</p>
        </div>
        <div role="radiogroup" aria-label="Typ aktivity" className="inline-flex gap-0.5 rounded-full border bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold text-muted-foreground transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
                filter === f.key ? "bg-primary text-primary-foreground" : "hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Poznámka: Enter uloží */}
      <div className="mb-5 flex gap-2.5">
        <Input
          placeholder="Napsat poznámku… (Enter uloží)"
          aria-label="Nová poznámka"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleAddNote();
            }
          }}
          className="h-11"
        />
        <Button
          size="icon"
          aria-label="Uložit poznámku"
          onClick={handleAddNote}
          disabled={sending || !noteText.trim()}
          className="size-11 rounded-full"
        >
          <Send />
        </Button>
      </div>

      {/* Časová osa */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">Žádná aktivita</p>
      ) : (
        <ol className="relative pl-[26px] before:absolute before:top-1.5 before:bottom-1.5 before:left-2 before:w-0.5 before:rounded-sm before:bg-border">
          {shown.map((activity) => {
            const { title, body } = splitText(activity.text);
            const actor = actorName(activity.actorUid);
            return (
              <li key={activity.id} className="relative pb-4 last:pb-0">
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[3px] -left-[23px] size-3 rounded-[3px] border-2 border-[#C9D3CF] bg-card dark:border-border",
                    markerClass[activity.kind]
                  )}
                />
                <p className="text-sm">
                  <span className="sr-only">{kindLabels[activity.kind] ?? activity.kind}: </span>
                  <b className="font-bold">{title}</b>{" "}
                  <small
                    className="text-xs text-muted-foreground tabular-nums"
                    title={activity.createdAt ? new Date(activity.createdAt).toLocaleString("cs-CZ") : undefined}
                  >
                    {[formatWhen(activity.createdAt), actor].filter(Boolean).join(" · ")}
                  </small>
                </p>
                {body && <p className="mt-0.5 text-[13.5px] leading-[1.45] text-muted-foreground">{body}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
