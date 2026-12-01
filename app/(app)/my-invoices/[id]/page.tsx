import { notFound } from "next/navigation";
import { OwnInvoiceDetail } from "@/components/my-invoices/own-invoice-detail";
import { ownInvoiceJson, ownInvoicingPage, toOwnInvoice } from "@/lib/own-invoicing";

export default async function MojeFakturaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const root = await ownInvoicingPage();
  const { id } = await params;
  const snap = await root.collection("invoices").doc(id).get();
  if (!snap.exists) notFound();
  return <OwnInvoiceDetail invoice={ownInvoiceJson(toOwnInvoice(snap))} />;
}
