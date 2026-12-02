"use client";

import clsx from "clsx";
import { useId, useRef, useState, type ReactNode } from "react";
import { FOCUS_RING } from "@/components/ui/focus";

// Skills tabs (P4-6, D-036, SPEC §4.7, V-4): the WAI-ARIA APG tabs pattern with a vertical
// tablist and automatic activation. The panels are server-rendered; this component only decides
// which is shown.
//  * Up and Down move focus and selection (wrapping), Home and End go to the ends; only the
//    selected tab is in the Tab order (roving tabindex). The panel follows in the Tab order.
//  * The inactive panels are `hidden`. Choosing another tab replays the tile entrance on the new
//    panel (`data-entering`); the first panel does not animate on load.

type Tab = { name: string; count: string };

type SkillsTabsProps = {
  tabs: Tab[];
  panels: ReactNode[];
  /** The total under the tablist ("18 tools and technologies across 4 areas"). */
  summary: ReactNode;
  tablistLabel: string;
};

export function SkillsTabs({ tabs, panels, summary, tablistLabel }: SkillsTabsProps) {
  const [active, setActive] = useState(0);
  const [changed, setChanged] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();
  const count = tabs.length;

  const select = (index: number, focus = false) => {
    const next = ((index % count) + count) % count;
    if (next !== active) setChanged(true);
    setActive(next);
    if (focus) tabRefs.current[next]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    // From the focused tab, which is not always the selected one (a press dragged off a tab).
    const focused = tabRefs.current.indexOf(event.target as HTMLButtonElement);
    const from = focused >= 0 ? focused : active;
    let next: number | null = null;
    if (event.key === "ArrowDown") next = from + 1;
    else if (event.key === "ArrowUp") next = from - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null) return;
    event.preventDefault();
    select(next, true);
  };

  return (
    <div className="flex flex-wrap items-start gap-7">
      <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-1.5">
        <div
          role="tablist"
          aria-label={tablistLabel}
          aria-orientation="vertical"
          onKeyDown={onKeyDown}
          className="flex flex-col gap-1.5"
        >
          {tabs.map((tab, index) => {
            const selected = index === active;
            return (
              <button
                key={tab.name}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${index}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${index}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(index)}
                className={clsx(
                  "flex min-h-[60px] w-full items-center justify-between gap-3 rounded-tab px-5 text-start text-[17px]",
                  selected
                    ? "bg-ink font-bold text-paper"
                    : // The hover background fades in only. No transition on selection or focus: a
                      // transition-colors here also faded the focus ring in from the paper colour,
                      // and a tab losing selection faded through grey (A7 review of #21).
                      "font-semibold text-ink hover:bg-paper-sunk motion-safe:hover:transition-[background-color] motion-safe:hover:duration-[350ms]",
                  FOCUS_RING
                )}
              >
                <span>{tab.name}</span>
                <span
                  dir="ltr"
                  className={clsx(
                    "font-label text-[13px]",
                    selected
                      ? "rounded-full bg-accent px-2.5 py-[3px] text-on-accent"
                      : "text-ink-3"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
        {summary}
      </div>

      <div className="min-w-0 flex-[999_1_560px]">
        {panels.map((panel, index) => {
          const shown = index === active;
          return (
            <div
              // A new element for the chosen panel replays its tiles' entrance.
              key={shown ? `shown-${active}` : index}
              role="tabpanel"
              id={`${baseId}-panel-${index}`}
              aria-labelledby={`${baseId}-tab-${index}`}
              // The tiles are not focusable, so the panel itself takes focus after the tablist (APG).
              tabIndex={0}
              hidden={!shown}
              data-entering={(shown && changed) || undefined}
              className={clsx("group/panel rounded-tile", FOCUS_RING)}
            >
              {panel}
            </div>
          );
        })}
      </div>
    </div>
  );
}
