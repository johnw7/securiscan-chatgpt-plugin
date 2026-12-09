import { describe, expect, it } from "vitest";
import { canMoveMission, canSeeClientele, canViewClient, canViewMission, isGatedStatus, type Actor } from "@/lib/permissions";

const base: Actor = { userId: "u", orgId: "org1", role: "consultant", name: "T", sensitiveClearance: false, clientId: null, demo: true };
const as = (p: Partial<Actor>): Actor => ({ ...base, ...p });
const mission = (clientele: "business" | "executive" | "private", extra = {}) => ({ orgId: "org1", clientId: "c1", clientele, ...extra });

describe("habilitation EXECUTIVE / PRIVATE", () => {
  it("exige l'habilitation, même pour un administrateur", () => {
    for (const role of ["consultant", "admin", "super_admin", "validator"] as const) {
      expect(canSeeClientele(as({ role }), "executive")).toBe(false);
      expect(canSeeClientele(as({ role, sensitiveClearance: true }), "executive")).toBe(true);
      expect(canSeeClientele(as({ role, sensitiveClearance: true }), "private")).toBe(true);
    }
  });
  it("les autres clientèles ne l'exigent pas", () => {
    expect(canSeeClientele(as({}), "business")).toBe(true);
    expect(canSeeClientele(as({}), "retail")).toBe(true);
    expect(canSeeClientele(as({}), "residential")).toBe(true);
  });
  it("un client n'a jamais l'accès « personnel »", () => {
    expect(canSeeClientele(as({ role: "client", sensitiveClearance: true }), "business")).toBe(false);
  });
});

describe("isolation", () => {
  it("refuse toute autre organisation", () => {
    expect(canViewMission(as({}), mission("business", { orgId: "org2" }))).toBe(false);
    expect(canViewClient(as({}), { id: "c1", orgId: "org2", clientele: "business" })).toBe(false);
  });
  it("un client ne voit que sa propre fiche et ses missions", () => {
    const cli = as({ role: "client", clientId: "c1" });
    expect(canViewMission(cli, mission("business"))).toBe(true);
    expect(canViewMission(cli, mission("business", { clientId: "c2" }))).toBe(false);
    expect(canViewClient(cli, { id: "c1", orgId: "org1", clientele: "business" })).toBe(true);
    expect(canViewClient(cli, { id: "c2", orgId: "org1", clientele: "business" })).toBe(false);
  });
});

describe("transitions de mission", () => {
  it("réserve validation finale et livraison aux validateurs/administrateurs", () => {
    expect(canMoveMission(as({ role: "consultant" }), mission("business"), "validation_finale")).toBe(false);
    expect(canMoveMission(as({ role: "consultant" }), mission("business"), "livraison")).toBe(false);
    expect(canMoveMission(as({ role: "validator" }), mission("business"), "validation_finale")).toBe(true);
    expect(canMoveMission(as({ role: "admin" }), mission("business"), "livraison")).toBe(true);
  });
  it("validation renforcée : préconisations des missions sensibles réservées aux validateurs", () => {
    expect(isGatedStatus("validation_preconisations", "business")).toBe(false);
    expect(isGatedStatus("validation_preconisations", "executive")).toBe(true);
    expect(isGatedStatus("validation_preconisations", "private")).toBe(true);
    expect(canMoveMission(as({ role: "consultant", sensitiveClearance: true }), mission("executive"), "validation_preconisations")).toBe(false);
    expect(canMoveMission(as({ role: "validator", sensitiveClearance: true }), mission("executive"), "validation_preconisations")).toBe(true);
  });
  it("un validateur sans habilitation ne peut pas toucher une mission sensible", () => {
    expect(canMoveMission(as({ role: "validator" }), mission("private"), "validation_finale")).toBe(false);
  });
  it("les rôles en lecture seule ne modifient rien", () => {
    expect(canMoveMission(as({ role: "client", clientId: "c1" }), mission("business"), "audit")).toBe(false);
    expect(canMoveMission(as({ role: "validator" }), mission("business"), "audit")).toBe(false);
    expect(canMoveMission(as({ role: "collaborator" }), mission("business"), "audit")).toBe(true);
  });
});
