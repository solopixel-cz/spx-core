import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import { SENDER_DOMAIN } from "@/lib/email";

// PATCH /api/users/[id] — update role, deactivate, sender or Moje fakturace (admin only)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("admin");

    const { id } = await params;
    const body = (await request.json()) as {
      role?: "admin" | "member" | "sales";
      active?: boolean;
      senderEmail?: string | null;
      senderName?: string | null;
      ownInvoicing?: boolean;
    };

    const auth = getAdminAuth();
    const db = getAdminFirestore();
    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (body.role) {
      await auth.setCustomUserClaims(id, { role: body.role });
      updates.role = body.role;
    }

    if (typeof body.active === "boolean") {
      await auth.updateUser(id, { disabled: !body.active });
      updates.active = body.active;
    }

    if (body.senderEmail !== undefined) {
      if (body.senderEmail && !body.senderEmail.endsWith(`@${SENDER_DOMAIN}`)) {
        return NextResponse.json(
          { error: `E-mail odesílatele musí být na doméně @${SENDER_DOMAIN}` },
          { status: 400 }
        );
      }
      updates.senderEmail = body.senderEmail || null;
    }

    if (body.senderName !== undefined) {
      updates.senderName = body.senderName || null;
    }

    // Moje fakturace pod vlastním IČO (/my-invoices); obchodník ji neotevře ani se zapnutou (jen admin/member).
    if (typeof body.ownInvoicing === "boolean") {
      const role = (await db.collection("users").doc(id).get()).data()?.role;
      if (body.ownInvoicing && role !== "admin" && role !== "member") {
        return NextResponse.json({ error: "Moje fakturace jde zapnout jen administrátorovi nebo členovi" }, { status: 400 });
      }
      updates.ownInvoicing = body.ownInvoicing;
    }

    await db.collection("users").doc(id).update(updates);

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("Unauthorized") || message.includes("Forbidden")) {
      return NextResponse.json({ error: message }, { status: 403 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
