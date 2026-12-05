import { getTranslations } from "next-intl/server";
import { Marquee } from "@/components/ui/Marquee";
import type { Locale } from "@/types";

const ITEMS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

/** The full-bleed band of stack names between the spec strip and the projects (SPEC §4.4). */
export async function StackMarquee({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.marquee" });
  return (
    <Marquee
      items={ITEMS.map((item) => t(`items.${item}`))}
      label={t("label")}
      pauseLabel={t("pause")}
      className="mt-[clamp(48px,7vw,90px)]"
    />
  );
}
