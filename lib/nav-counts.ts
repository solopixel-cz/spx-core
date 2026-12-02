import { getAdminFirestore } from "@/lib/firebase/admin";
import { addDays, pragueDay, pragueMidnight } from "@/lib/calendar";
import type { UserRole } from "@/lib/nav";

/** Počty v odznacích bočního panelu: href položky → počet věcí, které čekají na akci. */
export type NavCounts = Partial<Record<string, number>>;

const TERMINAL_PROSPECT = ["converted", "not_interested", "unreachable"];
const DONE_TICKET = ["resolved", "closed"];

const toDate = (v: unknown): Date | undefined => (v as { toDate?: () => Date } | null | undefined)?.toDate?.();

/**
 * Stejná čísla jako na dashboardu, jen to, co chce akci:
 * - Oslovení: follow-upy na dnešek a po termínu (obchodník jen svoje),
 * - Podklady: nezpracované podklady,
 * - Backlog: klient napsal v HUBu a čeká na odpověď,
 * - Fakturace: faktury po splatnosti.
 * Chyba dotazu odznak jen schová, panel kvůli ní nespadne.
 */
export async function loadNavCounts(uid: string, role: UserRole): Promise<NavCounts> {
  const db = getAdminFirestore();
  const staff = role !== "sales";
  const tomorrow = pragueMidnight(addDays(pragueDay(new Date()), 1));
  const safe = <T>(p: Promise<T>) => p.catch(() => null);

  const [prospects, submissions, tickets, invoices] = await Promise.all([
    safe(db.collection("prospects").where("nextFollowUpAt", "<", tomorrow).select("status", "deletedAt", "ownerUid").get()),
    staff ? safe(db.collection("card-submissions").select("processedAt").get()) : null,
    staff ? safe(db.collection("tickets").where("lastMessageFrom", "==", "client").select("status", "deletedAt", "source").get()) : null,
    staff ? safe(db.collection("invoices").where("status", "in", ["sent", "overdue"]).select("status", "dueAt").get()) : null,
  ]);

  const now = new Date();
  const counts: NavCounts = {};
  if (prospects) {
    counts["/prospects"] = prospects.docs.filter((d) => {
      const p = d.data();
      return !p.deletedAt && !TERMINAL_PROSPECT.includes(p.status as string) && (staff || p.ownerUid === uid);
    }).length;
  }
  if (submissions) counts["/submissions"] = submissions.docs.filter((d) => !d.data().processedAt).length;
  if (tickets) {
    counts["/backlog"] = tickets.docs.filter((d) => {
      const t = d.data();
      return !t.deletedAt && t.source === "hub" && !DONE_TICKET.includes(t.status as string);
    }).length;
  }
  if (invoices) {
    counts["/invoices"] = invoices.docs.filter((d) => {
      const due = toDate(d.data().dueAt);
      return d.data().status === "overdue" || (!!due && due < now);
    }).length;
  }
  return counts;
}
