"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Link2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormActions } from "@/components/form-actions";
import { useFormRouter, useInFormModal } from "@/components/form-modal";
import { ticketFormSchema, type TicketFormData } from "@/lib/schemas/ticket";
import { INTERNAL_LABEL, ticketPriorityLabels, ticketTypeLabels } from "@/lib/ticket-labels";
import { clearFormDraft, useFormDraft } from "@/lib/hooks/use-form-draft";

interface UserOption {
  id: string;
  displayName: string;
}
interface ClientOption {
  id: string;
  name: string;
}
interface InstanceOption {
  id: string;
  clientId: string;
  domain: string;
}

export interface TicketFormValues {
  id: string;
  /** null = interní ticket. */
  clientId: string | null;
  instanceId?: string;
  type: string;
  title: string;
  description: string;
  priority: string;
  assigneeUid?: string;
  links: string[];
}

const NONE = "__none__";

/** Doplní https:// když chybí schéma, ať uživatel nemusí psát celý protokol. */
function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/**
 * Formulář ticketu na routách `/backlog/new` a `/backlog/[id]/edit`. Z detailu
 * klienta přichází s předvyplněným klientem. Vizitku/web lze vybrat z instancí
 * zvoleného klienta. Bez klienta je ticket interní (jen tým, ne obchodník).
 * Nový ticket jde založit i v modálu (`@modal/(.)backlog/new`).
 */
