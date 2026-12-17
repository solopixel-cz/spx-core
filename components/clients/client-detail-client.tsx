"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Pencil,
  Archive,
  RotateCcw,
  Send,
  Loader2,
  Mail,
  Phone,
  Globe,
  FileText,
  Plus,
  Eye,
  Copy,
  ArrowRight,
  KanbanSquare,
  Repeat,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { cardPreviewUrl } from "@/lib/card-hosts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { InstancesTab } from "./instances-tab";
import { DomainsTab, type DomainData } from "./domains-tab";
import {
  renewalStatus,
  renewalLabel,
  domainHref,
} from "@/lib/domain-renewal";
import { AlertTriangle, Building2, ChevronDown, IdCard, Link2, UserCheck, UserPlus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActivityTab } from "./activity-tab";
import { TeamTab } from "./team-tab";
import type { OfficeTeamView } from "@/lib/office-team-store";
import { SubscriptionCard, type SubData } from "@/components/subscriptions/subscription-card";
import { ClientInvoicesTab } from "./client-invoices-tab";
import { ProjectsSection, type ProjectData } from "./projects-section";
import { ConfirmButton } from "@/components/confirm-button";
import { HubSection } from "./hub-features";
import { HUB_FEATURES, type HubFeature, type HubFeatures } from "@/lib/hub-features";
import { ticketStatusLabels, ticketTypeLabels } from "@/lib/ticket-labels";
import { greetingName } from "@/lib/marketing/personalize";
import { SendEmailDialog } from "./send-email-dialog";
import { StatusBadge } from "@/components/status-badge";
import { clientStatus, invoiceStatus, ticketPriority, type StatusColor } from "@/lib/status";
import { KpiCard, KpiGrid } from "@/components/kpi-card";
import { formatAmount, formatInvoiceDate } from "@/components/invoices/invoice-ui";
import { discountStatus } from "@/lib/discount";
import { subscriptionLabel } from "@/lib/plans";

interface ClientData {
  id: string;
  name: string;
  kind: "person" | "company";
  contactName?: string;
  /** Vlastní oslovení v 5. pádě. */
  greeting?: string;
  company?: string;
  ico?: string;
  /** IČO jen z podkladů, u klienta zatím uložené není. */
  icoFromSubmission?: boolean;
  dic?: string;
  billingStreet?: string;
  billingZip?: string;
  billingCity?: string;
  email: string;
  phone?: string;
  status: string;
  advisorSlug: string;
  notes?: string;
  salesOwnerUid: string | null;
  hubInvitedAt: string | null;
  hubLastSignInAt: string | null;
  hubFeatures: HubFeatures;
  deletedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface InstanceData {
  id: string;
  clientId: string;
  type: string;
  advisorSlug: string;
  hosting?: string;
  domain: string;
  status: string;
  repoUrl?: string;
  deployUrl?: string;
  features: string[];
  notes?: string;
  ga4PropertyId?: string;
  ga4ConnectedAt?: string | null;
  searchConsoleConnectedAt?: string | null;
}

interface ActivityData {
  id: string;
  kind: string;
  text: string;
  actorUid: string;
  createdAt: string | null;
}

interface InvoiceData {
  id: string;
  clientId: string;
  clientName: string;
  number: string;
  amount: number;
  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
  status: string;
}

const hubBadge: Record<string, { label: string; color: StatusColor }> = {
  in: { label: "V HUB", color: "green" },
  invited: { label: "Pozván do HUB", color: "gray" },
};


function getInitials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2)
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name[0] ?? "?").toUpperCase();
}

/** Kontaktní pill chip — s odkazem (mailto/tel/web) je klikatelný. */
/** „3 funkce“ / „bez funkcí“ pro čip HUBu v hlavičce. */
function hubFeatureCount(features: HubFeatures): string {
  const n = (Object.keys(HUB_FEATURES) as HubFeature[]).filter((f) => features[f]).length;
  if (n === 0) return "bez funkcí";
  return `${n} ${n === 1 ? "funkce" : n < 5 ? "funkce" : "funkcí"}`;
}

