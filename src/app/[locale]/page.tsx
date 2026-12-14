import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArchiveSection } from "@/components/sections/home/ArchiveSection";
import { ContactSection } from "@/components/sections/home/ContactSection";
import { EducationSection } from "@/components/sections/home/EducationSection";
import { FeaturedSection } from "@/components/sections/home/FeaturedSection";
import { Hero } from "@/components/sections/home/Hero";
import { SkillsSection } from "@/components/sections/home/SkillsSection";
import { SpecStrip } from "@/components/sections/home/SpecStrip";
import { StackMarquee } from "@/components/sections/home/StackMarquee";
import { JsonLd } from "@/components/site/JsonLd";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { isLocale, otherLocale } from "@/lib/i18n/locales";
import { alternatesFor, defaultOgImage, profileLinks, socialMetadata } from "@/lib/seo";
import { getSiteSettings } from "@/lib/site-settings";
import { profilePageJsonLd } from "@/lib/structured-data";
import type { Locale } from "@/types";

// The home page (P4-10, D-038): the sections of docs/design/SPEC.md §4, in order. Built section by
// section on a preview route (D-023), which this replaced.

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // "/x.txt" also matches this route. The layout answers it with a 404, but the page and its
  // metadata run alongside the layout, and failed first: the visitor got a 500 (D-046).
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: "site.meta" });
  return {
    alternates: alternatesFor(locale),
    ...socialMetadata({
      locale,
      siteName: t("siteName"),
      title: t("title"),
      description: t("description"),
      path: "/",
      image: defaultOgImage(locale, t("ogImageAlt"))
    })
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const [settings, t, other] = await Promise.all([
    getSiteSettings(),
    getTranslations({ locale, namespace: "site.meta" }),
    getTranslations({ locale: otherLocale(locale), namespace: "site.meta" })
  ]);

  return (
    <>
      <JsonLd
        data={profilePageJsonLd({
          locale,
          name: t("siteName"),
          alternateName: other("siteName"),
          jobTitle: t("jobTitle"),
          description: t("description"),
          sameAs: profileLinks([settings.github, settings.linkedin])
        })}
      />
      <SiteHeader locale={locale} currentPath="/" />
      {/* tabIndex -1: the skip link moves focus here, not only the scroll position. */}
      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto max-w-page px-gutter">
          <Hero locale={locale} />
          <SpecStrip locale={locale} />
        </div>
        {/* The marquee and the education block are full-bleed, so outside the container. */}
        <StackMarquee locale={locale} />
        <div className="mx-auto max-w-page px-gutter">
          <FeaturedSection locale={locale} />
          <ArchiveSection locale={locale} />
          <SkillsSection locale={locale} />
        </div>
        <EducationSection locale={locale} />
        <div className="mx-auto max-w-page px-gutter">
          <ContactSection locale={locale} />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
