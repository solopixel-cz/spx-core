import { NextResponse } from "next/server";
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
 * Akce nad fakturou z Mojí fakturace:
 *   update     úprava konceptu
 *   issue      koncept → vystaveno (číslo z řady, otisk dodavatele)
 *   renumber   ruční změna čísla vystavené faktury (VS z číslic, musí být unikátní)
 *   paid       vystaveno → zaplaceno (datum úhrady dnes)
 *   unpaid     zaplaceno → vystaveno (omylem označená)
 *   cancelled  vystaveno → storno (doklad i číslo zůstávají)
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { root } = await requireOwnInvoicing();
    const { id } = await params;
    const body = (await request.json()) as { action?: string } & Record<string, unknown>;
    const ref = root.collection("invoices").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ error: "Faktura nenalezena" }, { status: 404 });
    const status = snap.data()!.status as string;
    const stamp = { updatedAt: FieldValue.serverTimestamp() };

    switch (body.action) {
      case "update": {
        if (status !== "draft") throw new Error("Upravit jde jen koncept");
        const data = ownInvoiceFormSchema.parse(body);
        const issuedAt = dateFromInput(data.issuedAt);
        const dueAt = dateFromInput(data.dueAt);
        if (dueAt < issuedAt) throw new Error("Splatnost nemůže být před datem vystavení");
        const items = data.items.map((it) => ({
          ...it,
          description: expandPeriodPlaceholders(it.description, issuedAt),
        }));
        const customer = cleanCustomer(data.customer);
        await ref.update({
          customer,
          items,
          amount: invoiceItemsTotal(items),
          note: data.note?.trim() || null,
          issuedAt,
          dueAt,
          ...stamp,
        });
        await root
          .collection("customers")
          .doc(customerKey(customer))
          .set({ ...customer, lastUsedAt: FieldValue.serverTimestamp() });
        return NextResponse.json({ status: "ok" });
      }
      case "issue": {
        const supplier = await loadSupplier(root);
        if (!supplier) throw new Error("Nejdřív vyplňte své fakturační údaje v Nastavení");
        const number = await getAdminFirestore().runTransaction(async (tx) => {
          const current = await tx.get(ref);
          if (current.data()?.status !== "draft") throw new Error("Vystavit jde jen koncept");
          const issuedAt: Date = current.data()!.issuedAt.toDate();
          const n = await nextOwnInvoiceNumber(tx, root, issuedAt.getFullYear());
          tx.update(ref, { status: "sent", number: n, variableSymbol: n.replace(/\D/g, ""), supplier, ...stamp });
          return n;
        });
        return NextResponse.json({ status: "ok", number });
      }
      case "renumber": {
        const number = String(body.number ?? "").trim();
        if (!/^[0-9A-Za-z][0-9A-Za-z/-]{0,29}$/.test(number)) {
          throw new Error("Číslo faktury: písmena, číslice, pomlčka nebo lomítko, nejvýš 30 znaků");
        }
        const variableSymbol = number.replace(/\D/g, "");
        if (!variableSymbol || variableSymbol.length > 10) {
          throw new Error("Z čísla musí jít udělat variabilní symbol: 1 až 10 číslic");
        }
        await getAdminFirestore().runTransaction(async (tx) => {
          const [current, rootSnap, same] = await Promise.all([
            tx.get(ref),
            tx.get(root),
            tx.get(root.collection("invoices").where("number", "==", number)),
          ]);
          if (current.data()?.status === "draft") throw new Error("Koncept dostane číslo až při vystavení");
          if (same.docs.some((d) => d.id !== id)) throw new Error(`Faktura č. ${number} už existuje`);
          tx.update(ref, { number, variableSymbol, ...stamp });
          // Ruční číslo z letošní řady za čítačem: další faktura naváže až za ním.
          const m = number.match(/^(\d{4})-(\d{1,6})$/);
          const counter = rootSnap.data()?.counter as { year?: number; seq?: number } | undefined;
          if (m && counter?.year === Number(m[1]) && Number(m[2]) > (counter.seq ?? 0)) {
            tx.set(root, { counter: { year: counter.year, seq: Number(m[2]) } }, { merge: true });
          }
        });
        return NextResponse.json({ status: "ok", number });
      }
      case "paid":
        if (status !== "sent") throw new Error("Zaplacená může být jen vystavená faktura");
        await ref.update({ status: "paid", paidAt: new Date(), ...stamp });
        return NextResponse.json({ status: "ok" });
      case "unpaid":
        if (status !== "paid") throw new Error("Faktura není zaplacená");
        await ref.update({ status: "sent", paidAt: FieldValue.delete(), ...stamp });
        return NextResponse.json({ status: "ok" });
      case "cancelled":
        if (status !== "sent") throw new Error("Stornovat jde jen vystavenou nezaplacenou fakturu");
        await ref.update({ status: "cancelled", cancelledAt: new Date(), ...stamp });
        return NextResponse.json({ status: "ok" });
      default:
        return NextResponse.json({ error: "Neznámá akce" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message) });
  }
}

/** Smazat jde jen koncept (nemá číslo, v řadě nevznikne mezera). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { root } = await requireOwnInvoicing();
    const { id } = await params;
    const ref = root.collection("invoices").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ error: "Faktura nenalezena" }, { status: 404 });
    if (snap.data()!.status !== "draft") {
      return NextResponse.json({ error: "Smazat jde jen koncept, vystavenou fakturu stornujte" }, { status: 400 });
    }
    await ref.delete();
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message) });
  }
}
