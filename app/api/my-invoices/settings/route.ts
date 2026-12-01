import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { ownSettingsFormSchema } from "@/lib/schemas/own-invoice";
import { errorStatus, requireOwnInvoicing } from "@/lib/own-invoicing";

/**
 * Uloží moje fakturační údaje. `nextSeq` nastaví pořadí příští faktury
 * v aktuálním roce (třeba když už letos nějaké faktury vystavené jsou jinde).
 */
export async function PUT(request: Request) {
  try {
    const { root } = await requireOwnInvoicing();
    const { nextSeq, ...supplier } = ownSettingsFormSchema.parse(await request.json());
    const year = new Date().getFullYear();
    // Čísla se nesmí opakovat: příští musí být za nejvyšším už vystaveným.
    const issued = await root
      .collection("invoices")
      .where("number", ">=", `${year}-`)
      .where("number", "<", `${year + 1}-`)
      .get();
    const used = Math.max(0, ...issued.docs.map((d) => Number(String(d.data().number).split("-")[1]) || 0));
    if (nextSeq <= used) {
      return NextResponse.json(
        { error: `Letos už je vystavená faktura č. ${year}-${String(used).padStart(4, "0")}, příští musí mít vyšší číslo` },
        { status: 400 }
      );
    }
    await root.set(
      {
        supplier,
        counter: { year, seq: nextSeq - 1 },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message) });
  }
}
