"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldErrors, type Path } from "react-hook-form";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createProject, updateProject } from "@/actions/projects";
import { Field, FieldError, Switch, move } from "@/components/dashboard/FormParts";
import { GlassCard } from "@/components/dashboard/GlassCard";
import { ImageManager } from "@/components/dashboard/ImageManager";
import {
  MAX_HIGHLIGHTS,
  MAX_TAGS,
  buildProjectSchema,
  projectFormDefaults,
  slugify,
  type ProjectInput
} from "@/lib/project-schema";
import {
  PROJECT_CATEGORIES,
  PROJECT_LABELS,
  SKILL_CATEGORIES,
  type Project,
  type Skill
} from "@/types";

type Lang = "en" | "ar";
const LANG_FIELDS: Record<Lang, Array<keyof ProjectInput>> = {
  en: ["title_en", "description_en", "highlights_en"],
  ar: ["title_ar", "description_ar", "highlights_ar"]
};

const CATEGORY_NAMES: Record<(typeof PROJECT_CATEGORIES)[number], string> = {
  webapp: "Web app",
  system: "System",
  platform: "Platform",
  store: "Store"
};
const LABEL_NAMES: Record<(typeof PROJECT_LABELS)[number], string> = {
  training: "Training project",
  graduation: "Graduation project",
  applied: "Applied project"
};

const schema = buildProjectSchema(process.env.NEXT_PUBLIC_SUPABASE_URL);

/**
 * The project form (D5-2): English and Arabic tabs, label, highlights, skills, images, and
 * the published and featured switches. Errors show next to each field in both languages, the
 * slug follows the English title until it is edited, and leaving with unsaved changes asks
 * first. Ctrl+S (⌘S) saves.
 */
