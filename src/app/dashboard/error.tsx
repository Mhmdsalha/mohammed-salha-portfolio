"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

// A dashboard page that could not load, e.g. the database is unreachable (P4-9). The sidebar stays.
export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="glass max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">This page could not load</h1>
      <p className="text-sm leading-6 text-[var(--text-secondary)]">
        The database or file storage did not answer. Nothing was changed. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
        className="focus-ring min-h-11 rounded-full border border-[var(--border-neon)] px-5 text-sm font-semibold"
      >
        Try again
      </button>
    </div>
  );
}
