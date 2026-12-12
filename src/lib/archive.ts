import type { Project } from "@/types";

// The archive's helper (P4-5, D-035). A plain function, unit-tested.

/** The first stack items shown in a row's meta line, after the kind. */
export function archiveStack(project: Project, count = 2): string[] {
  return project.tags.slice(0, count);
}
