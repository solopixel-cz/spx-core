import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { buildCardsMap, CardsMapShrinkError, syncProjectDomains, writeCardsMap } from "@/lib/card-deploy";
import { vercelConfigured } from "@/lib/vercel";

// POST /api/instances/sync — přepíše mapu vizitek v Global Config a dorovná
// domény všech vizitek v projektu (oprava po ruční změně ve Vercelu).
// Body `{ force: true }` vypne pojistku proti vyřazení víc vizitek najednou (409 `cards-shrink`).
export async function POST(request: Request) {
  try {
    await requireRole("admin");
    if (!vercelConfigured()) {
      return NextResponse.json({ error: "Vercel není napojený (chybí env)" }, { status: 400 });
    }
    const body = (await request.json().catch(() => ({}))) as { force?: unknown };
    const db = getAdminFirestore();
    const map = await buildCardsMap(db);

    // Nejdřív mapa s pojistkou: z jiné databáze se nemají přidávat ani domény.
    const warnings = await writeCardsMap(map, { force: body.force === true });
    for (const [slug, card] of Object.entries(map.cards)) {
      const hosts = Object.keys(map.hosts).filter((h) => map.hosts[h] === slug);
      warnings.push(...(await syncProjectDomains([], hosts, card.primaryHost)));
    }

    return NextResponse.json({
      status: "ok",
      cards: Object.keys(map.cards).length,
      hosts: Object.keys(map.hosts).length,
      warnings,
    });
  } catch (error) {
    if (error instanceof CardsMapShrinkError) {
      return NextResponse.json({ error: error.message, code: "cards-shrink" }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message === "Unauthorized" ? 401 : message.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
