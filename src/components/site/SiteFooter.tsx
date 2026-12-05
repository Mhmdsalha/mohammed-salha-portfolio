import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/locales";

// Site footer (P4-7, D-037, SPEC §4.10): the name as a giant outlined wordmark (decorative), the
// copyright line and "Designed and built in Gaza". Server-rendered.
//  * The wordmark is one line, sized to the screen. The English name is longer, so it gets a
//    smaller size: at the design's 14vw it would be cut off.
//  * The year is the current one in Gaza when the page is (re)generated.

export async function SiteFooter({ locale }: { locale: AppLocale }) {
  const t = await getTranslations({ locale, namespace: "site.footer" });
  const year = new Intl.DateTimeFormat("en", { timeZone: "Asia/Gaza", year: "numeric" }).format(
    new Date()
  );

  return (
    <footer data-site-footer className="overflow-clip border-t border-ink px-gutter pb-6">
      <p
        aria-hidden="true"
        data-wordmark
        className="flex justify-center font-display text-wordmark font-black whitespace-nowrap text-outline ltr:text-[clamp(32px,9.5vw,150px)]"
      >
        <span>{t("wordmark")}</span>
      </p>
      <div className="mx-auto flex max-w-page flex-wrap justify-between gap-3 text-sm text-ink-4">
        <p>{t("rights", { year })}</p>
        <p>{t("madeIn")}</p>
      </div>
    </footer>
  );
}
