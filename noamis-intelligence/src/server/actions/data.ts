"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError } from "@/lib/permissions";
import { missionStatusSchema } from "@/lib/schemas";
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
