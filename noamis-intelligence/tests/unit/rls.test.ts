import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asUser, createDb } from "../../scripts/pg-harness";

// Tests de sécurité exécutés sur un vrai moteur PostgreSQL (PGlite) avec les migrations réelles.
const u = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
const ORG_A = "00000000-0000-4000-8000-0000000000a1";
const ORG_B = "00000000-0000-4000-8000-0000000000b1";
const U = { alice: u(1), bob: u(2), val: u(3), carol: u(4), dave: u(5), cli: u(6), root: u(7) };
const C = { biz: u(11), exec: u(12), other: u(13), bizB: u(14) };
const M = { biz: u(21), exec: u(22), other: u(23), bizB: u(24) };

let db: PGlite;
const rows = async (uid: string | null, sql: string) => asUser(db, uid, async () => (await db.query(sql)).rows as Record<string, unknown>[]);
const ids = async (uid: string | null, table: string) => (await rows(uid, `select id from public.${table}`)).map((r) => r.id);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`
    insert into auth.users (id, email) values
      ('${U.alice}','alice@x.example'),('${U.bob}','bob@x.example'),('${U.val}','val@x.example'),
      ('${U.carol}','carol@x.example'),('${U.dave}','dave@x.example'),('${U.cli}','cli@x.example'),('${U.root}','root@x.example');
    insert into public.organizations (id, name, slug) values ('${ORG_A}','Cabinet A','a'),('${ORG_B}','Cabinet B','b');
    insert into public.clients (id, org_id, reference, kind, display_name, clientele, lifecycle) values
      ('${C.biz}','${ORG_A}','CLI-1','company','Client Biz A','business','client'),
      ('${C.exec}','${ORG_A}','CLI-2','individual','Client Exec A','executive','client'),
      ('${C.other}','${ORG_A}','CLI-3','company','Autre client A','retail','client'),
      ('${C.bizB}','${ORG_B}','CLI-1','company','Client Biz B','business','client');
    insert into public.memberships (org_id, user_id, role_key, client_id, sensitive_clearance) values
      ('${ORG_A}','${U.alice}','consultant',null,true),
      ('${ORG_A}','${U.bob}','collaborator',null,false),
      ('${ORG_A}','${U.val}','validator',null,true),
      ('${ORG_A}','${U.carol}','admin',null,true),
      ('${ORG_A}','${U.root}','super_admin',null,true),
      ('${ORG_B}','${U.dave}','consultant',null,true),
      ('${ORG_A}','${U.cli}','client','${C.biz}',false);
    insert into public.missions (id, org_id, client_id, reference, title, clientele) values
      ('${M.biz}','${ORG_A}','${C.biz}','NOA-1','Mission Biz','business'),
      ('${M.exec}','${ORG_A}','${C.exec}','NOA-2','Mission Exec','executive'),
      ('${M.other}','${ORG_A}','${C.other}','NOA-3','Mission Retail','retail'),
      ('${M.bizB}','${ORG_B}','${C.bizB}','NOA-1','Mission B','business');
    insert into public.client_notes (org_id, client_id, body) values ('${ORG_A}','${C.biz}','note interne confidentielle');
  `);
}, 120_000);

describe("schéma", () => {
  it("active la RLS sur toutes les tables", async () => {
    const { rows } = await db.query<{ n: number }>("select count(*)::int n from pg_tables where schemaname='public' and not rowsecurity");
    expect(rows[0]!.n).toBe(0);
  });
  it("contient toutes les tables du cahier des charges", async () => {
    const required = ["organizations","profiles","memberships","roles","clients","prospects","missions","questionnaires","questionnaire_questions","questionnaire_responses","audits","observations","risks","recommendations","protection_scenarios","equipment_categories","equipment_catalog","suppliers","quotes","quote_items","budgets","budget_items","media_assets","visual_simulations","video_projects","video_scenes","generation_jobs","documents","document_templates","document_versions","knowledge_sources","knowledge_chunks","tasks","appointments","approvals","consents","notifications","ai_runs","ai_usage","audit_logs","organization_settings"];
    const { rows } = await db.query<{ tablename: string }>("select tablename from pg_tables where schemaname='public'");
    const present = new Set(rows.map((r) => r.tablename));
    expect(required.filter((t) => !present.has(t))).toEqual([]);
  });
});

describe("isolation entre organisations", () => {
  it("un consultant ne voit que les données de son organisation", async () => {
    expect(await ids(U.dave, "missions")).toEqual([M.bizB]);
    expect(await ids(U.dave, "clients")).toEqual([C.bizB]);
    expect(await ids(U.alice, "missions")).not.toContain(M.bizB);
  });
  it("interdit d'insérer dans une autre organisation (WITH CHECK)", async () => {
    await expect(rows(U.dave, `insert into public.clients (org_id, reference, kind, display_name, clientele) values ('${ORG_A}','X','company','intrus','business')`)).rejects.toThrow();
  });
  it("interdit de rattacher une mission à un client d'une autre organisation (FK composite)", async () => {
    await expect(db.exec(`insert into public.missions (org_id, client_id, reference, title, clientele) values ('${ORG_A}','${C.bizB}','NOA-9','Fuite','business')`)).rejects.toThrow();
  });
  it("anon n'a aucun accès", async () => {
    await expect(rows(null, "select * from public.clients")).rejects.toThrow();
  });
});

