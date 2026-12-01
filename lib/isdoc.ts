import { invoiceLineTotal, type InvoiceItem } from "@/lib/schemas/invoice";
import type { OwnCustomer, OwnSupplier } from "@/lib/schemas/own-invoice";
import { accountToIban } from "@/lib/spayd";

/**
 * ISDOC 6.0.2 — český standard elektronické faktury (isdoc.cz). Načte ho
 * Pohoda, Money S3, ABRA Flexi, iDoklad, Helios i další účetní programy.
 *
 * Generuje jen to, co Moje fakturace potřebuje: běžná faktura (DocumentType 1)
 * od neplátce DPH v Kč, platba převodem. Pořadí elementů drží XSD (sequence).
 */

export interface IsdocInvoice {
  number: string;
  uuid: string;
  issuedAt: Date;
  dueAt: Date;
  variableSymbol: string;
  note?: string | null;
  items: InvoiceItem[];
  amount: number;
  supplier: OwnSupplier;
  customer: OwnCustomer;
}

/** Banky podle kódu: název a BIC (ISDOC je u platby převodem chce). */
const BANKS: Record<string, [string, string]> = {
  "0100": ["Komerční banka", "KOMBCZPP"],
  "0300": ["ČSOB", "CEKOCZPP"],
  "0600": ["MONETA Money Bank", "AGBACZPP"],
  "0710": ["Česká národní banka", "CNBACZPP"],
  "0800": ["Česká spořitelna", "GIBACZPX"],
  "2010": ["Fio banka", "FIOBCZPP"],
  "2060": ["Citfin", "CITFCZPP"],
  "2250": ["Banka CREDITAS", "CTASCZ22"],
  "2700": ["UniCredit Bank", "BACXCZPP"],
  "3030": ["Air Bank", "AIRACZPP"],
  "3060": ["PKO BP", "BPKOCZPP"],
  "3500": ["ING Bank", "INGBCZPP"],
  "4000": ["Max banka", "EXPNCZPP"],
  "5500": ["Raiffeisenbank", "RZBCCZPP"],
  "5800": ["J&T Banka", "JTBPCZPP"],
  "6100": ["Raiffeisenbank (Equa)", "EQBKCZPP"],
  "6210": ["mBank", "BREXCZPP"],
  "6363": ["Partners Banka", "PTBACZPP"],
  "8040": ["Oberbank", "OBKLCZ2X"],
};

function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Částka s tečkou a dvěma desetinnými místy. */
const money = (n: number) => n.toFixed(2);

/** Datum ve tvaru YYYY-MM-DD v pražském čase. */
function isoDate(d: Date): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
}

/** „Budějovická 778/3a“ → ulice „Budějovická“, číslo „778/3a“. */
export function splitStreet(street: string | undefined): { name: string; number: string } {
  const s = (street ?? "").trim();
  const m = s.match(/^(.*?)[\s,]+(\d+[a-zA-Z]?(?:\/\d+[a-zA-Z]?)?)$/);
  return m ? { name: m[1], number: m[2] } : { name: s, number: "" };
}

function party(p: { name: string; ico?: string; dic?: string; street?: string; zip?: string; city?: string; email?: string; phone?: string }): string {
  const { name: streetName, number } = splitStreet(p.street);
  const contact =
    p.email || p.phone
      ? `<Contact>${p.phone ? `<Telephone>${esc(p.phone)}</Telephone>` : ""}${p.email ? `<ElectronicMail>${esc(p.email)}</ElectronicMail>` : ""}</Contact>`
      : "";
  return `<Party>
      <PartyIdentification><ID>${esc(p.ico ?? "")}</ID></PartyIdentification>
      <PartyName><Name>${esc(p.name)}</Name></PartyName>
      <PostalAddress>
        <StreetName>${esc(streetName)}</StreetName>
        <BuildingNumber>${esc(number)}</BuildingNumber>
        <CityName>${esc(p.city ?? "")}</CityName>
        <PostalZone>${esc((p.zip ?? "").replace(/\s/g, ""))}</PostalZone>
        <Country><IdentificationCode>CZ</IdentificationCode><Name>Česká republika</Name></Country>
      </PostalAddress>${
        p.dic
          ? `
      <PartyTaxScheme><CompanyID>${esc(p.dic)}</CompanyID><TaxScheme>VAT</TaxScheme></PartyTaxScheme>`
          : ""
      }${contact ? `\n      ${contact}` : ""}
    </Party>`;
}

