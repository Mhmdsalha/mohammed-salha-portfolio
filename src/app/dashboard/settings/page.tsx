import { CvUpload } from "@/components/dashboard/CvUpload";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { SettingsForm } from "@/components/dashboard/SettingsForm";
import { getCvInfo } from "@/lib/cv";
import { requireDashboardAuth } from "@/lib/dashboard-auth";
import { getSiteSettings } from "@/lib/site-settings";

function describeCv(cv: { updatedAt: string | null; bytes: number }) {
  const size = `Current file: ${Math.ceil(cv.bytes / 1000)} KB`;
  if (!cv.updatedAt) return `${size}.`;
  const date = new Date(cv.updatedAt).toLocaleDateString("en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Gaza"
  });
  return `${size}, uploaded ${date}.`;
}

export default async function SettingsPage() {
  await requireDashboardAuth();

  const [settings, cv] = await Promise.all([getSiteSettings(), getCvInfo()]);

  return (
    <>
      <DashboardHeader
        title="Settings"
        description="The contact links on the site and the CV that visitors download. An empty field is not shown."
      />
      <SettingsForm settings={settings} />
      <CvUpload current={cv ? describeCv(cv) : null} />
    </>
  );
}
