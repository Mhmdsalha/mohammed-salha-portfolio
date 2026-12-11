"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** An error in English, then Arabic on its own line (D5-2: errors in both languages). */
export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  const [en, ar] = message.split("\n");
  return (
    <span id={id} role="alert" className="mt-2 block text-xs leading-5 text-[var(--danger)]">
      <span className="block">{en}</span>
      {ar ? (
        <span className="font-arabic block" lang="ar" dir="rtl">
          {ar}
        </span>
      ) : null}
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm text-[var(--text-secondary)]">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {hint && !error ? (
        <span className="mt-2 block text-xs text-[var(--text-muted)]">{hint}</span>
      ) : null}
      <FieldError id={`${htmlFor}-error`} message={error} />
    </div>
  );
}

/** An on/off switch: a button with role="switch", so screen readers announce its state. */
export function Switch({
  checked,
  onChange,
  label,
  disabled
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="switch focus-ring"
    />
  );
}

/**
 * A confirm dialog on the native <dialog>: focus moves in and back, Escape cancels, and the
 * page behind is inert (D5-6).
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="confirm glass m-auto w-[min(92vw,420px)] p-6 text-[var(--text-primary)]"
    >
      <h2 id="confirm-title" className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">{body}</div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="focus-ring min-h-11 rounded-full border border-[var(--border)] px-5 text-sm"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="focus-ring tint-danger border-danger min-h-11 rounded-full border px-5 text-sm font-semibold text-[var(--danger)]"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

/** Moves one item of a list from one index to another; returns a new array. */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

/** Focuses the search box on "/" unless the user is typing somewhere (D5-6 shortcut). */
export function useSlashToFocus(ref: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ref]);
}
