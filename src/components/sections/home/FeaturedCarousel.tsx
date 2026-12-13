"use client";

import clsx from "clsx";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FOCUS_RING } from "@/components/ui/focus";
import { ArrowIcon } from "@/components/ui/Icon";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

// Featured carousel (P4-4, D-034, SPEC §4.5, V-3, V-6), following the WAI-ARIA APG "tabbed
// carousel". The slides are server-rendered panels; this component only decides which is shown.
//  * Tabs: a tablist whose tabs control the slides; roving tabindex; arrow keys (mirrored in
//    Arabic), Home and End move and select. The section is a "carousel", each panel a "slide".
//  * Autoplay: the active tab's progress bar runs 6.5 s, and its animationend shows the next slide,
//    so the bar and the change cannot drift apart.
//    - A mouse over the section pauses it while it stays there.
//    - A hidden browser tab pauses it.
//    - Any interaction stops it until the user presses Play (APG): keyboard or mouse focus entering
//      the section, a swipe, the pause button. Pressing Play resumes it even with focus or the
//      mouse still inside (A7 review: the first version could not be resumed).
//    - Under reduced motion it never runs (R13).
//  * Touch swipes (not mouse drags, which select text) change the slide along the reading
//    direction.
//  * All slides share one grid cell, so the section keeps the tallest slide's height and never
//    moves the content below it when the slide changes (A7 review).

type Tab = { num: string; short: string };

type FeaturedCarouselProps = {
  tabs: Tab[];
  panels: ReactNode[];
  header: { index: string; eyebrow: string; title: string; outlined: string };
  copy: {
    tablist: string;
    carouselRole: string;
    slideRole: string;
    previous: string;
    next: string;
    pause: string;
    play: string;
    /** "Project 1 of 4" for each slide, resolved on the server. */
    counters: string[];
  };
};

const SWIPE_MIN = 50;

const roundButton = clsx(
  "inline-flex size-[52px] items-center justify-center rounded-full border-[1.5px] border-ink text-ink",
  "hover:bg-ink hover:text-paper motion-safe:transition-colors motion-safe:duration-300",
  FOCUS_RING
);

