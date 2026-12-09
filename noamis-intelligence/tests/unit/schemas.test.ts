import { describe, expect, it } from "vitest";
import { clientInputSchema, dashboardFiltersSchema, missionInputSchema } from "@/lib/schemas";

describe("clientInputSchema", () => {
  it("accepte une fiche valide et nettoie les champs vides", () => {
    const r = clientInputSchema.parse({ kind: "individual", displayName: " Famille Test ", email: "", clientele: "residential" });
    expect(r.displayName).toBe("Famille Test");
    expect(r.email).toBeUndefined();
    expect(r.lifecycle).toBe("prospect");
  });
  it("exige une raison sociale pour une entreprise", () => {
    expect(clientInputSchema.safeParse({ kind: "company", displayName: "Société", clientele: "business" }).success).toBe(false);
  });
  it("rejette un e-mail invalide, une clientèle inconnue et un nom trop court", () => {
    expect(clientInputSchema.safeParse({ kind: "individual", displayName: "Ok ok", email: "pas-un-mail", clientele: "business" }).success).toBe(false);
    expect(clientInputSchema.safeParse({ kind: "individual", displayName: "Ok ok", clientele: "vip" }).success).toBe(false);
    expect(clientInputSchema.safeParse({ kind: "individual", displayName: "A", clientele: "business" }).success).toBe(false);
  });
});

describe("missionInputSchema", () => {
  const clientId = "00000000-0000-4000-8000-0000000000c1";
  it("convertit le budget et accepte l'absence de champs optionnels", () => {
    const r = missionInputSchema.parse({ clientId, title: "Diagnostic", indicativeBudgetEuros: "1500", dueDate: "" });
    expect(r.indicativeBudgetEuros).toBe(1500);
    expect(r.dueDate).toBeUndefined();
  });
  it("rejette un budget négatif, un client non-UUID et une date mal formée", () => {
    expect(missionInputSchema.safeParse({ clientId, title: "Diagnostic", indicativeBudgetEuros: -5 }).success).toBe(false);
    expect(missionInputSchema.safeParse({ clientId: "1; drop table", title: "Diagnostic" }).success).toBe(false);
    expect(missionInputSchema.safeParse({ clientId, title: "Diagnostic", dueDate: "demain" }).success).toBe(false);
  });
});

describe("dashboardFiltersSchema", () => {
  it("applique des valeurs par défaut et refuse les valeurs inconnues", () => {
    expect(dashboardFiltersSchema.parse({}).period).toBe("all");
    expect(dashboardFiltersSchema.safeParse({ period: "forever" }).success).toBe(false);
    expect(dashboardFiltersSchema.safeParse({ status: "inconnu" }).success).toBe(false);
  });
});
