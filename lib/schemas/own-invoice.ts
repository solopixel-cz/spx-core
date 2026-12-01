import { z } from "zod";
import { invoiceItemSchema } from "./invoice";

/**
 * Moje fakturace: faktury vystavované pod vlastním IČO uživatele, mimo
 * klienty, předplatná a fakturaci SoloPixelu. Data leží u uživatele
 * (`ownInvoicing/{uid}`), sekci vidí jen účet s `users/{uid}.ownInvoicing`.
 * Vystavovatel je neplátce DPH.
 */

/** Moje fakturační údaje (dodavatel) — dokument `ownInvoicing/{uid}`. */
export const ownSupplierSchema = z.object({
  name: z.string().trim().min(1, "Zadejte jméno nebo název"),
  street: z.string().trim().min(1, "Zadejte ulici a číslo"),
  zip: z.string().trim().min(1, "Zadejte PSČ"),
  city: z.string().trim().min(1, "Zadejte obec"),
  ico: z.string().trim().regex(/^\d{8}$/, "IČO má 8 číslic"),
  bankAccount: z
    .string()
    .trim()
    .regex(/^(\d{1,6}-)?\d{2,10}\/\d{4}$/, "Číslo účtu ve tvaru 123456789/0100"),
  email: z.string().trim().email("Neplatný e-mail").optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  vatNote: z.string().trim().optional(),
  /** Údaj o zápisu podnikatele, na faktuře v patičce. */
  invoiceFooter: z.string().trim().optional(),
  /** Splatnost nové faktury ve dnech. */
  dueDays: z.coerce.number().int().min(0).max(120).default(14),
});

export type OwnSupplier = z.infer<typeof ownSupplierSchema>;

/** Nastavení = údaje + pořadí příští faktury v aktuálním roce. */
export const ownSettingsFormSchema = ownSupplierSchema.extend({
  nextSeq: z.coerce.number().int().min(1, "Nejmenší číslo je 1").max(9999),
});

export type OwnSettingsForm = z.infer<typeof ownSettingsFormSchema>;

export const DEFAULT_OWN_FOOTER = "Fyzická osoba zapsaná v živnostenském rejstříku.";

/** Odběratel — na faktuře jako otisk, zároveň v adresáři `ownInvoicing/{uid}/customers`. */
export const ownCustomerSchema = z.object({
  name: z.string().trim().min(1, "Zadejte odběratele"),
  ico: z.string().trim().optional(),
  dic: z.string().trim().optional(),
  street: z.string().trim().optional(),
  zip: z.string().trim().optional(),
  city: z.string().trim().optional(),
  email: z.string().trim().email("Neplatný e-mail").optional().or(z.literal("")),
});

export type OwnCustomer = z.infer<typeof ownCustomerSchema>;

/** Formulář faktury (nová i úprava konceptu). */
export const ownInvoiceFormSchema = z.object({
  customer: ownCustomerSchema,
  items: z.array(invoiceItemSchema).min(1, "Přidejte alespoň jednu položku"),
  issuedAt: z.string().min(1, "Zadejte datum vystavení"),
  dueAt: z.string().min(1, "Zadejte splatnost"),
  note: z.string().optional(),
  asDraft: z.boolean().optional(),
});

export type OwnInvoiceForm = z.infer<typeof ownInvoiceFormSchema>;

/**
 * Stavy: koncept (bez čísla), vystaveno, zaplaceno, storno.
 * „Po splatnosti“ se dopočítává z `dueAt` jako u fakturace SoloPixelu.
 */
export const ownInvoiceStatuses = ["draft", "sent", "paid", "cancelled"] as const;
export type OwnInvoiceStatus = (typeof ownInvoiceStatuses)[number];
