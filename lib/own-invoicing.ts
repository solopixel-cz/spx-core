import { notFound } from "next/navigation";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { requireRole, type SessionUser } from "@/lib/auth";
import { invoiceItemsTotal, type InvoiceItem } from "@/lib/schemas/invoice";
import {
  ownSupplierSchema,
  type OwnCustomer,
  type OwnInvoiceStatus,
  type OwnSupplier,
} from "@/lib/schemas/own-invoice";

/**
 * Moje fakturace (`/my-invoices`): faktury pod vlastním IČO uživatele.
 *
 * Firestore (jen Admin SDK, rules nic nepovolují):
 *   ownInvoicing/{uid}                 údaje dodavatele + čítač { counter: { year, seq } }
 *   ownInvoicing/{uid}/invoices/{id}   faktury
 *   ownInvoicing/{uid}/customers/{id}  adresář odběratelů (ukládá se při vystavení)
 *
 * Přístup: tým (admin/member) a zároveň `users/{uid}.ownInvoicing === true`.
 */

export async function hasOwnInvoicing(uid: string): Promise<boolean> {
  const snap = await getAdminFirestore().collection("users").doc(uid).get();
  return snap.data()?.ownInvoicing === true;
}

/** Ověří přístup a vrátí uživatele a jeho kořenový dokument. */
export async function requireOwnInvoicing(): Promise<{
  user: SessionUser;
  root: FirebaseFirestore.DocumentReference;
}> {
  const user = await requireRole("admin", "member");
  if (!(await hasOwnInvoicing(user.uid))) {
    throw new Error("Forbidden: Moje fakturace není pro tento účet zapnutá");
  }
  return { user, root: getAdminFirestore().collection("ownInvoicing").doc(user.uid) };
}

/** HTTP stav podle chyby z `requireOwnInvoicing` / `requireRole`. */
export function errorStatus(message: string, fallback = 400): number {
  if (message.includes("Unauthorized")) return 401;
  if (message.includes("Forbidden")) return 403;
  return fallback;
}

/** Údaje dodavatele, nebo null, dokud nejsou vyplněné. */
export async function loadSupplier(root: FirebaseFirestore.DocumentReference): Promise<OwnSupplier | null> {
  const snap = await root.get();
  const parsed = ownSupplierSchema.safeParse(snap.data()?.supplier);
  return parsed.success ? parsed.data : null;
}

/** Číslo faktury `RRRR-NNNN` (od 0001 každý rok), přidělí se až při vystavení. */
export function formatOwnNumber(year: number, seq: number): string {
  return `${year}-${String(seq).padStart(4, "0")}`;
}

/**
 * Další číslo z čítače `ownInvoicing/{uid}.counter` v transakci. Čísla obsazená
 * ruční úpravou (akce `renumber`) přeskočí, takže se nikdy nezopakují.
 */
export async function nextOwnInvoiceNumber(
  tx: FirebaseFirestore.Transaction,
  root: FirebaseFirestore.DocumentReference,
  year: number
): Promise<string> {
  const snap = await tx.get(root);
  const counter = snap.data()?.counter as { year?: number; seq?: number } | undefined;
  let seq = counter?.year === year ? (counter.seq ?? 0) + 1 : 1;
  const taken = await tx.get(
    root.collection("invoices").where("number", ">=", `${year}-`).where("number", "<", `${year + 1}-`)
  );
  const used = new Set(taken.docs.map((d) => d.data().number as string));
  while (used.has(formatOwnNumber(year, seq))) seq++;
  tx.set(root, { counter: { year, seq } }, { merge: true });
  return formatOwnNumber(year, seq);
}

/** Pořadí příští faktury v daném roce (pro nastavení a náhled čísla). */
export function nextSeqFor(counter: { year?: number; seq?: number } | undefined, year: number): number {
  return counter?.year === year ? (counter.seq ?? 0) + 1 : 1;
}

