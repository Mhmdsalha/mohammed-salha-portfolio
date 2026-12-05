// Runs 0000 -> 0003 in a real Postgres engine (PGlite): the skills seed (D-038) fits the schema and
// the app, links only real projects, and can be run twice.
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { SKILL_CATEGORIES } from "@/types";

const sql = (file: string) =>
  readFileSync(path.resolve(__dirname, "../../../supabase/migrations", file), "utf8");
const SLUGS = [
  "al-amanah-cars-website",
  "al-nakhba-real-estate",
  "oud-abaya-store",
  "arzaq-marketplace",
  "saree3-pos"
];

let db: PGlite;
const rows = async <T>(query: string) => (await db.query<T>(query)).rows;
const counts = () =>
  rows<{ skills: number; links: number }>(
    "select (select count(*)::int from skills) skills, (select count(*)::int from project_skills) links"
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(sql("0000_baseline.sql"));
  for (const slug of SLUGS) {
    await db.query(
      "insert into projects (slug, title_ar, title_en, category, github_url) values ($1,$1,$1,'webapp','https://github.com/x/y')",
      [slug]
    );
  }
  await db.exec(sql("0001_login_attempts.sql"));
  await db.exec(sql("0002_rebuild.sql"));
  await db.exec(sql("0003_skills.sql"));
});

describe("0003_skills.sql", () => {
  it("allows exactly the app's categories", async () => {
    for (const category of SKILL_CATEGORIES) {
      await db.query("insert into skills (name, abbr, category) values ('tmp','t',$1)", [category]);
      await db.query("delete from skills where name = 'tmp'");
    }
    await expect(
      db.query("insert into skills (name, abbr, category) values ('tmp','t','other')")
    ).rejects.toThrow(/skills_category_check/);
  });

  it("links every named skill: no misspelt name, no unknown project", async () => {
    const seed = sql("0003_skills.sql");
    const names = new Set(
      (await rows<{ name: string }>("select name from skills")).map((r) => r.name)
    );
    const lists = [...seed.matchAll(/\('([a-z0-9-]+)', array\[([^\]]+)\]/g)];
    expect(lists.map((match) => match[1]).sort()).toEqual([...SLUGS].sort());
    let links = 0;
    for (const [, slug, list] of lists) {
      for (const [, name] of list!.matchAll(/'([^']+)'/g)) {
        expect(names.has(name!), `${slug}: ${name}`).toBe(true);
        links += 1;
      }
    }
    expect((await counts())[0]!.links).toBe(links);
  });

  it("keeps abbreviations short enough for their box and orders unique per tab", async () => {
    expect(await rows("select name from skills where length(abbr) > 4")).toEqual([]);
    expect(
      await rows("select category from skills group by category, order_num having count(*) > 1")
    ).toEqual([]);
  });

  it("changes nothing the second time", async () => {
    const before = await counts();
    await db.exec(sql("0003_skills.sql"));
    expect(await counts()).toEqual(before);
  });
});
