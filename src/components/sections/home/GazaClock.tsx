"use client";

import { useEffect, useState } from "react";
import { DURATION } from "@/lib/motion";

// The time in Gaza (P4-3, D-033). The server and the first client render both show a placeholder,
// so hydration always matches; the real time fills in after mount and every 30 s (SPEC V-5, R1).
// Not announced on every tick: the label says what it is, and the value is plain text.

const PLACEHOLDER = "--:--";

export function gazaTime(date: Date): string {
  return date.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function GazaClock({ label }: { label: string }) {
  const [time, setTime] = useState(PLACEHOLDER);

  useEffect(() => {
    const update = () => setTime(gazaTime(new Date()));
    update();
    const timer = window.setInterval(update, DURATION.clockTick);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <time data-gaza-clock dir="ltr" className="font-label tabular-nums">
        {time}
      </time>
    </span>
  );
}
