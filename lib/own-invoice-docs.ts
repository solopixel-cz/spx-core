import { renderInvoicePdf } from "@/lib/pdf/invoice-pdf";
import { buildIsdoc } from "@/lib/isdoc";
import { DEFAULT_VAT_NOTE } from "@/lib/schemas/company";
import type { OwnSupplier } from "@/lib/schemas/own-invoice";
import type { OwnInvoiceRecord } from "@/lib/own-invoicing";

/**
 * PDF a ISDOC faktury z Mojí fakturace. Vystavená faktura nese otisk dodavatele
 * z okamžiku vystavení, koncept bere aktuální údaje z nastavení.
 */

function supplierOf(inv: OwnInvoiceRecord, current: OwnSupplier | null): OwnSupplier {
  const supplier = inv.supplier ?? current;
  if (!supplier) throw new Error("Nejdřív vyplňte své fakturační údaje v Nastavení");
  return supplier;
}

export async function renderOwnInvoicePdf(inv: OwnInvoiceRecord, current: OwnSupplier | null): Promise<Buffer> {
  const s = supplierOf(inv, current);
  const number = inv.number ?? "koncept";
  return renderInvoicePdf({
    showLogo: false,
    invoice: {
      number,
      amount: inv.amount,
      items: inv.items,
      variableSymbol: inv.variableSymbol ?? (inv.number ? inv.number.replace(/\D/g, "") : null),
      note: inv.note,
      issuedAt: inv.issuedAt,
      dueAt: inv.dueAt,
    },
    company: {
      name: s.name,
      address: `${s.street}\n${s.zip} ${s.city}`,
      ico: s.ico,
      bankAccount: s.bankAccount,
      email: s.email,
      phone: s.phone,
      vatNote: s.vatNote || DEFAULT_VAT_NOTE,
      invoiceFooter: s.invoiceFooter,
    },
    client: {
      name: inv.customer.name,
      ico: inv.customer.ico ?? null,
      dic: inv.customer.dic ?? null,
      billingStreet: inv.customer.street ?? null,
      billingZip: inv.customer.zip ?? null,
      billingCity: inv.customer.city ?? null,
    },
  });
}

export function ownInvoiceIsdoc(inv: OwnInvoiceRecord, current: OwnSupplier | null): string {
  if (!inv.number || !inv.issuedAt || !inv.dueAt) {
    throw new Error("ISDOC jde stáhnout až u vystavené faktury");
  }
  return buildIsdoc({
    number: inv.number,
    uuid: inv.uuid,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    variableSymbol: inv.variableSymbol ?? inv.number.replace(/\D/g, ""),
    note: inv.note,
    items: inv.items,
    amount: inv.amount,
    supplier: supplierOf(inv, current),
    customer: inv.customer,
  });
}

/** Název souboru bez znaků, které nemají v cestě co dělat. */
export function ownFileName(inv: OwnInvoiceRecord, ext: "pdf" | "isdoc"): string {
  return `faktura-${(inv.number ?? "koncept").replace(/[^0-9A-Za-z-]/g, "")}.${ext}`;
}
