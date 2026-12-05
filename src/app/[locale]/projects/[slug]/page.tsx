import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CaseStudy } from "@/components/sections/project/CaseStudy";
import { JsonLd } from "@/components/site/JsonLd";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { LOCALES } from "@/lib/i18n/locales";
import {
  getProjectBySlug,
  getProjectDescription,
  getProjects,
  getProjectTitle
} from "@/lib/projects";
import { alternatesFor, clampDescription, defaultOgImage, socialMetadata } from "@/lib/seo";
import { breadcrumbJsonLd } from "@/lib/structured-data";
import type { Locale } from "@/types";

// Public projects are prerendered at build and refreshed through the "projects" cache tag (D1-4,
// D-029). A project published later renders on its first request (dynamicParams defaults to
// true). If the database cannot be read at build time the build fails (the home page needs it
// too), and Vercel keeps serving the previous deployment.
export async function generateStaticParams() {
  const projects = await getProjects();
  return LOCALES.flatMap((locale) => projects.map((project) => ({ locale, slug: project.slug })));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return {};

  const t = await getTranslations({ locale, namespace: "site.meta" });
  const title = getProjectTitle(project, locale);
  const description = clampDescription(getProjectDescription(project, locale) || t("description"));
  const path = `/projects/${project.slug}`;
  // The project's own screenshot when it has one on a public URL, else the site card.
  const image = /^https:\/\//.test(project.thumbnail_url ?? "")
    ? { url: project.thumbnail_url!, alt: title }
    : defaultOgImage(locale, t("ogImageAlt"));

  return {
    title,
    description,
    alternates: alternatesFor(locale, path),
    ...socialMetadata({
      locale,
      siteName: t("siteName"),
      title: `${title} — ${t("siteName")}`,
      description,
      path,
      image,
      type: "article"
    })
  };
}

export default async function ProjectPage({
  params
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [project, projects, nav] = await Promise.all([
    getProjectBySlug(slug),
    getProjects(),
    getTranslations({ locale, namespace: "site.nav" })
  ]);
  if (!project) notFound();

  const path = `/projects/${project.slug}`;
  const index = projects.findIndex((other) => other.slug === project.slug);
  const next = projects.length > 1 ? projects[(index + 1) % projects.length]! : null;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(locale, [
          { name: nav("home"), path: "/" },
          { name: getProjectTitle(project, locale), path }
        ])}
      />
      <SiteHeader locale={locale} currentPath={path} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-page px-gutter outline-none">
        <CaseStudy project={project} next={next} locale={locale} />
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
