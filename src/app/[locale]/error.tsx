"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { useErrorCopy } from "@/components/site/ErrorCopy";
import { StatusPage } from "@/components/site/StatusPage";
import { Button } from "@/components/ui/Button";

// Shown when a page under /ar or /en fails, e.g. the database is unreachable (DataError, D-028),
// instead of Next's unbranded English 500 and never with mock data (P4-9). Localised through the
// layout's ErrorCopyProvider.
export default function LocaleError({ error, reset }: { error: Error; reset: () => void }) {
  const copy = useErrorCopy();
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  if (!copy) return null;

  // reset() alone renders the same failed server response again: refresh() asks for a new one.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <StatusPage
      code="500"
      logo={copy.logo}
      homeHref={copy.homeHref}
      title={copy.title}
      body={copy.body}
      role="alert"
    >
      <Button variant="ink" onClick={retry}>
        {copy.retry}
      </Button>
      <Button href={copy.homeHref} variant="ghost">
        {copy.backHome}
      </Button>
    </StatusPage>
  );
}
