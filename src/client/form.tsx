"use client";
import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from "react";

type Values = Record<string, string>;

/** A form that works by keyboard, says what went wrong, and can't be sent twice. */
export function Form({ children, button, action, done, className }: {
  children?: ReactNode;
  button: string;
  /** Gets the fields by name. Throw an Error to show its message. Return text to show it as a success. */
  action: (values: Values, form: HTMLFormElement) => Promise<string | void>;
  /** Runs after success, for example to go to another page. */
  done?: () => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setBusy(true); setError(""); setNote("");
    try {
      setNote((await action(Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === "string")) as Values, form)) ?? "");
      done?.();
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className={className} method="post">
      {children}
      <p role="alert" data-part="error">{error}</p>
      <p role="status" data-part="note">{note}</p>
      <button type="submit" disabled={busy}>{button}</button>
    </form>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  const id = useId();
  return (
    <p data-part="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" required aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </p>
  );
}
