import { requireRole } from "@/lib/auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CompanyForm } from "@/components/settings/company-form";
import type { CompanyData } from "@/lib/schemas/company";

export default async function FakturacniUdajePage() {
  await requireRole("admin");

  const db = getAdminFirestore();
  const doc = await db.collection("settings").doc("company").get();
  const initial = (doc.exists ? doc.data() : {}) as Partial<CompanyData>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Breadcrumbs
        backHref="/settings"
        items={[{ label: "Nastavení", href: "/settings" }, { label: "Fakturační údaje" }]}
      />
      <div className="flex items-start gap-2">
        <div>
          <h1 className="font-heading text-[28px] leading-[1.05] font-extrabold tracking-[-1px] md:text-[32px]">Fakturační údaje</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Údaje dodavatele na fakturách — hlavička dokladu, platební údaje a QR
            platba. CRM je od teď jediná evidence faktur (bez Fakturoidu).
          </p>
        </div>
      </div>

      <CompanyForm initial={initial} />
    </div>
  );
}
