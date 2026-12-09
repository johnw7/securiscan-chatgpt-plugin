// Harnais de test : exécute les migrations sur PGlite (PostgreSQL en WASM) avec un
// shim minimal des schémas Supabase `auth` et `storage`. Utilisé par scripts/ et tests/.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHIM = `
create schema if not exists auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema if not exists storage;
create table storage.buckets (id text primary key, name text, public boolean default false);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
do $$ begin
  create role anon nologin; create role authenticated nologin;
exception when duplicate_object then null; end $$;
grant usage on schema public, auth, storage to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
grant all on all tables in schema storage to authenticated;
`;

export async function createDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SHIM);
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../supabase/migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    let sql = readFileSync(path.join(dir, f), "utf8");
    // PGlite 0.6 n'embarque pas pgvector : on le neutralise UNIQUEMENT dans ce harnais de test.
    // (Les migrations réelles, exécutées sur Supabase, utilisent bien l'extension vector.)
    sql = sql
      .replace(/create extension if not exists vector;/g, "")
      .replace(/vector\(1536\)/g, "float8[]")
      .replace(/create index knowledge_chunks_embedding_idx[^;]*;/g, "");
    await db.exec(sql);
  }
  return db;
}

/** Exécute `fn` en tant qu'utilisateur authentifié (rôle `authenticated`, auth.uid() = userId). */
export async function asUser<T>(db: PGlite, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ""}', false); set role ${userId ? "authenticated" : "anon"};`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}
