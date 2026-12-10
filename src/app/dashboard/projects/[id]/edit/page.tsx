import { notFound } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ProjectForm } from "@/components/dashboard/ProjectForm";
import { requireDashboardAuth } from "@/lib/dashboard-auth";
import {
  getAllSkillsForAdmin,
  getProjectForAdmin,
  getSkillIdsForProject
} from "@/lib/admin-projects";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireDashboardAuth();

  const { id } = await params;
  const project = await getProjectForAdmin(id);

  if (!project) {
    notFound();
  }

  const [skills, skillIds] = await Promise.all([
    getAllSkillsForAdmin(),
    getSkillIdsForProject(project)
  ]);

  return (
    <>
      <DashboardHeader
        title="Edit project"
        description={`${project.title_en} · ${project.title_ar}`}
      />
      <ProjectForm project={project} skills={skills} skillIds={skillIds} />
    </>
  );
}
