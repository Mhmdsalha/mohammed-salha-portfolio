// P4-6 (D-036): grouping the skills table into tabs, and the "used in" names.
import { describe, expect, it } from "vitest";
import { groupSkills } from "@/lib/skills";
import type { Project, Skill } from "@/types";

function project(slug: string, title_en: string, title_ar = title_en): Project {
  return {
    id: slug,
    slug,
    title_ar,
    title_en,
    description_ar: "",
    description_en: "",
    category: "webapp",
    tags: [],
    thumbnail_url: null,
    images: [],
    live_url: null,
    github_url: `https://github.com/example/${slug}`,
    featured: false,
    featured_order: null,
    order_num: 0,
    label: null,
    highlights_ar: [],
    highlights_en: [],
    published: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z"
  };
}

function skill(
  name: string,
  category: Skill["category"],
  order_num: number,
  projectSlugs: string[] = []
): Skill {
  return { id: name, name, abbr: name.slice(0, 2), category, order_num, projectSlugs };
}

const projects = [
  project("arzaq", "Arzaq - Freelance Marketplace", "أرزاق - منصة عمل حر"),
  project("saree3", "Saree3 POS - Point of Sale", "سريع - نظام نقاط بيع")
];

describe("groupSkills", () => {
  it("orders the tabs by category and the tiles by order_num, leaving empty categories out", () => {
    const groups = groupSkills(
      [
        skill("Vercel", "infra", 1),
        skill("TypeScript", "frontend", 2),
        skill("Next.js", "frontend", 1),
        skill("FastAPI", "backend", 1)
      ],
      projects,
      "en"
    );
    expect(groups.map((g) => g.category)).toEqual(["frontend", "backend", "infra"]);
    expect(groups[0]!.skills.map((s) => s.name)).toEqual(["Next.js", "TypeScript"]);
  });

  it("keeps every skill, so a tab's tile count is its row count", () => {
    const rows = [
      skill("A", "database", 1),
      skill("B", "database", 2, ["hidden-project"]),
      skill("C", "database", 3, ["arzaq"])
    ];
    expect(groupSkills(rows, projects, "ar")[0]!.skills).toHaveLength(3);
  });

  it("lists only public projects, by short name, in archive order, once", () => {
    const [group] = groupSkills(
      [skill("TypeScript", "frontend", 1, ["saree3", "hidden-project", "arzaq", "saree3"])],
      projects,
      "ar"
    );
    expect(group!.skills[0]!.usedIn).toEqual(["أرزاق", "سريع"]);
    const [en] = groupSkills([skill("Next.js", "frontend", 1, ["arzaq"])], projects, "en");
    expect(en!.skills[0]!.usedIn).toEqual(["Arzaq"]);
  });

  it("returns no groups without skills", () => {
    expect(groupSkills([], projects, "en")).toEqual([]);
  });
});
