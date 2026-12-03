/**
 * Tóny stavů: jedna paleta pro celé CRM, stejná barva znamená totéž všude
 * (spec/design/core/README.md, StatusBadge). Barvy jsou v globals.css (--st-*).
 * blue = nové a rozpracované, yellow = čeká, mint = reaguje / nápad,
 * navy = převedený klient, green = hotovo / zaplaceno, red = problém, gray = neaktivní.
 */
export type StatusColor = "green" | "yellow" | "red" | "blue" | "gray" | "mint" | "navy";

interface StatusConfig {
  label: string;
  color: StatusColor;
}

// Client status
export const clientStatus: Record<string, StatusConfig> = {
  onboarding: { label: "Onboarding", color: "yellow" },
  active: { label: "Aktivní", color: "green" },
  paused: { label: "Pozastavený", color: "gray" },
  churned: { label: "Odešlý", color: "red" },
};

// Invoice status
export const invoiceStatus: Record<string, StatusConfig> = {
  draft: { label: "Koncept", color: "gray" },
  sent: { label: "Vystaveno", color: "blue" },
  paid: { label: "Zaplaceno", color: "green" },
  overdue: { label: "Po splatnosti", color: "red" },
  cancelled: { label: "Stornováno", color: "gray" },
};

// Ticket status
export const ticketStatus: Record<string, StatusConfig> = {
  open: { label: "Úkoly", color: "blue" },
  in_progress: { label: "Zpracovává se", color: "blue" },
  code_review: { label: "Code review", color: "blue" },
  waiting_client: { label: "Čekání na klienta", color: "yellow" },
  resolved: { label: "Hotovo", color: "green" },
  closed: { label: "Hotovo", color: "gray" },
};

// Ticket priority
export const ticketPriority: Record<string, StatusConfig> = {
  low: { label: "Nízká", color: "gray" },
  medium: { label: "Střední", color: "yellow" },
  high: { label: "Vysoká", color: "red" },
  urgent: { label: "Urgentní", color: "red" },
};

// Ticket type
export const ticketType: Record<string, StatusConfig> = {
  bug: { label: "Bug", color: "red" },
  change_request: { label: "Změna", color: "blue" },
  idea: { label: "Nápad", color: "mint" },
  feedback: { label: "Zpětná vazba", color: "gray" },
};

// Instance status
export const instanceStatus: Record<string, StatusConfig> = {
  setup: { label: "Příprava", color: "yellow" },
  live: { label: "Živá", color: "green" },
  maintenance: { label: "Údržba", color: "yellow" },
  offline: { label: "Offline", color: "red" },
};

// Subscription status
export const subscriptionStatus: Record<string, StatusConfig> = {
  trial: { label: "Zkušební", color: "yellow" },
  active: { label: "Aktivní", color: "green" },
  past_due: { label: "Po splatnosti", color: "red" },
  cancelled: { label: "Zrušeno", color: "gray" },
};

// Prospect status
export const prospectStatus: Record<string, StatusConfig> = {
  new: { label: "Nový", color: "blue" },
  contacted: { label: "Osloven", color: "yellow" },
  responding: { label: "Reaguje", color: "mint" },
  not_interested: { label: "Nemá zájem", color: "gray" },
  unreachable: { label: "Nedostupný", color: "red" },
  converted: { label: "Klient", color: "navy" }, // převeden na klienta
};

// Prospect contact channel
export const prospectChannel: Record<string, StatusConfig> = {
  phone: { label: "Telefon", color: "blue" },
  email: { label: "E-mail", color: "blue" },
  linkedin: { label: "LinkedIn", color: "blue" },
  in_person: { label: "Osobně", color: "green" },
};

// Prospect contact result
export const prospectResult: Record<string, StatusConfig> = {
  no_answer: { label: "Nedovoláno", color: "gray" },
  left_message: { label: "Nechal vzkaz", color: "yellow" },
  conversation: { label: "Proběhl rozhovor", color: "green" },
  email_sent: { label: "Poslán e-mail", color: "blue" },
};

