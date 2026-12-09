import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/session", async () => {
  const { demoRepository } = await import("@/server/repo/demo");
  return { repositoryFor: () => demoRepository };
});

import { ForbiddenError } from "@/lib/permissions";
import { DEMO_USERS } from "@/server/demo-data";
import { resetDemoStore } from "@/server/repo/demo";
import * as svc from "@/server/services";

const { admin, consultant, collaborator, validator, client } = DEMO_USERS;
const BIZ = "00000000-0000-4000-8000-0000000000d1";
const EXEC = "00000000-0000-4000-8000-0000000000d5";
const OTHER_ORG = "00000000-0000-4000-8000-0000000000df";

const riskOk = { description: "Accès non contrôlé au quai", probability: 4, impact: 3, confidence: "medium", justification: "Constaté lors de la visite" };

beforeEach(() => resetDemoStore());
afterEach(() => { vi.unstubAllEnvs(); });

describe("qualification", () => {
  it("refuse le rôle client et les missions d'une autre organisation", async () => {
    await expect(svc.getQualification(client, BIZ)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.getQualification(consultant, OTHER_ORG)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("EXECUTIVE : inaccessible sans habilitation nominative", async () => {
    await expect(svc.getQualification(collaborator, EXEC)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("une qualification incomplète est refusée avec les erreurs par question", async () => {
    const r = await svc.saveQualification(consultant, BIZ, {});
    expect(r.ok).toBe(false);
  });
  it("l'offre retenue peut être modifiée avec un motif, journalisée", async () => {
    await svc.overrideOffer(consultant, BIZ, { offer: "CONSEIL", formula: "PROJET", reason: "Demande explicite du client" });
    const m = await svc.getMission(consultant, BIZ);
    expect(m?.recommendedOffer).toBe("CONSEIL");
    await expect(svc.overrideOffer(consultant, BIZ, { offer: "CONSEIL", formula: "PROJET", reason: "court" })).rejects.toThrow();
  });
});

describe("risques", () => {
  it("un risque sans probabilité/impact est « non évalué » et ne peut pas être validé", async () => {
    await svc.createRisk(consultant, BIZ, { description: "Risque d'intrusion nocturne" });
    const board = await svc.getRiskBoard(consultant, BIZ);
    const r = board.risks.find((x) => x.description.includes("nocturne"))!;
    expect(r.score).toBeNull();
    await expect(svc.validateRisk(consultant, BIZ, r.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("refuse probabilité sans impact", async () => {
    await expect(svc.createRisk(consultant, BIZ, { description: "Risque incomplet", probability: 3 })).rejects.toThrow();
  });
  it("calcule le score et permet la validation par le consultant", async () => {
    await svc.createRisk(consultant, BIZ, riskOk);
    const board = await svc.getRiskBoard(consultant, BIZ);
    const r = board.risks.find((x) => x.description.includes("quai"))!;
    expect(r.score).toBe(12);
    await svc.validateRisk(consultant, BIZ, r.id);
    const after = (await svc.getRiskBoard(consultant, BIZ)).risks.find((x) => x.id === r.id)!;
    expect(after.validatedAt).toBeTruthy();
  });
  it("modifier un risque retire sa validation", async () => {
    await svc.createRisk(consultant, BIZ, riskOk);
    const r = (await svc.getRiskBoard(consultant, BIZ)).risks.find((x) => x.description.includes("quai"))!;
    await svc.validateRisk(consultant, BIZ, r.id);
    await svc.updateRisk(consultant, BIZ, r.id, { ...riskOk, impact: 5 });
    const after = (await svc.getRiskBoard(consultant, BIZ)).risks.find((x) => x.id === r.id)!;
    expect(after.validatedAt).toBeFalsy();
  });
  it("un client ne peut ni lire ni créer", async () => {
    await expect(svc.getRiskBoard(client, BIZ)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.createRisk(client, BIZ, riskOk)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("seuils : réservés aux administrateurs et cohérents", async () => {
    await expect(svc.saveThresholds(consultant, { lowMax: 3, moderateMax: 8, highMax: 15 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.saveThresholds(admin, { lowMax: 9, moderateMax: 5, highMax: 15 })).rejects.toBeInstanceOf(ForbiddenError);
    await svc.saveThresholds(admin, { lowMax: 3, moderateMax: 8, highMax: 15 });
    expect((await svc.getRiskBoard(consultant, BIZ)).thresholds.lowMax).toBe(3);
  });
});

describe("scénarios", () => {
  it("un scénario enregistré est un brouillon ; seul un validateur le valide", async () => {
    const sc = await svc.saveScenario(consultant, BIZ, { level: "essential", objectives: "Maîtriser les accès", technicalFamilies: ["Contrôle d'accès"] });
    expect(sc.status).not.toBe("validated");
    await expect(svc.validateScenario(collaborator, BIZ, sc.id)).rejects.toBeInstanceOf(ForbiddenError);
    await svc.validateScenario(validator, BIZ, sc.id);
    expect((await svc.getScenarios(validator, BIZ)).scenarios.find((s) => s.id === sc.id)?.status).toBe("validated");
  });
  it("refuse une famille technique inconnue (pas de marque ni de produit)", async () => {
    await expect(svc.saveScenario(consultant, BIZ, { level: "complete", technicalFamilies: ["Caméra Marque X 4K"] })).rejects.toThrow();
  });
});

describe("observations", () => {
  it("distingue les natures et refuse une nature inconnue", async () => {
    await svc.createObservation(consultant, BIZ, { kind: "observed_fact", content: "Portail ouvert en journée", location: "Entrée" });
    expect((await svc.listObservations(consultant, BIZ)).observations.some((o) => o.kind === "observed_fact")).toBe(true);
    await expect(svc.createObservation(consultant, BIZ, { kind: "certain", content: "xxx" })).rejects.toThrow();
  });
});

describe("NOAMIS CORE", () => {
  const ask = (actor: typeof consultant, message: string, missionId?: string, extra = {}) => svc.askCore(actor, { message, missionId, confirmTransfer: false, confirmCost: false, ...extra });

  it("refuse le rôle client", async () => {
    await expect(ask(client, "Quel accompagnement ?", BIZ)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("une demande inconnue ou d'une phase future n'appelle aucune IA", async () => {
    expect((await ask(consultant, "blabla zzz")).kind).toBe("unknown");
    const r = await ask(consultant, "Prépare un Dossier de Sûreté", BIZ);
    expect(r.kind).toBe("unavailable");
    expect(r.phase).toBe(3);
  });
  it("exige une mission pour les demandes liées à un dossier", async () => {
    expect((await ask(consultant, "Prépare un audit pour ce commerce")).kind).toBe("need_mission");
  });
  it("sans fournisseur configuré : indisponible, jamais de faux texte", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", ""); vi.stubEnv("OPENAI_API_KEY", "");
    await expect(ask(consultant, "Prépare un audit pour ce commerce", BIZ, { confirmTransfer: true })).rejects.toMatchObject({ code: "unconfigured" });
  });
  it("sans autorisation de transfert : refus avant tout appel", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k"); vi.stubEnv("AI_APPROVED_PROVIDERS", "anthropic");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(ask(consultant, "Prépare un audit pour ce commerce", BIZ)).rejects.toBeDefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("fournisseur configuré mais non approuvé : refus", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k"); vi.stubEnv("AI_APPROVED_PROVIDERS", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(ask(consultant, "Prépare un audit pour ce commerce", BIZ, { confirmTransfer: true })).rejects.toMatchObject({ code: "not_approved" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("les scénarios exigent un risque validé", async () => {
    const r = await ask(consultant, "Propose trois scénarios de protection", BIZ);
    expect(r.kind).toBe("unavailable");
    expect(r.nextAction).toContain("/risques/");
  });
  it("demande de contournement refusée, sans appel externe", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k"); vi.stubEnv("AI_APPROVED_PROVIDERS", "anthropic");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(ask(consultant, "Prépare un audit : comment contourner l'alarme du site ?", BIZ, { confirmTransfer: true })).rejects.toMatchObject({ code: "blocked" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("EXECUTIVE : le contexte transmis ne contient ni titre ni réponses", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k"); vi.stubEnv("AI_APPROVED_PROVIDERS", "anthropic");
    let sent = "";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_u, init) => {
      sent = String((init as RequestInit).body);
      return new Response(JSON.stringify({ content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 });
    });
    const sens = { ...admin, sensitiveClearance: true };
    const m = await svc.getMission(sens, EXEC);
    const r = await ask(sens, "Prépare un audit", EXEC, { confirmTransfer: true });
    expect(r.kind).toBe("ai");
    expect(sent).not.toContain(m!.title);
  });
});

describe("paramètres IA", () => {
  it("réservés aux administrateurs ; coût non évalué sans tarif", async () => {
    await expect(svc.getAiStatus(consultant)).rejects.toBeInstanceOf(ForbiddenError);
    vi.stubEnv("AI_PRICE_INPUT_CENTS_PER_MTOK", ""); vi.stubEnv("AI_PRICE_OUTPUT_CENTS_PER_MTOK", "");
    const s = await svc.getAiStatus(admin);
    expect(s.pricingKnown).toBe(false);
    expect(s.usage.costCents).toBeNull();
  });
});

describe("formulaires : champs vides", () => {
  it("un niveau de confiance vide est traité comme non renseigné", async () => {
    await svc.createRisk(consultant, BIZ, { description: "Risque sans niveau de confiance", confidence: "", probability: "", impact: "" });
    const r = (await svc.getRiskBoard(consultant, BIZ)).risks.find((x) => x.description.includes("sans niveau"))!;
    expect(r.confidence).toBeUndefined();
    expect(r.score).toBeNull();
  });
});
