import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FOCUS_RING } from "@/components/ui/focus";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { archiveProjects, archiveStack } from "@/lib/archive";
import { twoDigits } from "@/lib/featured";
import { getProjects, getProjectTitle } from "@/lib/projects";
import type { Locale } from "@/types";

// "02 — Archive" (P4-5, D-035, SPEC §4.6): every public project, one full-width row each, linking
// to its case study. Server-rendered, no client JavaScript.
//  * Only projects with a GitHub repository (the acceptance; also enforced by row-level security).
//  * Row: number, title, meta (kind · first stack items), pill (short label, else short kind),
//    arrow. On hover or keyboard focus the accent fills it from the bottom, the text turns white,
//    the title moves 14px toward the line end and the arrow turns toward it (SPEC "Row fill").
//    Movement only under motion-safe:. Below 640px the number and arrow hide and the meta wraps.

export async function ArchiveSection({ locale }: { locale: Locale }) {
  const [all, t] = await Promise.all([
    getProjects(),
    getTranslations({ locale, namespace: "home" })
  ]);
  const projects = archiveProjects(all);
  if (projects.length === 0) return null;

  const headingId = "archive-heading";
  return (
    <section
      id="work"
      aria-labelledby={headingId}
      data-archive
      className="pt-[clamp(56px,8vw,100px)] pb-10"
    >
      <SectionHeader
        id={headingId}
        index={t("archive.index")}
        eyebrow={t("archive.eyebrow")}
        title={t("archive.title")}
        aside={
          <p className="font-label text-[15px] text-ink-4">
            <span aria-hidden="true" dir="ltr">
              ({twoDigits(projects.length)})
            </span>
            <span className="sr-only">{t("archive.countLabel", { count: projects.length })}</span>
          </p>
        }
        className="mb-8"
      />

      <ul className="border-t border-ink">
        {projects.map((project, index) => {
          const title = getProjectTitle(project, locale);
          const kind = t(`projectKinds.${project.category}`);
          const pill = project.label
            ? t(`projectLabelsShort.${project.label}`)
            : t(`projectKindsShort.${project.category}`);
          return (
            <li key={project.id} className="reveal-on-scroll border-b border-ink">
              <Link
                href={`/${locale}/projects/${project.slug}`}
                // The row's own text names the link (title, kind, stack, label): an aria-label
                // with the title alone would leave visible words out of the name (WCAG 2.5.3).
                className={[
                  "group relative isolate flex flex-wrap items-center gap-x-6 gap-y-3",
                  "px-[clamp(8px,1.6vw,20px)] py-[clamp(22px,2.6vw,30px)]",
                  "hover:text-on-accent focus-visible:text-on-accent motion-safe:transition-colors motion-safe:duration-[450ms] motion-safe:ease-reveal",
                  // The accent fill rises from the bottom (SPEC "Row fill").
                  "before:absolute before:inset-0 before:-z-10 before:origin-bottom before:scale-y-0 before:bg-accent before:content-['']",
                  "hover:before:scale-y-100 focus-visible:before:scale-y-100 motion-safe:before:transition-transform motion-safe:before:duration-500 motion-safe:before:ease-sweep",
                  FOCUS_RING
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  dir="ltr"
                  className="hidden w-10 shrink-0 font-label text-[15px] text-accent group-hover:text-on-accent group-focus-visible:text-on-accent sm:inline motion-safe:transition-colors motion-safe:duration-[450ms] motion-safe:ease-reveal"
                >
                  {twoDigits(index + 1)}
                </span>
                <span className="min-w-0 flex-[999_1_280px] [overflow-wrap:anywhere] font-display text-[clamp(24px,3vw,40px)] leading-[1.35] font-extrabold motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-reveal motion-safe:rtl:group-hover:-translate-x-3.5 motion-safe:rtl:group-focus-visible:-translate-x-3.5 motion-safe:ltr:group-hover:translate-x-3.5 motion-safe:ltr:group-focus-visible:translate-x-3.5">
                  {title}
                </span>
                <span className="min-w-0 basis-full text-[15px] leading-[1.7] text-ink-4 group-hover:text-on-accent group-focus-visible:text-on-accent sm:flex-[1_1_260px] motion-safe:transition-colors motion-safe:duration-[450ms] motion-safe:ease-reveal">
                  {kind}
                  {archiveStack(project).map((item) => (
                    <span key={item}>
                      <span aria-hidden="true">{" · "}</span>
                      <bdi>{item}</bdi>
                    </span>
                  ))}
                </span>
                <span
                  data-pill
                  className="rounded-full border border-ink px-3 py-1 text-xs font-semibold whitespace-nowrap group-hover:border-on-accent group-focus-visible:border-on-accent motion-safe:transition-colors motion-safe:duration-[450ms] motion-safe:ease-reveal"
                >
                  {pill}
                </span>
                {/* Points down toward the line end; turns 45° to point along the line on hover. */}
                <svg
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  className="hidden size-[30px] shrink-0 sm:block ltr:-scale-x-100 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-reveal motion-safe:rtl:group-hover:rotate-45 motion-safe:rtl:group-focus-visible:rotate-45 motion-safe:ltr:group-hover:-rotate-45 motion-safe:ltr:group-focus-visible:-rotate-45"
                >
                  <path d="M17 7L7 17M7 7v10h10" />
                </svg>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
