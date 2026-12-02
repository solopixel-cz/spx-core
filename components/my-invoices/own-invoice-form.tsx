"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { clearFormDraft, useFormDraft } from "@/lib/hooks/use-form-draft";
import {
  DISCOUNT_OPTIONS,
  currentPeriod,
  invoiceItemsTotal,
  invoiceLineTotal,
} from "@/lib/schemas/invoice";
import { ownInvoiceFormSchema, type OwnCustomer, type OwnInvoiceForm } from "@/lib/schemas/own-invoice";

export interface EditOwnInvoice {
  id: string;
  customer: OwnCustomer;
  items: { description: string; quantity: number; unitPrice: number; discountPercent?: number }[];
  issuedAt: string | null;
  dueAt: string | null;
  note: string | null;
}

const blankItem = { description: "", quantity: 1, unitPrice: 0, discountPercent: 0 };
const blankCustomer: OwnCustomer = { name: "", ico: "", dic: "", street: "", zip: "", city: "", email: "" };

/** Datum `YYYY-MM-DD` v místním čase (ne UTC, jinak by se kolem půlnoci posunulo). */
function localDate(d: Date): string {
  return d.toLocaleDateString("sv-SE");
}

/** Formulář faktury v Mojí fakturaci: odběratel (adresář, ARES), položky a souhrn. */
export function OwnInvoiceForm({
  customers,
  dueDays,
  invoice,
}: {
  customers: OwnCustomer[];
  dueDays: number;
  invoice?: EditOwnInvoice;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [aresBusy, setAresBusy] = useState(false);
  const isEdit = !!invoice;
  const today = new Date();

  const form = useForm<OwnInvoiceForm>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(ownInvoiceFormSchema) as any,
    defaultValues: {
      customer: { ...blankCustomer, ...invoice?.customer },
      items: invoice?.items?.length ? invoice.items : [blankItem],
      issuedAt: invoice?.issuedAt ? localDate(new Date(invoice.issuedAt)) : localDate(today),
      dueAt: invoice?.dueAt
        ? localDate(new Date(invoice.dueAt))
        : localDate(new Date(today.getTime() + dueDays * 86400000)),
      note: invoice?.note ?? "",
    },
  });
  const { register, handleSubmit, control, setValue, getValues, watch, reset, formState: { errors } } = form;

  const draftKey = invoice ? `own-invoice:${invoice.id}` : "own-invoice:new";
  useFormDraft({ key: draftKey, form: { watch, reset, getValues } });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = watch("items");
  const total = invoiceItemsTotal(
    (items ?? []).map((i) => ({
      quantity: Number(i.quantity) || 0,
      unitPrice: Number(i.unitPrice) || 0,
      discountPercent: Number(i.discountPercent) || 0,
    }))
  );

  function fillCustomer(c: OwnCustomer) {
    (Object.keys(blankCustomer) as (keyof OwnCustomer)[]).forEach((key) =>
      setValue(`customer.${key}`, c[key] ?? "", { shouldDirty: true, shouldValidate: key === "name" })
    );
  }

  async function loadAres() {
    const ico = (getValues("customer.ico") ?? "").replace(/\s/g, "");
    if (!/^\d{8}$/.test(ico)) {
      toast.error("Zadejte IČO (8 číslic)");
      return;
    }
    setAresBusy(true);
    try {
      const res = await fetch(`/api/my-invoices/ares?ico=${ico}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      fillCustomer({ ...body, email: getValues("customer.email") });
      toast.success("Údaje doplněné z ARES");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "ARES se nepodařilo načíst");
    } finally {
      setAresBusy(false);
    }
  }

  async function submit(data: OwnInvoiceForm, asDraft: boolean) {
    setSubmitting(true);
    try {
      const res = isEdit
        ? await fetch(`/api/my-invoices/${invoice!.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update", ...data }),
          })
        : await fetch("/api/my-invoices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, asDraft }),
          });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error);
      clearFormDraft(draftKey);
      toast.success(isEdit ? "Koncept upraven" : result.number ? `Faktura ${result.number} vystavena` : "Koncept uložen");
      router.push(`/my-invoices/${isEdit ? invoice!.id : result.id}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Uložení se nezdařilo");
      setSubmitting(false);
    }
  }

  const customerItems = Object.fromEntries(customers.map((c, i) => [String(i), c.name]));
  const err = errors.customer;

  return (
    <form className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Odběratel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {customers.length > 0 && (
              <div className="space-y-2">
                <Label>Z adresáře</Label>
                <Select
                  items={customerItems}
                  onValueChange={(val) => {
                    const c = customers[Number(val)];
                    if (c) fillCustomer(c);
                  }}
                >
                  <SelectTrigger className="w-full max-w-md">
                    <SelectValue placeholder="Vyberte dřívějšího odběratele" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c, i) => (
                      <SelectItem key={i} value={String(i)}>
                        {c.name}
                        {c.ico ? <span className="text-muted-foreground"> · {c.ico}</span> : null}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="c-ico">IČO</Label>
              <div className="flex max-w-md gap-2">
                <Input id="c-ico" inputMode="numeric" placeholder="12345678" {...register("customer.ico")} />
                <Button type="button" variant="outline" onClick={loadAres} disabled={aresBusy}>
                  {aresBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Search className="mr-1 h-4 w-4" />}
                  Načíst z ARES
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="c-name">Jméno nebo název *</Label>
                <Input id="c-name" {...register("customer.name")} />
                {err?.name && <p className="text-sm text-destructive">{err.name.message}</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="c-street">Ulice a číslo</Label>
                <Input id="c-street" {...register("customer.street")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-zip">PSČ</Label>
                <Input id="c-zip" {...register("customer.zip")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-city">Obec</Label>
                <Input id="c-city" {...register("customer.city")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-dic">DIČ</Label>
                <Input id="c-dic" {...register("customer.dic")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-email">E-mail</Label>
                <Input id="c-email" type="email" {...register("customer.email")} />
                {err?.email && <p className="text-sm text-destructive">{err.email.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Položky</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {fields.map((field, idx) => {
              const line = invoiceLineTotal({
                quantity: Number(items?.[idx]?.quantity) || 0,
                unitPrice: Number(items?.[idx]?.unitPrice) || 0,
                discountPercent: Number(items?.[idx]?.discountPercent) || 0,
              });
              const discountOptions = Array.from(
                new Set([...DISCOUNT_OPTIONS, Number(items?.[idx]?.discountPercent) || 0])
              ).sort((a, b) => a - b);
              return (
                <div key={field.id} className="space-y-2 rounded-xl border p-3">
                  <div className="flex gap-2">
                    <Input className="flex-1" placeholder="Popis položky" {...register(`items.${idx}.description`)} />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      title="Vložit aktuální měsíc/rok"
                      onClick={() => {
                        const cur = (getValues(`items.${idx}.description`) || "").trimEnd();
                        setValue(`items.${idx}.description`, (cur ? cur + " " : "") + currentPeriod(), { shouldDirty: true });
                      }}
                    >
                      <CalendarDays className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => remove(idx)}
                      disabled={fields.length <= 1}
                      title="Odebrat položku"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {errors.items?.[idx]?.description && (
                    <p className="text-sm text-destructive">{errors.items[idx]?.description?.message}</p>
                  )}
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Ks</Label>
                      <Input className="w-16" type="number" step="1" {...register(`items.${idx}.quantity`)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Cena/ks</Label>
                      <Input className="w-28" type="number" step="0.01" {...register(`items.${idx}.unitPrice`)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Sleva</Label>
                      <select
                        className="h-10 w-24 rounded-lg border border-input bg-transparent px-2.5 text-[0.9375rem]"
                        {...register(`items.${idx}.discountPercent`)}
                      >
                        {discountOptions.map((d) => (
                          <option key={d} value={d}>
                            {d === 0 ? "—" : `${d} %`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ml-auto space-y-1 text-right">
                      <Label className="text-xs text-muted-foreground">Celkem</Label>
                      <p className="h-10 pt-2 font-medium tabular-nums">{line.toLocaleString("cs-CZ")} Kč</p>
                    </div>
                  </div>
                </div>
              );
            })}
            {errors.items?.message && <p className="text-sm text-destructive">{errors.items.message}</p>}
            <Button type="button" variant="outline" size="sm" onClick={() => append({ ...blankItem })}>
              <Plus className="mr-1 h-4 w-4" /> Přidat položku
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-1">
        <Card className="lg:sticky lg:top-[92px]">
          <CardHeader>
            <CardTitle className="text-base">Souhrn</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-muted px-4 py-3">
              <p className="text-sm text-muted-foreground">Celkem k úhradě</p>
              <p className="text-2xl font-bold tabular-nums">{total.toLocaleString("cs-CZ")} Kč</p>
              <p className="text-xs text-muted-foreground">Neplátce DPH</p>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="issuedAt">Vystaveno *</Label>
                <Input id="issuedAt" type="date" aria-invalid={!!errors.issuedAt} {...register("issuedAt")} />
                {errors.issuedAt && <p className="text-sm text-destructive">{errors.issuedAt.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="dueAt">Splatnost *</Label>
                <Input id="dueAt" type="date" aria-invalid={!!errors.dueAt} {...register("dueAt")} />
                {errors.dueAt && <p className="text-sm text-destructive">{errors.dueAt.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="note">Poznámka na faktuře</Label>
              <Textarea id="note" rows={3} {...register("note")} />
            </div>

            <p className="text-xs text-muted-foreground">
              Číslo faktury a variabilní symbol se přidělí při vystavení. Koncept číslo nemá.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              {isEdit ? (
                <Button type="button" disabled={submitting} onClick={handleSubmit((d) => submit(d, true))}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Uložit koncept
                </Button>
              ) : (
                <>
                  <Button type="button" disabled={submitting} onClick={handleSubmit((d) => submit(d, false))}>
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Vystavit
                  </Button>
                  <Button type="button" variant="outline" disabled={submitting} onClick={handleSubmit((d) => submit(d, true))}>
                    Uložit koncept
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="ghost"
                nativeButton={false}
                render={<Link href={isEdit ? `/my-invoices/${invoice!.id}` : "/my-invoices"} onClick={() => clearFormDraft(draftKey)} />}
              >
                Zrušit
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
