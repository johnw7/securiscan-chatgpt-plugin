import "server-only";
import type { ClientInput } from "@/lib/schemas";
import type { MissionStatus } from "@/config/mission-statuses";
import type { Clientele } from "@/config/universes";
import { createSupabaseAdminClient, createSupabaseServerClient } from "../supabase";
import type { Client, Mission, NewMission, Repository } from "./types";

/*
 * Implémentation Supabase. Les requêtes utilisent le client lié à la session de l'utilisateur :
 * la RLS (supabase/migrations/0002_rls.sql) filtre donc les lignes côté base.
 * ⚠️ Cette implémentation n'a pas été exécutée contre une instance Supabase réelle dans cette phase
 * (voir ROADMAP.md) ; le schéma et la RLS, eux, sont testés sur PostgreSQL (tests/unit/rls.test.ts).
 */

type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : undefined);

const toClient = (r: Row): Client => ({
  id: r.id as string, orgId: r.org_id as string, reference: r.reference as string,
  kind: r.kind as Client["kind"], displayName: r.display_name as string, companyName: s(r.company_name),
  email: s(r.email), phone: s(r.phone), address: s(r.address), postalCode: s(r.postal_code), city: s(r.city),
  clientele: r.clientele as Clientele, lifecycle: r.lifecycle as Client["lifecycle"], source: s(r.source),
  createdAt: r.created_at as string, updatedAt: r.updated_at as string,
});

const toMission = (r: Row): Mission => {
  const owner = r.owner as { full_name?: string } | null | undefined;
  return {
    id: r.id as string, orgId: r.org_id as string, clientId: r.client_id as string, reference: r.reference as string,
    title: r.title as string, description: s(r.description), clientele: r.clientele as Clientele,
    status: r.status as MissionStatus, ownerId: s(r.owner_id), ownerName: owner?.full_name || undefined,
    indicativeBudgetCents: r.indicative_budget_cents == null ? undefined : Number(r.indicative_budget_cents),
    dueDate: s(r.due_date), confidentiality: r.confidentiality as Mission["confidentiality"],
    createdAt: r.created_at as string, updatedAt: r.updated_at as string,
  };
};

const MISSION_COLS = "*, owner:profiles!missions_owner_id_fkey(full_name)";

function fail(error: { message: string; code?: string } | null): never {
  // Les erreurs RLS / triggers (42501) deviennent des refus d'accès explicites.
  if (error?.code === "42501") throw new Error("Accès refusé par la base de données");
  throw new Error(error?.message ?? "Erreur de base de données");
}

export const supabaseRepository: Repository = {
  kind: "supabase",

  async listClients(actor) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("clients").select("*").eq("org_id", actor.orgId).order("created_at", { ascending: false });
    if (error) fail(error);
    return (data as Row[]).map(toClient);
  },
  async getClient(actor, id) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("clients").select("*").eq("org_id", actor.orgId).eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toClient(data as Row) : null;
  },
  async createClient(actor, input: ClientInput) {
    const db = await createSupabaseServerClient();
    const ref = await db.rpc("next_reference", { p_org: actor.orgId, p_kind: "client" });
    if (ref.error) fail(ref.error);
    const { data, error } = await db.from("clients").insert({
      org_id: actor.orgId, reference: ref.data, kind: input.kind, display_name: input.displayName,
      company_name: input.companyName, email: input.email, phone: input.phone, address: input.address,
      postal_code: input.postalCode, city: input.city, clientele: input.clientele, lifecycle: input.lifecycle,
      source: input.source, created_by: actor.userId,
    }).select("*").single();
    if (error) fail(error);
    return toClient(data as Row);
  },

  async listMissions(actor) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").select(MISSION_COLS).eq("org_id", actor.orgId).order("created_at", { ascending: false });
    if (error) fail(error);
    return (data as Row[]).map(toMission);
  },
  async getMission(actor, id) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").select(MISSION_COLS).eq("org_id", actor.orgId).eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toMission(data as Row) : null;
  },
  async createMission(actor, input: NewMission) {
    const db = await createSupabaseServerClient();
    const ref = await db.rpc("next_reference", { p_org: actor.orgId, p_kind: "mission" });
    if (ref.error) fail(ref.error);
    const { data, error } = await db.from("missions").insert({
      org_id: actor.orgId, client_id: input.clientId, reference: ref.data, title: input.title,
      description: input.description, clientele: input.clientele, owner_id: actor.userId,
      indicative_budget_cents: input.indicativeBudgetCents, due_date: input.dueDate,
      confidentiality: input.clientele === "executive" || input.clientele === "private" ? "strict" : "standard",
      created_by: actor.userId,
    }).select(MISSION_COLS).single();
    if (error) fail(error);
    return toMission(data as Row);
  },
  async updateMissionStatus(actor, id, status) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("missions").update({ status }).eq("org_id", actor.orgId).eq("id", id).select(MISSION_COLS).single();
    if (error) fail(error);
    return toMission(data as Row);
  },

  async listAudit(actor, limit) {
    const db = await createSupabaseServerClient();
    const { data, error } = await db.from("audit_logs").select("*").eq("org_id", actor.orgId).order("created_at", { ascending: false }).limit(limit);
    if (error) fail(error);
    return (data as Row[]).map((r) => ({
      id: r.id as string, orgId: r.org_id as string, actorId: s(r.actor_id), action: r.action as string,
      entityType: r.entity_type as string, entityId: s(r.entity_id), missionId: s(r.mission_id),
      metadata: (r.metadata as Record<string, unknown>) ?? {}, createdAt: r.created_at as string,
    }));
  },
  async recordEvent(actor, entry) {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      org_id: actor.orgId, actor_id: actor.userId, action: entry.action, entity_type: entry.entityType,
      entity_id: entry.entityId, metadata: entry.metadata,
    });
  },
};
