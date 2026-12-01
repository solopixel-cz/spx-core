import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { expandPeriodPlaceholders, invoiceItemsTotal } from "@/lib/schemas/invoice";
import { ownInvoiceFormSchema } from "@/lib/schemas/own-invoice";
import {
  cleanCustomer,
  customerKey,
  dateFromInput,
  errorStatus,
  loadSupplier,
  nextOwnInvoiceNumber,
  requireOwnInvoicing,
} from "@/lib/own-invoicing";

/**
 * Nová faktura v Mojí fakturaci. Koncept nemá číslo, číslo z vlastní řady
 * (`RRRR-NNNN`) dostane až při vystavení, takže v řadě nevznikají mezery.
 * Do aktivity se nic neloguje: je sdílená s týmem a tahle fakturace je osobní.
 */
export async function POST(request: Request) {
  try {
    const { root } = await requireOwnInvoicing();
    const data = ownInvoiceFormSchema.parse(await request.json());
    const supplier = await loadSupplier(root);
    if (!supplier) {
      return NextResponse.json({ error: "Nejdřív vyplňte své fakturační údaje v Nastavení" }, { status: 400 });
    }

    const issuedAt = dateFromInput(data.issuedAt);
    const dueAt = dateFromInput(data.dueAt);
    if (dueAt < issuedAt) throw new Error("Splatnost nemůže být před datem vystavení");
    const items = data.items.map((it) => ({
      ...it,
      description: expandPeriodPlaceholders(it.description, issuedAt),
    }));
    const customer = cleanCustomer(data.customer);
    const asDraft = Boolean(data.asDraft);

    const db = getAdminFirestore();
    const ref = root.collection("invoices").doc();
    const base = {
      uuid: randomUUID(),
      customer,
      items,
      amount: invoiceItemsTotal(items),
      note: data.note?.trim() || null,
      issuedAt,
      dueAt,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const number = await db.runTransaction(async (tx) => {
      if (asDraft) {
        tx.set(ref, { ...base, status: "draft", number: null, variableSymbol: null, supplier: null });
        return null;
      }
      const n = await nextOwnInvoiceNumber(tx, root, issuedAt.getFullYear());
      tx.set(ref, { ...base, status: "sent", number: n, variableSymbol: n.replace(/\D/g, ""), supplier });
      return n;
    });

    // Adresář odběratelů pro příští faktury.
    await root
      .collection("customers")
      .doc(customerKey(customer))
      .set({ ...customer, lastUsedAt: FieldValue.serverTimestamp() });

    return NextResponse.json({ id: ref.id, number });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message) });
  }
}
