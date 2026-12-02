// P4-6 acceptance at the component: "Tile count per tab matches the database". Renders the
// section with a mocked skills table and checks each panel's tiles and each tab's count.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Project, Skill } from "@/types";

const data = vi.hoisted(() => ({ skills: [] as Skill[], projects: [] as Project[] }));

vi.mock("@/lib/projects", () => ({
  getSkills: async () => data.skills,
  getProjects: async () => data.projects,
  getProjectTitle: (project: Project, locale: "ar" | "en") =>
    locale === "ar" ? project.title_ar : project.title_en
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}#${Object.values(values).join("/")}` : key
}));

const { SkillsSection } = await import("@/components/sections/home/SkillsSection");

const skill = (name: string, category: Skill["category"], projectSlugs: string[] = []): Skill => ({
  id: name,
  name,
  abbr: name.slice(0, 2),
  category,
  order_num: 0,
  projectSlugs
});

describe("SkillsSection", () => {
  it("renders one tile per skill row in each tab, with matching counts", async () => {
    data.projects = [
      {
        slug: "arzaq",
        title_en: "Arzaq",
        title_ar: "أرزاق",
        github_url: "https://github.com/example/arzaq"
      } as Project
    ];
    data.skills = [
      skill("Next.js", "frontend", ["arzaq"]),
      skill("React", "frontend"),
      skill("Tailwind CSS", "frontend"),
      skill("FastAPI", "backend", ["secret-project"]),
      skill("Vercel", "infra", ["arzaq"])
    ];
    const html = renderToStaticMarkup((await SkillsSection({ locale: "en" }))!);

    const panels = html.split('role="tabpanel"').slice(1);
    expect(panels.map((p) => p.match(/data-skill-tile/g)?.length ?? 0)).toEqual([3, 1, 1]);
    const counts = [...html.matchAll(/role="tab"[\s\S]*?dir="ltr"[^>]*>(\d+)</g)].map((m) => m[1]);
    expect(counts).toEqual(["03", "01", "01"]);
    expect(html).toContain("total#5/3");
    // "Used in" only for public projects; nothing for a skill whose only project is hidden.
    expect(html).toContain("usedIn#Arzaq");
    expect(html).not.toContain("secret-project");
    expect(html.match(/usedIn#/g)).toHaveLength(2);
    // The first panel is shown and the others hidden until chosen.
    expect(panels.map((p) => /^[^>]*hidden=""/.test(p))).toEqual([false, true, true]);
  });

  it("renders nothing when the skills table is empty", async () => {
    data.skills = [];
    expect(await SkillsSection({ locale: "ar" })).toBeNull();
  });
});
