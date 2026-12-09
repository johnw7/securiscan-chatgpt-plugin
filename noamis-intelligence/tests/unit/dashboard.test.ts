import { describe, expect, it } from "vitest";
import { computeDashboard } from "@/lib/dashboard";
import type { Client, Mission } from "@/server/repo/types";

const NOW = new Date("2026-06-15T12:00:00Z");
const day = (d: number) => new Date(NOW.getTime() + d * 86_400_000).toISOString();
const client = (o: Partial<Client>): Client => ({ id: "c", orgId: "o", reference: "R", kind: "company", displayName: "X", clientele: "business", lifecycle: "client", createdAt: day(-5), updatedAt: day(-5), ...o });
const mission = (o: Partial<Mission>): Mission => ({ id: "m", orgId: "o", clientId: "c", reference: "R", title: "T", clientele: "business", status: "audit", confidentiality: "standard", createdAt: day(-5), updatedAt: day(-5), ...o });

describe("computeDashboard", () => {
  it("renvoie des zéros — et non des chiffres inventés — sans données", () => {
    const d = computeDashboard([], [], { period: "all" }, NOW);
    expect(d.totalMissions).toBe(0);
    expect(d.kpis.filter((k) => k.value !== null).every((k) => k.value === 0)).toBe(true);
  });
  it("marque les indicateurs non encore implémentés (null) au lieu de les simuler", () => {
    const d = computeDashboard([], [], { period: "all" }, NOW);
    for (const key of ["videos", "revenue", "ai"]) {
      const k = d.kpis.find((x) => x.key === key)!;
      expect(k.value).toBeNull();
      expect(k.availableFrom).toBeTruthy();
    }
  });
  it("compte par statut et applique les filtres", () => {
    const ms = [
      mission({ id: "1", status: "audit" }), mission({ id: "2", status: "analyse", clientele: "retail" }),
      mission({ id: "3", status: "validation_finale" }), mission({ id: "4", status: "cloture" }),
      mission({ id: "5", status: "conception", createdAt: day(-200) }),
    ];
    const all = computeDashboard([], ms, { period: "all" }, NOW);
    expect(all.kpis.find((k) => k.key === "diagnostics")!.value).toBe(2);
    expect(all.kpis.find((k) => k.key === "validate")!.value).toBe(1);
    expect(all.kpis.find((k) => k.key === "active")!.value).toBe(4);
    const recent = computeDashboard([], ms, { period: "30d" }, NOW);
    expect(recent.totalMissions).toBe(4);
    const retail = computeDashboard([], ms, { period: "all", clientele: "retail" }, NOW);
    expect(retail.totalMissions).toBe(1);
    expect(computeDashboard([], ms, { period: "all", status: "audit" }, NOW).totalMissions).toBe(1);
  });
  it("sépare clients et prospects, et liste les échéances à 30 jours triées", () => {
    const cs = [client({ id: "1" }), client({ id: "2", lifecycle: "prospect" }), client({ id: "3", lifecycle: "prospect" })];
    const ms = [
      mission({ id: "a", dueDate: day(20).slice(0, 10) }), mission({ id: "b", dueDate: day(3).slice(0, 10) }),
      mission({ id: "c", dueDate: day(60).slice(0, 10) }), mission({ id: "d", dueDate: day(5).slice(0, 10), status: "cloture" }),
    ];
    const d = computeDashboard(cs, ms, { period: "all" }, NOW);
    expect(d.kpis.find((k) => k.key === "clients")!.value).toBe(1);
    expect(d.kpis.find((k) => k.key === "prospects")!.value).toBe(2);
    expect(d.upcoming.map((m) => m.id)).toEqual(["b", "a"]);
  });
});
