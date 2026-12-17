import type { ManualMember, OfficeTeamInput } from "@/lib/schemas/office-team";

/**
 * Tým kanceláře: pravidla bez Firestore (spec/assign/zadani-tym-kancelare.md, A1).
 * Zápis v transakci je v lib/office-team-store.ts.
 */

export class TeamError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

/** Co o klientovi potřebují pravidla vědět. */
export interface TeamClient {
  id: string;
  name: string;
  archived: boolean;
  /** Je ředitel (má `team`). */
  isLead: boolean;
  teamLeadId: string | null;
}

export interface TeamInstance {
  type?: string;
  advisorSlug?: string | null;
  status?: string;
  deletedAt?: unknown;
}

/** Vizitka klienta: nearchivovaná, se slugem; živá má přednost, offline je až poslední. */
export function activeCard<T extends TeamInstance>(instances: readonly T[]): T | null {
  const rank = (i: T) => (i.status === "live" ? 0 : i.status === "offline" ? 2 : 1);
  const cards = instances.filter((i) => (i.type ?? "card") === "card" && !i.deletedAt && !!i.advisorSlug?.trim());
  return cards.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export interface TeamPlan {
  order: string[];
  manual: ManualMember[];
  /** Klienti, kterým se nastaví / vynuluje `teamLeadId`. */
  add: string[];
  remove: string[];
}

/** Fotky na web, které po změně zůstanou: jen ředitele a klientů, kteří jsou dál v týmu. */
export function keptPhotos(photos: Readonly<Record<string, string>>, leadId: string, order: readonly string[]): Record<string, string> {
  const inTeam = new Set([leadId, ...order]);
  return Object.fromEntries(Object.entries(photos).filter(([id]) => inTeam.has(id)));
}

/** Ids z `order`, která nepatří ručním členům = klienti. */
export function clientIdsIn(input: Pick<OfficeTeamInput, "order" | "manual">): string[] {
  const manual = new Set(input.manual.map((m) => m.id));
  return input.order.filter((id) => !manual.has(id));
}

/**
 * Ověří změnu týmu a vrátí, co zapsat. Kontroluje se jen to, co se mění:
 * člen, kterému se mezitím archivovala vizitka, uložení pořadí neblokuje.
 */
export function planTeam({
  lead,
  input,
  currentMemberIds,
  clients,
  hasCard,
  officeOf,
}: {
  lead: TeamClient;
  input: OfficeTeamInput;
  /** Klienti s `teamLeadId` = ředitel. */
  currentMemberIds: readonly string[];
  /** Klienti z `order` podle id (chybějící = neexistuje). */
  clients: ReadonlyMap<string, TeamClient>;
  hasCard: (clientId: string) => boolean;
  /** Kancelář se v hláškách jmenuje po řediteli: jeho jméno podle id. */
  officeOf: (leadId: string) => string;
}): TeamPlan {
  if (lead.teamLeadId) {
    throw new TeamError(`Klient je členem týmu kanceláře ${officeOf(lead.teamLeadId)}, ředitelem být nemůže.`, 409);
  }
  if (!lead.isLead && lead.archived) throw new TeamError("Klient je archivovaný.", 409);

  const manualIds = input.manual.map((m) => m.id);
  if (new Set(manualIds).size !== manualIds.length || new Set(input.order).size !== input.order.length) {
    throw new TeamError("Někdo je v týmu dvakrát.");
  }

  const current = new Set(currentMemberIds);
  const add: string[] = [];
  for (const id of clientIdsIn(input)) {
    if (id === lead.id) throw new TeamError("Ředitel je v týmu vždy první, mezi členy se nepřidává.");
    if (current.has(id)) continue;
    const client = clients.get(id);
    if (!client) throw new TeamError("Poradce nenalezen.", 404);
    if (client.teamLeadId && client.teamLeadId !== lead.id) {
      throw new TeamError(`Poradce je už v týmu kanceláře ${officeOf(client.teamLeadId)}.`, 409);
    }
    if (client.isLead) throw new TeamError("Poradce je sám ředitel kanceláře, do jiného týmu ho přidat nejde.", 409);
    if (client.archived) throw new TeamError("Poradce je archivovaný.", 409);
    if (!hasCard(id)) throw new TeamError("Poradce nemá aktivní vizitku. Přidejte ho jako člena bez vizitky.", 409);
    add.push(id);
  }
  if (lead.archived && add.length > 0) throw new TeamError("Ředitel je archivovaný, členy přidat nejde.", 409);

  // Ruční člen, který v pořadí chybí, jde na konec.
  const order = [...input.order, ...manualIds.filter((id) => !input.order.includes(id))];
  const kept = new Set(order);
  return { order, manual: input.manual, add, remove: currentMemberIds.filter((id) => !kept.has(id)) };
}
