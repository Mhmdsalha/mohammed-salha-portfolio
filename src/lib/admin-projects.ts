import "server-only";
import { mockProjects } from "@/data/mock-projects";
import { mockSkills } from "@/data/mock-skills";
import { requireAdminPage } from "@/lib/auth/guard";
import { mockDataAllowed } from "@/lib/mock-data";
import { DataError, PROJECT_COLUMNS, asProject } from "@/lib/projects";
import { createAdminClient } from "@/lib/supabase/admin";
import { SKILL_CATEGORIES, type Project, type Skill, type SkillCategory } from "@/types";

// Dashboard reads (D1-2, D-028). The dashboard must see every project, including hidden ones
// (unpublished, or no GitHub link yet, like Lamsa and Lolo), which the anon key cannot read. So
// these use the service-role client, and each one checks the admin session first, even though
// the page already did (defence in depth). Errors throw; mock data only without Supabase env,
// never in production.

function hasAdminEnv() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function withoutDatabase<T>(what: string, fallback: () => T): T {
  if (!mockDataAllowed()) {
    throw new DataError(what, new Error("The Supabase admin environment variables are not set."));
  }
  return fallback();
}

/** Every project, hidden ones included, in archive order. */
export async function getAllProjectsForAdmin(): Promise<Project[]> {
  await requireAdminPage();
  if (!hasAdminEnv()) return withoutDatabase("projects", () => mockProjects);

  const { data, error } = await createAdminClient()
    .from("projects")
    .select(PROJECT_COLUMNS)
    .order("order_num", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw new DataError("projects", error);
  return data.map(asProject);
}

/** One project by id, hidden or not. */
export async function getProjectForAdmin(id: string): Promise<Project | undefined> {
  await requireAdminPage();
  if (!hasAdminEnv()) {
    return withoutDatabase("the project", () => mockProjects.find((project) => project.id === id));
  }

  // Postgres rejects a malformed uuid with an error; a bad id in the URL is a 404, not a failure.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return undefined;

  const { data, error } = await createAdminClient()
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new DataError("the project", error);
  return data ? asProject(data) : undefined;
}

/** Every skill in tab order, with the slugs of every project (hidden ones too) that uses it. */
export async function getAllSkillsForAdmin(): Promise<Skill[]> {
  await requireAdminPage();
  if (!hasAdminEnv()) return withoutDatabase("skills", () => mockSkills);

  const { data, error } = await createAdminClient()
    .from("skills")
    .select("id,name,abbr,category,order_num,project_skills(projects(slug))")
    .order("order_num", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw new DataError("skills", error);
  const order = (category: string) => SKILL_CATEGORIES.indexOf(category as SkillCategory);
  return data
    .filter((skill) => order(skill.category) >= 0)
    .sort((a, b) => order(a.category) - order(b.category))
    .map(({ project_skills, category, ...skill }) => ({
      ...skill,
      category: category as SkillCategory,
      projectSlugs: project_skills.flatMap((link) => (link.projects ? [link.projects.slug] : []))
    }));
}

/** The ids of a project's skills, for the project form. */
export async function getSkillIdsForProject(project: Project): Promise<string[]> {
  await requireAdminPage();
  if (!hasAdminEnv()) {
    return withoutDatabase("the project's skills", () =>
      mockSkills.filter((skill) => skill.projectSlugs.includes(project.slug)).map((s) => s.id)
    );
  }

  const { data, error } = await createAdminClient()
    .from("project_skills")
    .select("skill_id")
    .eq("project_id", project.id);

  if (error) throw new DataError("the project's skills", error);
  return data.map((link) => link.skill_id);
}
