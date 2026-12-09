import { createDb } from "./pg-harness";

createDb()
  .then(async (db) => {
    const { rows } = await db.query<{ n: number; nr: number }>(
      `select count(*)::int as n, count(*) filter (where rowsecurity)::int as nr
       from pg_tables where schemaname = 'public'`,
    );
    const r = rows[0]!;
    console.log(`Migrations appliquées : ${r.n} tables, RLS activée sur ${r.nr}.`);
    process.exit(r.n === r.nr ? 0 : 1);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
