import { NextResponse } from "next/server";
import { z } from "zod";
import { TeamError } from "@/lib/office-team";

/** Chyba z API týmu kanceláře → HTTP odpověď se srozumitelnou hláškou. */
export function teamErrorResponse(error: unknown) {
  if (error instanceof TeamError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof z.ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message ?? "Neplatná data" }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  if (message === "Unauthorized") return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  if (message.startsWith("Forbidden")) return NextResponse.json({ error: "Nemáte oprávnění" }, { status: 403 });
  console.error("[office-team]", error);
  return NextResponse.json({ error: "Nepodařilo se uložit, zkuste to znovu" }, { status: 500 });
}
