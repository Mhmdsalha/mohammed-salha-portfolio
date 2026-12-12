// Runs 0000 -> 0004 in a real Postgres engine (PGlite): a GitHub link is optional (D-041), an
// unpublished project stays hidden (R17), and the project's skill links follow it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";

const sql = (file: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase/migrations", file), "utf8");

let db: PGlite;

async function asAnon<T>(query: string) {
  await db.exec("set role anon");
  try {
    return (await db.query<T>(query)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const visible = async () =>
  (await asAnon<{ slug: string }>("select slug from public.projects order by slug")).map(
    (row) => row.slug
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  for (const file of [
    "0000_baseline.sql",
    "0001_login_attempts.sql",
    "0002_rebuild.sql",
    "0003_skills.sql"
  ]) {
    await db.exec(sql(file));
  }
  await db.exec(`
    insert into projects (slug, title_ar, title_en, category, github_url, published) values
      ('with-repo', 'a', 'a', 'webapp', 'https://github.com/x/y', true),
      ('no-repo', 'b', 'b', 'store', null, true),
      ('draft', 'c', 'c', 'webapp', 'https://github.com/x/z', false);
    insert into project_skills select p.id, s.id from projects p, skills s where s.name = 'React';`);
});

it("shows a published project without a repository, and still hides a draft", async () => {
  expect(await visible()).toEqual(["with-repo"]);
  await db.exec(sql("0004_optional_github.sql"));
  expect(await visible()).toEqual(["no-repo", "with-repo"]);
  expect(await asAnon("select project_id from public.project_skills")).toHaveLength(2);
});

it("comes back by running again after 0002, which restores the old rule", async () => {
  await db.exec(sql("0002_rebuild.sql"));
  expect(await visible()).toEqual(["with-repo"]);
  await db.exec(sql("0004_optional_github.sql"));
  expect(await visible()).toEqual(["no-repo", "with-repo"]);
});

it("can run twice, and leaves one read-only policy", async () => {
  await db.exec(sql("0004_optional_github.sql"));
  expect(await visible()).toEqual(["no-repo", "with-repo"]);
  const policies = await db.query<{ cmd: string }>(
    "select cmd from pg_policies where tablename = 'projects' and 'anon' = any (roles)"
  );
  expect(policies.rows).toEqual([{ cmd: "SELECT" }]);
});
