"use client";

import { useFormRouter } from "@/components/form-modal";
import { useForm } from "react-hook-form";
import { clearFormDraft, useFormDraft } from "@/lib/hooks/use-form-draft";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { FormActions } from "@/components/form-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ACTIVE_PLAN_KEYS, PLANS, SERVICE_LABELS, billedMonths, subscriptionLabel, type PlanKey } from "@/lib/plans";
import {
  subscriptionFormSchema,
  subscriptionServices,
  type SubscriptionFormData,
  type SubscriptionService,
} from "@/lib/schemas/subscription";
import { discountUntilAfterMonths } from "@/lib/discount";
import type { SubData, SubInstanceOption } from "./subscription-card";

export const subscriptionStatusLabels: Record<string, string> = {
  trial: "Zkušební",
  active: "Aktivní",
  past_due: "Po splatnosti",
  cancelled: "Zrušeno",
};
const statusLabels = subscriptionStatusLabels;

const NO_INSTANCE = "__none__";

/** yyyy-mm-dd z ISO řetězce pro <input type="date">. */
function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function unit(cycle: string) {
  return cycle === "yearly" ? "rok" : "měs";
}

/** Formulář předplatného na routách `/clients/[id]/subscriptions/...`. */
export function SubscriptionForm({
  clientId,
  subscription,
  instances,
  backHref,
}: {
  clientId: string;
  subscription?: SubData;
  instances: SubInstanceOption[];
  backHref: string;
}) {
  const router = useFormRouter();
  const isEdit = !!subscription;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubscriptionFormData>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(subscriptionFormSchema) as any,
    defaultValues: subscription
      ? {
          service: subscription.service,
          plan: (subscription.plan as PlanKey | null) ?? undefined,
          label: subscription.label ?? "",
          instanceId: subscription.instanceId ?? "",
          priceMonthly: subscription.priceMonthly,
          billingCycle: subscription.billingCycle as "monthly" | "yearly",
          status: subscription.status as SubscriptionFormData["status"],
          discountPercent: subscription.discountPercent ?? 0,
          discountNote: subscription.discountNote ?? "",
          discountUntil: toDateInput(subscription.discountUntil),
          internal: subscription.internal ?? false,
          startedAt: toDateInput(subscription.startedAt),
          nextInvoiceAt: toDateInput(subscription.nextInvoiceAt),
        }
      : NEW_DEFAULTS,
  });

  // Rozepsaný formulář přežije znovunačtení stránky (Safari, uspaná záložka).
  const draftKey = `subscription:${clientId}:${subscription?.id ?? "new"}`;
  useFormDraft({ key: draftKey, form: { watch, reset, getValues } });

  const service = watch("service");
  const isCard = service === "card";
  // Vazba jen na instanci odpovídajícího druhu (vizitka ↔ card, web ↔ web).
  const linkable = instances.filter((i) => (isCard ? i.type === "card" : service === "web" && i.type === "web"));

  async function onSubmit(data: SubscriptionFormData) {
    try {
      const url = isEdit ? `/api/subscriptions/${subscription!.id}` : "/api/subscriptions";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? data : { ...data, clientId }),
      });
      if (!res.ok) throw new Error();
      clearFormDraft(draftKey);
      toast.success(isEdit ? "Předplatné aktualizováno" : "Předplatné založeno");
      router.push(backHref);
      router.refresh();
    } catch {
      toast.error("Nepodařilo se uložit předplatné");
    }
  }

  async function handleDelete() {
    try {
      const res = await fetch(`/api/subscriptions/${subscription!.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.success("Předplatné smazáno");
      router.push(backHref);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Nepodařilo se smazat předplatné");
    }
  }

  function handleServiceChange(val: string | null) {
    if (!val) return;
    const next = val as SubscriptionService;
    setValue("service", next);
    setValue("instanceId", "");
    if (next === "card") {
      const plan = (watch("plan") ?? "basic") as PlanKey;
      setValue("plan", plan);
      if (!isEdit) setValue("priceMonthly", PLANS[plan].defaultPrice);
    } else {
      setValue("plan", undefined);
    }
  }

  function handlePlanChange(val: string | null) {
    if (!val) return;
    const plan = val as PlanKey;
    setValue("plan", plan);
    setValue("priceMonthly", PLANS[plan].defaultPrice);
  }

  // Zrušený tarif (Náskok) jde v nabídce jen u předplatného, které ho už má.
  const savedPlan = subscription?.plan as PlanKey | undefined;
  const planOptions = savedPlan && PLANS[savedPlan]?.legacy && !ACTIVE_PLAN_KEYS.includes(savedPlan)
    ? [...ACTIVE_PLAN_KEYS, savedPlan]
    : ACTIVE_PLAN_KEYS;

  // Živý náhled ceny ve formuláři — kolik klient reálně zaplatí.
  const wPrice = Number(watch("priceMonthly")) || 0;
  const wCycle = watch("billingCycle");
  const wDiscount = Number(watch("discountPercent")) || 0;
  // priceMonthly je vždy měsíční cena; roční fakturace = billedMonths() (stejně jako cron a faktura).
  const wFactor = billedMonths({ service, billingCycle: wCycle });
  const wAfterDiscount = Math.round(wPrice * wFactor * (1 - wDiscount / 100));
  const wDiscountUntil = watch("discountUntil");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Služba</Label>
          <Select items={SERVICE_LABELS} value={service} onValueChange={handleServiceChange}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {subscriptionServices.map((s) => (
                <SelectItem key={s} value={s}>{SERVICE_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isCard ? (
          <div className="space-y-2">
            <Label>Tarif</Label>
            <Select
              items={Object.fromEntries(planOptions.map((k) => [k, PLANS[k].label]))}
              value={watch("plan") ?? ""}
              onValueChange={handlePlanChange}
            >
              <SelectTrigger><SelectValue placeholder="Vyberte tarif" /></SelectTrigger>
              <SelectContent>
                {planOptions.map((k) => (
                  <SelectItem key={k} value={k}>
                    {PLANS[k].label}{PLANS[k].legacy ? " (zrušený tarif)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.plan && <p className="text-sm text-destructive">{errors.plan.message}</p>}
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="subLabel">Název *</Label>
            <Input
              id="subLabel"
              placeholder={service === "web" ? "např. Správa webu" : "např. Hosting"}
              aria-invalid={!!errors.label} {...register("label")}
            />
            {errors.label && <p className="text-sm text-destructive">{errors.label.message}</p>}
          </div>
        )}
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        Na faktuře: „{subscriptionLabel({ service, plan: watch("plan"), label: watch("label") })}“
      </p>

      {linkable.length > 0 && (
        <div className="space-y-2">
          <Label>{isCard ? "Vizitka" : "Web"}</Label>
          <Select
            items={{ [NO_INSTANCE]: "Nepropojovat", ...Object.fromEntries(linkable.map((i) => [i.id, i.domain])) }}
            value={watch("instanceId") || NO_INSTANCE}
            onValueChange={(v) => setValue("instanceId", !v || v === NO_INSTANCE ? "" : v)}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_INSTANCE}>Nepropojovat</SelectItem>
              {linkable.map((i) => (
                <SelectItem key={i.id} value={i.id}>{i.domain}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="priceMonthly">Cena za měsíc (Kč)</Label>
          <Input id="priceMonthly" type="number" aria-invalid={!!errors.priceMonthly} {...register("priceMonthly")} />
          {wCycle === "yearly" && (
            <p className="text-xs text-muted-foreground">
              Fakturuje se ročně: {wFactor} × měsíční cena{isCard ? " (2 měsíce zdarma)" : ""}
            </p>
          )}
          {errors.priceMonthly && <p className="text-sm text-destructive">{errors.priceMonthly.message}</p>}
        </div>
        <div className="space-y-2">
          <Label>Cyklus</Label>
          <Select
            items={{ monthly: "Měsíční", yearly: "Roční" }}
            value={wCycle}
            onValueChange={(val) => { if (val) setValue("billingCycle", val as "monthly" | "yearly"); }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Měsíční</SelectItem>
              <SelectItem value="yearly">Roční</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="discountPercent">Sleva (%)</Label>
          <Input id="discountPercent" type="number" min="0" max="100" {...register("discountPercent")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="discountNote">Důvod slevy</Label>
          <Input id="discountNote" placeholder="Např. akce první 3 měsíce" {...register("discountNote")} />
        </div>
      </div>

      {wDiscount > 0 && (
        <div className="space-y-2">
          <Label htmlFor="discountUntil">Sleva platí do</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input id="discountUntil" type="date" className="w-auto" {...register("discountUntil")} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setValue("discountUntil", discountUntilAfterMonths(watch("startedAt"), 3))}
            >
              První 3 měsíce
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Včetně tohoto dne. Prázdné = trvalá sleva. Po konci akce se fakturuje plná cena.
          </p>
        </div>
      )}

      <label className="flex items-start gap-3 rounded-xl border p-3">
        <Checkbox
          checked={!!watch("internal")}
          onCheckedChange={(v) => setValue("internal", v)}
          className="mt-0.5"
        />
        <span className="text-sm">
          <span className="font-medium">Interní (obchodník / vlastní)</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Nefakturuje se, nepočítá do MRR a nezobrazuje v „Blížící se fakturace“.
          </span>
        </span>
      </label>

      {isEdit && (
        <div className="space-y-2">
          <Label>Stav</Label>
          <Select
            items={statusLabels}
            value={watch("status")}
            onValueChange={(val) => { if (val) setValue("status", val as SubscriptionFormData["status"]); }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(statusLabels).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startedAt">Platí od</Label>
          <Input id="startedAt" type="date" {...register("startedAt")} />
          {!isEdit && <p className="text-xs text-muted-foreground">Prázdné = dnes</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="nextInvoiceAt">Příští fakturace</Label>
          <Input id="nextInvoiceAt" type="date" {...register("nextInvoiceAt")} />
          <p className="text-xs text-muted-foreground">
            {isEdit ? "Podle tohoto data se generují faktury" : "Prázdné = dopočítá se"}
          </p>
        </div>
      </div>

      {/* Živý náhled ceny */}
      <div className="rounded-xl border bg-muted/40 px-4 py-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Klient platí</span>
          <span className="text-lg font-semibold">
            {wAfterDiscount.toLocaleString("cs-CZ")} Kč/{unit(wCycle)}
          </span>
        </div>
        {wDiscount > 0 && (
          <p className="mt-0.5 text-right text-xs text-muted-foreground">
            <span className="line-through">{(wPrice * wFactor).toLocaleString("cs-CZ")} Kč</span>
            {" "}· sleva −{wDiscount} %
            {wDiscountUntil && (
              <>
                {" "}do {new Date(wDiscountUntil).toLocaleDateString("cs-CZ")}, pak{" "}
                {(wPrice * wFactor).toLocaleString("cs-CZ")} Kč/{unit(wCycle)}
              </>
            )}
          </p>
        )}
      </div>

      <FormActions
        onCancel={() => clearFormDraft(draftKey)}
        cancelHref={backHref}
        submitting={isSubmitting}
        submitLabel={isEdit ? "Uložit" : "Založit"}
      >
        {isEdit && (
          <ConfirmButton
            variant="ghost"
            question="Trvale smazat předplatné?"
            confirmLabel="Smazat"
            onConfirm={handleDelete}
            className="text-muted-foreground"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Smazat
          </ConfirmButton>
        )}
      </FormActions>
    </form>
  );
}

const NEW_DEFAULTS: Partial<SubscriptionFormData> = {
  service: "card",
  plan: "basic",
  label: "",
  instanceId: "",
  priceMonthly: PLANS.basic.defaultPrice,
  billingCycle: "monthly",
  status: "active",
  discountPercent: 0,
  discountNote: "",
  discountUntil: "",
  internal: false,
};
