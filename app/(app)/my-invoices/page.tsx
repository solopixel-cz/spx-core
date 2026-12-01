import { loadSupplier, nextSeqFor, formatOwnNumber, ownInvoicingPage, toOwnInvoice } from "@/lib/own-invoicing";
import { MyInvoicesClient } from "@/components/my-invoices/my-invoices-client";

export default async function MojeFakturacePage() {
  const root = await ownInvoicingPage();
  const [rootSnap, invoicesSnap] = await Promise.all([
    root.get(),
    root.collection("invoices").orderBy("issuedAt", "desc").get(),
  ]);
  const supplier = await loadSupplier(root);

  const now = new Date();
  const year = now.getFullYear();
  const records = invoicesSnap.docs.map((d) => toOwnInvoice(d, now));
  const invoices = records.map((r) => ({
    id: r.id,
    number: r.number,
    customerName: r.customer.name,
    amount: r.amount,
    issuedAt: r.issuedAt?.toISOString() ?? null,
    dueAt: r.dueAt?.toISOString() ?? null,
    status: r.displayStatus,
  }));

  const open = records.filter((r) => r.status === "sent");
  const thisYear = (d: Date | null) => d?.getFullYear() === year;
  const stats = {
    year,
    openCount: open.length,
    openSum: open.reduce((s, r) => s + r.amount, 0),
    issuedYearSum: records
      .filter((r) => (r.status === "sent" || r.status === "paid") && thisYear(r.issuedAt))
      .reduce((s, r) => s + r.amount, 0),
    paidYearSum: records.filter((r) => r.status === "paid" && thisYear(r.paidAt)).reduce((s, r) => s + r.amount, 0),
  };

  return (
    <MyInvoicesClient
      invoices={invoices}
      stats={stats}
      supplierName={supplier?.name ?? null}
      nextNumber={formatOwnNumber(year, nextSeqFor(rootSnap.data()?.counter, year))}
    />
  );
}
