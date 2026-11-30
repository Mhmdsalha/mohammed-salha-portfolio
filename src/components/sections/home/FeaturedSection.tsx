import { getTranslations } from "next-intl/server";
import { FeaturedCarousel } from "@/components/sections/home/FeaturedCarousel";
import { FeaturedSlide } from "@/components/sections/home/FeaturedSlide";
import { shortTitle, twoDigits } from "@/lib/featured";
import { getFeatured, getProjectTitle } from "@/lib/projects";
import type { Locale } from "@/types";

// "01 — Featured" (P4-4, D-034): the published featured projects in carousel order
// (`featured_order`, D-028), each rendered on the server and handed to the carousel as a panel.
// Nothing is shown when no project is featured.
export async function FeaturedSection({ locale }: { locale: Locale }) {
  const [projects, t] = await Promise.all([
    getFeatured(),
    getTranslations({ locale, namespace: "home.featured" })
  ]);
  if (projects.length === 0) return null;

  const total = projects.length;
  return (
    <FeaturedCarousel
      tabs={projects.map((project, index) => ({
        num: twoDigits(index + 1),
        short: shortTitle(getProjectTitle(project, locale))
      }))}
      panels={projects.map((project, index) => (
        <FeaturedSlide key={project.id} project={project} locale={locale} eager={index === 0} />
      ))}
      header={{
        index: t("index"),
        eyebrow: t("eyebrow"),
        title: t("title"),
        outlined: t("outlined")
      }}
      copy={{
        tablist: t("tablistLabel"),
        carouselRole: t("carouselRole"),
        slideRole: t("slideRole"),
        previous: t("previous"),
        next: t("next"),
        pause: t("pauseAutoplay"),
        play: t("playAutoplay"),
        counters: projects.map((_, index) => t("counterLabel", { current: index + 1, total }))
      }}
    />
  );
}
