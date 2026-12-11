"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Edit, GripVertical, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createSkill, deleteSkill, reorderSkills, updateSkill } from "@/actions/skills";
import { ConfirmDialog, FieldError, move } from "@/components/dashboard/FormParts";
import { GlassCard } from "@/components/dashboard/GlassCard";
import { MAX_ABBR_CHARS, type SkillInput } from "@/lib/skill-schema";
import { SKILL_CATEGORIES, type Skill, type SkillCategory } from "@/types";

const CATEGORY_NAMES: Record<SkillCategory, string> = {
  frontend: "Frontend",
  backend: "Backend",
  database: "Database",
  infra: "Tools and deployment",
  ai: "AI tools"
};

type Errors = Partial<Record<keyof SkillInput, string>>;
type Result = { success: boolean; message: string; fieldErrors?: Record<string, string[]> };

const firstErrors = (result: Result): Errors =>
  Object.fromEntries(
    Object.entries(result.fieldErrors ?? {}).map(([key, messages]) => [key, messages?.[0]])
  );

const offline = (message: string): Result => ({ success: false, message });

/**
 * The skills manager (D5-4): add, rename, re-abbreviate, move between categories, reorder
 * (drag or arrows) and delete. Every change revalidates the public skills tabs.
 */
export function SkillsManager({ skills }: { skills: Skill[] }) {
  const router = useRouter();
  const [items, setItems] = useState(skills);
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Skill | null>(null);
  const [drag, setDrag] = useState<{ category: SkillCategory; index: number } | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => setItems(skills), [skills]);

  const inCategory = (category: SkillCategory) =>
    items.filter((skill) => skill.category === category).sort((a, b) => a.order_num - b.order_num);

  const reorder = (category: SkillCategory, from: number, to: number) => {
    const list = inCategory(category);
    const next = move(list, from, to);
    if (next === list) return;
    const before = new Map(list.map((skill) => [skill.id, skill.order_num]));
    const position = new Map(next.map((skill, index) => [skill.id, index + 1]));
    setItems((current) =>
      current.map((skill) =>
        position.has(skill.id) ? { ...skill, order_num: position.get(skill.id)! } : skill
      )
    );
    startTransition(async () => {
      const result = await reorderSkills(
        category,
        next.map((skill) => skill.id)
      ).catch(() => offline("Saving failed. Check your connection."));
      if (result.success) toast.success(result.message);
      else {
        // Undo only this category's order, so other changes made meanwhile stay (A7 review).
        setItems((current) =>
          current.map((skill) =>
            before.has(skill.id) ? { ...skill, order_num: before.get(skill.id)! } : skill
          )
        );
        toast.error(result.message);
      }
    });
  };

  const confirmDelete = () => {
    const skill = toDelete;
    setToDelete(null);
    if (!skill) return;
    setItems((current) => current.filter((item) => item.id !== skill.id));
    startTransition(async () => {
      const result = await deleteSkill(skill.id).catch(() =>
        offline("Deleting failed. Check your connection.")
      );
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        setItems((current) =>
          current.some((item) => item.id === skill.id) ? current : [...current, skill]
        );
        toast.error(result.message);
      }
    });
  };

  return (
    <div className="space-y-5">
      <GlassCard className="p-6" hover={false}>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Add a skill</h2>
        <SkillEditor
          submitLabel="Add skill"
          onSubmit={async (input) => {
            const result = await createSkill(input).catch(() =>
              offline("Saving failed. Check your connection.")
            );
            if (result.success) router.refresh();
            return result;
          }}
        />
      </GlassCard>

      {items.length === 0 ? (
        <GlassCard className="p-10 text-center" hover={false}>
          <p className="text-sm text-[var(--text-secondary)]">
            No skills yet. The skills section stays hidden on the site until you add one.
          </p>
        </GlassCard>
      ) : null}

      {SKILL_CATEGORIES.map((category) => {
        const list = inCategory(category);
        if (list.length === 0) return null;
        return (
          <GlassCard key={category} as="section" className="overflow-hidden" hover={false}>
            <h2 className="border-b border-[var(--border)] px-5 py-4 text-lg font-semibold text-[var(--text-primary)]">
              {CATEGORY_NAMES[category]}{" "}
              <span className="text-sm font-normal text-[var(--text-muted)]">({list.length})</span>
            </h2>
            <ol>
              {list.map((skill, index) => (
                <li
                  key={skill.id}
                  draggable={editing !== skill.id}
                  onDragStart={(event) => {
                    setDrag({ category, index });
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => {
                    if (drag?.category === category) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    if (drag?.category !== category) return;
                    event.preventDefault();
                    reorder(category, drag.index, index);
                    setDrag(null);
                  }}
                  onDragEnd={() => setDrag(null)}
                  className={`border-t border-[var(--border)] px-5 py-3 first:border-t-0 ${
                    drag?.category === category && drag.index === index ? "opacity-50" : ""
                  }`}
                >
                  {editing === skill.id ? (
                    <SkillEditor
                      initial={skill}
                      submitLabel="Save"
                      onCancel={() => setEditing(null)}
                      onSubmit={async (input) => {
                        const result = await updateSkill(skill.id, input).catch(() =>
                          offline("Saving failed. Check your connection.")
                        );
                        if (result.success) {
                          setEditing(null);
                          router.refresh();
                        }
                        return result;
                      }}
                    />
                  ) : (
                    <div className="flex items-center gap-3">
                      <GripVertical
                        size={16}
                        aria-hidden
                        className="shrink-0 cursor-grab text-[var(--text-muted)]"
                      />
                      <span className="tint-field inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] font-mono text-xs text-[var(--neon)]">
                        {skill.abbr}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {skill.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {skill.projectSlugs.length === 0
                            ? "No project uses it"
                            : `Used in ${skill.projectSlugs.length} project${
                                skill.projectSlugs.length === 1 ? "" : "s"
                              }`}
                        </p>
                      </div>
                      <RowButton
                        label={`Move ${skill.name} up`}
                        disabled={index === 0}
                        onClick={() => reorder(category, index, index - 1)}
                      >
                        <ArrowUp size={15} aria-hidden />
                      </RowButton>
                      <RowButton
                        label={`Move ${skill.name} down`}
                        disabled={index === list.length - 1}
                        onClick={() => reorder(category, index, index + 1)}
                      >
                        <ArrowDown size={15} aria-hidden />
                      </RowButton>
                      <RowButton label={`Edit ${skill.name}`} onClick={() => setEditing(skill.id)}>
                        <Edit size={15} aria-hidden />
                      </RowButton>
                      <RowButton
                        label={`Delete ${skill.name}`}
                        danger
                        onClick={() => setToDelete(skill)}
                      >
                        <Trash2 size={15} aria-hidden />
                      </RowButton>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </GlassCard>
        );
      })}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this skill?"
        body={
          <>
            <strong className="text-[var(--text-primary)]">{toDelete?.name}</strong> leaves the
            skills tabs and every project that lists it.
          </>
        }
        confirmLabel="Delete skill"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function SkillEditor({
  initial,
  submitLabel,
  onSubmit,
  onCancel
}: {
  initial?: Skill;
  submitLabel: string;
  onSubmit: (input: SkillInput) => Promise<Result>;
  onCancel?: () => void;
}) {
  const empty: SkillInput = { name: "", abbr: "", category: "frontend" };
  const [input, setInput] = useState<SkillInput>(
    initial ? { name: initial.name, abbr: initial.abbr, category: initial.category } : empty
  );
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();
  const id = initial?.id ?? "new";

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await onSubmit(input);
      if (result.success) {
        toast.success(result.message);
        setErrors({});
        if (!initial) setInput((current) => ({ ...empty, category: current.category }));
      } else {
        setErrors(firstErrors(result));
        toast.error(result.message);
      }
    });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr_1.5fr_auto]"
    >
      <div>
        <label htmlFor={`skill-name-${id}`} className="text-xs text-[var(--text-secondary)]">
          Name
        </label>
        <input
          id={`skill-name-${id}`}
          value={input.name}
          dir="ltr"
          onChange={(event) => setInput({ ...input, name: event.target.value })}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={`skill-name-${id}-error`}
          className="field mt-1"
        />
        <FieldError id={`skill-name-${id}-error`} message={errors.name} />
      </div>
      <div>
        <label htmlFor={`skill-abbr-${id}`} className="text-xs text-[var(--text-secondary)]">
          Abbreviation (≤ {MAX_ABBR_CHARS})
        </label>
        <input
          id={`skill-abbr-${id}`}
          value={input.abbr}
          dir="ltr"
          maxLength={MAX_ABBR_CHARS}
          onChange={(event) => setInput({ ...input, abbr: event.target.value })}
          aria-invalid={Boolean(errors.abbr)}
          aria-describedby={`skill-abbr-${id}-error`}
          className="field mt-1 font-mono"
        />
        <FieldError id={`skill-abbr-${id}-error`} message={errors.abbr} />
      </div>
      <div>
        <label htmlFor={`skill-category-${id}`} className="text-xs text-[var(--text-secondary)]">
          Category
        </label>
        <select
          id={`skill-category-${id}`}
          value={input.category}
          onChange={(event) =>
            setInput({ ...input, category: event.target.value as SkillCategory })
          }
          className="field mt-1"
        >
          {SKILL_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_NAMES[category]}
            </option>
          ))}
        </select>
        <FieldError message={errors.category} />
      </div>
      <div className="flex items-start gap-2 md:pt-5">
        <button
          type="submit"
          disabled={pending}
          className="focus-ring tint-neon inline-flex min-h-12 items-center gap-2 rounded-full border border-[var(--border-neon)] px-5 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-60"
        >
          {initial ? <Check size={15} aria-hidden /> : <Plus size={15} aria-hidden />}
          {pending ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel editing"
            title="Cancel"
            className="focus-ring inline-flex size-12 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)]"
          >
            <X size={15} aria-hidden />
          </button>
        ) : null}
      </div>
    </form>
  );
}

function RowButton({
  label,
  disabled,
  danger,
  onClick,
  children
}: {
  label: string;
  disabled?: boolean;
  danger?: boolean;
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
      className={`focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-full border disabled:opacity-30 ${
        danger
          ? "border-danger text-[var(--danger)]"
          : "border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      }`}
    >
      {children}
    </button>
  );
}
