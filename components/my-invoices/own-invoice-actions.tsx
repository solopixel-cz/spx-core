"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Loader2,
  MoreHorizontal,
  Pencil,
  Stamp,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Action = "issue" | "paid" | "unpaid" | "cancelled" | "delete";

const DONE: Record<Action, string> = {
  issue: "Faktura vystavena",
  paid: "Faktura zaplacena",
  unpaid: "Faktura vrácena mezi nezaplacené",
  cancelled: "Faktura stornována",
  delete: "Koncept smazán",
};

/** Volání API faktury z Mojí fakturace; vrací true, když se akce povedla. */
export async function ownInvoiceAction(id: string, action: Action): Promise<boolean> {
  try {
    const res =
      action === "delete"
        ? await fetch(`/api/my-invoices/${id}`, { method: "DELETE" })
        : await fetch(`/api/my-invoices/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error);
    toast.success(action === "issue" && body.number ? `Faktura ${body.number} vystavena` : DONE[action]);
    return true;
  } catch (err) {
    toast.error(err instanceof Error && err.message ? err.message : "Akce se nezdařila");
    return false;
  }
}

/**
 * Akce faktury: hlavní podle stavu jako tlačítko (koncept → Vystavit,
 * nezaplacená → Zaplaceno), zbytek v menu „⋯“. Storno a smazání konceptu
 * se potvrzují na místě.
 */
export function OwnInvoiceActions({
  invoice,
  detail = false,
  className,
}: {
  invoice: { id: string; status: string; number: string | null };
  /** Na detailu bez odkazu „Otevřít detail“. */
  detail?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [confirm, setConfirm] = useState<null | "cancelled" | "delete">(null);
  const { id, status } = invoice;
  const draft = status === "draft";
  const open = status === "sent" || status === "overdue";

  async function run(action: Action) {
    setBusy(action);
    const ok = await ownInvoiceAction(id, action);
    setBusy(null);
    setConfirm(null);
    if (ok && action === "delete" && detail) router.push("/my-invoices");
    else if (ok) router.refresh();
  }

  const spinner = <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />;

  if (confirm) {
    return (
      <div className={cn("flex items-center justify-end gap-1.5", className)} data-no-row-nav>
        <span className="text-xs text-muted-foreground">
          {confirm === "delete" ? "Smazat koncept?" : "Stornovat?"}
        </span>
        <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => run(confirm)}>
          {busy === confirm && spinner}
          Potvrdit
        </Button>
        <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setConfirm(null)}>
          Zrušit
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center justify-end gap-1", className)} data-no-row-nav>
      {draft && (
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => run("issue")}>
          {busy === "issue" ? spinner : <Stamp className="mr-1 h-3.5 w-3.5" />}
          Vystavit
        </Button>
      )}
      {open && (
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => run("paid")}>
          {busy === "paid" ? spinner : <Check className="mr-1 h-3.5 w-3.5" />}
          Zaplaceno
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Další akce" disabled={busy !== null}>
              {busy === "unpaid" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => window.open(`/api/my-invoices/${id}/pdf`, "_blank", "noopener")}>
            <FileText /> {draft ? "Náhled PDF" : "Otevřít PDF"}
          </DropdownMenuItem>
          {!draft && (
            <>
              <DropdownMenuItem onClick={() => (window.location.href = `/api/my-invoices/${id}/pdf?download=1`)}>
                <Download /> Stáhnout PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => (window.location.href = `/api/my-invoices/${id}/isdoc`)}>
                <FileCode2 /> Stáhnout ISDOC
              </DropdownMenuItem>
            </>
          )}
          {draft && (
            <DropdownMenuItem onClick={() => router.push(`/my-invoices/${id}/edit`)}>
              <Pencil /> Upravit
            </DropdownMenuItem>
          )}
          {!detail && (
            <DropdownMenuItem onClick={() => router.push(`/my-invoices/${id}`)}>
              <ExternalLink /> Otevřít detail
            </DropdownMenuItem>
          )}
          {status === "paid" && (
            <DropdownMenuItem onClick={() => run("unpaid")}>
              <Undo2 /> Není zaplacená
            </DropdownMenuItem>
          )}
          {(open || draft) && (
            <>
              <DropdownMenuSeparator />
              {open ? (
                <DropdownMenuItem variant="destructive" onClick={() => setConfirm("cancelled")}>
                  <X /> Stornovat
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem variant="destructive" onClick={() => setConfirm("delete")}>
                  <Trash2 /> Smazat koncept
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
