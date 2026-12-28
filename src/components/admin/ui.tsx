/**
 * Admin UI kit: compact, operational controls in the VYORA palette.
 * Presentation only — data fetching lives in the admin routes via server functions.
 */
import { Link, type LinkProps } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2, Plus, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { errorMessage } from "@/lib/client-errors";

export const inputCls =
  "w-full rounded-sm border border-input bg-background px-3 py-2 text-sm outline-hidden transition-colors focus:border-bronze focus:ring-1 focus:ring-bronze/40 disabled:opacity-60";

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  back?: { to: NonNullable<LinkProps["to"]>; label: string } | undefined;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        {back && (
          <Link
            to={back.to}
            className="mb-3 inline-flex items-center gap-1 text-xs uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> {back.label}
          </Link>
        )}
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | undefined;
  loading?: boolean | undefined;
};
export function Button({
  variant = "primary",
  loading,
  className = "",
  children,
  disabled,
  ...rest
}: BtnProps) {
  const v = {
    primary: "bg-primary text-primary-foreground hover:bg-bronze",
    secondary: "border border-input bg-background hover:border-foreground",
    ghost: "hover:bg-muted",
    danger:
      "border border-destructive/40 text-destructive hover:bg-destructive hover:text-destructive-foreground",
  }[variant];
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-sm px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${v} ${className}`}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  params,
  search,
  children,
  variant = "primary",
}: {
  to: NonNullable<LinkProps["to"]>;
  params?: Record<string, string> | undefined;
  search?: Record<string, unknown> | undefined;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const v =
    variant === "primary"
      ? "bg-primary text-primary-foreground hover:bg-bronze"
      : "border border-input bg-background hover:border-foreground";
  return (
    <Link
      to={to}
      params={params as never}
      search={search as never}
      className={`inline-flex items-center gap-2 rounded-sm px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] transition-colors ${v}`}
    >
      {children}
    </Link>
  );
}

export function Field({
  label,
  error,
  help,
  children,
  required,
}: {
  label: string;
  error?: string | undefined;
  help?: ReactNode | undefined;
  children: (id: string) => ReactNode;
  required?: boolean | undefined;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground"
      >
        {label}
        {required && <span className="text-bronze"> *</span>}
      </label>
      {children(id)}
      {help && !error && <p className="text-xs text-muted-foreground">{help}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  error,
  help,
  multiline,
  rows = 4,
  type = "text",
  required,
  placeholder,
  maxLength,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  help?: ReactNode | undefined;
  multiline?: boolean | undefined;
  rows?: number | undefined;
  type?: string | undefined;
  required?: boolean | undefined;
  placeholder?: string | undefined;
  maxLength?: number | undefined;
  disabled?: boolean | undefined;
}) {
  return (
    <Field label={label} error={error} help={help} required={required}>
      {(id) =>
        multiline ? (
          <textarea
            id={id}
            rows={rows}
            className={`${inputCls} resize-y`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            aria-invalid={!!error}
          />
        ) : (
          <input
            id={id}
            type={type}
            className={inputCls}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            aria-invalid={!!error}
          />
        )
      }
    </Field>
  );
}

export function SelectInput<T extends string>({
  label,
  value,
  onChange,
  options,
  error,
  help,
  placeholder,
}: {
  label: string;
  value: T | "";
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
  error?: string | undefined;
  help?: ReactNode | undefined;
  placeholder?: string | undefined;
}) {
  return (
    <Field label={label} error={error} help={help}>
      {(id) => (
        <select
          id={id}
          className={inputCls}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          aria-invalid={!!error}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  help?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-[var(--bronze)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="font-medium">{label}</span>
        {help && <span className="block text-xs text-muted-foreground">{help}</span>}
      </span>
    </label>
  );
}

/** Editable list of short strings (scope items, palette, etc.). */
export function ListInput({
  label,
  value,
  onChange,
  help,
  error,
  placeholder = "Add an item and press Enter",
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  help?: ReactNode | undefined;
  error?: string | undefined;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim();
    if (!t) return;
    onChange([...value, t]);
    setDraft("");
  };
  return (
    <Field label={label} help={help} error={error}>
      {(id) => (
        <div className="space-y-2">
          {value.length > 0 && (
            <ul className="space-y-1">
              {value.map((v, i) => (
                <li key={i} className="flex items-center gap-2">
                  <input
                    className={inputCls}
                    value={v}
                    aria-label={`${label} ${i + 1}`}
                    onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <IconBtn
                    label="Move up"
                    onClick={() => i > 0 && onChange(swap(value, i, i - 1))}
                    disabled={i === 0}
                  >
                    ↑
                  </IconBtn>
                  <IconBtn label="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                    <X className="h-3.5 w-3.5" />
                  </IconBtn>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              id={id}
              className={inputCls}
              value={draft}
              placeholder={placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <Button variant="secondary" onClick={add}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
      )}
    </Field>
  );
}

export function swap<T>(arr: T[], a: number, b: number): T[] {
  const c = [...arr];
  [c[a], c[b]] = [c[b]!, c[a]!];
  return c;
}

export function IconBtn({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-input text-xs text-muted-foreground hover:border-foreground hover:text-foreground disabled:opacity-30"
    >
      {children}
    </button>
  );
}

export function Card({
  title,
  children,
  actions,
  className = "",
}: {
  title?: string | undefined;
  children: ReactNode;
  actions?: ReactNode | undefined;
  className?: string | undefined;
}) {
  return (
    <section className={`rounded-sm border border-border bg-card p-5 md:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex items-center justify-between gap-4">
          {title && (
            <h2 className="font-sans text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {title}
            </h2>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-100 text-emerald-900",
  scheduled: "bg-sky-100 text-sky-900",
  draft: "bg-amber-100 text-amber-900",
  archived: "bg-stone-200 text-stone-700",
  launch: "bg-emerald-100 text-emerald-900",
  planned: "bg-stone-200 text-stone-700",
  concept: "bg-violet-100 text-violet-900",
  completed: "bg-emerald-100 text-emerald-900",
  in_progress: "bg-sky-100 text-sky-900",
  urgent: "bg-red-100 text-red-900",
  high: "bg-orange-100 text-orange-900",
  normal: "bg-stone-100 text-stone-700",
  low: "bg-stone-100 text-stone-500",
  won: "bg-emerald-100 text-emerald-900",
  lost: "bg-stone-200 text-stone-700",
  open: "bg-sky-50 text-sky-900",
  active: "bg-emerald-100 text-emerald-900",
  inactive: "bg-stone-200 text-stone-600",
};
export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-0.5 text-[0.68rem] font-medium uppercase tracking-[0.08em] ${STATUS_STYLES[tone] ?? "bg-muted text-foreground"}`}
    >
      {children}
    </span>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
      <span>
        {total === 0
          ? "No results"
          : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}
      </span>
      <div className="flex items-center gap-2">
        <IconBtn label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-4 w-4" />
        </IconBtn>
        <span>
          Page {page} of {pages}
        </span>
        <IconBtn label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pages}>
          <ChevronRight className="h-4 w-4" />
        </IconBtn>
      </div>
    </div>
  );
}

export function Table({
  head,
  children,
  empty,
}: {
  head: ReactNode[];
  children: ReactNode;
  empty?: boolean;
}) {
  return (
    // Focusable, so a table wider than the screen can be scrolled from the keyboard.
    <div
      role="region"
      aria-label="Table"
      tabIndex={0}
      className="overflow-x-auto rounded-sm border border-border bg-card"
    >
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-border bg-muted/50 text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
      {empty && (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing here yet.</p>
      )}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </p>
  );
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-sm border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
    >
      {errorMessage(error)}
      {onRetry && (
        <button type="button" className="ml-3 underline" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export const fmtDate = (iso: string | null | undefined, withTime = false) =>
  iso
    ? new Date(iso).toLocaleString(
        "en-IN",
        withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
      )
    : "—";

/** datetime-local <-> ISO helpers (local time in the browser). */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
