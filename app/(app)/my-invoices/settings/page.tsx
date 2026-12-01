import { FormPage } from "@/components/form-page";
import { OwnSettingsFormView } from "@/components/my-invoices/own-settings-form";
import { loadSupplier, nextSeqFor, ownInvoicingPage } from "@/lib/own-invoicing";

export default async function MojeUdajePage() {
  const root = await ownInvoicingPage();
  const [snap, supplier] = await Promise.all([root.get(), loadSupplier(root)]);
  const year = new Date().getFullYear();

  return (
    <FormPage
      backHref="/my-invoices"
      breadcrumbs={[{ label: "Moje fakturace", href: "/my-invoices" }, { label: "Moje údaje" }]}
      title="Moje fakturační údaje"
      description="Dodavatel na fakturách z Mojí fakturace. Fakturační údaje SoloPixelu v Nastavení se nemění."
    >
      <OwnSettingsFormView
        year={year}
        defaults={{ ...(supplier ?? {}), nextSeq: nextSeqFor(snap.data()?.counter, year) }}
      />
    </FormPage>
  );
}
