import type { Project } from "@/types";

// The archive's rules (P4-5, D-035). Plain functions, unit-tested.

/**
 * Only projects with a GitHub repository are listed (P4-5 acceptance). Row-level security already
 * hides the others from the public reads (D-004); this keeps the rule even if a list ever comes
 * from somewhere else (the dashboard's service-role reads see every project).
 */
export function archiveProjects(projects: Project[]): Project[] {
  return projects.filter((project) => Boolean(project.github_url));
}

/** The first stack items shown in a row's meta line, after the kind. */
export function archiveStack(project: Project, count = 2): string[] {
  return project.tags.slice(0, count);
}
