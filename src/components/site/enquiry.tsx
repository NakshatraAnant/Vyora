/** Shared parts of every enquiry form: fields, contact details, attachments, sending, success. */
import { Link } from "@tanstack/react-router";
import { Check, Loader2, Paperclip, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { submitEnquiry } from "@/functions/public";
import {
  CONTACT_PREFERENCES,
  type EnquiryKind,
  type EnquirySubmission,
  type Errors,
} from "@/lib/enquiry";

export const inputCls =
  "w-full border-0 border-b border-input bg-transparent px-0 py-3 text-lg outline-hidden transition-colors focus:border-bronze focus-visible:shadow-[0_1px_0_0_var(--bronze)] aria-invalid:border-destructive";
export const primaryBtn =
  "inline-flex items-center justify-center gap-3 bg-primary px-8 py-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-bronze disabled:opacity-60";
export const quietBtn =
  "inline-flex items-center gap-2 py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-2 text-sm text-destructive">
      {children}
    </p>
  );
}

export function Field({
  label,
  error,
  optional,
  hint,
  children,
}: {
  label: string;
  error?: string | undefined;
  optional?: boolean;
  hint?: string;
  children: (p: {
    id: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const described = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children({
        id,
        className: inputCls,
        "aria-invalid": !!error,
        ...(described ? { "aria-describedby": described } : {}),
      })}
      {hint && !error && (
        <p id={`${id}-h`} className="mt-2 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-e`}>{error}</ErrorText>}
    </div>
  );
}

type ChoiceProps = {
  label: string;
  options: readonly string[];
  error?: string | undefined;
  hint?: string;
  hideLabel?: boolean;
};
const chip = (on: boolean) =>
  `cursor-pointer border px-4 py-2.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bronze ${on ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-foreground"}`;

export function Choice({
  label,
  options,
  error,
  hint,
  hideLabel,
  value,
  onChange,
}: ChoiceProps & { value: string; onChange: (v: string) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLabel ? "sr-only" : "text-sm font-medium"}>{label}</legend>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className={chip(value === o)}>
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === o}
              onChange={() => onChange(o)}
            />
            {o}
          </label>
        ))}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  );
}

export function MultiChoice({
  label,
  options,
  error,
  hint,
  hideLabel,
  value,
  onChange,
}: ChoiceProps & { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className={hideLabel ? "sr-only" : "text-sm font-medium"}>{label}</legend>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <label key={o} className={chip(on)}>
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
              />
              {o}
            </label>
          );
        })}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  );
}

export type Contact = {
  name: string;
  email: string;
  phone: string;
  city: string;
  contactPreference: "" | (typeof CONTACT_PREFERENCES)[number];
};
export const emptyContact: Contact = {
  name: "",
  email: "",
  phone: "",
  city: "",
  contactPreference: "",
};

export function ContactFields({
  value,
  onChange,
  errors,
  city = true,
}: {
  value: Contact;
  onChange: (c: Contact) => void;
  errors: Errors;
  city?: boolean;
}) {
  const set = (k: keyof Contact) => (e: { target: { value: string } }) =>
    onChange({ ...value, [k]: e.target.value });
  return (
    <div className="space-y-8">
      <Field label="Full name" error={errors.name}>
        {(p) => (
          <input
            {...p}
            value={value.name}
            onChange={set("name")}
            autoComplete="name"
            maxLength={120}
          />
        )}
      </Field>
      <Field label="Email" error={errors.email}>
        {(p) => (
          <input
            {...p}
            type="email"
            value={value.email}
            onChange={set("email")}
            autoComplete="email"
            maxLength={200}
          />
        )}
      </Field>
      <div className={`grid gap-8 ${city ? "sm:grid-cols-2" : ""}`}>
        <Field label="Phone" error={errors.phone}>
          {(p) => (
            <input
              {...p}
              type="tel"
              value={value.phone}
              onChange={set("phone")}
              autoComplete="tel"
              maxLength={30}
            />
          )}
        </Field>
        {city && (
          <Field label="City" error={errors.city}>
            {(p) => (
              <input
                {...p}
                value={value.city}
                onChange={set("city")}
                autoComplete="address-level2"
                maxLength={80}
              />
            )}
          </Field>
        )}
      </div>
      <Choice
        label="How should we reply?"
        options={CONTACT_PREFERENCES}
        value={value.contactPreference}
        onChange={(v) =>
          onChange({ ...value, contactPreference: v as Contact["contactPreference"] })
        }
      />
    </div>
  );
}

export function Consent({
  text,
  checked,
  onChange,
  error,
}: {
  text: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string | undefined;
}) {
  return (
    <div>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--bronze)]"
          aria-invalid={!!error}
        />
        <span>
          {text}{" "}
          <Link
            to="/privacy"
            target="_blank"
            className="underline underline-offset-4 hover:text-foreground"
          >
            Read the policy
          </Link>
        </span>
      </label>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

