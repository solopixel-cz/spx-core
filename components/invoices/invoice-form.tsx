"use client";

import { useState } from "react";
import Link from "next/link";
import { useFormRouter, useInFormModal } from "@/components/form-modal";
import { toast } from "sonner";
import { useForm, useFieldArray } from "react-hook-form";
import { clearFormDraft, useFormDraft } from "@/lib/hooks/use-form-draft";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { AlertTriangle, Plus, Loader2, CalendarDays, User, GripVertical, X, ReceiptText, Send, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InitialsAvatar } from "@/components/name-cell";
import { ACTIVE_PLAN_KEYS, PLANS, subscriptionLabel } from "@/lib/plans";
import { cn } from "@/lib/utils";
import {
  invoiceFormSchema,
  invoiceItemsTotal,
  invoiceLineTotal,
  currentPeriod,
  DISCOUNT_OPTIONS,
  type InvoiceFormData,
} from "@/lib/schemas/invoice";

interface ClientOption {
  id: string;
  name: string;
  company?: string | null;
  ico?: string | null;
  dic?: string | null;
  email?: string | null;
  billingStreet?: string | null;
  billingZip?: string | null;
  billingCity?: string | null;
}

export interface EditInvoice {
  id: string;
  clientId: string;
  items?: { description: string; quantity: number; unitPrice: number; discountPercent?: number }[];
  dueAt: string | null; // ISO
  variableSymbol?: string | null;
  note?: string | null;
}

const blankItem = { description: "", quantity: 1, unitPrice: 0, discountPercent: 0 };

const DUE_DAYS = [7, 14, 30] as const;

/** Datum za N dní (yyyy-mm-dd v místním čase) pro pole splatnosti. */
function dueInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("sv-SE");
}

