import { shortTitle } from "@/lib/featured";
import { getProjectTitle } from "@/lib/projects";
import {
  SKILL_CATEGORIES,
  type Locale,
  type Project,
  type Skill,
  type SkillCategory
} from "@/types";

// The skills section's rules (P4-6, D-036). Plain functions, unit-tested.

export type SkillTile = Skill & {
  /** Short names of the public projects that use the skill, in archive order. */
  usedIn: string[];
};

export type SkillGroup = { category: SkillCategory; skills: SkillTile[] };

/**
 * Groups the skills by category in tab order (SKILL_CATEGORIES), each group in `order_num`
 * order, and leaves out empty categories. Every skill from the database is kept, so a tab's tile
 * count is its row count in `skills` (P4-6 acceptance). "Used in" lists only projects in
 * `projects` (the public list), so a hidden project's name never shows.
 */
export function groupSkills(skills: Skill[], projects: Project[], locale: Locale): SkillGroup[] {
  const rank = new Map(projects.map((project, index) => [project.slug, index]));
  const name = new Map(
    projects.map((project) => [project.slug, shortTitle(getProjectTitle(project, locale))])
  );

  return SKILL_CATEGORIES.map((category) => ({
    category,
    skills: skills
      .filter((skill) => skill.category === category)
      .sort((a, b) => a.order_num - b.order_num || a.name.localeCompare(b.name))
      .map((skill) => ({
        ...skill,
        usedIn: [...new Set(skill.projectSlugs)]
          .filter((slug) => rank.has(slug))
          .sort((a, b) => rank.get(a)! - rank.get(b)!)
          .map((slug) => name.get(slug)!)
      }))
  })).filter((group) => group.skills.length > 0);
}