export function FeaturedCarousel({ tabs, panels, header, copy }: FeaturedCarouselProps) {
  const [active, setActive] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [mouseOver, setMouseOver] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const reducedMotion = usePrefersReducedMotion();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const baseId = useId();
  const headingId = `${baseId}-heading`;

  const count = tabs.length;
  const running = count > 1 && !reducedMotion && !stopped && !mouseOver && !tabHidden;

  const go = useCallback((index: number) => setActive(((index % count) + count) % count), [count]);

  /** A change the user asked for with a button or a swipe: announced (tabs announce themselves). */
  const goAnnounced = (index: number) => {
    const next = ((index % count) + count) % count;
    setActive(next);
    setAnnouncement(copy.counters[next] ?? "");
  };

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.visibilityState !== "visible");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /** Whether the carousel is laid out right to left (Arabic). */
  const isRtl = () =>
    stageRef.current ? getComputedStyle(stageRef.current).direction === "rtl" : false;

  const onTabKeyDown = (event: React.KeyboardEvent) => {
    const forward = isRtl() ? "ArrowLeft" : "ArrowRight";
    const backward = isRtl() ? "ArrowRight" : "ArrowLeft";
    // From the focused tab, which is not always the selected one (a press dragged off a tab).
    const focused = tabRefs.current.indexOf(event.target as HTMLButtonElement);
    const from = focused >= 0 ? focused : active;
    let next: number | null = null;
    if (event.key === forward) next = from + 1;
    else if (event.key === backward) next = from - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null) return;
    event.preventDefault();
    const index = ((next % count) + count) % count;
    go(index);
    tabRefs.current[index]?.focus();
  };

  if (count === 0) return null;

  const controls = (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        dir="ltr"
        className="min-w-16 text-center font-label text-[15px] tabular-nums"
      >
        {tabs[active]!.num} / {tabs[count - 1]!.num}
      </span>
      {count > 1 ? (
        // Rendered on the server too, so it never pops in; CSS hides it under reduced motion.
        <button
          type="button"
          data-autoplay-toggle
          // The value shown when it was pressed decides, not the latest state: focus entering the
          // section has already stopped rotation by the time this click runs.
          onClick={() => {
            if (stopped) {
              setStopped(false);
              setMouseOver(false); // an explicit Play wins over the pointer resting here
            } else {
              setStopped(true);
            }
          }}
          aria-label={stopped ? copy.play : copy.pause}
          aria-pressed={stopped}
          className={clsx(roundButton, "motion-reduce:hidden")}
        >
          {stopped ? <PlayIcon /> : <PauseIcon />}
        </button>
      ) : null}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={() => goAnnounced(active - 1)}
            aria-label={copy.previous}
            className={roundButton}
          >
            {/* Points back against the reading direction. */}
            <ArrowIcon className="size-5 rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => goAnnounced(active + 1)}
            aria-label={copy.next}
            className={roundButton}
          >
            <ArrowIcon className="size-5" />
          </button>
        </>
      ) : null}
    </div>
  );

  return (
    <section
      id="featured"
      aria-labelledby={headingId}
      aria-roledescription={copy.carouselRole}
      data-featured
      // A real mouse resting on the section pauses it; touch has no hover (A7 review: a tap left
      // the old mouseenter-based pause stuck on).
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setMouseOver(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setMouseOver(false);
      }}
      // Focus arriving from outside the section (keyboard or a click) stops rotation (APG).
      onFocus={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setStopped(true);
      }}
      // clip on both axes: the slide's entrance starts 48px past the inline end, which in Arabic
      // would add scrollable width for 0.8 s. The box is 8px wider on each side, inside the page
      // gutter, so the focus rings of edge controls stay visible; Safari ignores
      // overflow-clip-margin, which did this before (D-043).
      className="-mx-2 overflow-clip px-2 pt-[clamp(64px,9vw,120px)] pb-10"
    >
      <SectionHeader
        id={headingId}
        index={header.index}
        eyebrow={header.eyebrow}
        title={header.title}
        outlined={header.outlined}
        aside={controls}
        className="mb-9"
      />

      <div
        ref={stageRef}
        data-carousel-stage
        data-running={running || undefined}
        // Touch and pen only: a mouse drag is a text selection, not a swipe (A7 review).
        onPointerDown={(event) => {
          swipeStart.current =
            event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
        onPointerUp={(event) => {
          const start = swipeStart.current;
          swipeStart.current = null;
          if (!start || count < 2) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy)) return;
          // A swipe toward the start of the line brings the next slide in from its end.
          const towardStart = isRtl() ? dx > 0 : dx < 0;
          setStopped(true);
          goAnnounced(towardStart ? active + 1 : active - 1);
        }}
        className="touch-pan-y"
      >
        {count > 1 ? (
          <div
            role="tablist"
            aria-label={copy.tablist}
            onKeyDown={onTabKeyDown}
            className="mb-7 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4"
          >
            {tabs.map((tab, index) => {
              const selected = index === active;
              return (
                <button
                  key={tab.num}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${index}`}
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel-${index}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => go(index)}
                  className={clsx(
                    // flex + gap, not a margin on the number: the number is dir="ltr", so its own
                    // margins would resolve left to right even in Arabic.
                    "relative flex min-h-11 items-baseline gap-2 pb-3 text-start text-[15px]",
                    selected ? "font-bold text-ink" : "font-semibold text-ink-5 hover:text-ink",
                    // Text colour only: transition-colors also faded the focus ring in (A7 review of #21).
                    "motion-safe:transition-[color] motion-safe:duration-300",
                    FOCUS_RING
                  )}
                >
                  <span dir="ltr" className={clsx("font-label", selected && "text-accent")}>
                    {tab.num}
                  </span>
                  {tab.short}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-ink/15"
                  >
                    {selected ? (
                      <span
                        // A new bar for every slide restarts the 6.5 s run. It is the same on the
                        // server (paused at 0) and after hydration; under reduced motion it is a
                        // static full bar.
                        key={`bar-${active}`}
                        data-progress
                        onAnimationEnd={() => {
                          if (running) go(active + 1);
                        }}
                        className="block h-full animate-progress bg-accent motion-reduce:animate-none motion-reduce:scale-x-100 ltr:origin-left rtl:origin-right"
                        style={{ animationPlayState: running ? "running" : "paused" }}
                      />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Announces changes made with the buttons or a swipe; tabs announce themselves. */}
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        <div className="grid">
          {panels.map((panel, index) => {
            const shown = index === active;
            return (
              <div
                // A new element for the shown slide replays its entrance animation.
                key={shown ? `shown-${active}` : index}
                role={count > 1 ? "tabpanel" : undefined}
                aria-roledescription={count > 1 ? copy.slideRole : undefined}
                id={`${baseId}-panel-${index}`}
                aria-labelledby={count > 1 ? `${baseId}-tab-${index}` : undefined}
                data-shown={shown || undefined}
                // Every slide sits in the same cell; the others are invisible (hidden from
                // assistive tech and the Tab order) but still give the cell its height.
                className={clsx(
                  "[grid-area:1/1] rtl:[--clip-from:inset(0_0_0_100%)] ltr:[--clip-from:inset(0_100%_0_0)] rtl:[--slide-from:-48px] ltr:[--slide-from:48px]",
                  !shown && "invisible"
                )}
              >
                {panel}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PauseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="size-4"
    >
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="size-4"
    >
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
    </svg>
  );
}
