import { getTranslations } from "next-intl/server";
import { StatusPage } from "@/components/site/StatusPage";
import { Button } from "@/components/ui/Button";
import type { AppLocale } from "@/lib/i18n/locales";

// The localised 404 (P4-9), shared by src/app/global-not-found.tsx (unmatched URLs, rendered on
// the server) and src/app/[locale]/not-found.tsx (notFound() from a page).
export async function NotFoundContent({ locale }: { locale: AppLocale }) {
  const t = await getTranslations({ locale, namespace: "site" });

  return (
    <StatusPage
      code="404"
      logo={t("nav.logo")}
      homeHref={`/${locale}`}
      title={t("errors.notFoundTitle")}
      body={t("errors.notFoundBody")}
    >
      <Button href={`/${locale}`} variant="ink" icon="arrow">
        {t("errors.backHome")}
      </Button>
      <Button href={`/${locale}#work`} variant="ghost">
        {t("nav.projects")}
      </Button>
    </StatusPage>
  );
}
