import { NextResponse } from "next/server";
import { errorStatus, requireOwnInvoicing } from "@/lib/own-invoicing";

const ARES_URL = "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty";

interface AresSidlo {
  nazevUlice?: string;
  nazevCastiObce?: string;
  nazevObce?: string;
  cisloDomovni?: number;
  cisloOrientacni?: number;
  cisloOrientacniPismeno?: string;
  psc?: number;
}

/** „Budějovická 778/3a“; obec bez ulic → část obce s číslem popisným. */
function street(s: AresSidlo): string {
  const orient = s.cisloOrientacni ? `/${s.cisloOrientacni}${s.cisloOrientacniPismeno ?? ""}` : "";
  const num = s.cisloDomovni ? `${s.cisloDomovni}${orient}` : "";
  return [s.nazevUlice ?? s.nazevCastiObce ?? s.nazevObce, num].filter(Boolean).join(" ");
}

/** Odběratel podle IČO z ARES (veřejný registr, bez klíče). */
export async function GET(request: Request) {
  try {
    await requireOwnInvoicing();
    const ico = (new URL(request.url).searchParams.get("ico") ?? "").replace(/\s/g, "");
    if (!/^\d{8}$/.test(ico)) return NextResponse.json({ error: "IČO má 8 číslic" }, { status: 400 });

    const res = await fetch(`${ARES_URL}/${ico}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return NextResponse.json({ error: "Subjekt s tímto IČO v ARES není" }, { status: 404 });
    if (!res.ok) return NextResponse.json({ error: "ARES teď neodpovídá, zkuste to za chvíli" }, { status: 502 });
    const data = (await res.json()) as { obchodniJmeno?: string; dic?: string; sidlo?: AresSidlo };
    const sidlo = data.sidlo ?? {};
    const psc = sidlo.psc ? String(sidlo.psc).padStart(5, "0") : "";

    return NextResponse.json({
      name: data.obchodniJmeno ?? "",
      ico,
      dic: data.dic ?? "",
      street: street(sidlo),
      zip: psc ? `${psc.slice(0, 3)} ${psc.slice(3)}` : "",
      city: sidlo.nazevObce ?? "",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: errorStatus(message, 502) });
  }
}
