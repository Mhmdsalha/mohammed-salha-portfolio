import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { SkillsManager } from "@/components/dashboard/SkillsManager";
import { getAllSkillsForAdmin } from "@/lib/admin-projects";
import { requireDashboardAuth } from "@/lib/dashboard-auth";

export default async function SkillsPage() {
  await requireDashboardAuth();
  const skills = await getAllSkillsForAdmin();

  return (
    <>
      <DashboardHeader
        title="Skills"
        description="The skills tabs on the home page. Link a skill to projects from each project's form."
      />
      <SkillsManager skills={skills} />
    </>
  );
}
