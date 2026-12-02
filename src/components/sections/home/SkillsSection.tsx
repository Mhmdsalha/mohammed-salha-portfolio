import { getTranslations } from "next-intl/server";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { twoDigits } from "@/lib/featured";
import { getProjects, getSkills } from "@/lib/projects";
import { groupSkills, type SkillTile } from "@/lib/skills";
import type { Locale } from "@/types";
import { SkillsTabs } from "./SkillsTabs";

// "03 — Skills" (P4-6, D-036, SPEC §4.7): the `skills` table in tabs by category, each skill a
// tile with the public projects that use it (`project_skills`).
//  * Tabs (client, SkillsTabs): category name and its tile count; the total under them.
//  * Tile: abbreviation box, number, name, "Used in: …". On hover an ink circle wipes in from the
//    tile's top start corner, the text turns paper, the box accent and the tile lifts 4px
//    (movement only under motion-safe:). The tiles are not links: hovering adds no information.

export async function SkillsSection({ locale }: { locale: Locale }) {
  const [skills, projects, t] = await Promise.all([
    getSkills(),
    getProjects(),
    getTranslations({ locale, namespace: "home.skills" })
  ]);
  const groups = groupSkills(skills, projects, locale);
  if (groups.length === 0) return null;

  const total = groups.reduce((sum, group) => sum + group.skills.length, 0);
  const headingId = "skills-heading";

  return (
    <section
      id="skills"
      aria-labelledby={headingId}
      data-skills
      className="pt-[clamp(64px,9vw,120px)]"
    >
      <SectionHeader
        id={headingId}
        index={t("index")}
        eyebrow={t("eyebrow")}
        title={t("title")}
        outlined={t("outlined")}
        aside={<p className="max-w-[380px] text-base leading-[1.8] text-ink-2">{t("intro")}</p>}
        className="mb-10"
      />

      <SkillsTabs
        tablistLabel={t("tablistLabel")}
        tabs={groups.map((group) => ({
          name: t(`categories.${group.category}`),
          count: twoDigits(group.skills.length)
        }))}
        summary={
          <p
            data-skills-total
            className="mt-[18px] border-t border-line px-5 pt-[18px] text-sm leading-[1.7] text-ink-2"
          >
            <span className="block font-display text-[28px] font-extrabold text-ink">{total}</span>
            {t("total", { count: total, areas: groups.length })}
          </p>
        }
        panels={groups.map((group) => (
          <ul
            key={group.category}
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-3.5"
          >
            {group.skills.map((skill, index) => (
              <SkillTileItem
                key={skill.id}
                skill={skill}
                index={index}
                usedIn={
                  skill.usedIn.length > 0
                    ? t("usedIn", { projects: skill.usedIn.join(" · ") })
                    : null
                }
              />
            ))}
          </ul>
        ))}
      />
    </section>
  );
}

function SkillTileItem({
  skill,
  index,
  usedIn
}: {
  skill: SkillTile;
  index: number;
  usedIn: string | null;
}) {
  return (
    <li
      data-skill-tile
      // Staggered like the design (0.02s, then every 0.06s, up to the sixth tile), only when a tab
      // is chosen. The cap keeps a long tab from leaving its last tiles blank for a second.
      style={{ animationDelay: `${0.02 + Math.min(index, 5) * 0.06}s` }}
      className={[
        "group/tile relative isolate flex min-h-[178px] flex-col justify-between gap-[18px] overflow-hidden",
        "rounded-tile border border-line bg-paper-raised p-[22px]",
        "hover:border-ink hover:text-paper",
        // Colours follow the wipe (0.7s, sweep easing), so text turns light about as the ink reaches
        // it; text far from the corner is still light on light for about 0.1s. The lift uses the
        // reveal easing.
        "motion-safe:[transition:color_0.7s_var(--ease-sweep),border-color_0.7s_var(--ease-sweep),translate_0.45s_var(--ease-reveal)] motion-safe:hover:-translate-y-1",
        "motion-safe:group-data-[entering]/panel:animate-tile-in",
        // The ink wipe: a circle from the top start corner (top right in Arabic, top left in
        // English) grows to cover the tile.
        "rtl:[--wipe-at:100%_0%] ltr:[--wipe-at:0%_0%]",
        "before:absolute before:inset-0 before:-z-10 before:bg-ink before:content-[''] before:[clip-path:circle(0%_at_var(--wipe-at))]",
        "hover:before:[clip-path:circle(150%_at_var(--wipe-at))] motion-safe:before:transition-[clip-path] motion-safe:before:duration-700 motion-safe:before:ease-sweep"
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          dir="ltr"
          className="inline-flex size-12 items-center justify-center rounded-box bg-ink font-label text-[15px] text-paper group-hover/tile:bg-accent group-hover/tile:text-on-accent motion-safe:transition-colors motion-safe:duration-700 motion-safe:ease-sweep"
        >
          {skill.abbr}
        </span>
        <span aria-hidden="true" dir="ltr" className="font-label text-xs opacity-75">
          {twoDigits(index + 1)}
        </span>
      </div>
      <div>
        <h3 className="font-display text-xl leading-[1.35] font-extrabold [overflow-wrap:anywhere]">
          <bdi dir="ltr">{skill.name}</bdi>
        </h3>
        {usedIn ? (
          <p className="mt-2 text-sm leading-[1.6] text-ink-3 group-hover/tile:text-night-hover motion-safe:transition-colors motion-safe:duration-700 motion-safe:ease-sweep">
            {usedIn}
          </p>
        ) : null}
      </div>
    </li>
  );
}