// Outreach email status
export const outreachEmailStatus: Record<string, StatusConfig> = {
  sent: { label: "Odesláno", color: "blue" },
  delivered: { label: "Doručeno", color: "blue" },
  opened: { label: "Otevřeno", color: "yellow" },
  clicked: { label: "Kliknuto", color: "green" },
  bounced: { label: "Nedoručeno", color: "red" },
  complained: { label: "Stížnost", color: "red" },
  failed: { label: "Neodesláno", color: "red" },
};

// Stav e-mailu faktury: jako u oslovení, navíc „Zatím neodesláno“ u vystavené faktury bez e-mailu
export const invoiceEmailStatus: Record<string, StatusConfig> = {
  ...outreachEmailStatus,
  not_sent: { label: "Zatím neodesláno", color: "gray" },
};

/** Pilulka stavu: podklad a text */
export const statusColorClasses: Record<StatusColor, string> = {
  green: "bg-[var(--st-green-bg)] text-[var(--st-green-fg)]",
  yellow: "bg-[var(--st-yellow-bg)] text-[var(--st-yellow-fg)]",
  red: "bg-[var(--st-red-bg)] text-[var(--st-red-fg)]",
  blue: "bg-[var(--st-blue-bg)] text-[var(--st-blue-fg)]",
  gray: "bg-[var(--st-gray-bg)] text-[var(--st-gray-fg)]",
  mint: "bg-[var(--st-mint-bg)] text-[var(--st-mint-fg)]",
  navy: "bg-[var(--st-navy-bg)] text-[var(--st-navy-fg)]",
};

/** Čtvereček v pilulce */
export const statusDotClasses: Record<StatusColor, string> = {
  green: "bg-[var(--st-green-dot)]",
  yellow: "bg-[var(--st-yellow-dot)]",
  red: "bg-[var(--st-red-dot)]",
  blue: "bg-[var(--st-blue-dot)]",
  gray: "bg-[var(--st-gray-dot)]",
  mint: "bg-[var(--st-mint-dot)]",
  navy: "bg-[var(--st-navy-dot)]",
};

/** Tón stavu z mapy (neznámá hodnota = gray) */
export function getStatusColor(map: Record<string, StatusConfig>, value: string): StatusColor {
  return map[value]?.color ?? "gray";
}

/** Get badge className for a status value from a status map */
export function getStatusClasses(
  map: Record<string, StatusConfig>,
  value: string
): string {
  const config = map[value];
  if (!config) return statusColorClasses.gray;
  return statusColorClasses[config.color];
}

/** Get label for a status value */
export function getStatusLabel(
  map: Record<string, StatusConfig>,
  value: string
): string {
  return map[value]?.label ?? value;
}

// Project (jednorázová zakázka) status
export const projectStatus: Record<string, StatusConfig> = {
  inquiry: { label: "Poptávka", color: "blue" },
  in_progress: { label: "Rozpracováno", color: "yellow" },
  delivered: { label: "Dodáno", color: "green" },
  cancelled: { label: "Zrušeno", color: "gray" },
};

// Promo kód (stav počítá promoStatus v lib/schemas/promo-code.ts)
export const promoCodeStatus: Record<string, StatusConfig> = {
  active: { label: "Platný", color: "green" },
  inactive: { label: "Vypnutý", color: "gray" },
  expired: { label: "Vypršel", color: "red" },
  exhausted: { label: "Vyčerpaný", color: "yellow" },
};

// Náklady: platba služby v měsíci (Obnovení = doména k obnovení v měsíci)
export const costEntryStatus: Record<string, StatusConfig> = {
  paid: { label: "Zaplaceno", color: "green" },
  planned: { label: "Dle plánu", color: "gray" },
  missing: { label: "Nezadáno", color: "yellow" },
  renewal: { label: "Obnovení", color: "gray" },
};
