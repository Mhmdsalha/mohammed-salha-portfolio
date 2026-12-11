"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, RotateCcw, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadProjectImages } from "@/actions/projects";
import { move } from "@/components/dashboard/FormParts";
import { ACCEPTED_IMAGE_MIME, checkFilesBeforeUpload } from "@/lib/images/rules";
import { MAX_GALLERY_IMAGES, SLUG_PATTERN } from "@/lib/project-schema";
import { createUploadQueue } from "@/lib/upload-queue";

type Upload = {
  key: string;
  file: File;
  preview: string;
  status: "waiting" | "uploading" | "failed";
  message?: string;
};

export type ImageValue = { cover: string; gallery: string[] };

/** Uploads run two at a time: one request per file stays under Vercel's 4.5 MB cap (D-030). */
const PARALLEL_UPLOADS = 2;

/**
 * The image manager (D5-3): drop or pick images, each uploaded on its own request with its own
 * progress; then reorder the gallery (drag or arrows), choose the cover, and remove images.
 * Uploaded files are only kept by saving the project; removed ones leave Storage on save.
 */
export function ImageManager({
  slug,
  value,
  onChange,
  onBusyChange,
  error
}: {
  slug: string;
  value: ImageValue;
  onChange: (next: ImageValue) => void;
  onBusyChange: (busy: boolean) => void;
  error?: string;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // The latest value, for uploads that finish after other changes.
  const latest = useRef(value);
  latest.current = value;

  const busy = uploads.some((upload) => upload.status !== "failed");
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  // Free the previews' memory when the manager goes away.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const update = (key: string, change: Partial<Upload> | null) =>
    setUploads((current) =>
      change === null
        ? current.filter((upload) => upload.key !== key)
        : current.map((upload) => (upload.key === key ? { ...upload, ...change } : upload))
    );

  const run = async (upload: Upload) => {
    update(upload.key, { status: "uploading", message: undefined });
    const data = new FormData();
    data.append("slug", slug);
    data.append("images", upload.file);
    const result = await uploadProjectImages(data).catch(() => ({
      success: false as const,
      message: "Upload failed: check your connection, or reload the page if your session expired."
    }));

    if (!result.success || !("imageUrls" in result) || !result.imageUrls?.[0]) {
      update(upload.key, { status: "failed", message: result.message });
      return;
    }
    const url = result.imageUrls[0];
    const current = latest.current;
    const next = current.cover
      ? { ...current, gallery: [...current.gallery, url] }
      : { ...current, cover: url };
    latest.current = next;
    onChange(next);
    URL.revokeObjectURL(upload.preview);
    previews.current.delete(upload.preview);
    update(upload.key, null);
  };

  // One queue for every drop and retry, so a later file never waits forever (A7 review). The
  // queue lives as long as the manager; it calls the latest `run`, which sees the current slug.
  const runRef = useRef(run);
  runRef.current = run;
  const queue = useRef<ReturnType<typeof createUploadQueue<Upload>> | null>(null);
  queue.current ??= createUploadQueue<Upload>(PARALLEL_UPLOADS, (upload) => runRef.current(upload));

  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    if (!SLUG_PATTERN.test(slug)) {
      toast.error("Enter a valid slug first: images are stored under it.");
      return;
    }
    const room =
      MAX_GALLERY_IMAGES + 1 - (value.cover ? 1 : 0) - value.gallery.length - uploads.length;
    if (files.length > room) {
      toast.error(`A project keeps a cover and at most ${MAX_GALLERY_IMAGES} gallery images.`);
      return;
    }
    const accepted: Upload[] = [];
    for (const file of files) {
      const problem = checkFilesBeforeUpload([file]);
      if (problem) {
        toast.error(problem);
        continue;
      }
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      accepted.push({ key: crypto.randomUUID(), file, preview, status: "waiting" });
    }
    if (accepted.length === 0) return;
    setUploads((current) => [...current, ...accepted]);
    queue.current!.add(...accepted);
  };

  const retry = (upload: Upload) => {
    update(upload.key, { status: "waiting", message: undefined });
    queue.current!.add(upload);
  };

  const setGallery = (gallery: string[]) => onChange({ ...value, gallery });
  const makeCover = (index: number) => {
    const chosen = value.gallery[index]!;
    const rest = value.gallery.filter((_, i) => i !== index);
    onChange({ cover: chosen, gallery: value.cover ? [value.cover, ...rest] : rest });
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(false);
          addFiles([...event.dataTransfer.files]);
        }}
        className={`tint-neon-soft flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-neon)] p-6 text-center ${
          dragging ? "drop-target" : ""
        }`}
      >
        <ImagePlus className="size-8 text-[var(--neon)]" aria-hidden />
        <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
          Drop images here, or{" "}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="focus-ring rounded underline underline-offset-4"
          >
            choose files
          </button>
        </p>
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          PNG, JPEG, WebP or AVIF, up to 4 MB each. The first image becomes the cover.
        </p>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_MIME}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            addFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </div>

      {uploads.length > 0 ? (
        <ul className="space-y-2" aria-label="Uploads">
          {uploads.map((upload) => (
            <li
              key={upload.key}
              className="tint-field flex items-center gap-3 rounded-2xl border border-[var(--border)] p-2"
            >
              <Image
                src={upload.preview}
                alt=""
                width={48}
                height={48}
                unoptimized
                className="size-12 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-[var(--text-primary)]">{upload.file.name}</p>
                {upload.status === "failed" ? (
                  <p className="text-xs text-[var(--danger)]" role="alert">
                    {upload.message}
                  </p>
                ) : (
                  <div
                    role="progressbar"
                    aria-label={`Uploading ${upload.file.name}`}
                    aria-valuetext={upload.status === "waiting" ? "Waiting" : "Uploading"}
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
                  >
                    {upload.status === "uploading" ? (
                      <div className="progress-indeterminate h-full w-2/5 rounded-full bg-[var(--neon)]" />
                    ) : null}
                  </div>
                )}
              </div>
              {upload.status === "failed" ? (
                <>
                  <TileButton label={`Retry ${upload.file.name}`} onClick={() => retry(upload)}>
                    <RotateCcw size={14} aria-hidden />
                  </TileButton>
                  <TileButton
                    label={`Dismiss ${upload.file.name}`}
                    onClick={() => {
                      URL.revokeObjectURL(upload.preview);
                      update(upload.key, null);
                    }}
                  >
                    <X size={14} aria-hidden />
                  </TileButton>
                </>
              ) : (
                <span className="px-2 text-xs text-[var(--text-muted)]">
                  {upload.status === "waiting" ? "Waiting" : "Uploading…"}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {value.cover || value.gallery.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Images">
          {value.cover ? (
            <li className="overflow-hidden rounded-2xl border border-[var(--border-neon)]">
              <Thumb src={value.cover} alt="Cover image" />
              <div className="flex items-center justify-between gap-2 p-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--neon)]">
                  <Star size={13} aria-hidden /> Cover
                </span>
                <TileButton
                  label="Remove the cover"
                  onClick={() => onChange({ ...value, cover: "" })}
                >
                  <Trash2 size={14} aria-hidden />
                </TileButton>
              </div>
            </li>
          ) : null}
          {value.gallery.map((url, index) => (
            <li
              key={url}
              draggable
              onDragStart={(event) => {
                setDragIndex(index);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                if (dragIndex !== null) event.preventDefault();
              }}
              onDrop={(event) => {
                if (dragIndex === null) return;
                event.preventDefault();
                setGallery(move(value.gallery, dragIndex, index));
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`cursor-grab overflow-hidden rounded-2xl border border-[var(--border)] ${
                dragIndex === index ? "opacity-50" : ""
              }`}
            >
              <Thumb src={url} alt={`Gallery image ${index + 1}`} />
              <div className="flex items-center justify-between gap-1 p-2">
                <span className="text-xs tabular-nums text-[var(--text-muted)]">{index + 1}</span>
                <div className="flex gap-1">
                  <TileButton
                    label={`Move image ${index + 1} back`}
                    disabled={index === 0}
                    onClick={() => setGallery(move(value.gallery, index, index - 1))}
                  >
                    <ArrowLeft size={14} aria-hidden />
                  </TileButton>
                  <TileButton
                    label={`Move image ${index + 1} forward`}
                    disabled={index === value.gallery.length - 1}
                    onClick={() => setGallery(move(value.gallery, index, index + 1))}
                  >
                    <ArrowRight size={14} aria-hidden />
                  </TileButton>
                  <TileButton
                    label={`Make image ${index + 1} the cover`}
                    onClick={() => makeCover(index)}
                  >
                    <Star size={14} aria-hidden />
                  </TileButton>
                  <TileButton
                    label={`Remove image ${index + 1}`}
                    onClick={() => setGallery(value.gallery.filter((_, i) => i !== index))}
                  >
                    <Trash2 size={14} aria-hidden />
                  </TileButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">No images yet.</p>
      )}
      {error ? (
        <p className="text-xs text-[var(--danger)]" role="alert">
          {error.split("\n").map((line, index) => (
            <span
              key={index}
              className="block"
              {...(index === 1 ? { lang: "ar", dir: "rtl" } : {})}
            >
              {line}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

function Thumb({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative aspect-[16/10] bg-[var(--bg-layer-1)]">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 1024px) 220px, 45vw"
        className="object-cover object-top"
      />
    </div>
  );
}

function TileButton({
  label,
  disabled,
  onClick,
  children
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="focus-ring inline-flex size-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}
