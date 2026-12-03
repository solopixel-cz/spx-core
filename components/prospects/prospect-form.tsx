"use client";

import { useState } from "react";
import { useFormRouter } from "@/components/form-modal";
import { FieldError } from "@/components/ui/field-error";
import { toast } from "sonner";
import { FormActions } from "@/components/form-actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategorySelect } from "./category-select";

/** Existující kontakt pro režim editace (podmnožina ProspectRow). */
export interface ProspectEditValues {
  id: string;
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  category?: string | null;
  portalUrl?: string | null;
  demoUrl?: string | null;
}

/** Hodnoty odeslané na server. */
interface ProspectSavedValues {
  name: string;
  company: string;
  email: string;
  phone: string;
  city: string;
  category: string;
  portalUrl: string;
  demoUrl: string;
}

/**
 * Formulář kontaktu z Oslovení na routách `/prospects/new` a `/prospects/[id]/edit`.
 */
/** Co je na e-mailu špatně (prázdný je v pořádku, není povinný). */
function emailProblem(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (!v.includes("@")) return "Chybí zavináč, např. jana@firma.cz";
  const domain = v.split("@")[1] ?? "";
  if (!domain.includes(".")) return "Doplň doménu, např. .cz";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Zkontroluj e-mail, např. jana@firma.cz";
  return null;
}

export function ProspectForm({
  prospect,
  backHref,
}: {
  backHref: string;
  /** Když je předán, formulář edituje existující kontakt (PATCH), jinak vytváří nový (POST). */
  prospect?: ProspectEditValues;
}) {
  const router = useFormRouter();
  const isEdit = !!prospect;
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(prospect?.name ?? "");
  const [company, setCompany] = useState(prospect?.company ?? "");
  const [email, setEmail] = useState(prospect?.email ?? "");
  const [phone, setPhone] = useState(prospect?.phone ?? "");
  const [city, setCity] = useState(prospect?.city ?? "");
  const [category, setCategory] = useState(prospect?.category ?? "");
  const [portalUrl, setPortalUrl] = useState(prospect?.portalUrl ?? "");
  const [demoUrl, setDemoUrl] = useState(prospect?.demoUrl ?? "");
  // Prázdné povinné jméno je chyba až po odeslání nebo po prvním psaní (okno samo zaměří
  // první pole, chyba hned po přesunu fokusu by strašila). Špatný e-mail se ukáže po opuštění pole.
  const [touched, setTouched] = useState({ name: false, email: false });
  const nameError = touched.name && !name.trim() ? "Vyplň jméno" : null;
  const emailError = touched.email ? emailProblem(email) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ name: true, email: true });
    if (!name.trim() || emailProblem(email)) return;
    setSaving(true);

    try {
      const saved: ProspectSavedValues = {
        name: name.trim(),
        company: company.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        category: category.trim(),
        portalUrl: portalUrl.trim(),
        demoUrl: demoUrl.trim(),
      };

      // Edit posílá i prázdné hodnoty (umožní pole vyprázdnit); create prázdné vynechá.
      const body = isEdit
        ? saved
        : {
            name: saved.name,
            company: saved.company || undefined,
            email: saved.email || undefined,
            phone: saved.phone || undefined,
            city: saved.city || undefined,
            category: saved.category || undefined,
            portalUrl: saved.portalUrl || undefined,
            demoUrl: saved.demoUrl || undefined,
          };

      const res = await fetch(
        isEdit ? `/api/prospects/${prospect!.id}` : "/api/prospects",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!isEdit && res.status === 409) {
        const data = await res.json();
        toast.error(data.error || "Kontakt již existuje");
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error);
      }

      const created = isEdit ? null : ((await res.json().catch(() => ({}))) as { id?: string });
      toast.success(isEdit ? "Kontakt uložen" : "Kontakt vytvořen");
      router.push(created?.id ? `/prospects/${created.id}` : backHref);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : isEdit
            ? "Nepodařilo se uložit kontakt"
            : "Nepodařilo se vytvořit kontakt"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="prospect-name">Jméno *</Label>
        <Input
          id="prospect-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setTouched((t) => (t.name ? t : { ...t, name: true }));
          }}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "prospect-name-error" : undefined}
          required
        />
        <FieldError id="prospect-name-error">{nameError}</FieldError>
      </div>
      <div className="space-y-2">
        <Label htmlFor="prospect-company">Firma</Label>
        <Input
          id="prospect-company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="prospect-email">E-mail</Label>
          <Input
            id="prospect-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            aria-invalid={!!emailError}
            aria-describedby={emailError ? "prospect-email-error" : undefined}
          />
          <FieldError id="prospect-email-error">{emailError}</FieldError>
        </div>
        <div className="space-y-2">
          <Label htmlFor="prospect-phone">Telefon</Label>
          <Input
            id="prospect-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="prospect-city">Město</Label>
          <Input
            id="prospect-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Kategorie</Label>
          <CategorySelect value={category} onChange={setCategory} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="prospect-url">URL profilu</Label>
        <Input
          id="prospect-url"
          value={portalUrl}
          onChange={(e) => setPortalUrl(e.target.value)}
          placeholder="https://..."
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="prospect-demo">Demo vizitka URL</Label>
        <Input
          id="prospect-demo"
          value={demoUrl}
          onChange={(e) => setDemoUrl(e.target.value)}
          placeholder="https://demo.solopixel.cz/..."
        />
      </div>
      <FormActions
        cancelHref={backHref}
        submitting={saving}
        submitLabel={isEdit ? "Uložit" : "Vytvořit"}
      />
    </form>
  );
}
