"use client";

import { useEffect, useState } from "react";
import { gazaTime, msToNextMinute } from "@/lib/gaza-time";

// The time in Gaza (P4-3, D-033). The server and the first client render show only a decorative
// placeholder, so hydration always matches; the real time fills in after mount (SPEC V-5, R1).
//  * Updates land on each minute boundary (not every 30 s from an arbitrary start), and the clock
//    resyncs when the tab becomes visible again, since background tabs throttle timers.
//  * <time> is rendered only with a real value: "--:--" is not a valid time, and it is hidden
//    from screen readers, which hear the label and the time only once it is known (A7 review).
//  * Ticks are not announced.

const PLACEHOLDER = "--:--";

export function GazaClock({ label }: { label: string }) {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    let timer: number;
    const tick = () => {
      setTime(gazaTime(new Date()));
      timer = window.setTimeout(tick, msToNextMinute(Date.now()));
    };
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      tick();
    };
    tick();
    document.addEventListener("visibilitychange", resync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resync);
    };
  }, []);

  if (time === null) {
    return (
      <span aria-hidden="true" data-gaza-clock-placeholder dir="ltr" className="font-label">
        {PLACEHOLDER}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <time data-gaza-clock dateTime={time} dir="ltr" className="font-label tabular-nums">
        {time}
      </time>
    </span>
  );
}