/** Expirace domény za názvem v čipu („· do 12. 3. 2027"), naléhavá červeně. */
function DomainExpiry({ domain }: { domain?: DomainData }) {
  if (!domain?.renewalAt) return null;
  const s = renewalStatus(domain.renewalAt);
  const alert = !domain.autoRenew && (s.level === "urgent" || s.level === "overdue");
  return (
    <span
      className={cn("text-muted-foreground", alert && "text-st-red-fg")}
      suppressHydrationWarning
    >
      {" · "}
      {s.level === "overdue" && !domain.autoRenew
        ? "po expiraci"
        : `do ${new Date(domain.renewalAt).toLocaleDateString("cs-CZ")}`}
    </span>
  );
}

const contactChipClass =
  "inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-[13px] font-semibold transition-colors duration-150 hover:border-foreground/40 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/** Kontaktní čip: s odkazem (mailto/tel/web) je klikatelný. */
function ContactChip({
  href,
  icon,
  children,
}: {
  href?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  if (href) {
    const external = href.startsWith("http");
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className={contactChipClass}
      >
        {icon}
        <span className="min-w-0 truncate">{children}</span>
      </a>
    );
  }
  return (
    <span className={cn(contactChipClass, "text-muted-foreground")}>
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

/** KPI karta jako tlačítko: tapnutí přepne na záložku. */
function KpiButton({ onClick, delay, children }: { onClick: () => void; delay: number; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ "--delay": `${delay}ms` } as React.CSSProperties}
      className="animate-rise min-w-0 rounded-2xl text-left outline-none transition-transform duration-150 hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-ring/35 [&>div]:h-full"
    >
      {children}
    </button>
  );
}

/** Počet za názvem záložky. */
function TabCount({ n }: { n: number }) {
  if (!n) return null;
  return <span className="text-muted-foreground tabular-nums">{n}</span>;
}

