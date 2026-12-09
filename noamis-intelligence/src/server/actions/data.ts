"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AiError } from "@/lib/ai/types";
import { ForbiddenError } from "@/lib/permissions";
import { missionStatusSchema } from "@/lib/schemas";
import * as svc from "../services";
import { createClient, createMission, moveMission } from "../services";
import { requireActor } from "../session";

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

function toFailure(e: unknown): { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> } {
  if (e instanceof z.ZodError) {
    return { ok: false, error: "Certains champs sont invalides.", fieldErrors: z.flattenError(e).fieldErrors as Record<string, string[]> };
  }
  if (e instanceof ForbiddenError) return { ok: false, error: e.message };
  // Messages d'AiError rédigés pour l'utilisateur (aucun corps de réponse fournisseur, aucune clé).
  if (e instanceof AiError) return { ok: false, error: e.message };
  // Aucun détail interne exposé au client.
  console.error("[action]", e instanceof Error ? e.message : e);
  return { ok: false, error: "Une erreur est survenue. L’opération n’a pas été effectuée." };
}

export async function createClientAction(values: unknown): Promise<ActionResult<{ id: string }>> {
  const actor = await requireActor();
  try {
    const c = await createClient(actor, values);
    revalidatePath("/clients");
    revalidatePath("/");
    return { ok: true, data: { id: c.id } };
  } catch (e) {
    return toFailure(e);
  }
}

export async function createMissionAction(values: unknown): Promise<ActionResult<{ id: string }>> {
  const actor = await requireActor();
  try {
    const m = await createMission(actor, values);
    revalidatePath("/missions");
    revalidatePath("/");
    return { ok: true, data: { id: m.id } };
  } catch (e) {
    return toFailure(e);
  }
}

export async function moveMissionAction(missionId: string, status: unknown): Promise<ActionResult<{ status: string }>> {
  const actor = await requireActor();
  try {
    const parsedId = z.string().uuid().parse(missionId);
    const to = missionStatusSchema.parse(status);
    const m = await moveMission(actor, parsedId, to);
    revalidatePath("/missions");
    revalidatePath(`/missions/${m.id}`);
    revalidatePath("/");
    return { ok: true, data: { status: m.status } };
  } catch (e) {
    return toFailure(e);
  }
}

// ───────────── Phase 2 ─────────────
async function guarded<T>(fn: (actor: Awaited<ReturnType<typeof requireActor>>) => Promise<T>, paths: string[] = []): Promise<ActionResult<T>> {
  const actor = await requireActor();
  try {
    const data = await fn(actor);
    paths.forEach((p) => revalidatePath(p));
    return { ok: true, data };
  } catch (e) {
    return toFailure(e);
  }
}
const uuid = z.string().uuid();

export async function saveQualificationAction(missionId: string, answers: unknown): Promise<ActionResult<{ ok: boolean; errors?: Record<string, string> }>> {
  return guarded(async (a) => {
    const id = uuid.parse(missionId);
    const r = await svc.saveQualification(a, id, z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])).parse(answers));
    return r.ok ? { ok: true } : { ok: false, errors: r.errors };
  }, ["/qualification", "/missions"]);
}

export async function overrideOfferAction(missionId: string, values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.overrideOffer(a, uuid.parse(missionId), values), null), [`/qualification/${missionId}`, "/missions"]);
}

export async function createRiskAction(missionId: string, values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.createRisk(a, uuid.parse(missionId), values), null), [`/risques/${missionId}`]);
}
export async function updateRiskAction(missionId: string, riskId: string, values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.updateRisk(a, uuid.parse(missionId), uuid.parse(riskId), values), null), [`/risques/${missionId}`]);
}
export async function validateRiskAction(missionId: string, riskId: string): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.validateRisk(a, uuid.parse(missionId), uuid.parse(riskId)), null), [`/risques/${missionId}`]);
}
export async function saveThresholdsAction(values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.saveThresholds(a, values), null), ["/risques"]);
}

export async function createObservationAction(missionId: string, values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.createObservation(a, uuid.parse(missionId), values), null), [`/audits/${missionId}`]);
}

export async function saveScenarioAction(missionId: string, values: unknown): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.saveScenario(a, uuid.parse(missionId), values), null), [`/conception/${missionId}`]);
}
export async function validateScenarioAction(missionId: string, scenarioId: string): Promise<ActionResult<null>> {
  return guarded(async (a) => (await svc.validateScenario(a, uuid.parse(missionId), uuid.parse(scenarioId)), null), [`/conception/${missionId}`]);
}

const askSchema = z.object({
  message: z.string().min(3).max(4000),
  missionId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  confirmTransfer: z.boolean().default(false),
  confirmCost: z.boolean().default(false),
});
export async function askCoreAction(values: unknown): Promise<ActionResult<svc.CoreReply>> {
  return guarded(async (a) => svc.askCore(a, askSchema.parse(values)), ["/parametres-ia", "/"]);
}
