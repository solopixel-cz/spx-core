import { FormPage } from "@/components/form-page";
import { OwnExport } from "@/components/my-invoices/own-export";
import { ownInvoicingPage } from "@/lib/own-invoicing";

export default async function MojeFakturaceExportPage() {
  await ownInvoicingPage();
  return (
    <FormPage
      backHref="/my-invoices"
      breadcrumbs={[{ label: "Moje fakturace", href: "/my-invoices" }, { label: "Export" }]}
      title="Export pro účetní"
      description="Faktury vystavené v období jako ZIP. Koncepty se neexportují."
    >
      <OwnExport />
    </FormPage>
  );
}