export function ClientDetailClient({
  client,
  instances,
  projects = [],
  domains = [],
  activities,
  subscriptions = [],
  invoices = [],
  tickets = [],
  salesUsers = [],
  officeTeam = null,
  userRole = "member" as "admin" | "member" | "sales",
}: {
  client: ClientData;
  instances: InstanceData[];
  projects?: ProjectData[];
  domains?: DomainData[];
  activities: ActivityData[];
  subscriptions?: SubData[];
  invoices?: InvoiceData[];
  tickets?: Array<{ id: string; type: string; title: string; priority: string; status: string; createdAt: string | null }>;
  salesUsers?: Array<{ id: string; displayName: string }>;
  /** Tým kanceláře; obchodník ho nedostává. */
  officeTeam?: OfficeTeamView | null;
  userRole?: "admin" | "member" | "sales";
}) {
  const isSales = userRole === "sales";
  const isAdminOrMember = !isSales;
  const isArchived = !!client.deletedAt;
  const isCompany = client.kind === "company";
  const router = useRouter();
  const [acting, setActing] = useState(false);
  const [sendEmailOpen, setSendEmailOpen] = useState(false);
  const [savingOwner, setSavingOwner] = useState(false);
  // Záložka žije v URL (`?tab=`), aby návrat z podstránek (úprava, nový ticket…) vedl zpět na ni.
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tab, setTabState] = useState(searchParams.get("tab") ?? "prehled");
  function setTab(next: string) {
    setTabState(next);
    router.replace(next === "prehled" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  }
  const base = `/clients/${client.id}`;

  // Souhrny pro přehledové dlaždice
  const openTickets = tickets.filter(
    (t) => !["resolved", "closed"].includes(t.status)
  ).length;
  const unpaidInvoices = invoices.filter(
    (i) => i.status === "sent" || i.status === "overdue"
  ).length;
  const overdueInvoices = invoices.filter((i) => i.status === "overdue").length;
  const primaryInstance = instances[0];
  // Vizitkové akce (podklady, předání) dávají smysl jen klientům s vizitkou.
  // Nový klient bez jakékoli služby je bere taky (onboarding vizitky začíná formulářem).
  const cardInstances = instances.filter((i) => i.type === "card");
  const hasCard = cardInstances.length > 0;
  const showCardActions = hasCard || (instances.length === 0 && projects.length === 0);
  // Náhled pro klienta (nahled.solopixel.cz/<slug>): slugy vizitek, u nového klienta bez instance slug z karty.
  const previewSlugs = [
    ...new Set(
      (hasCard
        ? cardInstances.map((i) => i.advisorSlug)
        : showCardActions
          ? [client.advisorSlug]
          : [])
        .map((s) => s?.trim())
        .filter((s): s is string => !!s)
    ),
  ];

  async function copyPreview(slug: string) {
    try {
      await navigator.clipboard.writeText(cardPreviewUrl(slug));
      toast.success("Odkaz na náhled zkopírován");
    } catch {
      toast.error("Odkaz se nepodařilo zkopírovat");
    }
  }
  // Do SoloPixel HUB smí každý, kdo u nás má vizitku nebo web.
  const hasHubService = instances.length > 0;
  // Tarify vizitky pro funkce HUBu vázané na tarif; obchodník předplatné nedostává, hlídá pak jen server.
  const cardPlans = isSales ? undefined : subscriptions.filter((s) => s.status !== "cancelled" && s.service === "card").map((s) => s.plan);
  const liveProjects = projects.filter((p) => p.status !== "cancelled");
  const openProjects = projects.filter((p) => p.status === "inquiry" || p.status === "in_progress");

  // Domény, kterým se blíží nebo prošlo obnovení (auto-renew se nepřipomíná).
  const domainAlerts = domains
    .map((d) => ({ d, s: renewalStatus(d.renewalAt) }))
    .filter(({ d, s }) => !d.autoRenew && (s.level === "urgent" || s.level === "overdue"))
    .sort((a, b) => (a.s.days ?? 0) - (b.s.days ?? 0));

  // Archivace kaskádně archivuje instance, zakázky, tickety a ruší předplatné.
  // Obnova klienta kaskádu nevrací, proto inline potvrzení místo „Vrátit zpět".
  async function handleArchive() {
    setActing(true);
    try {
      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive", collection: "clients", id: client.id }),
      });
      if (!res.ok) throw new Error();
      toast.success("Klient archivován");
      router.refresh();
    } catch {
      toast.error("Nepodařilo se archivovat");
    } finally {
      setActing(false);
    }
  }

  async function handleRestore() {
    setActing(true);
    try {
      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", collection: "clients", id: client.id }),
      });
      if (!res.ok) throw new Error();
      toast.success("Klient obnoven");
      router.refresh();
    } catch {
      toast.error("Nepodařilo se obnovit");
    } finally {
      setActing(false);
    }
  }

  // KPI Předplatné: měsíční částka běžících předplatných (po slevě, jak se fakturuje).
  const billedSubs = subscriptions.filter((s) => s.status !== "cancelled" && !s.internal);
  const monthlyTotal = billedSubs.reduce((sum, s) => {
    const promo = discountStatus(s);
    const discounted = !!s.discountPercent && promo?.kind !== "expired";
    return sum + (discounted ? Math.round(s.priceMonthly * (1 - s.discountPercent! / 100)) : s.priceMonthly);
  }, 0);
  const subsHint =
    billedSubs.length === 0
      ? "bez předplatného"
      : billedSubs.length === 1
        ? `${subscriptionLabel(billedSubs[0])} · ${billedSubs[0].billingCycle === "yearly" ? "ročně" : "měsíčně"}`
        : `${billedSubs.length} předplatná · měsíčně`;
  const recentInvoices = [...invoices]
    .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""))
    .slice(0, 3);
  const domainCount = domains.length + instances.filter((i) => !domains.some((d) => d.name === i.domain)).length;

  return (
    <div className="space-y-4">
      <Breadcrumbs
        backHref="/clients"
        items={[{ label: "Klienti", href: "/clients" }, { label: client.name }]}
        className="animate-rise"
      />

      {/* Archived banner */}
      {isArchived && (
        <div className="flex items-center justify-between rounded-2xl bg-[var(--st-yellow-bg)] p-4 text-[var(--st-yellow-fg)]">
          <div>
            <p className="text-sm font-bold">Archivováno</p>
            <p className="text-xs">
              {client.deletedAt ? new Date(client.deletedAt).toLocaleDateString("cs-CZ") : ""}
            </p>
          </div>
          {isAdminOrMember && (
            <Button variant="outline" size="sm" onClick={handleRestore} disabled={acting}>
              {acting ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              Obnovit
            </Button>
          )}
        </div>
      )}

      {/* Hlavička: avatar, jméno, stav, kontakty jako čipy, akce vpravo */}
      <div className="animate-rise rounded-2xl border bg-card p-5 [--delay:40ms]">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-mint-soft font-heading text-xl font-extrabold text-teal md:size-16 md:text-[22px]">
              {isCompany ? <Building2 className="size-7" /> : getInitials(client.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="font-heading text-2xl leading-[1.1] font-extrabold tracking-[-0.8px] md:text-[28px]">
                  {client.name}
                </h1>
                <StatusBadge map={clientStatus} value={client.status} />
                {client.hubLastSignInAt ? (
                  <StatusBadge map={hubBadge} value="in" />
                ) : (
                  client.hubInvitedAt && <StatusBadge map={hubBadge} value="invited" />
                )}
              </div>
              {(isCompany || client.company) && (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {isCompany ? `Firma${client.contactName ? ` · kontakt: ${client.contactName}` : ""}` : client.company}
                </p>
              )}

              {/* Kontakty a online přítomnost: na mobilu rovnou volat / psát / otevřít */}
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ContactChip href={`mailto:${client.email}`} icon={<Mail />}>
                  {client.email}
                </ContactChip>
                {client.phone && (
                  <ContactChip href={`tel:${client.phone.replace(/\s/g, "")}`} icon={<Phone />}>
                    {client.phone}
                  </ContactChip>
                )}
                {instances.map((inst) => (
                  <ContactChip
                    key={inst.id}
                    href={inst.deployUrl || `https://${inst.domain}`}
                    icon={inst.type === "card" ? <IdCard /> : <Globe />}
                  >
                    {inst.domain}
                    <DomainExpiry domain={domains.find((d) => d.name === inst.domain)} />
                  </ContactChip>
                ))}
                {domains
                  .filter((d) => !instances.some((i) => i.domain === d.name))
                  .map((d) => (
                    <ContactChip key={d.id} href={domainHref(d.name)} icon={<Link2 />}>
                      {d.name}
                      <DomainExpiry domain={d} />
                    </ContactChip>
                  ))}
                {/* Funkce HUBu se spravují v záložce Služby, tady jen souhrn. */}
                {(client.hubInvitedAt || hasHubService) && (
                  <button type="button" onClick={() => setTab("instance")} className={contactChipClass}>
                    <UserCheck />
                    <span className="min-w-0 truncate">HUB · {hubFeatureCount(client.hubFeatures)}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Akce: každá vede na vlastní routu (žádné modály) */}
          <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`${base}/edit`} />}>
              <Pencil />
              Upravit
            </Button>
            {previewSlugs.map((slug) => (
              <div key={slug} className="flex items-center">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-r-none"
                  nativeButton={false}
                  render={<a href={cardPreviewUrl(slug)} target="_blank" rel="noopener noreferrer" />}
                >
                  <Eye />
                  {previewSlugs.length > 1 ? `Náhled ${slug}` : "Náhled vizitky"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="-ml-px rounded-l-none pr-3 pl-2.5"
                  onClick={() => copyPreview(slug)}
                  aria-label="Kopírovat odkaz na náhled"
                  title="Kopírovat odkaz pro klienta"
                >
                  <Copy />
                </Button>
              </div>
            ))}
            {/* Všechno, co odchází klientovi e-mailem, v jednom menu */}
            {client.email && !isArchived && (showCardActions || hasHubService || isAdminOrMember) && (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                  <Send />
                  Odeslat klientovi
                  <ChevronDown className="text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-56">
                  {(showCardActions || hasCard) && (
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Vizitka</DropdownMenuLabel>
                      {showCardActions && (
                        <DropdownMenuItem onClick={() => router.push(`${base}/send/form`)}>
                          <FileText />
                          Formulář podkladů
                        </DropdownMenuItem>
                      )}
                      {hasCard && (
                        <DropdownMenuItem onClick={() => router.push(`${base}/send/deliver`)}>
                          <Send />
                          Předat vizitku
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                  )}
                  {hasHubService && (
                    <>
                      {(showCardActions || hasCard) && <DropdownMenuSeparator />}
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>SoloPixel HUB</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => router.push(`${base}/send/hub`)}>
                          <UserPlus />
                          {client.hubInvitedAt ? "Poslat pozvánku znovu" : "Pozvat do HUB"}
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </>
                  )}
                  {isAdminOrMember && (
                    <>
                      {(showCardActions || hasCard || hasHubService) && <DropdownMenuSeparator />}
                      <DropdownMenuItem onClick={() => setSendEmailOpen(true)}>
                        <Mail />
                        Poslat e-mail ze šablony
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {isAdminOrMember && client.email && !isArchived && (
              <SendEmailDialog
                open={sendEmailOpen}
                onOpenChange={setSendEmailOpen}
                clientId={client.id}
                clientEmail={client.email}
                defaultGreeting={greetingName(client)}
                defaultLink={instances.find((i) => i.deployUrl)?.deployUrl ?? ""}
              />
            )}
            {!isSales && !isArchived && (
              <Button nativeButton={false} render={<Link href={`/invoices/new?clientId=${client.id}`} />}>
                <Plus />
                Faktura
              </Button>
            )}
          </div>
        </div>

        {/* Připomínka obnovení domény: nejnaléhavější napřed, tapnutí na záložku Domény */}
        {domainAlerts.length > 0 && (
          <button
            type="button"
            onClick={() => setTab("domeny")}
            className="mt-4 flex w-full items-center gap-2 rounded-xl bg-[var(--st-yellow-bg)] px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--st-yellow-fg)] transition-opacity hover:opacity-90"
          >
            <AlertTriangle className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              {domainAlerts.length === 1
                ? `Obnovit doménu ${domainAlerts[0].d.name}, ${renewalLabel(domainAlerts[0].s)}`
                : `${domainAlerts.length} domén potřebuje obnovit`}
            </span>
          </button>
        )}
      </div>

      {/* KPI: tapnutí přepne na záložku */}
      <KpiGrid className={isSales ? "xl:grid-cols-2" : undefined}>
        {!isSales && (
          <KpiButton onClick={() => setTab("prehled")} delay={80}>
            <KpiCard icon={Repeat} label="Předplatné" value={formatAmount(monthlyTotal)} sub={subsHint} />
          </KpiButton>
        )}
        {!isSales && (
          <KpiButton onClick={() => setTab("faktury")} delay={120}>
            <KpiCard
              icon={FileText}
              label="Faktury"
              tone={overdueInvoices > 0 ? "alert" : "default"}
              value={unpaidInvoices}
              sub={overdueInvoices > 0 ? `${overdueInvoices} po splatnosti` : "nezaplacené"}
            />
          </KpiButton>
        )}
        <KpiButton onClick={() => setTab("tickety")} delay={160}>
          <KpiCard icon={KanbanSquare} label="Tickety" value={openTickets} sub="otevřené" />
        </KpiButton>
        <KpiButton onClick={() => setTab("instance")} delay={200}>
          <KpiCard
            icon={IdCard}
            label="Služby"
            value={instances.length + liveProjects.length}
            sub={
              openProjects.length > 0
                ? `Rozpracované zakázky: ${openProjects.length}`
                : (primaryInstance?.domain ?? (liveProjects.length > 0 ? "Jen zakázky" : "Žádná služba"))
            }
          />
        </KpiButton>
      </KpiGrid>

      {/* Záložky s počty */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as string)}>
        <TabsList>
          <TabsTrigger value="prehled">Přehled</TabsTrigger>
          <TabsTrigger value="instance">Služby<TabCount n={instances.length + liveProjects.length} /></TabsTrigger>
          {officeTeam && (
            <TabsTrigger value="tym">Tým kanceláře<TabCount n={officeTeam.team?.members.length ?? 0} /></TabsTrigger>
          )}
          <TabsTrigger value="domeny">Domény<TabCount n={domainCount} /></TabsTrigger>
          {!isSales && <TabsTrigger value="faktury">Faktury<TabCount n={invoices.length} /></TabsTrigger>}
          <TabsTrigger value="tickety">Tickety<TabCount n={openTickets} /></TabsTrigger>
          <TabsTrigger value="aktivita">Aktivita</TabsTrigger>
        </TabsList>

        <TabsContent value="prehled" className="mt-4 space-y-4">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {!isSales && (
              <SubscriptionCard
                clientId={client.id}
                subscriptions={subscriptions}
                instances={instances.map((i) => ({ id: i.id, type: i.type, domain: i.domain }))}
              />
            )}
            {!isSales && (
              <div className="rounded-2xl border bg-card p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Poslední faktury</h2>
                  {invoices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab("faktury")}
                      className="inline-flex items-center gap-1 text-sm font-bold text-teal hover:underline"
                    >
                      Všechny <ArrowRight className="size-3.5" />
                    </button>
                  )}
                </div>
                {recentInvoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Zatím žádná faktura</p>
                ) : (
                  <ul>
                    {recentInvoices.map((inv) => (
                      <li key={inv.id} className="border-b last:border-b-0">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 rounded-xl px-2 py-3 text-sm transition-colors duration-150 hover:bg-hover sm:grid-cols-[minmax(0,1fr)_100px_100px_auto]"
                        >
                          <span className="truncate font-bold tabular-nums">{inv.number}</span>
                          <span className="text-right font-semibold tabular-nums">{formatAmount(inv.amount)}</span>
                          <span className="hidden text-muted-foreground tabular-nums sm:block">{formatInvoiceDate(inv.issuedAt)}</span>
                          <StatusBadge map={invoiceStatus} value={inv.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="mb-3 font-heading text-lg font-extrabold tracking-[-0.3px]">Kontakty</h2>
              <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm [&_dd]:min-w-0 [&_dd]:font-semibold [&_dt]:text-muted-foreground">
                <dt>E-mail</dt>
                <dd className="truncate">{client.email}</dd>
                {client.phone && (
                  <>
                    <dt>Telefon</dt>
                    <dd className="tabular-nums">{client.phone}</dd>
                  </>
                )}
                {client.ico && (
                  <>
                    <dt>IČO</dt>
                    <dd className="tabular-nums">
                      {client.ico}
                      {client.icoFromSubmission && (
                        <span className="block text-xs font-normal text-muted-foreground">z podkladů, ke klientovi neuloženo</span>
                      )}
                    </dd>
                  </>
                )}
                {client.dic && (
                  <>
                    <dt>DIČ</dt>
                    <dd className="tabular-nums">{client.dic}</dd>
                  </>
                )}
                {(client.billingStreet || client.billingCity) && (
                  <>
                    <dt>Fakturační adresa</dt>
                    <dd>
                      {[client.billingStreet, [client.billingZip, client.billingCity].filter(Boolean).join(" ")]
                        .filter(Boolean)
                        .join(", ")}
                    </dd>
                  </>
                )}
                {hasCard && (
                  <>
                    <dt>Advisor Slug</dt>
                    <dd className="truncate">{client.advisorSlug || "—"}</dd>
                  </>
                )}
                <dt>HUB</dt>
                <dd>
                  {client.hubLastSignInAt
                    ? `aktivní, naposledy ${new Date(client.hubLastSignInAt).toLocaleDateString("cs-CZ")}`
                    : client.hubInvitedAt
                      ? `pozván ${new Date(client.hubInvitedAt).toLocaleDateString("cs-CZ")}`
                      : "nepozván"}
                </dd>
              </dl>
            </div>
            {!isSales && salesUsers.length > 0 && (
              <div className="rounded-2xl border bg-card p-5">
                <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Obchodní vlastník</h2>
                <p className="mt-0.5 text-[13.5px] text-muted-foreground">Obchodník, který má klienta na starosti.</p>
                <Select
                  items={{
                    none: "Bez vlastníka",
                    ...Object.fromEntries(
                      salesUsers.map((u) => [u.id, u.displayName])
                    ),
                  }}
                  value={client.salesOwnerUid ?? "none"}
                  disabled={savingOwner}
                  onValueChange={async (val) => {
                    const newUid = val === "none" ? null : val;
                    setSavingOwner(true);
                    try {
                      const res = await fetch(`/api/clients/${client.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ salesOwnerUid: newUid }),
                      });
                      if (!res.ok) throw new Error();
                      toast.success("Vlastník uložen");
                      router.refresh();
                    } catch {
                      toast.error("Nepodařilo se změnit vlastníka");
                    } finally {
                      setSavingOwner(false);
                    }
                  }}
                >
                  <SelectTrigger className="mt-3 w-full" aria-label="Obchodní vlastník">
                    {savingOwner && <Loader2 className="animate-spin" />}
                    <SelectValue placeholder="Vyberte obchodníka" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Bez vlastníka</SelectItem>
                    {salesUsers.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.displayName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          {client.notes && (
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">Poznámky</h2>
              <p className="mt-2 text-sm whitespace-pre-wrap">{client.notes}</p>
            </div>
          )}
          {isAdminOrMember && !isArchived && (
            <div className="flex justify-end">
              <ConfirmButton
                variant="ghost"
                size="sm"
                question="Archivovat i služby a tickety a zrušit předplatné?"
                confirmLabel="Archivovat"
                confirmPhrase={client.name}
                onConfirm={handleArchive}
                disabled={acting}
                className="text-muted-foreground"
              >
                {acting ? <Loader2 className="animate-spin" /> : <Archive />}
                Archivovat
              </ConfirmButton>
            </div>
          )}
        </TabsContent>

        <TabsContent value="instance" className="mt-4 space-y-8">
          {(client.hubInvitedAt || hasHubService) && (
            <HubSection
              clientId={client.id}
              features={client.hubFeatures}
              invitedAt={client.hubInvitedAt}
              lastSignInAt={client.hubLastSignInAt}
              inviteHref={client.email && !isArchived && hasHubService ? `${base}/send/hub` : undefined}
              plans={cardPlans}
            />
          )}
          <InstancesTab clientId={client.id} instances={instances} canDeploy={isAdminOrMember} />
          <ProjectsSection
            clientId={client.id}
            projects={projects}
            canManage={!isArchived}
            canInvoice={!isSales}
          />
        </TabsContent>

        {officeTeam && (
          <TabsContent value="tym" className="mt-4">
            <TeamTab clientId={client.id} view={officeTeam} readOnly={isArchived} />
          </TabsContent>
        )}

        <TabsContent value="domeny" className="mt-4">
          <DomainsTab
            clientId={client.id}
            domains={domains}
            canManage={!isArchived}
          />
        </TabsContent>

        {!isSales && (
          <TabsContent value="faktury" className="mt-4">
            <ClientInvoicesTab
              invoices={invoices}
              clientId={client.id}
              subscriptions={subscriptions}
            />
          </TabsContent>
        )}

        <TabsContent value="tickety" className="mt-4 space-y-4">
          {!isArchived && (
            <div className="flex justify-end">
              <Button size="sm" nativeButton={false} render={<Link href={`/backlog/new?clientId=${client.id}`} />}>
                <Plus className="mr-1.5 h-4 w-4" />
                Nový ticket
              </Button>
            </div>
          )}
          {tickets.length === 0 ? (
            <p className="text-muted-foreground">Žádné tickety</p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/backlog/${t.id}?from=client`}
                  className="block rounded-2xl border bg-card px-4 py-3.5 transition-colors duration-150 hover:bg-hover"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-bold">
                      {t.title}
                    </span>
                    <StatusBadge map={ticketPriority} value={t.priority} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{ticketTypeLabels[t.type] ?? t.type}</span>
                    <span>{ticketStatusLabels[t.status] ?? t.status}</span>
                    {t.createdAt && (
                      <span>
                        {new Date(t.createdAt).toLocaleDateString("cs-CZ")}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="aktivita" className="mt-4">
          <ActivityTab
            entityType="client"
            entityId={client.id}
            activities={activities}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
