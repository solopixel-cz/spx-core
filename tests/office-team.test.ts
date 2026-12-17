// Pravidla týmu kanceláře (lib/office-team.ts), bez Firestore: `npm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { activeCard, keptPhotos, planTeam, TeamError, type TeamClient } from "../lib/office-team";
import { officeTeamInputSchema } from "../lib/schemas/office-team";

const client = (id: string, extra: Partial<TeamClient> = {}): TeamClient => ({
  id,
  name: id,
  archived: false,
  isLead: false,
  teamLeadId: null,
  ...extra,
});

const ZUZANA = { id: "manual-zuzana", name: "Zuzana" };

function plan(order: string[], { lead = {}, members = [], known = [], manual = [], noCard = [] }: {
  lead?: Partial<TeamClient>;
  members?: string[];
  known?: TeamClient[];
  manual?: { id: string; name: string }[];
  noCard?: string[];
} = {}) {
  return planTeam({
    lead: client("jan", { isLead: true, ...lead }),
    input: officeTeamInputSchema.parse({ name: "Kancelář Hořovice", order, manual }),
    currentMemberIds: members,
    clients: new Map(known.map((c) => [c.id, c])),
    hasCard: (id) => !noCard.includes(id),
    officeOf: () => "Karel Novák",
  });
}

const fails = (run: () => unknown, message: RegExp, status: number) =>
  assert.throws(run, (e) => e instanceof TeamError && message.test(e.message) && e.status === status);

describe("změna týmu", () => {
  it("přidá a odebere členy, pořadí drží i s ručními", () => {
    const result = plan(["petr", ZUZANA.id, "jakub"], { members: ["jakub", "eva"], known: [client("petr")], manual: [ZUZANA] });
    assert.deepEqual(result.add, ["petr"]);
    assert.deepEqual(result.remove, ["eva"]);
    assert.deepEqual(result.order, ["petr", ZUZANA.id, "jakub"]);
  });

  it("ruční člen mimo pořadí jde na konec", () => {
    assert.deepEqual(plan(["jakub"], { members: ["jakub"], manual: [ZUZANA] }).order, ["jakub", ZUZANA.id]);
  });

  it("člen jiného týmu: chyba s názvem kanceláře", () => {
    fails(() => plan(["petr"], { known: [client("petr", { teamLeadId: "karel" })] }), /^Poradce je už v týmu kanceláře Karel Novák\.$/, 409);
  });

  it("ředitel nejde přidat a člen nejde udělat ředitelem", () => {
    fails(() => plan(["petr"], { known: [client("petr", { isLead: true })] }), /sám ředitel/, 409);
    fails(() => plan([], { lead: { isLead: false, teamLeadId: "karel" } }), /je členem týmu/, 409);
    fails(() => plan(["jan"]), /vždy první/, 400);
  });

  it("bez aktivní vizitky, archivovaný a neexistující nejde přidat", () => {
    fails(() => plan(["petr"], { known: [client("petr")], noCard: ["petr"] }), /nemá aktivní vizitku/, 409);
    fails(() => plan(["petr"], { known: [client("petr", { archived: true })] }), /archivovaný/, 409);
    fails(() => plan(["petr"]), /nenalezen/, 404);
  });

  it("člen, kterému se archivovala vizitka, uložení neblokuje a v týmu zůstane", () => {
    const result = plan(["eva", "jakub"], { members: ["jakub", "eva"], noCard: ["eva"] });
    assert.deepEqual([result.add, result.remove], [[], []]);
  });

  it("nikdo není v týmu dvakrát", () => {
    fails(() => plan(["jakub", "jakub"], { members: ["jakub"] }), /dvakrát/, 400);
  });
});

describe("vstup a vizitka", () => {
  it("fotky na web zůstanou řediteli a členům, odebraným zmizí", () => {
    assert.deepEqual(keptPhotos({ jan: "a", jakub: "b", eva: "c" }, "jan", ["jakub", ZUZANA.id]), { jan: "a", jakub: "b" });
  });

  it("prázdná pole ručního člena vypadnou, jméno je povinné, e-mail se kontroluje", () => {
    const parse = (extra: object) => officeTeamInputSchema.safeParse({ order: [], manual: [{ ...ZUZANA, ...extra }] });
    assert.equal(parse({ role: " ", email: "", photoUrl: null }).data?.manual[0].role, undefined);
    assert.equal(parse({ name: " " }).success, false);
    assert.equal(parse({ email: "neco" }).error?.issues[0].message, "Zadejte platný e-mail");
  });

  it("aktivní vizitka: živá má přednost, web, archiv a vizitka bez slugu se nepočítají", () => {
    const card = activeCard([
      { type: "web", advisorSlug: "web", status: "live" },
      { type: "card", advisorSlug: "stara", status: "live", deletedAt: 1 },
      { type: "card", advisorSlug: "", status: "live" },
      { advisorSlug: "priprava", status: "setup" },
      { advisorSlug: "ziva", status: "live" },
    ]);
    assert.equal(card?.advisorSlug, "ziva");
    assert.equal(activeCard([{ type: "web", advisorSlug: "web" }]), null);
  });
});