export interface OwnInvoiceRecord {
  id: string;
  number: string | null;
  uuid: string;
  status: OwnInvoiceStatus;
  /** Zobrazovaný stav: k tomu „overdue“ u vystavené po splatnosti. */
  displayStatus: string;
  customer: OwnCustomer;
  supplier: OwnSupplier | null;
  items: InvoiceItem[];
  amount: number;
  variableSymbol: string | null;
  note: string | null;
  issuedAt: Date | null;
  dueAt: Date | null;
  paidAt: Date | null;
}

/** Načte dokument faktury do jednotného tvaru (data i dopočtený stav). */
export function toOwnInvoice(doc: FirebaseFirestore.DocumentSnapshot, now = new Date()): OwnInvoiceRecord {
  const d = doc.data()!;
  const items = (d.items as InvoiceItem[] | undefined) ?? [];
  const dueAt: Date | null = d.dueAt?.toDate?.() ?? null;
  const status = d.status as OwnInvoiceStatus;
  return {
    id: doc.id,
    number: (d.number as string | null) ?? null,
    uuid: d.uuid as string,
    status,
    displayStatus: status === "sent" && dueAt && dueAt < startOfToday(now) ? "overdue" : status,
    customer: d.customer as OwnCustomer,
    supplier: (d.supplier as OwnSupplier | undefined) ?? null,
    items,
    amount: (d.amount as number | undefined) ?? invoiceItemsTotal(items),
    variableSymbol: (d.variableSymbol as string | null) ?? null,
    note: (d.note as string | null) ?? null,
    issuedAt: d.issuedAt?.toDate?.() ?? null,
    dueAt,
    paidAt: d.paidAt?.toDate?.() ?? null,
  };
}

function startOfToday(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Datum z formuláře (`YYYY-MM-DD`) jako poledne, aby se v žádném pásmu neposunulo o den. */
export function dateFromInput(value: string): Date {
  const d = new Date(`${value}T12:00:00`);
  if (isNaN(d.getTime())) throw new Error("Neplatné datum");
  return d;
}

/** Klíč odběratele v adresáři: IČO, jinak jméno bez diakritiky a mezer. */
export function customerKey(c: OwnCustomer): string {
  if (c.ico?.trim()) return `ico-${c.ico.trim()}`;
  const slug = c.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `name-${slug || "odberatel"}`;
}

/** Odběratel bez prázdných polí (do Firestore i do otisku na faktuře). */
export function cleanCustomer(c: OwnCustomer): OwnCustomer {
  return Object.fromEntries(
    Object.entries(c).filter(([, v]) => typeof v === "string" && v.trim() !== "")
  ) as OwnCustomer;
}

/** Faktura pro klientské komponenty (data jako ISO řetězce). */
export type OwnInvoiceJson = Omit<OwnInvoiceRecord, "issuedAt" | "dueAt" | "paidAt"> & {
  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
};

export function ownInvoiceJson(r: OwnInvoiceRecord): OwnInvoiceJson {
  return {
    ...r,
    issuedAt: r.issuedAt?.toISOString() ?? null,
    dueAt: r.dueAt?.toISOString() ?? null,
    paidAt: r.paidAt?.toISOString() ?? null,
  };
}

/** Stránky Mojí fakturace: bez přístupu 404 (sekce pro ostatní neexistuje). */
export async function ownInvoicingPage(): Promise<FirebaseFirestore.DocumentReference> {
  try {
    return (await requireOwnInvoicing()).root;
  } catch {
    notFound();
  }
}

/** Adresář odběratelů, naposledy použití nahoře. */
export async function loadCustomers(root: FirebaseFirestore.DocumentReference): Promise<OwnCustomer[]> {
  const snap = await root.collection("customers").orderBy("lastUsedAt", "desc").limit(200).get();
  return snap.docs.map((d) => {
    const c = { ...d.data() };
    delete c.lastUsedAt;
    return cleanCustomer(c as OwnCustomer);
  });
}