describe("habilitation EXECUTIVE / PRIVATE", () => {
  it("le consultant habilité voit la mission executive", async () => {
    expect(await ids(U.alice, "missions")).toContain(M.exec);
  });
  it("le collaborateur sans habilitation ne la voit pas, ni son client", async () => {
    expect(await ids(U.bob, "missions")).not.toContain(M.exec);
    expect(await ids(U.bob, "clients")).not.toContain(C.exec);
    expect(await ids(U.bob, "missions")).toContain(M.biz);
  });
  it("même un administrateur sans habilitation est exclu", async () => {
    await db.exec(`update public.memberships set sensitive_clearance=false where user_id='${U.carol}'`);
    expect(await ids(U.carol, "missions")).not.toContain(M.exec);
    await db.exec(`update public.memberships set sensitive_clearance=true where user_id='${U.carol}'`);
    expect(await ids(U.carol, "missions")).toContain(M.exec);
  });
  it("le collaborateur ne peut pas créer de client executive", async () => {
    await expect(rows(U.bob, `insert into public.clients (org_id, reference, kind, display_name, clientele) values ('${ORG_A}','Z','individual','x','executive')`)).rejects.toThrow();
  });
  it("les objets rattachés à une mission sensible héritent de la restriction", async () => {
    await db.exec(`insert into public.risks (org_id, mission_id, description) values ('${ORG_A}','${M.exec}','risque sensible')`);
    expect(await rows(U.bob, "select id from public.risks")).toHaveLength(0);
    expect((await rows(U.alice, "select id from public.risks")).length).toBeGreaterThan(0);
  });
});

describe("portail client", () => {
  it("un client ne voit que sa propre fiche et ses propres missions", async () => {
    expect(await ids(U.cli, "missions")).toEqual([M.biz]);
    expect(await ids(U.cli, "clients")).toEqual([C.biz]);
  });
  it("un client ne voit jamais les notes internes", async () => {
    expect(await rows(U.cli, "select id from public.client_notes")).toHaveLength(0);
    expect((await rows(U.alice, "select id from public.client_notes")).length).toBe(1);
  });
  it("un client ne peut ni créer ni modifier de mission", async () => {
    await expect(rows(U.cli, `insert into public.missions (org_id, client_id, reference, title, clientele) values ('${ORG_A}','${C.biz}','N','t','business')`)).rejects.toThrow();
    await rows(U.cli, `update public.missions set title='piraté' where id='${M.biz}'`);
    expect((await db.query<{ title: string }>(`select title from public.missions where id='${M.biz}'`)).rows[0]!.title).toBe("Mission Biz");
  });
  it("un client ne voit que les documents validés, visibles et de sa mission", async () => {
    await db.exec(`
      insert into public.documents (org_id, mission_id, title, status, client_visible, validated_by, validated_at) values
        ('${ORG_A}','${M.biz}','Visible validé','validated',true,'${U.val}',now()),
        ('${ORG_A}','${M.biz}','Brouillon','draft',true,null,null),
        ('${ORG_A}','${M.biz}','Interne validé','validated',false,'${U.val}',now()),
        ('${ORG_A}','${M.other}','Autre client','validated',true,'${U.val}',now())`);
    const t = (await rows(U.cli, "select title from public.documents")).map((r) => r.title);
    expect(t).toEqual(["Visible validé"]);
  });
});

describe("validation humaine imposée par la base", () => {
  it("un consultant ne peut pas passer une mission en validation finale", async () => {
    await expect(rows(U.alice, `update public.missions set status='validation_finale' where id='${M.biz}'`)).rejects.toThrow(/validateur/);
  });
  it("un validateur le peut, et l'action est journalisée", async () => {
    await rows(U.val, `update public.missions set status='validation_finale' where id='${M.biz}'`);
    const log = await db.query<{ metadata: { status_to: string } }>(`select metadata from public.audit_logs where entity_type='missions' and entity_id='${M.biz}' and metadata->>'status_to'='validation_finale'`);
    expect(log.rows).toHaveLength(1);
  });
  it("validation des préconisations réservée aux validateurs pour les missions executive", async () => {
    await expect(rows(U.alice, `update public.missions set status='validation_preconisations' where id='${M.exec}'`)).rejects.toThrow();
    await rows(U.val, `update public.missions set status='validation_preconisations' where id='${M.exec}'`);
  });
  it("un consultant ne peut pas valider un document ; le validateur est enregistré avec son identité", async () => {
    const d = await db.query<{ id: string }>(`insert into public.documents (org_id, mission_id, title, status) values ('${ORG_A}','${M.biz}','Dossier','ai_generated') returning id`);
    const id = d.rows[0]!.id;
    await expect(rows(U.alice, `update public.documents set status='validated' where id='${id}'`)).rejects.toThrow(/Validation humaine/);
    await rows(U.val, `update public.documents set status='validated', validated_by='${U.alice}' where id='${id}'`);
    const r = await db.query<{ validated_by: string }>(`select validated_by from public.documents where id='${id}'`);
    expect(r.rows[0]!.validated_by).toBe(U.val); // l'identité ne peut pas être usurpée
  });
  it("aucun document ne peut être « validé » sans validateur, même hors interface", async () => {
    await expect(db.exec(`insert into public.documents (org_id, mission_id, title, status) values ('${ORG_A}','${M.biz}','Faux','validated')`)).rejects.toThrow();
  });
  it("un collaborateur ne peut pas décider une approbation de rôle validateur", async () => {
    const a = await db.query<{ id: string }>(`insert into public.approvals (org_id, mission_id, subject_type) values ('${ORG_A}','${M.biz}','document') returning id`);
    await expect(rows(U.bob, `update public.approvals set status='approved' where id='${a.rows[0]!.id}'`)).rejects.toThrow();
    await rows(U.val, `update public.approvals set status='approved' where id='${a.rows[0]!.id}'`);
  });
});

