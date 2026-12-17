import { createHash } from "node:crypto";
import { after } from "next/server";
import { FieldValue, type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";
import { getAdminFirestore, getAdminStorage } from "@/lib/firebase/admin";
import { logActivity } from "@/lib/activity";
import { normalizeHost } from "@/lib/card-hosts";
import { activeCard, clientIdsIn, keptPhotos, planTeam, TeamError, type TeamClient, type TeamInstance } from "@/lib/office-team";
import type { ManualMember, OfficeTeamInput } from "@/lib/schemas/office-team";

/**
 * Tým kanceláře ve Firestore (data-model.md, `clients.team` a `clients.teamLeadId`).
 * `teamLeadId` členů a `team` ředitele se mění vždy v jedné transakci.
 */

export type TeamMemberView =
  | {
      kind: "card";
      clientId: string;
      name: string;
      cardSlug: string | null;
      /** Stav instance (`instances.status`), null = bez aktivní vizitky. */
      cardStatus: string | null;
      /** Fotka jen na web, null = web bere fotku z vizitky. */
      webPhotoUrl: string | null;
      archived: boolean;
    }
  | ({ kind: "manual" } & ManualMember);

export interface OfficeTeamView {
  lead: { clientId: string; name: string; cardSlug: string | null; webPhotoUrl: string | null };
  /** null = klient není ředitel. */
  team: { name: string | null; members: TeamMemberView[] } | null;
  /** Kancelář, ve které je klient členem. */
  memberOf: { clientId: string; name: string; teamName: string | null; archived: boolean } | null;
  /** Weby ředitele, kde se tým ukáže. */
  webs: string[];
}

/** Klient do výběru „Přidat poradce s vizitkou“. */
export interface TeamCandidate {
  clientId: string;
  name: string;
  cardSlug: string;
  cardStatus: string;
  /** Proč ho přidat nejde („v týmu X“, „ředitel kanceláře“). */
  taken: string | null;
}

const clients = (db: Firestore) => db.collection("clients");

function toClient(id: string, d: DocumentData): TeamClient {
  return {
    id,
    name: (d.name as string) ?? "",
    archived: !!d.deletedAt,
    isLead: !!d.team,
    teamLeadId: (d.teamLeadId as string | null | undefined) || null,
  };
}

const teamOf = (d: DocumentData) => ({
  name: (d.team?.name as string | undefined) ?? null,
  order: (d.team?.order ?? []) as string[],
  manual: (d.team?.manual ?? []) as ManualMember[],
  photos: (d.team?.photos ?? {}) as Record<string, string>,
});

/** Kancelář se jmenuje po řediteli (název týmu je nepovinný a jen interní). */
const officeLabel = (d: DocumentData | undefined) => (d?.name as string | undefined) ?? "jiného ředitele";

async function instancesByClient(db: Firestore): Promise<Map<string, TeamInstance[]>> {
  const map = new Map<string, TeamInstance[]>();
  for (const doc of (await db.collection("instances").get()).docs) {
    const d = doc.data();
    map.set(d.clientId, [...(map.get(d.clientId) ?? []), d as TeamInstance]);
  }
  return map;
}

/** Tým ředitele, členové v pořadí. Neexistující klient = null. */
export async function getOfficeTeam(id: string): Promise<OfficeTeamView | null> {
  const db = getAdminFirestore();
  const doc = await clients(db).doc(id).get();
  if (!doc.exists) return null;
  const data = doc.data()!;
  const leadId = (data.teamLeadId as string | null | undefined) || null;

  const [memberSnap, ownInstances, leadDoc] = await Promise.all([
    data.team ? clients(db).where("teamLeadId", "==", id).get() : null,
    db.collection("instances").where("clientId", "==", id).get(),
    leadId ? clients(db).doc(leadId).get() : null,
  ]);
  const own = ownInstances.docs.map((d) => d.data());

  let team: OfficeTeamView["team"] = null;
  if (data.team) {
    const { name, order, manual, photos } = teamOf(data);
    const memberDocs = memberSnap!.docs;
    const cards = new Map(
      await Promise.all(
        memberDocs.map(async (m) => {
          const snap = await db.collection("instances").where("clientId", "==", m.id).get();
          return [m.id, activeCard(snap.docs.map((d) => d.data() as TeamInstance))] as const;
        })
      )
    );
    const byId = new Map<string, TeamMemberView>(manual.map((m) => [m.id, { kind: "manual", ...m }]));
    for (const m of memberDocs) {
      const card = cards.get(m.id);
      byId.set(m.id, {
        kind: "card",
        clientId: m.id,
        name: m.data().name as string,
        cardSlug: card?.advisorSlug ?? null,
        cardStatus: card?.status ?? null,
        webPhotoUrl: photos[m.id] ?? null,
        archived: !!m.data().deletedAt,
      });
    }
    // Kdo by v pořadí chyběl, nesmí ze seznamu zmizet: jde na konec.
    const ids = [...new Set([...order, ...byId.keys()])];
    team = { name, members: ids.map((key) => byId.get(key)).filter((m): m is TeamMemberView => !!m) };
  }

  return {
    lead: {
      clientId: id,
      name: data.name as string,
      cardSlug: activeCard(own as TeamInstance[])?.advisorSlug ?? null,
      webPhotoUrl: teamOf(data).photos[id] ?? null,
    },
    team,
    memberOf: leadDoc?.exists
      ? {
          clientId: leadDoc.id,
          name: leadDoc.data()!.name as string,
          teamName: teamOf(leadDoc.data()!).name,
          archived: !!leadDoc.data()!.deletedAt,
        }
      : null,
    webs: webHosts(own),
  };
}

/** Klienti s aktivní vizitkou mimo tento tým; obsazené s důvodem. */
export async function listTeamCandidates(leadId: string): Promise<TeamCandidate[]> {
  const db = getAdminFirestore();
  const [snap, instances] = await Promise.all([clients(db).get(), instancesByClient(db)]);
  const all = new Map(snap.docs.map((d) => [d.id, d.data()]));
  const result: TeamCandidate[] = [];
  for (const [id, d] of all) {
    if (id === leadId || d.deletedAt || d.teamLeadId === leadId) continue;
    const card = activeCard(instances.get(id) ?? []);
    if (!card) continue;
    result.push({
      clientId: id,
      name: d.name as string,
      cardSlug: card.advisorSlug!,
      cardStatus: card.status ?? "setup",
      taken: d.teamLeadId ? `v týmu ${officeLabel(all.get(d.teamLeadId))}` : d.team ? "ředitel kanceláře" : null,
    });
  }
  return result.sort((a, b) => Number(!!a.taken) - Number(!!b.taken) || a.name.localeCompare(b.name, "cs"));
}

const manualPhotoPath = (leadId: string, memberId: string) => `teams/${leadId}/${memberId}.webp`;
/** Adresa fotky jde přes HUB na web, id člena v ní být nesmí, proto jen otisk. */
const webPhotoPath = (leadId: string, clientId: string) =>
  `teams/${leadId}/web/${createHash("sha256").update(clientId).digest("hex").slice(0, 24)}.webp`;

/** Uloží hotový webp a vrátí veřejnou adresu. Nové nahrání mění token, aby web nedržel starou fotku. */
async function uploadPhoto(path: string, webp: Buffer): Promise<string> {
  const bucket = getAdminStorage().bucket();
  const token = crypto.randomUUID();
  await bucket.file(path).save(webp, {
    resumable: false,
    contentType: "image/webp",
    metadata: { cacheControl: "public, max-age=31536000", metadata: { firebaseStorageDownloadTokens: token } },
  });
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

/** Fotky bereme jen z vlastního úložiště tohoto týmu (POST …/team/photo). */
function photoPrefix(leadId: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${getAdminStorage().bucket().name}/o/${encodeURIComponent(`teams/${leadId}/`)}`;
}

async function leadInTx(tx: Transaction, db: Firestore, id: string) {
  const ref = clients(db).doc(id);
  const snap = await tx.get(ref);
  if (!snap.exists) throw new TeamError("Klient nenalezen", 404);
  return { ref, data: snap.data()! };
}

/** Uloží (a když není, založí) tým ředitele a přepíše `teamLeadId` přidaným a odebraným. */
export async function saveOfficeTeam(leadId: string, input: OfficeTeamInput, uid: string): Promise<void> {
  const db = getAdminFirestore();
  const prefix = input.manual.some((m) => m.photoUrl) ? photoPrefix(leadId) : "";
  if (input.manual.some((m) => m.photoUrl && !m.photoUrl.startsWith(prefix))) {
    throw new TeamError("Neplatná adresa fotky, nahrajte ji znovu.");
  }

  const result = await db.runTransaction(async (tx) => {
    const { ref, data } = await leadInTx(tx, db, leadId);
    const current = await tx.get(clients(db).where("teamLeadId", "==", leadId));
    const currentIds = current.docs.map((d) => d.id);
    const added = clientIdsIn(input).filter((id) => !currentIds.includes(id) && id !== leadId);

    const addedDocs = added.length > 0 ? await tx.getAll(...added.map((id) => clients(db).doc(id))) : [];
    const instances = new Map<string, TeamInstance[]>();
    for (const id of added) {
      const snap = await tx.get(db.collection("instances").where("clientId", "==", id));
      instances.set(id, snap.docs.map((d) => d.data() as TeamInstance));
    }
    // Názvy cizích kanceláří do chybové hlášky.
    const otherLeads = [
      ...new Set([data.teamLeadId, ...addedDocs.map((d) => d.data()?.teamLeadId)].filter((id): id is string => !!id && id !== leadId)),
    ];
    const leadDocs = otherLeads.length > 0 ? await tx.getAll(...otherLeads.map((id) => clients(db).doc(id))) : [];

    const plan = planTeam({
      lead: toClient(leadId, data),
      input,
      currentMemberIds: currentIds,
      clients: new Map(addedDocs.filter((d) => d.exists).map((d) => [d.id, toClient(d.id, d.data()!)])),
      hasCard: (id) => !!activeCard(instances.get(id) ?? []),
      officeOf: (id) => officeLabel(leadDocs.find((d) => d.id === id)?.data()),
    });

    const { manual: before, photos } = teamOf(data);
    const kept = keptPhotos(photos, leadId, plan.order);
    tx.update(ref, {
      team: {
        ...(input.name ? { name: input.name } : {}),
        order: plan.order,
        // Firestore nebere undefined, prázdná pole se neukládají.
        manual: plan.manual.map((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined))),
        ...(Object.keys(kept).length > 0 ? { photos: kept } : {}),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: uid,
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    for (const id of plan.add) tx.update(clients(db).doc(id), { teamLeadId: leadId, updatedAt: FieldValue.serverTimestamp() });
    for (const id of plan.remove) tx.update(clients(db).doc(id), { teamLeadId: null, updatedAt: FieldValue.serverTimestamp() });

    const keptManual = new Set(plan.manual.map((m) => m.id));
    const beforeManual = new Set(before.map((m) => m.id));
    return {
      created: !data.team,
      office: officeLabel(data),
      add: plan.add.map((id) => ({ id, name: addedDocs.find((d) => d.id === id)!.data()!.name as string })),
      remove: plan.remove.map((id) => ({ id, name: current.docs.find((d) => d.id === id)!.data().name as string })),
      addManual: plan.manual.filter((m) => !beforeManual.has(m.id)).map((m) => m.name),
      removeManual: before.filter((m) => !keptManual.has(m.id)),
      removePhotos: Object.keys(photos).filter((id) => !kept[id]),
    };
  });

  const changes = [
    result.created && "Nastaven jako ředitel kanceláře",
    listText("Do týmu kanceláře přidáni", [...result.add.map((m) => m.name), ...result.addManual]),
    listText("Z týmu kanceláře odebráni", [...result.remove.map((m) => m.name), ...result.removeManual.map((m) => m.name)]),
  ].filter((t): t is string => !!t);
  await logQuietly([
    ...changes.map((text) => ({ id: leadId, text })),
    ...result.add.map((m) => ({ id: m.id, text: `Přidán do týmu kanceláře ${result.office}` })),
    ...result.remove.map((m) => ({ id: m.id, text: `Odebrán z týmu kanceláře ${result.office}` })),
  ], uid);
  await deletePhotos([
    ...result.removeManual.map((m) => manualPhotoPath(leadId, m.id)),
    ...result.removePhotos.map((id) => webPhotoPath(leadId, id)),
  ]);
}

/** Zruší tým a uvolní všechny členy. Vrací, kolik se jich s vizitkou uvolnilo. */
export async function deleteOfficeTeam(leadId: string, uid: string): Promise<number> {
  const db = getAdminFirestore();
  const { members, manual, photos, office } = await db.runTransaction(async (tx) => {
    const { ref, data } = await leadInTx(tx, db, leadId);
    if (!data.team) throw new TeamError("Klient není ředitel kanceláře", 404);
    const current = await tx.get(clients(db).where("teamLeadId", "==", leadId));
    tx.update(ref, { team: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
    for (const doc of current.docs) tx.update(doc.ref, { teamLeadId: null, updatedAt: FieldValue.serverTimestamp() });
    return {
      members: current.docs.map((d) => d.id),
      manual: teamOf(data).manual,
      photos: Object.keys(teamOf(data).photos),
      office: officeLabel(data),
    };
  });
  await logQuietly([
    { id: leadId, text: "Tým kanceláře zrušen" },
    ...members.map((id) => ({ id, text: `Odebrán z týmu kanceláře ${office} (tým zrušen)` })),
  ], uid);
  await deletePhotos([
    ...manual.map((m) => manualPhotoPath(leadId, m.id)),
    ...photos.map((id) => webPhotoPath(leadId, id)),
  ]);
  return members.length;
}

/**
 * Uloží fotku ručního člena (hotový webp) a vrátí veřejnou adresu. Už uloženému
 * členovi se adresa rovnou přepíše, stará po nahrání neplatí. Vrací i to,
 * jestli se tým změnil.
 */
export async function saveTeamPhoto(leadId: string, memberId: string, webp: Buffer): Promise<{ url: string; changed: boolean }> {
  const db = getAdminFirestore();
  const ref = clients(db).doc(leadId);
  const lead = await ref.get();
  if (!lead.exists || !lead.data()?.team) throw new TeamError("Klient není ředitel kanceláře", 404);

  const url = await uploadPhoto(manualPhotoPath(leadId, memberId), webp);

  const changed = await db.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    const manual = data?.team ? teamOf(data).manual : [];
    if (!manual.some((m) => m.id === memberId)) return false;
    tx.update(ref, { "team.manual": manual.map((m) => (m.id === memberId ? { ...m, photoUrl: url } : m)), "team.updatedAt": FieldValue.serverTimestamp() });
    return true;
  });
  return { url, changed };
}

/** Tým, do kterého klient patří jako ředitel nebo člen s vizitkou; jinak chyba. */
async function teamWithClient(tx: Transaction, db: Firestore, leadId: string, clientId: string) {
  const { ref, data } = await leadInTx(tx, db, leadId);
  if (!data.team) throw new TeamError("Klient není ředitel kanceláře", 404);
  if (clientId !== leadId && (await tx.get(clients(db).doc(clientId))).data()?.teamLeadId !== leadId) {
    throw new TeamError("Poradce v tomto týmu není.", 409);
  }
  return { ref, photos: teamOf(data).photos };
}

/** Fotka ředitele nebo člena s vizitkou jen na web. Vizitka se nemění. */
export async function saveWebPhoto(leadId: string, clientId: string, webp: Buffer, uid: string): Promise<string> {
  const db = getAdminFirestore();
  await db.runTransaction((tx) => teamWithClient(tx, db, leadId, clientId));
  const path = webPhotoPath(leadId, clientId);
  const url = await uploadPhoto(path, webp);
  try {
    await db.runTransaction(async (tx) => {
      const { ref, photos } = await teamWithClient(tx, db, leadId, clientId);
      tx.update(ref, { "team.photos": { ...photos, [clientId]: url }, "team.updatedAt": FieldValue.serverTimestamp(), "team.updatedBy": uid });
    });
  } catch (error) {
    // Mezitím z týmu odešel: fotka na veřejné adrese nezůstane.
    if (error instanceof TeamError) await deletePhotos([path]);
    throw error;
  }
  return url;
}

/** Odebere fotku na web, web se vrátí k fotce z vizitky. */
export async function deleteWebPhoto(leadId: string, clientId: string, uid: string): Promise<void> {
  const db = getAdminFirestore();
  await db.runTransaction(async (tx) => {
    const { ref, photos } = await teamWithClient(tx, db, leadId, clientId);
    const rest = Object.fromEntries(Object.entries(photos).filter(([id]) => id !== clientId));
    tx.update(ref, { "team.photos": rest, "team.updatedAt": FieldValue.serverTimestamp(), "team.updatedBy": uid });
  });
  await deletePhotos([webPhotoPath(leadId, clientId)]);
}

const listText = (label: string, names: string[]) => (names.length > 0 ? `${label}: ${names.join(", ")}` : null);

/** Tým už je uložený, chybějící záznam v aktivitě nesmí vrátit chybu. */
async function logQuietly(entries: { id: string; text: string }[], actorUid: string) {
  const results = await Promise.allSettled(
    entries.map((e) => logActivity({ entityType: "client", entityId: e.id, kind: "system", text: e.text, actorUid }))
  );
  for (const r of results) if (r.status === "rejected") console.error("[office-team] aktivita se nezapsala", r.reason);
}

/** Fotky odebraných členů na veřejné adrese nezůstávají. */
async function deletePhotos(paths: string[]) {
  if (paths.length === 0) return;
  const bucket = getAdminStorage().bucket();
  const results = await Promise.allSettled(paths.map((path) => bucket.file(path).delete({ ignoreNotFound: true })));
  for (const r of results) if (r.status === "rejected") console.error("[office-team] fotku nejde smazat", r.reason);
}

// ---------------------------------------------------------------------------
// Obnova webu kanceláře (A5)
// ---------------------------------------------------------------------------

const REFRESH_TIMEOUT_MS = 4000;

/** Domény nearchivovaných webů klienta. */
function webHosts(instances: DocumentData[]): string[] {
  const hosts = instances
    .filter((d) => d.type === "web" && !d.deletedAt && typeof d.domain === "string")
    .map((d) => normalizeHost(d.domain as string))
    .filter((h): h is string => !!h);
  return [...new Set(hosts)];
}

/**
 * Řekne webu kanceláře, ať si tým znovu stáhne z HUBu (`POST /api/revalidate/team`
 * ve spx-dbw). Bez klíče a bez těla, nic nemění. Chyba se jen zaloguje, web se
 * do 15 minut obnoví sám.
 */
export async function refreshOfficeWeb(leadId: string): Promise<void> {
  try {
    const snap = await getAdminFirestore().collection("instances").where("clientId", "==", leadId).get();
    await Promise.all(
      webHosts(snap.docs.map((d) => d.data())).map(async (host) => {
        try {
          const res = await fetch(`https://${host}/api/revalidate/team`, {
            method: "POST",
            signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
          });
          if (!res.ok) console.warn(`Office web refresh ${host}: HTTP ${res.status}`);
        } catch (error) {
          console.warn(`Office web refresh ${host} failed:`, error instanceof Error ? error.message : error);
        }
      })
    );
  } catch (error) {
    console.warn("Office web refresh failed:", error);
  }
}

/** Až po odeslání odpovědi, uživatel na web nečeká. */
export function scheduleOfficeWebRefresh(leadId: string): void {
  after(() => refreshOfficeWeb(leadId));
}
