import { NextResponse } from "next/server";
import { errorStatus, loadSupplier, requireOwnInvoicing, toOwnInvoice } from "@/lib/own-invoicing";
import { ownFileName, ownInvoiceIsdoc } from "@/lib/own-invoice-docs";

/** ISDOC faktury pro účetní program (jen vystavená, zaplacená nebo stornovaná). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { root } = await requireOwnInvoicing();
    const { id } = await params;
    const snap = await root.collection("invoices").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Faktura nenalezena" }, { status: 404 });
    const invoice = toOwnInvoice(snap);
    const xml = ownInvoiceIsdoc(invoice, await loadSupplier(root));
    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${ownFileName(invoice, "isdoc")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message) });
  }
}