export function TicketForm({
  ticket,
  clients,
  users,
  instances,
  defaultClientId,
  allowInternal = false,
  backHref,
  doneHref,
}: {
  ticket?: TicketFormValues;
  clients: ClientOption[];
  users: UserOption[];
  instances: InstanceOption[];
  defaultClientId?: string;
  /** Nabídnout „Interní“ místo klienta (ne u obchodníka a ticketu z HUBu). */
  allowInternal?: boolean;
  backHref: string;
  /** Kam po uložení (výchozí `backHref`). */
  doneHref?: string;
}) {
  const router = useFormRouter();
  // V modálu se po vytvoření otevře detail nového ticketu.
  const inModal = useInFormModal();
  const isEdit = !!ticket;
  // Odkazy k tiketu (např. fotky na Google Drive), spravované mimo react-hook-form.
  const [links, setLinks] = useState<string[]>(ticket?.links ?? []);

  const form = useForm<TicketFormData>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(ticketFormSchema) as any,
    defaultValues: ticket
      ? {
          clientId: ticket.clientId ?? undefined,
          instanceId: ticket.instanceId,
          type: ticket.type as TicketFormData["type"],
          priority: ticket.priority as TicketFormData["priority"],
          title: ticket.title,
          description: ticket.description,
          assigneeUid: ticket.assigneeUid,
        }
      : { type: "bug", priority: "medium", clientId: defaultClientId },
  });
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = form;

  // Rozepsaný ticket přežije znovunačtení stránky (Safari, uspaná záložka).
  const draftKey = ticket ? `ticket:${ticket.id}` : `ticket:new:${defaultClientId ?? ""}`;
  useFormDraft({
    key: draftKey,
    form,
    extra: links,
    onRestoreExtra: setLinks,
  });

  const clientId = watch("clientId");
  const clientInstances = instances.filter((i) => i.clientId === clientId);
  const clientItems = {
    ...(allowInternal ? { [NONE]: INTERNAL_LABEL } : {}),
    ...Object.fromEntries(clients.map((c) => [c.id, c.name])),
  };
  const assigneeItems = {
    [NONE]: "Nikdo",
    ...Object.fromEntries(users.map((u) => [u.id, u.displayName])),
  };
  const instanceItems = {
    [NONE]: "Nevybráno",
    ...Object.fromEntries(clientInstances.map((i) => [i.id, i.domain])),
  };

  async function onSubmit(data: TicketFormData) {
    // Normalizace + validace odkazů: doplnit protokol, zahodit prázdné, ověřit URL.
    const normalizedLinks = links.map(normalizeUrl).filter(Boolean);
    const invalid = normalizedLinks.find((l) => {
      try {
        new URL(l);
        return false;
      } catch {
        return true;
      }
    });
    if (invalid) {
      toast.error(`Neplatný odkaz: ${invalid}`);
      return;
    }

    try {
      const res = await fetch(isEdit ? `/api/tickets/${ticket!.id}` : "/api/tickets", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        // Při úpravě null = smazat (ticket bez klienta nebo bez vizitky).
        body: JSON.stringify({
          ...data,
          ...(isEdit ? { clientId: data.clientId ?? null, instanceId: data.instanceId ?? null } : {}),
          links: normalizedLinks,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      clearFormDraft(draftKey);
      toast.success(isEdit ? "Ticket upraven" : "Ticket vytvořen");
      if (inModal && !isEdit) {
        const { id } = (await res.json()) as { id: string };
        router.replace(`/backlog/${id}`);
      } else {
        router.push(doneHref ?? backHref);
      }
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : isEdit
            ? "Nepodařilo se upravit ticket"
            : "Nepodařilo se vytvořit ticket"
      );
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{allowInternal ? "Klient" : "Klient *"}</Label>
          <Select
            items={clientItems}
            value={clientId ?? (allowInternal ? NONE : undefined)}
            onValueChange={(val) => {
              if (!val) return;
              setValue("clientId", val === NONE ? undefined : String(val));
              setValue("instanceId", undefined);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Vyberte" />
            </SelectTrigger>
            <SelectContent>
              {allowInternal && <SelectItem value={NONE}>{INTERNAL_LABEL}</SelectItem>}
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.clientId && <p className="text-sm text-destructive">{errors.clientId.message}</p>}
        </div>
        <div className="space-y-2">
          <Label>Typ</Label>
          <Select
            items={ticketTypeLabels}
            value={watch("type")}
            onValueChange={(val) => {
              if (val) setValue("type", val as TicketFormData["type"]);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ticketTypeLabels).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ticketTitle">Titul *</Label>
        <Input id="ticketTitle" autoFocus={!isEdit} aria-invalid={!!errors.title} {...register("title")} />
        {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="ticketDesc">Popis *</Label>
        <Textarea id="ticketDesc" rows={5} aria-invalid={!!errors.description} {...register("description")} />
        {errors.description && (
          <p className="text-sm text-destructive">{errors.description.message}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Priorita</Label>
          <Select
            items={ticketPriorityLabels}
            value={watch("priority")}
            onValueChange={(val) => {
              if (val) setValue("priority", val as TicketFormData["priority"]);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ticketPriorityLabels).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Má na starosti</Label>
          <Select
            items={assigneeItems}
            value={watch("assigneeUid") ?? NONE}
            onValueChange={(val) =>
              setValue("assigneeUid", val && val !== NONE ? String(val) : undefined)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Nikdo</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {clientInstances.length > 0 && (
        <div className="space-y-2">
          <Label>Vizitka / web</Label>
          <Select
            items={instanceItems}
            value={watch("instanceId") ?? NONE}
            onValueChange={(val) =>
              setValue("instanceId", val && val !== NONE ? String(val) : undefined)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Nevybráno</SelectItem>
              {clientInstances.map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  {i.domain}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label>Odkazy</Label>
        {links.length > 0 && (
          <div className="space-y-2">
            {links.map((link, i) => (
              <div key={i} className="flex items-center gap-2">
                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Input
                  value={link}
                  onChange={(e) => {
                    const next = [...links];
                    next[i] = e.target.value;
                    setLinks(next);
                  }}
                  placeholder="např. https://drive.google.com/..."
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setLinks(links.filter((_, idx) => idx !== i))}
                  aria-label="Odebrat odkaz"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => setLinks([...links, ""])}>
          <Plus className="mr-2 h-4 w-4" />
          Přidat odkaz
        </Button>
      </div>

      <FormActions
        onCancel={() => clearFormDraft(draftKey)}
        cancelHref={backHref}
        submitting={isSubmitting}
        submitLabel={isEdit ? "Uložit" : "Vytvořit ticket"}
      />
    </form>
  );
}
