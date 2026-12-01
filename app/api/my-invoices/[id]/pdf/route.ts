import { NextResponse } from "next/server";
import { errorStatus, loadSupplier, requireOwnInvoicing, toOwnInvoice } from "@/lib/own-invoicing";
import { ownFileName, renderOwnInvoicePdf } from "@/lib/own-invoice-docs";

export const maxDuration = 30;

/** PDF faktury z Mojí fakturace (inline; `?download=1` jako příloha). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { root } = await requireOwnInvoicing();
    const { id } = await params;
    const snap = await root.collection("invoices").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Faktura nenalezena" }, { status: 404 });
    const invoice = toOwnInvoice(snap);
    const pdf = await renderOwnInvoicePdf(invoice, await loadSupplier(root));
    const disposition = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
    return new NextResponse(pdf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${ownFileName(invoice, "pdf")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message, 500) });
  }
}
