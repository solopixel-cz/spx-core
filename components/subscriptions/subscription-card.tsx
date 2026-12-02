"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Pencil, Plus } from "lucide-react";
import { billedMonths, subscriptionLabel } from "@/lib/plans";
import { discountStatus } from "@/lib/discount";
import type { SubscriptionService } from "@/lib/schemas/subscription";
import { StatusBadge } from "@/components/status-badge";
import { subscriptionStatus } from "@/lib/status";

export interface SubData {
  id: string;
  service: SubscriptionService;
  plan: string | null;
  label: string | null;
  instanceId: string | null;
  priceMonthly: number;
  billingCycle: string;
  status: string;
  startedAt: string | null;
  nextInvoiceAt: string | null;
  discountPercent?: number;
  discountNote?: string;
  discountUntil?: string | null;
  internal?: boolean;
}

/** Vizitka / web klienta pro volitelnou vazbu předplatného. */
export interface SubInstanceOption {
  id: string;
  type: string;
  domain: string;
}

/**
 * Předplatná klienta (fáze 34C) — klient může platit víc služeb najednou
 * (vizitka + správa webu…). Zrušená jsou na konci a potlačená.
 */
export function SubscriptionCard({
  clientId,
  subscriptions,
  instances = [],
}: {
  clientId: string;
  subscriptions: SubData[];
  instances?: SubInstanceOption[];
}) {
  const sorted = [...subscriptions].sort(
    (a, b) => Number(a.status === "cancelled") - Number(b.status === "cancelled")
  );

  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Předplatné</h2>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href={`/clients/${clientId}/subscriptions/new`} />}
        >
          <Plus />
          {subscriptions.length > 0 ? "Přidat" : "Založit"}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Žádné předplatné</p>
      ) : (
        <div className="space-y-4">
          {sorted.map((s) => (
            <SubscriptionItem key={s.id} clientId={clientId} subscription={s} instances={instances} />
          ))}
        </div>
      )}
    </div>
  );
}

function SubscriptionItem({
  clientId,
  subscription: s,
  instances,
}: {
  clientId: string;
  subscription: SubData;
  instances: SubInstanceOption[];
}) {
  const cancelled = s.status === "cancelled";
  const instance = s.instanceId ? instances.find((i) => i.id === s.instanceId) : null;
  const promo = cancelled || s.internal ? null : discountStatus(s);
  // Po konci akce se fakturuje plná cena, tak ji tak i ukážeme.
  const discountActive = !!s.discountPercent && promo?.kind !== "expired";
  const afterDiscount = discountActive
    ? Math.round(s.priceMonthly * (1 - s.discountPercent! / 100))
    : s.priceMonthly;
  const fullPeriodPrice = s.priceMonthly * billedMonths(s);
  const sub = [
    instance?.domain,
    s.startedAt ? `od ${new Date(s.startedAt).toLocaleDateString("cs-CZ")}` : null,
    s.billingCycle === "yearly" ? "ročně" : "měsíčně",
  ].filter(Boolean).join(" · ");

  return (
    <div className={cancelled ? "opacity-60" : undefined}>
      {/* Služba a cena v podbarveném boxu */}
      <div className="flex items-center gap-3 rounded-[14px] bg-background px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{subscriptionLabel(s)}</p>
          <p className="truncate text-[12.5px] text-muted-foreground tabular-nums">{sub}</p>
        </div>
        <p className="shrink-0 text-right font-heading text-xl leading-none font-extrabold tracking-[-0.5px] tabular-nums">
          {discountActive && (
            <span className="mr-1.5 font-sans text-xs font-normal tracking-normal text-muted-foreground line-through">
              {s.priceMonthly.toLocaleString("cs-CZ")} Kč
            </span>
          )}
          {afterDiscount.toLocaleString("cs-CZ")} Kč
          <span className="block pt-1 font-sans text-xs font-normal tracking-normal text-muted-foreground">měsíčně</span>
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Upravit předplatné"
          nativeButton={false}
          render={<Link href={`/clients/${clientId}/subscriptions/${s.id}/edit`} />}
          className="-mr-1.5 shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </div>

      {promo?.kind === "ending" && (
        <p className={cnAlert("amber")}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Akce končí {formatDay(promo.until)}.{" "}
            {promo.nextInvoiceFull ? "Další faktura už bez slevy:" : "Potom plná cena:"}{" "}
            <strong>{fullPeriodPrice.toLocaleString("cs-CZ")} Kč</strong>.
          </span>
        </p>
      )}
      {promo?.kind === "expired" && (
        <p className={cnAlert("amber")}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Akce skončila {formatDay(promo.until)}. Fakturuje se plná cena{" "}
            <strong>{fullPeriodPrice.toLocaleString("cs-CZ")} Kč</strong>.
          </span>
        </p>
      )}

      <dl className="mt-3 grid grid-cols-[130px_minmax(0,1fr)] gap-x-3 gap-y-2 px-0.5 text-sm [&_dd]:font-semibold [&_dt]:text-muted-foreground">
        {s.billingCycle === "yearly" && (
          <>
            <dt>Fakturace</dt>
            <dd className="tabular-nums">ročně ({(afterDiscount * billedMonths(s)).toLocaleString("cs-CZ")} Kč)</dd>
          </>
        )}
        {discountActive && (
          <>
            <dt>Sleva</dt>
            <dd className="text-[var(--st-green-fg)]">
              −{s.discountPercent} %{s.discountNote ? ` (${s.discountNote})` : ""}
              {promo && promo.kind !== "permanent" && (
                <span className="block text-xs font-normal text-muted-foreground">
                  Akce do {formatDay(promo.until)}
                </span>
              )}
            </dd>
          </>
        )}
        <dt className="self-center">Stav</dt>
        <dd className="flex items-center gap-1.5">
          {s.internal && <Badge variant="secondary">Interní</Badge>}
          <StatusBadge map={subscriptionStatus} value={s.status} />
        </dd>
        {!s.internal && !cancelled && s.nextInvoiceAt && (
          <>
            <dt>Další faktura</dt>
            <dd className="tabular-nums">{new Date(s.nextInvoiceAt).toLocaleDateString("cs-CZ")}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

function formatDay(d: Date) {
  return d.toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" });
}

function cnAlert(tone: "amber" | "red") {
  return tone === "amber"
    ? "mt-3 flex items-start gap-2 rounded-xl bg-[var(--st-yellow-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--st-yellow-fg)]"
    : "mt-3 flex items-start gap-2 rounded-xl bg-[var(--st-red-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--st-red-fg)]";
}
