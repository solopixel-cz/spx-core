"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accountToIban } from "@/lib/spayd";
import {
  DEFAULT_OWN_FOOTER,
  ownSettingsFormSchema,
  type OwnSettingsForm,
} from "@/lib/schemas/own-invoice";

/** Moje fakturační údaje (dodavatel na faktuře) a číslování. */
export function OwnSettingsFormView({
  defaults,
  year,
}: {
  defaults: Partial<OwnSettingsForm>;
  year: number;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [aresBusy, setAresBusy] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<OwnSettingsForm>({
    // Chyba se ukáže hned po opuštění pole, ne až po odeslání.
    mode: "onTouched",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(ownSettingsFormSchema) as any,
    defaultValues: {
      name: "",
      street: "",
      zip: "",
      city: "",
      ico: "",
      bankAccount: "",
      email: "",
      phone: "",
      vatNote: "Nejsem plátce DPH.",
      invoiceFooter: DEFAULT_OWN_FOOTER,
      dueDays: 14,
      nextSeq: 1,
      ...defaults,
    },
  });

  const iban = accountToIban(watch("bankAccount") ?? "");
  const nextSeq = Number(watch("nextSeq")) || 1;

  async function loadAres() {
    const ico = (getValues("ico") ?? "").replace(/\s/g, "");
    if (!/^\d{8}$/.test(ico)) {
      toast.error("Zadejte IČO (8 číslic)");
      return;
    }
    setAresBusy(true);
    try {
      const res = await fetch(`/api/my-invoices/ares?ico=${ico}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      (["name", "street", "zip", "city"] as const).forEach((k) => setValue(k, body[k] ?? "", { shouldDirty: true, shouldValidate: true }));
      toast.success("Údaje doplněné z ARES");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "ARES se nepodařilo načíst");
    } finally {
      setAresBusy(false);
    }
  }

  async function onSubmit(data: OwnSettingsForm) {
    setSaving(true);
    try {
      const res = await fetch("/api/my-invoices/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error);
      toast.success("Údaje uložené");
      router.push("/my-invoices");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Uložení se nezdařilo");
      setSaving(false);
    }
  }

  const field = (id: keyof OwnSettingsForm, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`s-${id}`}>{label}</Label>
      <Input id={`s-${id}`} {...props} {...register(id)} />
      {errors[id] && <p className="text-sm text-destructive">{errors[id]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-semibold">Dodavatel</h2>
        <div className="space-y-2">
          <Label htmlFor="s-ico">IČO *</Label>
          <div className="flex max-w-md gap-2">
            <Input id="s-ico" inputMode="numeric" aria-invalid={!!errors.ico} {...register("ico")} />
            <Button type="button" variant="outline" onClick={loadAres} disabled={aresBusy}>
              {aresBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Search className="mr-1 h-4 w-4" />}
              Načíst z ARES
            </Button>
          </div>
          {errors.ico && <p className="text-sm text-destructive">{errors.ico.message}</p>}
        </div>
        {field("name", "Jméno nebo název *")}
        {field("street", "Ulice a číslo *")}
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          {field("zip", "PSČ *")}
          {field("city", "Obec *")}
        </div>
        {field("vatNote", "Poznámka k DPH")}
        {field("invoiceFooter", "Patička faktury (zápis v rejstříku)")}
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold">Platba a kontakt</h2>
        <div className="space-y-2">
          {field("bankAccount", "Číslo účtu *", { placeholder: "123456789/0100" })}
          {iban && <p className="text-xs text-muted-foreground">IBAN pro QR platbu: {iban}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("email", "E-mail", { type: "email" })}
          {field("phone", "Telefon", { type: "tel" })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold">Číslování a splatnost</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            {field("nextSeq", `Pořadí příští faktury v roce ${year}`, { type: "number", min: 1, step: 1 })}
            <p className="text-xs text-muted-foreground">
              Příští faktura bude <span className="font-semibold tabular-nums">{year}-{String(nextSeq).padStart(4, "0")}</span>. Změňte, pokud už
              letos máte faktury vystavené jinde.
            </p>
          </div>
          {field("dueDays", "Splatnost (dní)", { type: "number", min: 0, step: 1 })}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Uložit
        </Button>
        <Button type="button" variant="ghost" nativeButton={false} render={<Link href="/my-invoices" />}>
          Zrušit
        </Button>
      </div>
    </form>
  );
}
