"use client";

import { useState } from "react";
import { useFormRouter } from "@/components/form-modal";
import { useForm } from "react-hook-form";
import { clearFormDraft, useFormDraft } from "@/lib/hooks/use-form-draft";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Archive, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormActions } from "@/components/form-actions";
import { toastWithUndo } from "@/lib/undo-toast";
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
import {
  instanceFormSchema,
  hostingProviders,
  instanceTypeLabels,
  instanceStatusLabels,
  type InstanceFormData,
} from "@/lib/schemas/instance";

export interface InstanceFormValues {
  id: string;
  type: string;
  advisorSlug: string;
  hosting?: string;
  ga4PropertyId?: string;
  domain: string;
  status: string;
  repoUrl?: string;
  deployUrl?: string;
  features: string[];
  notes?: string;
}

const hostingItems: Record<string, string> = Object.fromEntries(
  hostingProviders.map((h) => [h, h])
);

async function archiveCall(action: "archive" | "restore", id: string) {
  const res = await fetch("/api/archive", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, collection: "instances", id }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
}

/**
 * Formulář instance (vizitka / web) na routách `/clients/[id]/instances/...`.
 * Archivace se provede hned a jde vrátit z toastu (nebo v Nastavení → Archiv).
 */
export function InstanceForm({
  clientId,
  instance,
  backHref,
}: {
  clientId: string;
  instance?: InstanceFormValues;
  backHref: string;
}) {
  const router = useFormRouter();
  const isEdit = !!instance;
  const [archiving, setArchiving] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InstanceFormData>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    resolver: zodResolver(instanceFormSchema),
    defaultValues: instance
      ? {
          type: (instance.type as InstanceFormData["type"]) ?? "card",
          advisorSlug: instance.advisorSlug,
          hosting: instance.hosting ?? "",
          ga4PropertyId: instance.ga4PropertyId ?? "",
          domain: instance.domain,
          status: instance.status as InstanceFormData["status"],
          repoUrl: instance.repoUrl ?? "",
          deployUrl: instance.deployUrl ?? "",
          features: instance.features.join(", "),
          notes: instance.notes ?? "",
        }
      : { type: "card", status: "setup" },
  });

  // Rozepsaný formulář přežije znovunačtení stránky (Safari, uspaná záložka).
  const draftKey = `instance:${clientId}:${instance?.id ?? "new"}`;
  useFormDraft({ key: draftKey, form: { watch, reset, getValues } });

  const type = watch("type");
  const isWeb = type === "web";

  async function onSubmit(data: InstanceFormData) {
    try {
      const url = isEdit
        ? `/api/instances/${instance!.id}`
        : "/api/instances";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? data : { ...data, clientId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Chyba při ukládání");
      }

      clearFormDraft(draftKey);
      toast.success(isEdit ? "Instance aktualizována" : "Instance přidána");
      router.push(backHref);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Nepodařilo se uložit instanci"
      );
    }
  }

  async function archive() {
    if (!instance) return;
    setArchiving(true);
    const label = instance.type === "web" ? "Web" : "Vizitka";
    try {
      await archiveCall("archive", instance.id);
      toastWithUndo({
        message: `${label} ${instance.domain} archivována`,
        undo: async () => {
          await archiveCall("restore", instance.id);
          router.refresh();
        },
      });
      router.push(backHref);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Archivace se nepodařila");
      setArchiving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Typ</Label>
          <Select
            items={instanceTypeLabels}
            value={type}
            onValueChange={(val) => {
              if (val) setValue("type", val as InstanceFormData["type"]);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="card">Vizitka</SelectItem>
              <SelectItem value="web">Web</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="domain">Doména *</Label>
          <Input id="domain" aria-invalid={!!errors.domain} {...register("domain")} />
          {errors.domain && (
            <p className="text-sm text-destructive">
              {errors.domain.message}
            </p>
          )}
        </div>
      </div>

      {isWeb ? (
        <>
          <div className="space-y-2">
            <Label>Hosting</Label>
            <Select
              items={hostingItems}
              value={watch("hosting") ?? ""}
              onValueChange={(val) => setValue("hosting", val ?? "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Vyberte hosting" />
              </SelectTrigger>
              <SelectContent>
                {hostingProviders.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="advisorSlug">Slug pro reference</Label>
            <Input id="advisorSlug" aria-invalid={!!errors.advisorSlug} {...register("advisorSlug")} />
            <p className="text-xs text-muted-foreground">
              Jen když web sbírá reference v SoloPixel HUB. Bez slugu se Reference u webu nezaloží.
            </p>
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="advisorSlug">Slug *</Label>
          <Input id="advisorSlug" aria-invalid={!!errors.advisorSlug} {...register("advisorSlug")} />
          {errors.advisorSlug && (
            <p className="text-sm text-destructive">
              {errors.advisorSlug.message}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label>Stav</Label>
        <Select
          items={instanceStatusLabels}
          value={watch("status")}
          onValueChange={(val) => {
            if (val) setValue("status", val as InstanceFormData["status"]);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="setup">Příprava</SelectItem>
            <SelectItem value="live">Živá</SelectItem>
            <SelectItem value="maintenance">Údržba</SelectItem>
            <SelectItem value="offline">Offline</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ga4PropertyId">GA4 Property ID</Label>
        <Input
          id="ga4PropertyId"
          inputMode="numeric"
          placeholder="např. 537771866"
          aria-invalid={!!errors.ga4PropertyId} {...register("ga4PropertyId")}
        />
        {errors.ga4PropertyId ? (
          <p className="text-sm text-destructive">
            {errors.ga4PropertyId.message}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            GA4 → Admin → Property details. Bez něj klient v HUB nevidí
            statistiky. Service account HUB musí mít v property roli Viewer.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="features">Features (čárkou)</Label>
        <Input
          id="features"
          placeholder="kalkulačky, AI chat"
          {...register("features")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="repoUrl">Repo URL</Label>
          <Input id="repoUrl" {...register("repoUrl")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="deployUrl">Deploy URL</Label>
          <Input id="deployUrl" {...register("deployUrl")} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="instanceNotes">Poznámky</Label>
        <Textarea id="instanceNotes" rows={3} {...register("notes")} />
      </div>

      <FormActions
        onCancel={() => clearFormDraft(draftKey)}
        cancelHref={backHref}
        submitting={isSubmitting}
        submitLabel={isEdit ? "Uložit" : "Přidat"}
      >
        {isEdit && (
          <Button type="button" variant="ghost" onClick={archive} disabled={archiving} className="text-muted-foreground">
            {archiving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Archive className="mr-2 h-4 w-4" />}
            Archivovat
          </Button>
        )}
      </FormActions>
    </form>
  );
}

