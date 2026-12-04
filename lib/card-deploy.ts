import type { Firestore } from "firebase-admin/firestore";
import {
  addProjectDomain,
  getGlobalConfigItem,
  getProjectDomain,
  removeProjectDomain,
  updateProjectDomainRedirect,
  upsertGlobalConfig,
  vercelConfigured,
  VercelError,
} from "@/lib/vercel";

/**
 * Nasazení vizitek (spx-dbc v2): jeden Vercel projekt, poradce podle domény.
 * CRM je zdroj pravdy, vizitky čtou mapu z Global Config (klíč `cards`).
 */

/** Hodnota v Global Config pro jednu vizitku. */
export interface CardDeployment {
  status: string; // setup | live | maintenance | offline
  primaryHost: string | null;
  leadEmail: string | null;
  ga4MeasurementId: string | null;
  googleSiteVerification: string | null;
  frameAncestors: string[];
}

export interface CardsMap {
  hosts: Record<string, string>; // adresa → slug
  cards: Record<string, CardDeployment>; // slug → nasazení
}

/** Sestaví mapu ze všech nearchivovaných vizitek. */
export async function buildCardsMap(db: Firestore): Promise<CardsMap> {
  // Starší instance nemají `type` (= vizitka), proto bez where a filtr v paměti.
  const snap = await db.collection("instances").get();
  const map: CardsMap = { hosts: {}, cards: {} };
  for (const doc of snap.docs) {
    const d = doc.data();
    const slug = d.advisorSlug as string | undefined;
    if (d.deletedAt || !slug || (d.type ?? "card") !== "card") continue;
    const hostnames = (d.hostnames as string[] | undefined) ?? [];
    for (const h of hostnames) map.hosts[h] = slug;
    map.cards[slug] = {
      status: (d.status as string) ?? "setup",
      primaryHost: (d.primaryHost as string | undefined) ?? hostnames[0] ?? null,
      leadEmail: (d.leadEmail as string | undefined) ?? null,
      ga4MeasurementId: (d.ga4MeasurementId as string | undefined) ?? null,
      googleSiteVerification: (d.googleSiteVerification as string | undefined) ?? null,
      frameAncestors: (d.frameAncestors as string[] | undefined) ?? [],
    };
  }
  return map;
}

/** Kolik vizitek smí z mapy zmizet najednou bez `force` (smazání vizitky, archivace klienta). */
const MAX_REMOVED_CARDS = 2;

/** Nová mapa by z vizitek najednou vyřadila víc vizitek, než je běžné. */
export class CardsMapShrinkError extends Error {
  constructor(public removed: string[], public before: number, public after: number) {
    const sample = removed.slice(0, 5).join(", ") + (removed.length > 5 ? " a další" : "");
    super(
      `Mapa vizitek se nepřepsala: zmizelo by ${removed.length} vizitek z ${before} (${sample}). ` +
        "Nejspíš je CRM připojené k jiné databázi (lokálně nebo preview)."
    );
  }
}

/**
 * Zapíše mapu do Global Config s pojistkou: když by z ní najednou zmizelo víc než
 * MAX_REMOVED_CARDS vizitek, nezapíše nic a vyhodí CardsMapShrinkError. Tak 3. 12. 2026
 * přepsalo CRM mapu skoro prázdnou a žádná vizitka nešla otevřít. `force` pojistku vypne.
 * Když současnou mapu nejde přečíst, zapíše se a vrátí varování.
 */
export async function writeCardsMap(map: CardsMap, { force = false } = {}): Promise<string[]> {
  const warnings: string[] = [];
  if (!force) {
    let current: CardsMap | null = null;
    try {
      current = await getGlobalConfigItem<CardsMap>("cards");
    } catch (e) {
      console.error("[card-deploy] současnou mapu nejde přečíst", e);
      warnings.push("Pojistku mapy vizitek nešlo ověřit (současná mapa se nenačetla), zapsáno bez kontroly.");
    }
    const before = Object.keys(current?.cards ?? {});
    const removed = before.filter((slug) => !map.cards[slug]);
    if (removed.length > MAX_REMOVED_CARDS) {
      throw new CardsMapShrinkError(removed, before.length, Object.keys(map.cards).length);
    }
  }
  await upsertGlobalConfig({ cards: map });
  return warnings;
}

/** Přepíše mapu v Global Config (s pojistkou, viz writeCardsMap). Bez env nic nedělá a vrátí false. */
export async function syncCardsConfig(db: Firestore): Promise<boolean> {
  if (!vercelConfigured()) return false;
  await writeCardsMap(await buildCardsMap(db));
  return true;
}

/** Totéž, ale chyba se jen zaloguje (volá se po běžném uložení instance). */
export async function syncCardsConfigQuietly(db: Firestore) {
  try {
    await syncCardsConfig(db);
  } catch (e) {
    console.error("[card-deploy] sync Global Config selhal", e);
  }
}

function domainError(host: string, e: unknown): string {
  if (e instanceof VercelError && e.status === 409) {
    return `${host}: doména je ještě v jiném Vercel projektu (stará vizitka), odeberte ji tam a uložte znovu`;
  }
  return `${host}: ${e instanceof Error ? e.message : "chyba Vercelu"}`;
}

/**
 * Srovná domény v projektu vizitek: přidá nové, odebere zrušené a vedlejší
 * adresy přesměruje (308) na hlavní. Vrací varování pro UI.
 */
export async function syncProjectDomains(
  before: string[],
  after: string[],
  primaryHost: string | null
): Promise<string[]> {
  if (!vercelConfigured()) return [];
  const warnings: string[] = [];

  for (const host of before.filter((h) => !after.includes(h))) {
    try {
      await removeProjectDomain(host);
    } catch (e) {
      warnings.push(domainError(host, e));
    }
  }

  for (const host of after) {
    const redirect = primaryHost && host !== primaryHost ? primaryHost : null;
    try {
      const existing = await getProjectDomain(host);
      if (!existing) await addProjectDomain(host, redirect);
      else if ((existing.redirect ?? null) !== redirect) await updateProjectDomainRedirect(host, redirect);
    } catch (e) {
      warnings.push(domainError(host, e));
    }
  }

  return warnings;
}