/** Sestaví ISDOC XML faktury. */
export function buildIsdoc(inv: IsdocInvoice): string {
  const total = money(inv.amount);
  const account = inv.supplier.bankAccount.replace(/\s/g, "");
  const [accountId, bankCode = ""] = account.split("/");
  const [bankName, bic] = BANKS[bankCode] ?? ["", ""];
  const iban = accountToIban(account) ?? "";

  const lines = inv.items
    .map((it, i) => {
      const line = money(invoiceLineTotal(it));
      // Jednotková cena po slevě řádku, aby množství × cena dalo částku řádku.
      const unit = money(invoiceLineTotal(it) / it.quantity);
      const discount = it.discountPercent ? `<Note>Sleva ${esc(it.discountPercent)} %</Note>` : "";
      return `<InvoiceLine>
      <ID>${i + 1}</ID>
      <InvoicedQuantity unitCode="ks">${esc(it.quantity)}</InvoicedQuantity>
      <LineExtensionAmount>${line}</LineExtensionAmount>
      <LineExtensionAmountTaxInclusive>${line}</LineExtensionAmountTaxInclusive>
      <LineExtensionTaxAmount>0.00</LineExtensionTaxAmount>
      <UnitPrice>${unit}</UnitPrice>
      <UnitPriceTaxInclusive>${unit}</UnitPriceTaxInclusive>
      <ClassifiedTaxCategory><Percent>0</Percent><VATCalculationMethod>0</VATCalculationMethod><VATApplicable>false</VATApplicable></ClassifiedTaxCategory>
      ${discount}<Item><Description>${esc(it.description)}</Description></Item>
    </InvoiceLine>`;
    })
    .join("\n    ");

  const note = [inv.note?.trim(), inv.supplier.vatNote?.trim() || "Nejsem plátce DPH."].filter(Boolean).join(" ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="http://isdoc.cz/namespace/2013" version="6.0.2">
  <DocumentType>1</DocumentType>
  <ID>${esc(inv.number)}</ID>
  <UUID>${esc(inv.uuid.toUpperCase())}</UUID>
  <IssuingSystem>SPX Core</IssuingSystem>
  <IssueDate>${isoDate(inv.issuedAt)}</IssueDate>
  <VATApplicable>false</VATApplicable>
  <ElectronicPossibilityAgreementReference></ElectronicPossibilityAgreementReference>
  <Note>${esc(note)}</Note>
  <LocalCurrencyCode>CZK</LocalCurrencyCode>
  <CurrRate>1</CurrRate>
  <RefCurrRate>1</RefCurrRate>
  <AccountingSupplierParty>
    ${party(inv.supplier)}
  </AccountingSupplierParty>
  <AccountingCustomerParty>
    ${party(inv.customer)}
  </AccountingCustomerParty>
  <InvoiceLines>
    ${lines}
  </InvoiceLines>
  <TaxTotal>
    <TaxSubTotal>
      <TaxableAmount>${total}</TaxableAmount>
      <TaxAmount>0.00</TaxAmount>
      <TaxInclusiveAmount>${total}</TaxInclusiveAmount>
      <AlreadyClaimedTaxableAmount>0.00</AlreadyClaimedTaxableAmount>
      <AlreadyClaimedTaxAmount>0.00</AlreadyClaimedTaxAmount>
      <AlreadyClaimedTaxInclusiveAmount>0.00</AlreadyClaimedTaxInclusiveAmount>
      <DifferenceTaxableAmount>${total}</DifferenceTaxableAmount>
      <DifferenceTaxAmount>0.00</DifferenceTaxAmount>
      <DifferenceTaxInclusiveAmount>${total}</DifferenceTaxInclusiveAmount>
      <TaxCategory><Percent>0</Percent><VATApplicable>false</VATApplicable></TaxCategory>
    </TaxSubTotal>
    <TaxAmount>0.00</TaxAmount>
  </TaxTotal>
  <LegalMonetaryTotal>
    <TaxExclusiveAmount>${total}</TaxExclusiveAmount>
    <TaxInclusiveAmount>${total}</TaxInclusiveAmount>
    <AlreadyClaimedTaxExclusiveAmount>0.00</AlreadyClaimedTaxExclusiveAmount>
    <AlreadyClaimedTaxInclusiveAmount>0.00</AlreadyClaimedTaxInclusiveAmount>
    <DifferenceTaxExclusiveAmount>${total}</DifferenceTaxExclusiveAmount>
    <DifferenceTaxInclusiveAmount>${total}</DifferenceTaxInclusiveAmount>
    <PaidDepositsAmount>0.00</PaidDepositsAmount>
    <PayableAmount>${total}</PayableAmount>
  </LegalMonetaryTotal>
  <PaymentMeans>
    <Payment>
      <PaidAmount>${total}</PaidAmount>
      <PaymentMeansCode>42</PaymentMeansCode>
      <Details>
        <PaymentDueDate>${isoDate(inv.dueAt)}</PaymentDueDate>
        <ID>${esc(accountId)}</ID>
        <BankCode>${esc(bankCode)}</BankCode>
        <Name>${esc(bankName)}</Name>
        <IBAN>${esc(iban)}</IBAN>
        <BIC>${esc(bic)}</BIC>
        <VariableSymbol>${esc(inv.variableSymbol)}</VariableSymbol>
      </Details>
    </Payment>
  </PaymentMeans>
</Invoice>
`;
}
