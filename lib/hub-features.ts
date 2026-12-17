import { PLANS, type PlanKey } from "./plans";

/**
 * Funkce klientské zóny, které tým zapíná u klienta (`clients.hubFeatures`).
 * Chybějící hodnota = vypnuto (budoucí placený doplněk). Hub čte stejná pole.
 */
export const HUB_FEATURES = {
  stats: "Statistiky",
  statsPlus: "Rozšířené statistiky",
  // Vyhledávání: data z Google Search Console (zobrazení, prokliky, co lidé hledají), hub /search.
  search: "Vyhledávání",
  references: "Reference",
  // Přednášky: plánování akcí, QR, Líbila / Nelíbila a materiály posluchačům e-mailem. Na tarif vázané není, zapíná tým ručně.
  lectures: "Přednášky",
  // Rezervace: klient si na vizitce vybere termín, majitel ho potvrdí a schůzka se zapíše
  // do jeho kalendáře. Jen tarif Růst a vyšší — hlídá se při zapínání (HUB_FEATURE_PLANS).
  booking: "Rezervace",
} as const;

export type HubFeature = keyof typeof HUB_FEATURES;
export type HubFeatures = Record<HubFeature, boolean>;

/** Krátký popis funkce v kartě SoloPixel HUB (detail klienta → Služby). */
export const HUB_FEATURE_INFO: Record<HubFeature, string> = {
  stats: "Návštěvy, zdroje a kontakty z GA4",
  statsPlus: "Placený doplněk: podrobné rozpady a srovnání",
  search: "Data z Google Search Console: co lidé hledají",
  references: "Sběr a zveřejnění referencí",
  lectures: "Akce, QR, hodnocení a materiály posluchačům",
  booking: "Klienti si sami domluví schůzku, zapíše se do kalendáře",
};

/** Skupiny v kartě SoloPixel HUB. Nová funkce = řádek v HUB_FEATURES, HUB_FEATURE_INFO a tady. */
export const HUB_FEATURE_GROUPS: { label: string; features: HubFeature[] }[] = [
  { label: "Měření", features: ["stats", "statsPlus", "search"] },
  { label: "Obsah", features: ["references", "lectures"] },
  { label: "Schůzky", features: ["booking"] },
];

/** Funkce, které dávají smysl jen nad jinou: Rozšířené statistiky rozšiřují základní Statistiky. */
export const HUB_FEATURE_REQUIRES: Partial<Record<HubFeature, HubFeature>> = {
  statsPlus: "stats",
};

/**
 * Funkce vázané na tarif vizitky. Zapnout je jde jen klientovi, který má běžící
 * předplatné vizitky v některém z uvedených tarifů — hlídá to server
 * (`/api/clients/[id]/hub-features`), karta to jen píše k funkci.
 */
export const HUB_FEATURE_PLANS: Partial<Record<HubFeature, readonly PlanKey[]>> = {
  booking: ["pro", "summit"], // summit = zrušený Náskok, stávající předplatná rezervace dál mají
};

/** Názvy tarifů, které funkci odemykají, do textu v UI i do chyby ze serveru. */
export function hubFeaturePlanLabels(feature: HubFeature): string | null {
  const plans = HUB_FEATURE_PLANS[feature];
  if (!plans?.length) return null;
  // Zrušené tarify (Náskok) se v textu nenabízí, server je ale dál pustí.
  return plans.filter((p) => !PLANS[p].legacy).map((p) => PLANS[p].label).join(" nebo ");
}

/** Má klient tarif, který funkci odemyká? Bez požadavku na tarif vždy ano. */
export function planAllowsHubFeature(feature: HubFeature, plans: readonly (string | null | undefined)[]): boolean {
  const allowed = HUB_FEATURE_PLANS[feature];
  if (!allowed?.length) return true;
  return plans.some((plan) => plan != null && (allowed as readonly string[]).includes(plan));
}

export function isHubFeature(value: unknown): value is HubFeature {
  return typeof value === "string" && value in HUB_FEATURES;
}

export function hubFeaturesFrom(data: Record<string, unknown> | undefined): HubFeatures {
  const raw = (data?.hubFeatures ?? {}) as Partial<Record<HubFeature, unknown>>;
  return Object.fromEntries(
    (Object.keys(HUB_FEATURES) as HubFeature[]).map((f) => [f, raw[f] === true])
  ) as HubFeatures;
}

/** Funkce, které při vypnutí `feature` musí zhasnout s ní (Statistiky → Rozšířené statistiky). */
export function hubFeatureDependents(feature: HubFeature): HubFeature[] {
  return (Object.keys(HUB_FEATURE_REQUIRES) as HubFeature[]).filter((f) => HUB_FEATURE_REQUIRES[f] === feature);
}
