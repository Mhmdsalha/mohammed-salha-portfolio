import clsx from "clsx";
import { Fragment } from "react";

type MarqueeProps = {
  items: string[];
  /** Accessible name for the list, e.g. "التقنيات". */
  label: string;
  /**
   * How many times the items repeat inside each copy. Each copy must be wider than the screen
   * for the loop to stay seamless: 2 covers about 3,800px with the design's 7 items.
   */
  repeat?: number;
  className?: string;
};

function Copy({
  items,
  repeat,
  hidden,
  label
}: {
  items: string[];
  repeat: number;
  hidden?: boolean;
  label?: string;
}) {
  const run = Array.from({ length: repeat }, () => items).flat();
  return (
    <ul
      className="flex shrink-0 items-center gap-11 pr-11"
      aria-hidden={hidden || undefined}
      aria-label={hidden ? undefined : label}
    >
      {run.map((item, i) => (
        <Fragment key={i}>
          {/* Screen readers get the list once; the repeats are for the eye only. */}
          <li aria-hidden={i >= items.length || undefined}>{item}</li>
          <li aria-hidden="true" className="text-accent">
            ✦
          </li>
        </Fragment>
      ))}
    </ul>
  );
}

/**
 * Full-bleed band of stack names that scrolls sideways (SPEC §4 marquee). Pure CSS, no JS.
 * - Always left-to-right, whatever the page direction, so it moves the same way in /ar and /en.
 * - Two identical copies loop seamlessly at -50%; the second is hidden from screen readers.
 * - Never pauses: the owner removed the pause button and the pause on hover (D-045). It does not
 *   move at all under reduced motion.
 * - `overflow-hidden` keeps the moving track from causing horizontal page scroll (R4).
 */
export function Marquee({ items, label, repeat = 2, className }: MarqueeProps) {
  return (
    <div
      dir="ltr"
      data-marquee
      className={clsx("overflow-hidden bg-ink py-[22px] text-paper", className)}
    >
      <div
        className={clsx(
          "flex w-max animate-marquee font-display text-marquee font-extrabold whitespace-nowrap",
          "motion-reduce:animate-none"
        )}
      >
        <Copy items={items} repeat={repeat} label={label} />
        <Copy items={items} repeat={repeat} hidden />
      </div>
    </div>
  );
}
