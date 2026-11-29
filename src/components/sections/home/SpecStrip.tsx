import clsx from "clsx";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { GazaClock } from "@/components/sections/home/GazaClock";
import { CapIcon, CodeIcon, LayersIcon, PinIcon } from "@/components/ui/Icon";
import { Tag } from "@/components/ui/Tag";
import type { Locale } from "@/types";

// Spec strip under the hero (P4-3, D-033, SPEC §3.3): specialty, role, core stack, and status with
// the time in Gaza. A definition list: each cell's label is a <dt>, its content the <dd>.
// The grid is one column below 560px (P4-3 acceptance), then auto-fits 250px cells as in the
// design; 1px gaps over the line colour draw the rules between cells.

const STACK = ["1", "2", "3", "4"] as const;

// Entrance stagger, after the hero's lines (SPEC: .cell nth-child delays 1.2s → 1.5s).
const DELAYS = [
  "[animation-delay:1.2s]",
  "[animation-delay:1.3s]",
  "[animation-delay:1.4s]",
  "[animation-delay:1.5s]"
];

function Cell({
  index,
  label,
  icon,
  delay,
  children
}: {
  index: string;
  label: string;
  icon: ReactNode;
  delay: string;
  children: ReactNode;
}) {
  return (
    // Only <dt> and <dd> sit directly in each group, as a <dl> requires: the accent bar is this
    // element's ::after (SPEC "Cell bar"), sweeping in from the start side on hover, and the icon
    // sits inside the <dt>.
    <div
      className={clsx(
        "group relative flex min-h-44 flex-col gap-3.5 bg-paper px-6 pt-[26px] pb-6",
        "animate-fade-up motion-reduce:animate-none",
        "hover:bg-paper-raised motion-safe:transition-colors motion-safe:duration-[400ms]",
        "after:absolute after:inset-x-0 after:top-0 after:h-[3px] after:scale-x-0 after:bg-accent after:content-['']",
        "hover:after:scale-x-100 motion-safe:after:transition-transform motion-safe:after:duration-[600ms] motion-safe:after:ease-sweep",
        "ltr:after:origin-left rtl:after:origin-right",
        delay
      )}
    >
      <dt className="flex items-center justify-between gap-3 font-label text-[13px] text-ink-3">
        <span>
          <span aria-hidden="true">{index} / </span>
          {label}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex size-11 items-center justify-center rounded-[14px] border border-line text-ink group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent motion-safe:transition-[rotate,scale,background-color,color] motion-safe:duration-500 motion-safe:ease-pop motion-safe:group-hover:-rotate-8 motion-safe:group-hover:scale-108"
        >
          {icon}
        </span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

const value = "font-display text-[22px] leading-[1.4] font-extrabold";
const detail = "mt-1.5 text-[15px] leading-[1.6] text-ink-2";

export async function SpecStrip({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "home.spec" });

  return (
    <dl
      data-spec-strip
      className="grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-line bg-line min-[560px]:grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))]"
    >
      <Cell
        index={t("specialty.index")}
        label={t("specialty.label")}
        icon={<CapIcon className="size-5" />}
        delay={DELAYS[0]}
      >
        <p className={value}>{t("specialty.value")}</p>
        <p className={detail}>{t("specialty.detail")}</p>
      </Cell>

      <Cell
        index={t("role.index")}
        label={t("role.label")}
        icon={<CodeIcon className="size-5" />}
        delay={DELAYS[1]}
      >
        {/* A Latin title inside an Arabic page: isolated, so it keeps its own word order (R15). */}
        <p className={value}>
          <bdi>{t("role.value")}</bdi>
        </p>
        <p className={detail}>{t("role.detail")}</p>
      </Cell>

      <Cell
        index={t("stack.index")}
        label={t("stack.label")}
        icon={<LayersIcon className="size-5" />}
        delay={DELAYS[2]}
      >
        <ul className="flex flex-wrap gap-1.5">
          {STACK.map((key) => (
            <li key={key}>
              <Tag variant="chip">{t(`stack.items.${key}`)}</Tag>
            </li>
          ))}
        </ul>
      </Cell>

      <Cell
        index={t("status.index")}
        label={t("status.label")}
        icon={<PinIcon className="size-5" />}
        delay={DELAYS[3]}
      >
        <p className={clsx(value, "flex items-center gap-2.5")}>
          <span
            aria-hidden="true"
            className="inline-block size-[9px] shrink-0 animate-dot-pulse rounded-full bg-accent motion-reduce:animate-none"
          />
          {t("status.value")}
        </p>
        <p className={detail}>
          {t("status.location")}
          <span aria-hidden="true" className="mx-1.5 before:content-['·']" />
          <GazaClock label={t("status.clockLabel")} />
        </p>
      </Cell>
    </dl>
  );
}
