import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { fontVariables } from "@/app/fonts";
import { ArchiveSection } from "@/components/sections/home/ArchiveSection";
import { ContactSection } from "@/components/sections/home/ContactSection";
import { EducationSection } from "@/components/sections/home/EducationSection";
import { FeaturedSection } from "@/components/sections/home/FeaturedSection";
import { Hero } from "@/components/sections/home/Hero";
import { SkillsSection } from "@/components/sections/home/SkillsSection";
import { SpecStrip } from "@/components/sections/home/SpecStrip";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import type { Locale } from "@/types";

// Preview of the rebuilt home page (D-023). The new sections are assembled here, section by
// section, while the live home page keeps the old design; P4-10 swaps this in and deletes the old
// page. Not linked anywhere and not indexed.

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false }
};

export default async function PreviewPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    // font-body sits below the layout's [dir] wrapper, which the old site's CSS still styles (D-022).
    <div className={`${fontVariables} min-h-screen bg-paper font-body text-ink`}>
      <SiteHeader locale={locale} homePath={`/${locale}/preview`} currentPath="/preview" />
      {/* tabIndex -1: the skip link moves focus here, not only the scroll position. */}
      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto max-w-page px-gutter">
          <Hero locale={locale} />
          <SpecStrip locale={locale} />
          <FeaturedSection locale={locale} />
          <ArchiveSection locale={locale} />
          <SkillsSection locale={locale} />
        </div>
        {/* Full-bleed, so outside the container. */}
        <EducationSection locale={locale} />
        <div className="mx-auto max-w-page px-gutter">
          <ContactSection locale={locale} />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