describe("journal d'audit", () => {
  it("lisible par les administrateurs seulement", async () => {
    expect((await rows(U.carol, "select id from public.audit_logs")).length).toBeGreaterThan(0);
    expect(await rows(U.alice, "select id from public.audit_logs")).toHaveLength(0);
  });
  it("immuable : ni UPDATE ni DELETE, même pour le propriétaire de la base", async () => {
    await expect(db.exec("update public.audit_logs set action='x'")).rejects.toThrow(/append-only/);
    await expect(db.exec("delete from public.audit_logs")).rejects.toThrow(/append-only/);
    await expect(rows(U.carol, "delete from public.audit_logs")).rejects.toThrow();
  });
});

describe("gestion des rôles", () => {
  it("un administrateur ne peut pas créer de super administrateur", async () => {
    await expect(rows(U.carol, `insert into public.memberships (org_id, user_id, role_key) values ('${ORG_A}','${U.dave}','super_admin')`)).rejects.toThrow();
  });
  it("un consultant ne peut pas s'attribuer l'habilitation", async () => {
    await rows(U.bob, `update public.memberships set sensitive_clearance=true where user_id='${U.bob}'`);
    expect((await db.query<{ c: boolean }>(`select sensitive_clearance c from public.memberships where user_id='${U.bob}'`)).rows[0]!.c).toBe(false);
  });
});

describe("matrice de risques", () => {
  it("score = probabilité × impact ; « non évalué » (NULL) si l'information manque", async () => {
    const r = await db.query<{ p: number | null; score: number | null }>(`
      insert into public.risks (org_id, mission_id, description, probability, impact) values
        ('${ORG_A}','${M.biz}','A',3,4),('${ORG_A}','${M.biz}','B',3,null) returning probability p, score`);
    expect(r.rows.map((x) => x.score)).toEqual([12, null]);
  });
  it("refuse les valeurs hors échelle 1–5", async () => {
    await expect(db.exec(`insert into public.risks (org_id, mission_id, description, probability, impact) values ('${ORG_A}','${M.biz}','C',6,1)`)).rejects.toThrow();
  });
});

describe("stockage privé", () => {
  const allowed = async (uid: string, path: string, write = false) =>
    (await rows(uid, `select public.storage_object_allowed('${path}', ${write}) as ok`))[0]!.ok;
  it("autorise le personnel habilité sur {org}/{mission}/fichier", async () => {
    expect(await allowed(U.alice, `${ORG_A}/${M.biz}/photo.jpg`)).toBe(true);
  });
  it("refuse une autre organisation, un chemin invalide et le client", async () => {
    expect(await allowed(U.dave, `${ORG_A}/${M.biz}/photo.jpg`)).toBe(false);
    expect(await allowed(U.alice, `../../etc/passwd`)).toBe(false);
    expect(await allowed(U.cli, `${ORG_A}/${M.biz}/photo.jpg`)).toBe(false);
  });
  it("refuse l'accès aux fichiers d'une mission sensible sans habilitation", async () => {
    expect(await allowed(U.bob, `${ORG_A}/${M.exec}/plan.pdf`)).toBe(false);
    expect(await allowed(U.alice, `${ORG_A}/${M.exec}/plan.pdf`)).toBe(true);
  });
  it("le bucket est privé", async () => {
    const r = await db.query<{ public: boolean }>("select public from storage.buckets where id='noamis-private'");
    expect(r.rows[0]!.public).toBe(false);
  });
});

describe("références séquentielles", () => {
  it("génère des références uniques et refuse le rôle client", async () => {
    const year = new Date().getFullYear();
    expect((await rows(U.alice, `select public.next_reference('${ORG_A}','client') r`))[0]!.r).toBe(`CLI-${year}-001`);
    expect((await rows(U.alice, `select public.next_reference('${ORG_A}','client') r`))[0]!.r).toBe(`CLI-${year}-002`);
    await expect(rows(U.cli, `select public.next_reference('${ORG_A}','client')`)).rejects.toThrow();
    await expect(rows(U.dave, `select public.next_reference('${ORG_A}','client')`)).rejects.toThrow();
  });
});
