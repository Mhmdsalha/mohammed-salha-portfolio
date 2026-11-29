import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { displayHost } from "@/lib/featured";
import { getProjectDescription, getProjectTitle } from "@/lib/projects";
import type { Locale, Project } from "@/types";

// One featured project (P4-4, D-034, SPEC §3.5): a dark "browser" frame with the project's URL and
// screenshot (3 parts), and the copy (2 parts): label and kind pills, title, description,
// highlights, the stack line and the case-study / live buttons. A server component: its text
// and image are rendered on the server and passed to the carousel as a panel.

export async function FeaturedSlide({
  project,
  locale,
  eager
}: {
  project: Project;
  locale: Locale;
  /** Load the first slide's screenshot at once; the others when they are shown. */
  eager: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "home" });
  const title = getProjectTitle(project, locale);
  const description = getProjectDescription(project, locale);
  const highlights = locale === "ar" ? project.highlights_ar : project.highlights_en;
  const host = displayHost(project.live_url);
  const external = project.live_url ?? project.github_url;

  return (
    <article className="flex flex-wrap items-stretch gap-[clamp(24px,4vw,56px)]">
      <div className="flex min-w-0 flex-[3_1_520px] animate-vis-in flex-col rounded-[24px] bg-ink p-[clamp(12px,1.6vw,18px)] motion-reduce:animate-none">
        <div
          aria-hidden="true"
          dir="ltr"
          className="flex items-center gap-[7px] px-1.5 pt-1 pb-3.5"
        >
          <span className="size-2.5 rounded-full bg-night-3" />
          <span className="size-2.5 rounded-full bg-night-3" />
          <span className="size-2.5 rounded-full bg-night-3" />
          {host ? (
            <span className="ms-2.5 truncate font-label text-xs text-night-muted">{host}</span>
          ) : null}
        </div>
        <div className="relative flex min-h-[clamp(240px,32vw,440px)] flex-1 items-center justify-center overflow-hidden rounded-[14px] bg-night-2 p-6 text-center">
          {project.thumbnail_url ? (
            <Image
              src={project.thumbnail_url}
              alt={t("featured.screenshotAlt", { name: title })}
              fill
              sizes="(max-width: 900px) 100vw, 60vw"
              loading={eager ? "eager" : "lazy"}
              className="object-cover object-top"
            />
          ) : (
            <span
              aria-hidden="true"
              className="text-outline-light font-display text-[clamp(32px,4.6vw,64px)] leading-[1.25] font-black [--outline-fill:var(--color-night-2)]!"
            >
              {title}
            </span>
          )}
        </div>
      </div>

      {/* Each child slides in from the inline end, one after another (SPEC "slidein"). */}
      <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-[18px] py-2 [&>*]:animate-slide-in [&>*]:motion-reduce:animate-none [&>*:nth-child(2)]:[animation-delay:0.08s] [&>*:nth-child(3)]:[animation-delay:0.16s] [&>*:nth-child(4)]:[animation-delay:0.24s] [&>*:nth-child(5)]:[animation-delay:0.32s] [&>*:nth-child(6)]:[animation-delay:0.4s]">
        <div className="flex flex-wrap gap-2">
          {project.label ? <Tag variant="accent">{t(`projectLabels.${project.label}`)}</Tag> : null}
          <Tag variant="outline">{t(`projectKinds.${project.category}`)}</Tag>
        </div>
        <h3 className="font-display text-[clamp(30px,3.4vw,46px)] leading-[1.3] font-extrabold">
          {title}
        </h3>
        {description ? <p className="text-[17px] leading-[1.9] text-ink-2">{description}</p> : null}
        {highlights.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {highlights.slice(0, 3).map((point) => (
              <li key={point} className="flex items-start gap-3 text-[15px] leading-[1.7]">
                <span aria-hidden="true" className="mt-2.5 size-[7px] shrink-0 bg-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {project.tags.length > 0 ? (
          <p className="font-label text-[13px] leading-[1.8] text-ink-4">
            <bdi dir="ltr">{project.tags.join(" · ")}</bdi>
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-2.5">
          <Button href={`/${locale}/projects/${project.slug}`} variant="ink" size="md" icon="arrow">
            {t("featured.caseStudy")}
          </Button>
          {external ? (
            <Button href={external} variant="ghost" size="md" target="_blank" rel="noopener">
              {project.live_url ? t("featured.live") : t("featured.source")}
              <span className="sr-only"> {t("featured.newTab")}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
