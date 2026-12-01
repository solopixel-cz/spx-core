import { redirect } from "next/navigation";
import { FormPage } from "@/components/form-page";
import { OwnInvoiceForm } from "@/components/my-invoices/own-invoice-form";
import { loadCustomers, loadSupplier, ownInvoicingPage } from "@/lib/own-invoicing";

export default async function NovaMojeFakturaPage() {
  const root = await ownInvoicingPage();
  const supplier = await loadSupplier(root);
  if (!supplier) redirect("/my-invoices/settings");
  const customers = await loadCustomers(root);

  return (
    <FormPage
      backHref="/my-invoices"
      breadcrumbs={[{ label: "Moje fakturace", href: "/my-invoices" }, { label: "Nová faktura" }]}
      title="Nová faktura"
      full
    >
      <OwnInvoiceForm customers={customers} dueDays={supplier.dueDays} />
    </FormPage>
  );
}
