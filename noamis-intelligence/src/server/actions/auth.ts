"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_USERS } from "../demo-data";
import { demoEnabled, supabaseConfigured } from "../env";
import { rateLimit } from "../rate-limit";
import { DEMO_COOKIE, getActor } from "../session";
import { createSupabaseServerClient } from "../supabase";
import { recordLogin } from "../services";

export async function enterDemo(formData: FormData) {
  if (!demoEnabled()) redirect("/connexion?error=demo_disabled");
  const role = String(formData.get("role") ?? "");
  if (!(role in DEMO_USERS)) redirect("/connexion?error=invalid");
  const jar = await cookies();
  jar.set(DEMO_COOKIE, role, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8,
  });
  const actor = await getActor();
  if (actor) await recordLogin(actor);
  redirect(role === "client" ? "/missions" : "/");
}

const credentials = z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) });

export async function signIn(formData: FormData) {
  if (!supabaseConfigured()) redirect("/connexion?error=not_configured");
  const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) redirect("/connexion?error=invalid");

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  // 5 tentatives / 10 min par couple IP+e-mail (protection contre le bourrage d'identifiants).
  if (!rateLimit(`login:${ip}:${parsed.data.email.toLowerCase()}`, 5, 10 * 60_000)) redirect("/connexion?error=rate_limited");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // Message volontairement générique : pas d'énumération de comptes.
  if (error) redirect("/connexion?error=invalid");
  const actor = await getActor();
  if (actor) await recordLogin(actor);
  redirect("/");
}

export async function signOut() {
  const jar = await cookies();
  jar.delete(DEMO_COOKIE);
  if (supabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/connexion");
}
