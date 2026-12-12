import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BrowserFrame } from "@/components/site/BrowserFrame";
import { Button } from "@/components/ui/Button";
import { FOCUS_RING } from "@/components/ui/focus";
import { ArrowIcon } from "@/components/ui/Icon";
import { Tag } from "@/components/ui/Tag";
import { UNDERLINE_LINK } from "@/components/ui/underline";
import { displayHost, titleParts } from "@/lib/featured";
import { getProjectDescription, getProjectTitle } from "@/lib/projects";
import type { Locale, Project } from "@/types";

// The case study of one project (P4-8, D-038). The design has no page for it, so it is built from
// the design's own parts: the browser frame, pills, highlights and buttons of the featured slide,
// the stack chips of the spec strip and the large type of the archive for the next project.
// Server-rendered, no client JavaScript. Everything comes from the project's row; a part without
// data is left out together with its heading.

// Arabic in the body face: the mono face would space its words too far apart.
const HEADING = "mb-5 font-label text-sm text-accent rtl:font-body rtl:font-semibold";

export async function CaseStudy({
  project,
  next,
  locale
}: {
  project: Project;
  /** The project after this one in the archive, if there is another. */
  next: Project | null;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: "home" });
  const title = getProjectTitle(project, locale);
  const { name, rest } = titleParts(title);
  const description = getProjectDescription(project, locale);
  const highlights = locale === "ar" ? project.highlights_ar : project.highlights_en;
  // The cover is already in the frame above the gallery.
  const images = [...new Set(project.images)].filter((src) => src !== project.thumbnail_url);
  const newTab = <span className="sr-only"> {t("featured.newTab")}</span>;

  return (
    <article data-case-study className="pt-[clamp(20px,3vw,40px)] pb-section">
      <Link
        href={`/${locale}#work`}
        className={`inline-flex items-center gap-2 py-2.5 text-[15px] leading-6 font-semibold ${FOCUS_RING}`}
      >
        {/* Back: the arrow points against the reading direction. */}
        <span aria-hidden="true" className="-scale-x-100">
          <ArrowIcon className="size-4" />
        </span>
        <span className={UNDERLINE_LINK}>{t("project.backToProjects")}</span>
      </Link>

      <header className="mt-[clamp(20px,3vw,36px)] flex flex-wrap items-end justify-between gap-x-[clamp(24px,5vw,72px)] gap-y-7">
        <div className="min-w-0 flex-[3_1_520px]">
          <div className="mb-5 flex flex-wrap gap-2">
            {project.label ? (
              <Tag variant="accent">{t(`projectLabels.${project.label}`)}</Tag>
            ) : null}
            <Tag variant="outline">{t(`projectKinds.${project.category}`)}</Tag>
          </div>
          <h1 className="[overflow-wrap:anywhere] font-display text-section font-black">
            {name}
            {rest ? (
              <span className="mt-1 block text-closing font-bold text-ink-3"> {rest}</span>
            ) : null}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {project.live_url ? (
            <Button
              href={project.live_url}
              variant="accent"
              size="md"
              icon="arrow"
              target="_blank"
              rel="noopener"
            >
              {t("featured.live")}
              {newTab}
            </Button>
          ) : null}
          {project.github_url ? (
            <Button
              href={project.github_url}
              variant="ghost"
              size="md"
              target="_blank"
              rel="noopener"
            >
              {t("featured.source")}
              {newTab}
            </Button>
          ) : null}
        </div>
      </header>

      <BrowserFrame
        title={name}
        host={displayHost(project.live_url)}
        src={project.thumbnail_url}
        alt={t("featured.screenshotAlt", { name })}
        sizes="(max-width: 1280px) 100vw, 1216px"
        priority
        className="mt-[clamp(28px,4vw,48px)]"
        wellClassName="aspect-video w-full"
      />

      <div className="mt-[clamp(40px,6vw,72px)] flex flex-wrap items-start gap-x-[clamp(32px,6vw,88px)] gap-y-12">
        <div className="min-w-0 flex-[3_1_460px] space-y-12">
          {description ? (
            <section aria-labelledby="overview">
              <h2 id="overview" className={HEADING}>
                {t("project.overview")}
              </h2>
              <p className="text-[clamp(18px,1.9vw,23px)] leading-[1.9] whitespace-pre-line text-ink-2">
                {description}
              </p>
            </section>
          ) : null}

          {highlights.length > 0 ? (
            <section aria-labelledby="highlights">
              <h2 id="highlights" className={HEADING}>
                {t("project.highlights")}
              </h2>
              <ul className="border-t border-line">
                {highlights.map((point, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-4 border-b border-line py-4 text-[17px] leading-[1.8]"
                  >
                    <span aria-hidden="true" className="mt-3 size-[7px] shrink-0 bg-accent" />
                    <span className="min-w-0">{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {project.tags.length > 0 ? (
          <section aria-labelledby="stack" className="min-w-0 flex-[1_1_260px]">
            <h2 id="stack" className={HEADING}>
              {t("project.stack")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <li key={tag}>
                  <Tag variant="chip">{tag}</Tag>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {images.length > 0 ? (
        <section aria-labelledby="gallery" className="mt-[clamp(48px,7vw,88px)]">
          <h2 id="gallery" className={HEADING}>
            {t("project.gallery")}
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))] gap-5">
            {images.map((src, index) => (
              // Contained, not cropped: a phone screenshot stays whole next to a desktop one. The
              // link opens the full image.
              <li key={src} className="reveal-on-scroll">
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`relative block aspect-[16/10] overflow-hidden rounded-[20px] bg-paper-sunk ${FOCUS_RING}`}
                >
                  <Image
                    src={src}
                    alt={t("project.galleryImageAlt", { index: index + 1, name })}
                    fill
                    sizes="(max-width: 900px) 100vw, 600px"
                    className="object-contain"
                  />
                  {newTab}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {next ? (
        <nav
          aria-label={t("project.next")}
          className="mt-[clamp(56px,8vw,110px)] border-y border-ink"
        >
          <Link
            href={`/${locale}/projects/${next.slug}`}
            className={`group flex items-center justify-between gap-6 py-[clamp(24px,3.4vw,44px)] ${FOCUS_RING}`}
          >
            <span className="min-w-0">
              <span className="mb-1 block font-label text-sm text-ink-4 rtl:font-body">
                {t("project.next")}
              </span>
              <span className="block [overflow-wrap:anywhere] font-display text-row-title font-extrabold group-hover:text-accent motion-safe:transition-colors motion-safe:duration-300">
                {titleParts(getProjectTitle(next, locale)).name}
              </span>
            </span>
            <ArrowIcon className="size-[30px] motion-safe:transition-[translate] motion-safe:duration-[400ms] motion-safe:ease-reveal motion-safe:ltr:group-hover:translate-x-2 motion-safe:rtl:group-hover:-translate-x-2" />
          </Link>
        </nav>
      ) : null}
    </article>
  );
}
