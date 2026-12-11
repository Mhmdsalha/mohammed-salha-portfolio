import Link from "next/link";
import { Plus } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ProjectTable } from "@/components/dashboard/ProjectTable";
import { requireDashboardAuth } from "@/lib/dashboard-auth";
import { getAllProjectsForAdmin } from "@/lib/admin-projects";

export default async function ProjectsPage() {
  await requireDashboardAuth();

  const projects = await getAllProjectsForAdmin();

  return (
    <>
      <DashboardHeader
        title="Projects"
        description="Publish, feature and order the projects. Press / to search."
        action={
          <Link
            href="/dashboard/projects/new"
            className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-neon)] px-5 text-sm font-semibold text-[var(--text-primary)]"
          >
            <Plus size={16} aria-hidden /> Add project
          </Link>
        }
      />
      <ProjectTable projects={projects} />
    </>
  );
}
