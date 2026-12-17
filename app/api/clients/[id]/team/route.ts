import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { officeTeamInputSchema } from "@/lib/schemas/office-team";
import { deleteOfficeTeam, getOfficeTeam, saveOfficeTeam, scheduleOfficeWebRefresh } from "@/lib/office-team-store";
import { teamErrorResponse } from "@/lib/office-team-api";

type Context = { params: Promise<{ id: string }> };

// GET /api/clients/[id]/team: tým ředitele, členové v pořadí (`team: null` = není ředitel)
export async function GET(_request: Request, { params }: Context) {
  try {
    await requireRole("admin", "member");
    const view = await getOfficeTeam((await params).id);
    if (!view) return NextResponse.json({ error: "Klient nenalezen" }, { status: 404 });
    return NextResponse.json(view);
  } catch (error) {
    return teamErrorResponse(error);
  }
}

// PUT /api/clients/[id]/team: uloží název, pořadí a ruční členy, klientům nastaví / vynuluje teamLeadId
export async function PUT(request: Request, { params }: Context) {
  try {
    const user = await requireRole("admin", "member");
    const { id } = await params;
    const input = officeTeamInputSchema.parse(await request.json().catch(() => null));
    await saveOfficeTeam(id, input, user.uid);
    scheduleOfficeWebRefresh(id);
    revalidatePath("/clients", "layout");
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    return teamErrorResponse(error);
  }
}

// DELETE /api/clients/[id]/team: zruší tým a uvolní členy
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await requireRole("admin", "member");
    const { id } = await params;
    const released = await deleteOfficeTeam(id, user.uid);
    scheduleOfficeWebRefresh(id);
    revalidatePath("/clients", "layout");
    return NextResponse.json({ status: "ok", released });
  } catch (error) {
    return teamErrorResponse(error);
  }
}