export function ProjectForm({
  project,
  skills,
  skillIds = []
}: {
  project?: Project;
  skills: Skill[];
  skillIds?: string[];
}) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("en");
  const [slugEdited, setSlugEdited] = useState(Boolean(project));
  const [uploading, setUploading] = useState(false);
  const [tagValue, setTagValue] = useState("");
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const saving = useRef(false);
  const defaults = useMemo(() => projectFormDefaults(project, skillIds), [project, skillIds]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitted }
  } = useForm<ProjectInput>({ resolver: zodResolver(schema), defaultValues: defaults });

  const values = watch();
  const set = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) =>
    setValue(key as Path<ProjectInput>, value as never, {
      shouldDirty: true,
      // Before the first submit, fields are checked on submit only: a new empty highlight
      // should not shout "remove empty highlights" before it is typed (A7 review).
      shouldValidate: isSubmitted
    });

  // The slug follows the English title until the owner edits it (D5-2).
  const titleEn = values.title_en;
  useEffect(() => {
    if (!slugEdited) {
      setValue("slug", slugify(titleEn), { shouldDirty: true, shouldValidate: isSubmitted });
    }
  }, [titleEn, slugEdited, setValue, isSubmitted]);

  // Unsaved changes: the browser asks before a reload or close, and in-app links ask first.
  const dirty = isDirty;
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!window.confirm("You have unsaved changes. Leave this page without saving?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  // Ctrl+S / ⌘S saves (D5-6 shortcut).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!saving.current) formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const langHasError = (which: Lang) => LANG_FIELDS[which].some((key) => errors[key]);

  const onInvalid = (invalid: FieldErrors<ProjectInput>) => {
    // Show the language tab that holds the first error.
    const other: Lang = lang === "en" ? "ar" : "en";
    if (
      !LANG_FIELDS[lang].some((key) => invalid[key]) &&
      LANG_FIELDS[other].some((key) => invalid[key])
    ) {
      setLang(other);
    }
    toast.error("Please check the highlighted fields.");
  };

  const onSubmit = (data: ProjectInput) => {
    if (uploading) {
      toast.error("Wait for the uploads to finish, then save.");
      return;
    }
    // One save at a time: Ctrl+S twice must not create the project twice (A7 review).
    if (saving.current) return;
    saving.current = true;
    startTransition(async () => {
      try {
        await save(data);
      } finally {
        saving.current = false;
      }
    });
  };

  const save = async (data: ProjectInput) => {
    const result = await (project ? updateProject(project.id, data) : createProject(data)).catch(
      () => ({
        success: false,
        message: "Saving failed: check your connection, or reload if your session expired.",
        fieldErrors: undefined
      })
    );
    if (!result.success) {
      const fieldErrors = "fieldErrors" in result ? result.fieldErrors : undefined;
      for (const [key, messages] of Object.entries(fieldErrors ?? {})) {
        if (messages?.[0]) setError(key as Path<ProjectInput>, { message: messages[0] });
      }
      toast.error(result.message);
      return;
    }
    reset(data);
    // Saved, but something after the save failed (skills not linked): stay and say so, on
    // the project's own page, so "save again" updates it instead of creating it twice.
    if ("warning" in result && result.warning) {
      toast.warning(result.message, { duration: 10_000 });
      const id = "id" in result ? result.id : undefined;
      if (!project && id) router.replace(`/dashboard/projects/${id}/edit`);
      router.refresh();
      return;
    }
    toast.success(result.message);
    router.push("/dashboard/projects");
    router.refresh();
  };

  const onImagesChange = useCallback(
    (next: { cover: string; gallery: string[] }) => {
      setValue("thumbnail_url", next.cover, { shouldDirty: true, shouldValidate: true });
      setValue("images", next.gallery, { shouldDirty: true, shouldValidate: true });
    },
    [setValue]
  );

  const addTag = () => {
    const next = tagValue.trim();
    setTagValue("");
    if (!next || values.tags.includes(next) || values.tags.length >= MAX_TAGS) return;
    set("tags", [...values.tags, next]);
  };

  const skillsByCategory = SKILL_CATEGORIES.map((category) => ({
    category,
    skills: skills.filter((skill) => skill.category === category)
  })).filter((group) => group.skills.length > 0);

  const toggleSkill = (id: string) =>
    set(
      "skill_ids",
      values.skill_ids.includes(id)
        ? values.skill_ids.filter((item) => item !== id)
        : [...values.skill_ids, id]
    );

  const imageError =
    errors.thumbnail_url?.message ??
    errors.images?.message ??
    (Array.isArray(errors.images) ? errors.images.find(Boolean)?.message : undefined);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit(onSubmit, onInvalid)}
      className="space-y-5"
      aria-busy={isPending}
    >
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">Content</h2>
          <div
            role="tablist"
            aria-label="Language"
            className="tint-field inline-flex rounded-full border border-[var(--border)] p-1"
          >
            {(
              [
                ["en", "English"],
                ["ar", "العربية"]
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                id={`tab-${value}`}
                type="button"
                role="tab"
                aria-selected={lang === value}
                aria-controls={`panel-${value}`}
                onClick={() => setLang(value)}
                className={`focus-ring inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-sm ${
                  lang === value
                    ? "tint-neon text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)]"
                } ${value === "ar" ? "font-arabic" : ""}`}
              >
                {label}
                {langHasError(value) ? (
                  <>
                    <span className="size-2 rounded-full bg-[var(--danger)]" aria-hidden />
                    <span className="sr-only">(has errors)</span>
                  </>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {(["en", "ar"] as const).map((which) => {
          const rtl = which === "ar";
          const highlightsKey = which === "en" ? "highlights_en" : "highlights_ar";
          const highlights = values[highlightsKey];
          const highlightErrors = errors[highlightsKey];
          return (
            <div
              key={which}
              id={`panel-${which}`}
              role="tabpanel"
              aria-labelledby={`tab-${which}`}
              hidden={lang !== which}
              className="mt-5 grid gap-4"
            >
              <Field
                label={rtl ? "Title (Arabic)" : "Title (English)"}
                htmlFor={`title_${which}`}
                error={errors[`title_${which}`]?.message}
              >
                <input
                  id={`title_${which}`}
                  {...register(`title_${which}`)}
                  dir={rtl ? "rtl" : "ltr"}
                  lang={which}
                  aria-invalid={Boolean(errors[`title_${which}`])}
                  aria-describedby={`title_${which}-error`}
                  className={`field ${rtl ? "font-arabic" : ""}`}
                />
              </Field>
              <Field
                label={rtl ? "Description (Arabic)" : "Description (English)"}
                htmlFor={`description_${which}`}
                error={errors[`description_${which}`]?.message}
                hint="The home page shows only the first sentence; the case study shows it all."
              >
                <textarea
                  id={`description_${which}`}
                  {...register(`description_${which}`)}
                  rows={5}
                  dir={rtl ? "rtl" : "ltr"}
                  lang={which}
                  className={`field resize-y ${rtl ? "font-arabic" : ""}`}
                />
              </Field>
              <fieldset>
                <legend className="text-sm text-[var(--text-secondary)]">
                  {rtl ? "Highlights (Arabic)" : "Highlights (English)"} — up to {MAX_HIGHLIGHTS},
                  shown as a list on the case study
                </legend>
                <ol className="mt-2 space-y-2">
                  {highlights.map((text, index) => (
                    <li key={index}>
                      <div className="flex gap-2">
                        <input
                          aria-label={`Highlight ${index + 1}`}
                          value={text}
                          dir={rtl ? "rtl" : "ltr"}
                          lang={which}
                          onChange={(event) =>
                            set(
                              highlightsKey,
                              highlights.map((item, i) => (i === index ? event.target.value : item))
                            )
                          }
                          className={`field ${rtl ? "font-arabic" : ""}`}
                        />
                        <SmallButton
                          label={`Move highlight ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() => set(highlightsKey, move(highlights, index, index - 1))}
                        >
                          <ArrowUp size={14} aria-hidden />
                        </SmallButton>
                        <SmallButton
                          label={`Move highlight ${index + 1} down`}
                          disabled={index === highlights.length - 1}
                          onClick={() => set(highlightsKey, move(highlights, index, index + 1))}
                        >
                          <ArrowDown size={14} aria-hidden />
                        </SmallButton>
                        <SmallButton
                          label={`Remove highlight ${index + 1}`}
                          onClick={() =>
                            set(
                              highlightsKey,
                              highlights.filter((_, i) => i !== index)
                            )
                          }
                        >
                          <Trash2 size={14} aria-hidden />
                        </SmallButton>
                      </div>
                      <FieldError
                        message={
                          Array.isArray(highlightErrors)
                            ? highlightErrors[index]?.message
                            : undefined
                        }
                      />
                    </li>
                  ))}
                </ol>
                {highlights.length < MAX_HIGHLIGHTS ? (
                  <button
                    type="button"
                    onClick={() => set(highlightsKey, [...highlights, ""])}
                    className="focus-ring mt-3 inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm text-[var(--text-primary)]"
                  >
                    <Plus size={14} aria-hidden /> Add a highlight
                  </button>
                ) : null}
                <FieldError
                  message={Array.isArray(highlightErrors) ? undefined : highlightErrors?.message}
                />
              </fieldset>
            </div>
          );
        })}
      </GlassCard>

      <GlassCard className="p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Basics</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <Field
            label="Slug (the project's address)"
            htmlFor="slug"
            error={errors.slug?.message}
            hint={`/ar/projects/${values.slug || "…"}`}
          >
            <input
              id="slug"
              {...register("slug", { onChange: () => setSlugEdited(true) })}
              dir="ltr"
              aria-invalid={Boolean(errors.slug)}
              aria-describedby="slug-error"
              className="field font-mono"
            />
          </Field>
          <Field label="Category" htmlFor="category" error={errors.category?.message}>
            <select id="category" {...register("category")} className="field">
              {PROJECT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_NAMES[category]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Label" htmlFor="label" error={errors.label?.message}>
            <select id="label" {...register("label")} className="field">
              <option value="">None</option>
              {PROJECT_LABELS.map((label) => (
                <option key={label} value={label}>
                  {LABEL_NAMES[label]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Images</h2>
        <div className="mt-5">
          <ImageManager
            slug={values.slug}
            value={{ cover: values.thumbnail_url, gallery: values.images }}
            onChange={onImagesChange}
            onBusyChange={setUploading}
            error={imageError}
          />
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Links</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field
            label="GitHub repository (optional)"
            htmlFor="github_url"
            error={errors.github_url?.message}
            hint="Without it, the project's page shows no code button."
          >
            <input
              id="github_url"
              type="url"
              dir="ltr"
              {...register("github_url")}
              placeholder="https://github.com/owner/repo"
              aria-invalid={Boolean(errors.github_url)}
              aria-describedby="github_url-error"
              className="field"
            />
          </Field>
          <Field label="Live site (optional)" htmlFor="live_url" error={errors.live_url?.message}>
            <input
              id="live_url"
              type="url"
              dir="ltr"
              {...register("live_url")}
              placeholder="https://"
              aria-invalid={Boolean(errors.live_url)}
              aria-describedby="live_url-error"
              className="field"
            />
          </Field>
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Skills and stack</h2>
        {skillsByCategory.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--text-muted)]">
            No skills yet. Add them on the Skills page.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {skillsByCategory.map((group) => (
              <fieldset key={group.category}>
                <legend className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {group.category}
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {group.skills.map((skill) => {
                    const on = values.skill_ids.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleSkill(skill.id)}
                        className={`focus-ring min-h-9 rounded-full border px-3 text-sm ${
                          on
                            ? "tint-neon border-[var(--border-neon)] text-[var(--text-primary)]"
                            : "border-[var(--border)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {skill.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <FieldError message={errors.skill_ids?.message} />
          </div>
        )}

        <div className="mt-6">
          <label htmlFor="tag-input" className="text-sm text-[var(--text-secondary)]">
            Stack line (up to {MAX_TAGS} tags, shown under the title)
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="tag-input"
              value={tagValue}
              dir="ltr"
              onChange={(event) => setTagValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  addTag();
                }
              }}
              className="field"
              placeholder="Type a tag and press Enter"
            />
            <button
              type="button"
              onClick={addTag}
              className="focus-ring rounded-full border border-[var(--border)] px-4 text-sm text-[var(--text-primary)]"
            >
              Add
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tags">
            {values.tags.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() =>
                    set(
                      "tags",
                      values.tags.filter((item) => item !== tag)
                    )
                  }
                  className="focus-ring tint-field inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-secondary)]"
                >
                  {tag} <X size={12} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <FieldError message={errors.tags?.message} />
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Visibility</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-[var(--border)] px-4">
            <div>
              <p className="text-sm text-[var(--text-primary)]">Published</p>
              <p className="text-xs text-[var(--text-muted)]">Off keeps it as a hidden draft.</p>
            </div>
            <Switch
              checked={values.published}
              label="Published"
              onChange={(value) => set("published", value)}
            />
          </div>
          <div className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-[var(--border)] px-4">
            <div>
              <p className="text-sm text-[var(--text-primary)]">Featured</p>
              <p className="text-xs text-[var(--text-muted)]">Shows it in the home carousel.</p>
            </div>
            <Switch
              checked={values.featured}
              label="Featured"
              onChange={(value) => set("featured", value)}
            />
          </div>
        </div>
      </GlassCard>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={isPending || uploading}
          className="focus-ring tint-neon min-h-12 rounded-full border border-[var(--border-neon)] px-7 font-semibold text-[var(--text-primary)] disabled:cursor-wait disabled:opacity-60"
        >
          {isPending
            ? "Saving…"
            : uploading
              ? "Uploading…"
              : project
                ? "Save project"
                : "Create project"}
        </button>
        <span className="text-xs text-[var(--text-muted)]" aria-live="polite">
          {isDirty ? "Unsaved changes · Ctrl+S to save" : "All changes saved"}
        </span>
      </div>
    </form>
  );
}

function SmallButton({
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
      className="focus-ring inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}
