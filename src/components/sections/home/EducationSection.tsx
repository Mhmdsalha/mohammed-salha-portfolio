import { getTranslations } from "next-intl/server";
import type { Locale } from "@/types";

// "04 — Education" (P4-7, D-037, SPEC §4.8): a full-bleed ink block. A two-line heading with the
// second line outlined in paper, four label/value rows, and a closing statement whose last words
// carry an accent underline. Server-rendered, no client JavaScript, copy only (no database).
//  * Contrast on the dark block is at least 4.5:1 for all text (P4-7 acceptance); accent is never a
//    text colour here (3.4:1 on ink), only the eyebrow's bar and the underline.

const ROWS = ["degree", "university", "project", "stack"] as const;

export async function EducationSection({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.education" });
  const headingId = "education-heading";

  return (
    <section
      id="education"
      aria-labelledby={headingId}
      data-education
      className="mt-[clamp(72px,10vw,130px)] bg-ink px-gutter py-section text-paper"
    >
      <div className="mx-auto max-w-page">
        <p className="mb-7 flex items-center gap-3 font-label text-sm reveal-on-scroll">
          <span aria-hidden="true" className="h-[3px] w-7 bg-accent" />
          <span>
            <bdi>{t("index")}</bdi> — {t("eyebrow")}
          </span>
        </p>

        <div className="flex flex-wrap items-start gap-x-[72px] gap-y-10">
          {/* No min-w-0: the column never shrinks below its longest word, so the rows wrap under it
              instead of "Engineering" running over them. The smaller English size fits it at 320px and beside the rows on wide screens. */}
          <h2
            id={headingId}
            className="flex-[1_1_340px] font-display text-statement ltr:text-[clamp(44px,8vw,110px)] font-black reveal-on-scroll"
          >
            {t("title")} <span className="block text-outline-light">{t("outlined")}</span>
          </h2>

          <dl className="min-w-0 flex-[1_1_420px] border-b border-paper/28">
            {ROWS.map((row) => (
              <div
                key={row}
                className="group flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-paper/28 py-[22px] reveal-on-scroll"
              >
                {/* Moved, not padded: padding narrowed the row and could wrap its value (A7 review). */}
                <dt className="text-[15px] text-night-label motion-safe:transition-[translate] motion-safe:duration-[400ms] motion-safe:ease-reveal motion-safe:ltr:group-hover:translate-x-3 motion-safe:rtl:group-hover:-translate-x-3">
                  {t(`rows.${row}.label`)}
                </dt>
                {row === "stack" ? (
                  // bdi, not a dir on the dd: when it wraps under its label it stays on the start side.
                  <dd className="font-label text-[15px]">
                    <bdi dir="ltr">{t(`rows.${row}.value`)}</bdi>
                  </dd>
                ) : (
                  <dd className="text-lg font-semibold">{t(`rows.${row}.value`)}</dd>
                )}
              </div>
            ))}
          </dl>
        </div>

        <p className="mt-[clamp(48px,6vw,80px)] max-w-[960px] font-display text-closing font-bold reveal-on-scroll">
          {t.rich("closing", {
            mark: (chunks) => (
              <span
                data-underlined
                className="bg-[linear-gradient(var(--color-accent),var(--color-accent))] bg-[length:100%_0.18em] bg-no-repeat pb-0.5 [background-position:0_92%]"
              >
                {chunks}
              </span>
            )
          })}
        </p>
      </div>
    </section>
  );
}