const MAX_FILES = 6;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function FilesField({ files, onChange }: { files: File[]; onChange: (f: File[]) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();
  const add = (list: FileList | null) => {
    if (!list) return;
    const picked = [...list];
    const ok = picked.filter((f) => TYPES.includes(f.type) && f.size <= MAX_BYTES);
    const next = [...files, ...ok].slice(0, MAX_FILES);
    setProblem(
      ok.length < picked.length
        ? "Only JPEG, PNG, WebP or PDF files up to 10 MB can be added."
        : files.length + ok.length > MAX_FILES
          ? `You can add up to ${MAX_FILES} files.`
          : null,
    );
    onChange(next);
  };
  return (
    <div>
      <p className="text-sm font-medium">
        Plans, photographs or references{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </p>
      {files.length > 0 && (
        <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-4 py-2">
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="p-2 hover:text-bronze"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length < MAX_FILES && (
        <label
          htmlFor={id}
          className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-input px-4 py-2.5 text-sm hover:border-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bronze"
        >
          <Paperclip className="h-4 w-4" /> Add files
          <input
            id={id}
            type="file"
            multiple
            accept={TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <p className="mt-2 text-sm text-muted-foreground">
        Up to {MAX_FILES} files, 10 MB each: JPEG, PNG, WebP or PDF.
      </p>
      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  );
}

type Payload = Omit<
  EnquirySubmission,
  "consent" | "website" | "elapsedMs" | "submissionId" | "kind" | "sourcePath"
>;
export type Sent = { reference: string; failedFiles: File[]; uploadToken: string | null };

const newId = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID needs https; the local network preview does not have it.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

async function upload(token: string, files: File[]) {
  const failed: File[] = [];
  for (const file of files) {
    const body = new FormData();
    body.set("token", token);
    body.set("file", file);
    try {
      const r = await fetch("/api/enquiry/files", { method: "POST", body });
      if (!r.ok) failed.push(file);
    } catch {
      failed.push(file);
    }
  }
  return failed;
}

/** Sends an enquiry once (safe to press twice or retry) and then its attachments. */
export function useEnquiry(kind: EnquiryKind, sourcePath: string) {
  const startedAt = useRef(0);
  const submissionId = useRef("");
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  useEffect(() => {
    startedAt.current = Date.now();
    submissionId.current = newId();
  }, []);

  const send = async (payload: Payload, consent: boolean, files: File[] = []) => {
    if (status === "sending") return null;
    setStatus("sending");
    setMessage(null);
    try {
      const res = await submitEnquiry({
        data: {
          ...payload,
          kind,
          sourcePath,
          // The server is the one that validates this; a false value comes back as a field error.
          consent: consent as true,
          website: honeypot,
          elapsedMs: Date.now() - startedAt.current,
          submissionId: submissionId.current,
        },
      });
      if (!res.ok) {
        setStatus("idle");
        setMessage(res.message);
        setErrors(res.fieldErrors ?? {});
        return res.fieldErrors ?? {};
      }
      const token = res.uploadToken ?? null;
      const failedFiles = files.length ? (token ? await upload(token, files) : files) : [];
      setSent({ reference: res.reference, failedFiles, uploadToken: token });
      setErrors({});
      setStatus("done");
      window.scrollTo({ top: 0 });
    } catch {
      setStatus("idle");
      setMessage("We couldn't reach our server. Your answers are still here; please try again.");
    }
    return null;
  };
  const retryFiles = async () => {
    if (!sent?.uploadToken) return;
    const failedFiles = await upload(sent.uploadToken, sent.failedFiles);
    setSent({ ...sent, failedFiles });
  };

  /** Hidden from people and assistive technology; automated forms tend to fill it. */
  const trap = (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </label>
    </div>
  );
  return { send, status, errors, setErrors, message, sent, retryFiles, trap };
}

export function FormMessage({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="border-l-2 border-destructive pl-4 text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

export function SubmitButton({ sending, children }: { sending: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={sending} className={primaryBtn}>
      {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {sending ? "Sending…" : children}
    </button>
  );
}

export function SentPanel({
  sent,
  title,
  text,
  onRetry,
  children,
}: {
  sent: Sent;
  title: string;
  text: string;
  onRetry: () => Promise<void>;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div role="status">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bronze text-ivory">
        <Check className="h-5 w-5" aria-hidden />
      </span>
      <h2 ref={ref} tabIndex={-1} className="mt-8 text-5xl outline-hidden">
        {title}
      </h2>
      <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">{text}</p>
      <p className="mt-6 text-sm">
        Your reference is <strong className="font-medium">{sent.reference}</strong>. Mention it if
        you write or call.
      </p>
      {sent.failedFiles.length > 0 && (
        <div className="mt-6 border-l-2 border-destructive pl-4 text-sm">
          <p>
            Your enquiry was received, but{" "}
            {sent.failedFiles.length === 1 ? "this file" : "these files"} could not be attached:{" "}
            {sent.failedFiles.map((f) => f.name).join(", ")}.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onRetry();
              setBusy(false);
            }}
            className="mt-2 underline underline-offset-4"
          >
            {busy ? "Trying again…" : "Try again"}
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
