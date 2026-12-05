"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { uploadCv } from "@/actions/settings";
import { GlassCard } from "@/components/dashboard/GlassCard";
import { checkCvFile, MAX_CV_BYTES } from "@/lib/cv-rules";

/** The CV card of the settings page (D5-5): the current file and a form that replaces it. */
export function CvUpload({ current }: { current: string | null }) {
  const [isPending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const onSubmit = (formData: FormData) => {
    const file = formData.get("cv");
    const problem = file instanceof File ? checkCvFile(file) : "Choose a PDF file first.";
    if (problem) {
      toast.error(problem);
      return;
    }
    startTransition(async () => {
      try {
        const result = await uploadCv(formData);
        if (!result.success) {
          toast.error(result.message);
          return;
        }
        toast.success(result.message);
        form.current?.reset();
      } catch {
        toast.error("The upload did not go through. Check the connection and try again.");
      }
    });
  };

  return (
    <GlassCard className="mt-6 p-6" hover={false}>
      <h2 className="text-xl font-semibold text-white">CV (PDF)</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
        {current ? (
          <>
            {current}{" "}
            <a href="/cv.pdf" target="_blank" rel="noopener" className="focus-ring underline">
              Open it
            </a>
          </>
        ) : (
          "No CV yet: the site's “CV” buttons lead nowhere until you upload one."
        )}
      </p>
      <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
        Anyone can download this file, including the phone number and address written in it.
      </p>
      <form ref={form} action={onSubmit} className="mt-5 flex flex-wrap items-end gap-4">
        <label className="block min-w-0 flex-1">
          <span className="text-sm font-semibold text-white">
            PDF file, up to {MAX_CV_BYTES / 1_000_000} MB
          </span>
          <input
            name="cv"
            type="file"
            accept="application/pdf"
            required
            className="field mt-2 py-3! file:me-4 file:bg-transparent file:font-semibold"
          />
        </label>
        <button
          type="submit"
          disabled={isPending}
          className="focus-ring inline-flex min-h-12 items-center rounded-full border border-[var(--border-neon)] px-6 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Uploading..." : current ? "Replace CV" : "Upload CV"}
        </button>
      </form>
    </GlassCard>
  );
}
