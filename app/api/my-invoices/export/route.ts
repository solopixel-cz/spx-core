import { NextResponse } from "next/server";
import { errorStatus, loadSupplier, requireOwnInvoicing, toOwnInvoice } from "@/lib/own-invoicing";
import { ownFileName, ownInvoiceIsdoc, renderOwnInvoicePdf } from "@/lib/own-invoice-docs";
import { createZip } from "@/lib/zip";

export const maxDuration = 60;

const STATUS: Record<string, string> = {
  sent: "Vystaveno",
  overdue: "Po splatnosti",
  paid: "Zaplaceno",
  cancelled: "Stornováno",
};

function csvCell(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const czDate = (d: Date | null) => (d ? d.toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague" }) : "");

/**
 * Export pro účetní za období (podle data vystavení) jako ZIP:
 * ISDOC a PDF každé vystavené a zaplacené faktury + `prehled.csv` (i se storny).
 * Koncepty se neexportují. Storno je jen v přehledu, do účetnictví nejde.
 *
 * GET /api/my-invoices/export?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export async function GET(request: Request) {
  try {
    const { root } = await requireOwnInvoicing();
    const { searchParams } = new URL(request.url);
    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");
    const from = fromStr ? new Date(`${fromStr}T00:00:00`) : null;
    const to = toStr ? new Date(`${toStr}T23:59:59.999`) : null;
    if ((from && isNaN(from.getTime())) || (to && isNaN(to.getTime()))) {
      return NextResponse.json({ error: "Neplatné datum" }, { status: 400 });
    }

    let query: FirebaseFirestore.Query = root.collection("invoices").orderBy("issuedAt", "asc");
    if (from) query = query.where("issuedAt", ">=", from);
    if (to) query = query.where("issuedAt", "<=", to);
    const invoices = (await query.get()).docs.map((d) => toOwnInvoice(d)).filter((i) => i.status !== "draft");
    invoices.sort((a, b) => (a.number ?? "").localeCompare(b.number ?? ""));

    const supplier = await loadSupplier(root);
    const files: { name: string; data: Uint8Array | string }[] = [];

    const header = ["Číslo", "Vystaveno", "Splatnost", "Zaplaceno", "Odběratel", "IČO odběratele", "Částka (Kč)", "VS", "Stav"];
    const rows = invoices.map((i) =>
      [
        i.number,
        czDate(i.issuedAt),
        czDate(i.dueAt),
        czDate(i.paidAt),
        i.customer.name,
        i.customer.ico ?? "",
        i.amount,
        i.variableSymbol ?? "",
        STATUS[i.displayStatus] ?? i.displayStatus,
      ]
        .map(csvCell)
        .join(";")
    );
    // BOM + středník kvůli českému Excelu.
    files.push({ name: "prehled.csv", data: "﻿" + [header.join(";"), ...rows].join("\r\n") + "\r\n" });

    for (const inv of invoices) {
      if (inv.status === "cancelled") continue;
      files.push({ name: `isdoc/${ownFileName(inv, "isdoc")}`, data: ownInvoiceIsdoc(inv, supplier) });
      files.push({ name: `pdf/${ownFileName(inv, "pdf")}`, data: await renderOwnInvoicePdf(inv, supplier) });
    }

    const zip = createZip(files);
    const period = [fromStr, toStr].filter(Boolean).join("_") || "vse";
    return new NextResponse(zip as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="faktury-${period}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message, 500) });
  }
}
