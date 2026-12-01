import { notFound, redirect } from "next/navigation";
import { FormPage } from "@/components/form-page";
import { OwnInvoiceForm } from "@/components/my-invoices/own-invoice-form";
import { loadCustomers, loadSupplier, ownInvoicingPage, toOwnInvoice } from "@/lib/own-invoicing";

export default async function UpravitMojeFakturuPage({ params }: { params: Promise<{ id: string }> }) {
  const root = await ownInvoicingPage();
  const { id } = await params;
  const snap = await root.collection("invoices").doc(id).get();
  if (!snap.exists) notFound();
  const inv = toOwnInvoice(snap);
  // Vystavená faktura se už nemění (storno a nová).
  if (inv.status !== "draft") redirect(`/my-invoices/${id}`);
  const [customers, supplier] = await Promise.all([loadCustomers(root), loadSupplier(root)]);

  return (
    <FormPage
      backHref={`/my-invoices/${id}`}
      breadcrumbs={[
        { label: "Moje fakturace", href: "/my-invoices" },
        { label: "Koncept", href: `/my-invoices/${id}` },
        { label: "Upravit" },
      ]}
      title="Upravit koncept"
      full
    >
      <OwnInvoiceForm
        customers={customers}
        dueDays={supplier?.dueDays ?? 14}
        invoice={{
          id,
          customer: inv.customer,
          items: inv.items,
          issuedAt: inv.issuedAt?.toISOString() ?? null,
          dueAt: inv.dueAt?.toISOString() ?? null,
          note: inv.note,
        }}
      />
    </FormPage>
  );
}
