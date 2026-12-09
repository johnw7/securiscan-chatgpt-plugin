import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/session", async () => {
  const { demoRepository } = await import("@/server/repo/demo");
  return { repositoryFor: () => demoRepository };
});

import { ForbiddenError } from "@/lib/permissions";
import { DEMO_USERS, DEMO_ORG_ID, OTHER_ORG_ID, CLIENT_IDS } from "@/server/demo-data";
import { resetDemoStore } from "@/server/repo/demo";
import * as svc from "@/server/services";

const { admin, consultant, collaborator, validator, client } = DEMO_USERS;
const ID = { bizMission: "00000000-0000-4000-8000-0000000000d1", execMission: "00000000-0000-4000-8000-0000000000d5", otherOrgMission: "00000000-0000-4000-8000-0000000000df" };

beforeEach(() => resetDemoStore());

describe("isolation des données (services)", () => {
  it("ne retourne jamais les données d'une autre organisation", async () => {
    const missions = await svc.listMissions(consultant);
    expect(missions.every((m) => m.orgId === DEMO_ORG_ID)).toBe(true);
    expect(await svc.getMission(consultant, ID.otherOrgMission)).toBeNull();
    expect(await svc.getClient(consultant, CLIENT_IDS.other)).toBeNull();
    expect((await svc.listClients(consultant)).some((c) => c.orgId === OTHER_ORG_ID)).toBe(false);
  });
  it("un client ne voit que ses propres missions et sa propre fiche", async () => {
    const missions = await svc.listMissions(client);
    expect(missions.length).toBeGreaterThan(0);
    expect(missions.every((m) => m.clientId === CLIENT_IDS.c1)).toBe(true);
    const clients = await svc.listClients(client);
    expect(clients.map((c) => c.id)).toEqual([CLIENT_IDS.c1]);
    expect(await svc.getMission(client, ID.execMission)).toBeNull();
  });
  it("le tableau de bord est refusé au rôle client", async () => {
    await expect(svc.getDashboard(client, {})).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("habilitation", () => {
  it("masque les missions et clients EXECUTIVE/PRIVATE sans habilitation", async () => {
    const missions = await svc.listMissions(collaborator);
    expect(missions.some((m) => m.clientele === "executive" || m.clientele === "private")).toBe(false);
    expect(await svc.getMission(collaborator, ID.execMission)).toBeNull();
    expect((await svc.listClients(collaborator)).some((c) => c.clientele === "private")).toBe(false);
    expect((await svc.listMissions(consultant)).some((m) => m.clientele === "executive")).toBe(true);
  });
  it("le tableau de bord ne compte pas les missions masquées", async () => {
    const a = await svc.getDashboard(consultant, {});
    const b = await svc.getDashboard(collaborator, {});
    expect(a.data.totalMissions).toBeGreaterThan(b.data.totalMissions);
  });
  it("refuse la création d'un client EXECUTIVE sans habilitation", async () => {
    await expect(svc.createClient(collaborator, { kind: "individual", displayName: "Dirigeant Test", clientele: "executive" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("création", () => {
  it("crée un client et une mission avec références séquentielles", async () => {
    const c = await svc.createClient(consultant, { kind: "company", displayName: "Nouvelle Société", companyName: "Nouvelle Société SAS", clientele: "retail" });
    expect(c.reference).toMatch(/^CLI-\d{4}-008$/);
    const m = await svc.createMission(consultant, { clientId: c.id, title: "Diagnostic boutique" });
    expect(m.reference).toMatch(/^NOA-\d{4}-011$/);
    expect(m.status).toBe("nouveau_prospect");
    expect(m.clientele).toBe("retail"); // héritée du client
  });
  it("refuse la création par un rôle en lecture seule", async () => {
    await expect(svc.createClient(validator, { kind: "individual", displayName: "Test Test", clientele: "business" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.createMission(client, { clientId: CLIENT_IDS.c1, title: "Intrusion" })).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("refuse de créer une mission pour un client d'une autre organisation", async () => {
    await expect(svc.createMission(consultant, { clientId: CLIENT_IDS.other, title: "Fuite inter-cabinets" })).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("valide les entrées côté serveur", async () => {
    await expect(svc.createClient(consultant, { kind: "company", displayName: "X", clientele: "business" })).rejects.toThrow();
    await expect(svc.createMission(consultant, { clientId: "pas-un-uuid", title: "ok ok" })).rejects.toThrow();
  });
});

describe("validation humaine", () => {
  it("un consultant ne peut pas passer une mission en validation finale", async () => {
    await expect(svc.moveMission(consultant, ID.bizMission, "validation_finale")).rejects.toThrow(/validateur/);
    expect((await svc.getMission(consultant, ID.bizMission))!.status).toBe("audit");
  });
  it("un validateur le peut, et un administrateur aussi", async () => {
    expect((await svc.moveMission(validator, ID.bizMission, "validation_finale")).status).toBe("validation_finale");
    expect((await svc.moveMission(admin, ID.bizMission, "livraison")).status).toBe("livraison");
  });
  it("validation renforcée pour les missions EXECUTIVE", async () => {
    await expect(svc.moveMission(consultant, ID.execMission, "validation_preconisations")).rejects.toBeInstanceOf(ForbiddenError);
    expect((await svc.moveMission(validator, ID.execMission, "validation_preconisations")).status).toBe("validation_preconisations");
  });
  it("un collaborateur sans habilitation ne peut pas déplacer une mission sensible", async () => {
    await expect(svc.moveMission(collaborator, ID.execMission, "audit")).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("journalise les changements d'étape", async () => {
    await svc.moveMission(consultant, ID.bizMission, "analyse");
    const log = await svc.listAudit(admin, 10);
    expect(log[0]).toMatchObject({ entityType: "missions", metadata: { status_from: "audit", status_to: "analyse" } });
  });
  it("le journal est réservé aux administrateurs", async () => {
    await expect(svc.listAudit(consultant)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
