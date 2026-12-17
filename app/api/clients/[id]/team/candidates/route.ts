import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { listTeamCandidates } from "@/lib/office-team-store";
import { teamErrorResponse } from "@/lib/office-team-api";

// GET /api/clients/[id]/team/candidates: klienti s aktivní vizitkou pro výběr do týmu, obsazení s důvodem
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("admin", "member");
    return NextResponse.json({ candidates: await listTeamCandidates((await params).id) });
  } catch (error) {
    return teamErrorResponse(error);
  }
}
