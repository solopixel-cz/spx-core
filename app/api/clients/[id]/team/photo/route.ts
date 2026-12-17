import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { requireRole } from "@/lib/auth";
import { TeamError } from "@/lib/office-team";
import { manualMemberIdSchema, teamClientIdSchema, TEAM_PHOTO_MAX_BYTES } from "@/lib/schemas/office-team";
import { deleteWebPhoto, saveTeamPhoto, saveWebPhoto, scheduleOfficeWebRefresh } from "@/lib/office-team-store";
import { teamErrorResponse } from "@/lib/office-team-api";

const SIZE = 600;

/** Ořez na čtverec 600×600 webp. Typ se pozná z obsahu, ne z hlavičky. */
async function toSquareWebp(file: File): Promise<Buffer> {
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()));
    const { format } = await image.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") throw new Error(`format ${format}`);
    return await image
      .rotate() // fotky z telefonu mají otočení jen v EXIF
      .resize(SIZE, SIZE, { fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new TeamError("Nahrajte fotku ve formátu JPG, PNG nebo WebP");
  }
}

type Context = { params: Promise<{ id: string }> };

// POST /api/clients/[id]/team/photo: multipart `file` a buď `memberId` (ruční člen),
// nebo `clientId` (ředitel či člen s vizitkou, fotka jen na web) → { url }
export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireRole("admin", "member");
    const { id } = await params;
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const forClient = form?.has("clientId") ?? false;
    const targetId = forClient ? teamClientIdSchema.parse(form?.get("clientId")) : manualMemberIdSchema.parse(form?.get("memberId"));
    if (!(file instanceof File) || file.size === 0) throw new TeamError("Chybí fotka");
    if (file.size > TEAM_PHOTO_MAX_BYTES) throw new TeamError("Fotka může mít nejvýš 2 MB");

    const webp = await toSquareWebp(file);
    const { url, changed } = forClient
      ? { url: await saveWebPhoto(id, targetId, webp, user.uid), changed: true }
      : await saveTeamPhoto(id, targetId, webp);
    if (changed) {
      scheduleOfficeWebRefresh(id);
      revalidatePath(`/clients/${id}`);
    }
    return NextResponse.json({ url });
  } catch (error) {
    return teamErrorResponse(error);
  }
}

// DELETE /api/clients/[id]/team/photo?clientId=: odebere fotku na web, web vezme zase fotku z vizitky
export async function DELETE(request: Request, { params }: Context) {
  try {
    const user = await requireRole("admin", "member");
    const { id } = await params;
    await deleteWebPhoto(id, teamClientIdSchema.parse(new URL(request.url).searchParams.get("clientId")), user.uid);
    scheduleOfficeWebRefresh(id);
    revalidatePath(`/clients/${id}`);
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    return teamErrorResponse(error);
  }
}