export function InvoiceForm({
  clients,
  invoice,
  defaultClientId,
  defaultItems,
  projectId,
  subscriptionId,
  notice,
}: {
  clients: ClientOption[];
  invoice?: EditInvoice;
  defaultClientId?: string;
  defaultItems?: {
    description: string;
    quantity: number;
    unitPrice: number;
    discountPercent?: number;
  }[];
  /** Faktura ze zakázky — po uložení se zakázka propojí s fakturou. */
  projectId?: string;
  /** Faktura z předplatného — uloží se `subscriptionId`. */
  subscriptionId?: string;
  /** Upozornění nad položkami (např. skončená akce předplatného). */
  notice?: string;
}) {
  const router = useFormRouter();
  const inModal = useInFormModal();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = !!invoice;

  const defaultDue = dueInDays(14);
  // Odběratel se vybírá, dokud není zvolený (nebo po „Změnit“).
  const [pickClient, setPickClient] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    watch,
    reset,
    formState: { errors },
  } = useForm<InvoiceFormData>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(invoiceFormSchema) as any,
    defaultValues: {
      clientId: invoice?.clientId ?? defaultClientId ?? "",
      items: invoice?.items?.length
        ? invoice.items
        : defaultItems?.length
          ? defaultItems
          : [blankItem],
      dueAt: invoice?.dueAt ? invoice.dueAt.split("T")[0] : defaultDue,
      variableSymbol: invoice?.variableSymbol ?? "",
      note: invoice?.note ?? "",
    },
  });

  // Rozepsaný formulář přežije znovunačtení stránky (Safari, uspaná záložka).
  const draftKey = invoice ? `invoice:${invoice.id}` : `invoice:new:${defaultClientId ?? ""}:${projectId ?? ""}:${subscriptionId ?? ""}`;
  useFormDraft({ key: draftKey, form: { watch, reset, getValues } });

  const { fields, append, remove, move } = useFieldArray({ control, name: "items" });

  const items = watch("items");
  const total = invoiceItemsTotal(
    (items ?? []).map((i) => ({
      quantity: Number(i.quantity) || 0,
      unitPrice: Number(i.unitPrice) || 0,
      discountPercent: Number(i.discountPercent) || 0,
    }))
  );

  const clientId = watch("clientId");
  const selectedClient = clients.find((c) => c.id === clientId) ?? null;
  const clientItems = Object.fromEntries(clients.map((c) => [c.id, c.name]));

  const cancelHref = invoice ? `/invoices/${invoice.id}` : "/invoices";

  async function submit(data: InvoiceFormData, asDraft: boolean) {
    setSubmitting(true);
    try {
      const res = isEdit
        ? await fetch(`/api/invoices/${invoice!.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update", ...data }),
          })
        : await fetch("/api/invoices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, asDraft, projectId, subscriptionId }),
          });
      if (!res.ok) throw new Error((await res.json()).error);
      const result = await res.json().catch(() => ({}));
      clearFormDraft(draftKey);
      toast.success(isEdit ? "Faktura upravena" : `Faktura ${result.number ?? ""} uložena`);
      router.push(isEdit ? `/invoices/${invoice!.id}` : `/invoices/${result.id}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Uložení se nezdařilo");
      setSubmitting(false);
    }
  }

  const addressLine = selectedClient
    ? [
        selectedClient.billingStreet,
        [selectedClient.billingZip, selectedClient.billingCity].filter(Boolean).join(" "),
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  const clientLine = selectedClient
    ? [
        selectedClient.ico ? `IČO ${selectedClient.ico}` : null,
        selectedClient.dic ? `DIČ ${selectedClient.dic}` : null,
        addressLine || null,
        selectedClient.email,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  // Splatnost: 7 / 14 / 30 dní od dneška, jinak vlastní datum.
  const dueAt = watch("dueAt");
  const dueChoice = DUE_DAYS.find((d) => dueInDays(d) === dueAt) ?? null;
  const [customDue, setCustomDue] = useState(() => dueChoice === null);

  // Přetažení položek: řádek se dá táhnout jen za úchyt.
  const [dragArmed, setDragArmed] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  function endDrag() {
    setDragArmed(null);
    setDragFrom(null);
    setDragOver(null);
  }

  const itemCount = (items ?? []).filter((i) => i.description?.trim()).length;

  return (
    <form className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
      {/* Levý sloupec: odběratel + položky */}
      <div className="min-w-0 space-y-4">
        <section className="animate-rise rounded-2xl border bg-card p-5 [--delay:40ms]">
          <h2 className="mb-4 font-heading text-lg font-extrabold tracking-[-0.3px]">Odběratel</h2>

          {selectedClient && !pickClient ? (
            <div className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-foreground px-4 py-3.5">
              <InitialsAvatar name={selectedClient.name} />
              <div className="min-w-0 flex-1">
                {/* Odběratel = jméno osoby / název firmy (stejně jako na PDF); značka jen doplňkově. */}
                <p className="truncate font-bold">
                  {selectedClient.name}
                  {selectedClient.company && (
                    <span className="font-normal text-muted-foreground"> · {selectedClient.company}</span>
                  )}
                </p>
                {clientLine && <p className="truncate text-[12.5px] text-muted-foreground tabular-nums">{clientLine}</p>}
              </div>
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => setPickClient(true)}
                  className="shrink-0 rounded-md text-sm font-bold text-teal outline-none hover:underline focus-visible:ring-4 focus-visible:ring-ring/35"
                >
                  Změnit
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Klient *</Label>
              <Select
                items={clientItems}
                defaultValue={clientId || undefined}
                onValueChange={(val) => {
                  if (val) {
                    setValue("clientId", String(val), { shouldValidate: true });
                    setPickClient(false);
                  }
                }}
              >
                <SelectTrigger className="w-full max-w-md" aria-label="Odběratel">
                  <SelectValue placeholder="Vyberte klienta" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.clientId && (
                <p className="text-sm text-destructive">{errors.clientId.message}</p>
              )}
              {!selectedClient && (
                <p className="flex items-center gap-2 pt-1 text-[13px] text-muted-foreground">
                  <User className="size-4 shrink-0" />
                  Po výběru klienta se zde zobrazí jeho fakturační údaje.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="animate-rise rounded-2xl border bg-card p-5 [--delay:80ms]">
          <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Položky</h2>
          <p className="mt-0.5 mb-4 text-[13.5px] text-muted-foreground">
            Tip: <b className="font-bold text-foreground">{"{obdobi}"}</b> v popisu se při vystavení nahradí měsícem (např. {currentPeriod()}), ikona kalendáře ho vloží hned.
          </p>

          {notice && (
            <p className="mb-3 flex items-start gap-2 rounded-xl bg-[var(--st-yellow-bg)] px-3.5 py-2.5 text-sm font-semibold text-[var(--st-yellow-fg)]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {notice}
            </p>
          )}

          {/* Hlavička sloupců (od md) */}
          <div className="hidden items-center gap-2 px-0.5 pb-2 text-xs font-bold text-muted-foreground md:flex">
            <span className="w-5" />
            <span className="flex-1">Popis</span>
            <span className="w-16 text-right">Ks</span>
            <span className="w-28 text-right">Cena/ks</span>
            <span className="w-[84px]">Sleva</span>
            <span className="w-24 text-right">Celkem</span>
            <span className="w-8" />
          </div>

          <ul className="border-t">
            {fields.map((field, idx) => {
              const line = invoiceLineTotal({
                quantity: Number(items?.[idx]?.quantity) || 0,
                unitPrice: Number(items?.[idx]?.unitPrice) || 0,
                discountPercent: Number(items?.[idx]?.discountPercent) || 0,
              });
              const discountOptions = Array.from(
                new Set([...DISCOUNT_OPTIONS, Number(items?.[idx]?.discountPercent) || 0])
              ).sort((a, b) => a - b);
              const dragging = dragFrom === idx;
              const target = dragOver === idx && dragFrom !== null && dragFrom !== idx;
              return (
                <li
                  key={field.id}
                  draggable={dragArmed === idx}
                  onDragStart={(e) => {
                    setDragFrom(idx);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (dragFrom === null) return;
                    e.preventDefault();
                    if (dragOver !== idx) setDragOver(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragFrom !== null && dragFrom !== idx) move(dragFrom, idx);
                    endDrag();
                  }}
                  onDragEnd={endDrag}
                  className={cn(
                    "relative flex flex-wrap items-center gap-2 border-b py-3 transition-[background-color,opacity,box-shadow] duration-200 md:flex-nowrap",
                    dragging && "opacity-50",
                    target && "rounded-xl bg-mint-soft shadow-[inset_0_0_0_1.5px_var(--mint)]"
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Přesunout položku ${idx + 1} (šipkami nahoru a dolů)`}
                    onPointerDown={() => setDragArmed(idx)}
                    onPointerUp={() => dragFrom === null && setDragArmed(null)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && idx > 0) {
                        e.preventDefault();
                        move(idx, idx - 1);
                      } else if (e.key === "ArrowDown" && idx < fields.length - 1) {
                        e.preventDefault();
                        move(idx, idx + 1);
                      }
                    }}
                    className="hidden w-5 cursor-grab justify-center rounded text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/35 active:cursor-grabbing md:flex"
                  >
                    <GripVertical className="size-4" />
                  </button>
                  <div className="relative w-full md:w-auto md:flex-1">
                    <Input
                      className="pr-10"
                      placeholder="Popis položky"
                      aria-label={`Popis položky ${idx + 1}`}
                      {...register(`items.${idx}.description`)}
                    />
                    <button
                      type="button"
                      className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-hover hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/35"
                      title="Vložit aktuální měsíc/rok (např. 08/2026)"
                      aria-label="Vložit aktuální měsíc a rok"
                      onClick={() => {
                        const cur = (getValues(`items.${idx}.description`) || "").trimEnd();
                        setValue(
                          `items.${idx}.description`,
                          (cur ? cur + " " : "") + currentPeriod(),
                          { shouldDirty: true }
                        );
                      }}
                    >
                      <CalendarDays className="size-4" />
                    </button>
                  </div>
                  <Input
                    className="w-16 text-right tabular-nums"
                    type="number"
                    step="1"
                    aria-label="Ks"
                    {...register(`items.${idx}.quantity`)}
                  />
                  <Input
                    className="w-28 text-right tabular-nums"
                    type="number"
                    step="0.01"
                    aria-label="Cena/ks"
                    {...register(`items.${idx}.unitPrice`)}
                  />
                  <select
                    aria-label="Sleva"
                    className="h-10 w-[84px] rounded-lg border-[1.5px] border-input bg-card px-2.5 text-[0.9375rem] tabular-nums outline-none focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/35"
                    {...register(`items.${idx}.discountPercent`)}
                  >
                    {discountOptions.map((d) => (
                      <option key={d} value={d}>
                        {d === 0 ? "-" : `${d} %`}
                      </option>
                    ))}
                  </select>
                  <p className="min-w-24 flex-1 text-right font-extrabold tabular-nums md:w-24 md:flex-none">
                    {line.toLocaleString("cs-CZ")} Kč
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => remove(idx)}
                    disabled={fields.length <= 1}
                    title="Odebrat položku"
                    aria-label={`Odebrat položku ${idx + 1}`}
                  >
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
          {errors.items && (
            <p className="mt-2 text-sm text-destructive">{errors.items.message as string}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => append({ ...blankItem })}>
              <Plus /> Přidat položku
            </Button>
            {/* Ceník = tarify vizitky (lib/plans), stejné ceny jako na webu. */}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button" variant="outline" size="sm" />}>
                <ReceiptText /> Z ceníku
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                {ACTIVE_PLAN_KEYS.map((key) => {
                  const description = subscriptionLabel({ service: "card", plan: key });
                  const price = PLANS[key].defaultPrice;
                  return (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => {
                        const item = { description: `${description} {obdobi}`, quantity: 1, unitPrice: price, discountPercent: 0 };
                        // Prázdný první řádek nahradí, jinak přidá.
                        const only = getValues("items");
                        if (only.length === 1 && !only[0].description?.trim() && !Number(only[0].unitPrice)) {
                          setValue("items.0", item, { shouldDirty: true });
                        } else {
                          append(item);
                        }
                      }}
                    >
                      <span className="flex-1">{description}</span>
                      <span className="text-muted-foreground tabular-nums">{price} Kč</span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </section>
      </div>

      {/* Pravý sloupec: souhrn (přilepený) */}
      <section className="animate-rise rounded-2xl border bg-card p-5 [--delay:120ms] lg:sticky lg:top-[92px]">
        <h2 className="mb-4 font-heading text-lg font-extrabold tracking-[-0.3px]">Souhrn</h2>

        <div className="relative rounded-2xl bg-float px-[18px] py-4 text-white">
          <span aria-hidden className="absolute top-4 right-4 size-4 rotate-[8deg] rounded-[4px] bg-mint" />
          <p className="text-[13px] text-white/70">K úhradě</p>
          <p className="mt-2 mb-1.5 font-heading text-[32px] leading-none font-extrabold tracking-[-1px] tabular-nums">
            {total.toLocaleString("cs-CZ")} Kč
          </p>
          <p className="text-[12.5px] text-white/70 tabular-nums">
            {itemCount === 1 ? "1 položka" : itemCount >= 2 && itemCount <= 4 ? `${itemCount} položky` : `${itemCount} položek`}
          </p>
        </div>

        <div className="mt-4 space-y-2">
          <Label id="due-label">Splatnost *</Label>
          <div role="radiogroup" aria-labelledby="due-label" className="flex gap-0.5 rounded-full border bg-card p-1">
            {DUE_DAYS.map((d) => {
              const on = !customDue && dueChoice === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setCustomDue(false);
                    setValue("dueAt", dueInDays(d), { shouldValidate: true, shouldDirty: true });
                  }}
                  className={cn(
                    "flex-1 rounded-full px-2 py-1.5 text-[13.5px] font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
                    on ? "bg-primary text-primary-foreground" : "hover:text-foreground"
                  )}
                >
                  {d} dní
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={customDue}
              onClick={() => setCustomDue(true)}
              className={cn(
                "flex-1 rounded-full px-2 py-1.5 text-[13.5px] font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none focus-visible:ring-4 focus-visible:ring-ring/35",
                customDue ? "bg-primary text-primary-foreground" : "hover:text-foreground"
              )}
            >
              Datum
            </button>
          </div>
          {customDue ? (
            <Input id="dueAt" type="date" aria-labelledby="due-label" aria-invalid={!!errors.dueAt} {...register("dueAt")} />
          ) : (
            <p className="text-[12.5px] text-muted-foreground tabular-nums">
              do {dueAt ? new Date(dueAt + "T12:00:00").toLocaleDateString("cs-CZ") : "—"}
            </p>
          )}
          {errors.dueAt && (
            <p className="text-sm text-destructive">{errors.dueAt.message}</p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <Label htmlFor="vs">Variabilní symbol</Label>
          <Input id="vs" placeholder="Auto z čísla faktury" {...register("variableSymbol")} />
        </div>

        <div className="mt-4 space-y-2">
          <Label htmlFor="note">Poznámka</Label>
          <Textarea id="note" rows={3} {...register("note")} />
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {isEdit ? (
            <Button
              type="button"
              disabled={submitting}
              onClick={handleSubmit((d) => submit(d, false))}
            >
              {submitting ? <Loader2 className="animate-spin" /> : <Check />}
              Uložit změny
            </Button>
          ) : (
            <>
              <Button
                type="button"
                disabled={submitting}
                onClick={handleSubmit((d) => submit(d, false))}
              >
                {submitting ? <Loader2 className="animate-spin" /> : <Send />}
                Vystavit
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={handleSubmit((d) => submit(d, true))}
              >
                Uložit koncept
              </Button>
            </>
          )}
          {inModal ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                clearFormDraft(draftKey);
                router.back();
              }}
            >
              Zrušit
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              render={<Link href={cancelHref} onClick={() => clearFormDraft(draftKey)} />}
              nativeButton={false}
            >
              Zrušit
            </Button>
          )}
        </div>
      </section>
    </form>
  );
}
