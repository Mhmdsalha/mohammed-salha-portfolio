import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ProjectForm } from "@/components/dashboard/ProjectForm";
import { getAllSkillsForAdmin } from "@/lib/admin-projects";
import { requireDashboardAuth } from "@/lib/dashboard-auth";

export default async function NewProjectPage() {
  await requireDashboardAuth();
  const skills = await getAllSkillsForAdmin();

  return (
    <>
      <DashboardHeader
        title="Add project"
        description="Write it in English and Arabic, add its images and skills, then publish it when its GitHub link is in."
      />
      <ProjectForm skills={skills} />
    </>
  );
}
