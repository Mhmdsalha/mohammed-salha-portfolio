// Gaza's local time (P4-3, D-033). A plain module, not a client one, so a server component or a
// test can import it as a function (A7 review).

/** "HH:MM", 24-hour, in the Asia/Gaza time zone (its own summer-time dates, not Jerusalem's). */
export function gazaTime(date: Date): string {
  return date.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/** Milliseconds from `now` to the start of the next minute, so updates land on the minute. */
export function msToNextMinute(now: number): number {
  return 60_000 - (now % 60_000);
}
