import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Actor, Role } from "@/lib/permissions";
import { ROLES } from "@/lib/permissions";
import { DEMO_USERS } from "./demo-data";
import { demoEnabled, supabaseConfigured } from "./env";
import { demoRepository } from "./repo/demo";
import { supabaseRepository } from "./repo/supabase";
import type { Repository } from "./repo/types";
import { createSupabaseServerClient } from "./supabase";

export const DEMO_COOKIE = "noamis_demo";

export function repositoryFor(actor: Actor): Repository {
  return actor.demo ? demoRepository : supabaseRepository;
}

/** Acteur courant, dérivé côté serveur uniquement (cookie de démo validé, ou session Supabase). */
export const getActor = cache(async (): Promise<Actor | null> => {
  const jar = await cookies();

  if (demoEnabled()) {
    const demoRole = jar.get(DEMO_COOKIE)?.value;
    if (demoRole && demoRole in DEMO_USERS) return DEMO_USERS[demoRole as keyof typeof DEMO_USERS];
  }

  if (!supabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: m } = await supabase
    .from("memberships")
    .select("org_id, role_key, client_id, sensitive_clearance, profiles(full_name)")
    .eq("user_id", data.user.id)
    .limit(1)
    .maybeSingle();
  if (!m || !ROLES.includes(m.role_key as Role)) return null;

  const profile = m.profiles as unknown as { full_name?: string } | null;
  return {
    userId: data.user.id,
    orgId: m.org_id as string,
    role: m.role_key as Role,
    name: profile?.full_name || data.user.email || "Utilisateur",
    sensitiveClearance: Boolean(m.sensitive_clearance),
    clientId: (m.client_id as string | null) ?? null,
    demo: false,
  };
});

export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/connexion");
  return actor;
}
