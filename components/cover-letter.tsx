"use client";

import { Copy, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { limits, type Language, type Letter } from "../lib/applications";
import { maxDraftWords, wordCount } from "../lib/cover-letter";
import { Field } from "./dialog";

export function CoverLetter({ letter, cv, onEditCv, onChange }: {
  letter: Letter;
  cv: string;
  onEditCv: () => void;
  onChange: (changes: Partial<Letter>) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const active = useRef<AbortController | null>(null);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const wordTotal = wordCount(letter.draft, letter.draftLanguage ?? letter.language);

  useEffect(() => () => active.current?.abort(), []);

  function edit(changes: Partial<Letter>) {
    try { onChange(changes); } catch { /* The editor displays the storage error. */ }
    setCopied(false);
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cv.trim() || active.current) return;
    if (letter.draft && !window.confirm("Replace the saved draft with a new one?")) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const { why, experience, contribution, posting, language } = letter;
      const response = await fetch("/api/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ why, experience, contribution, posting, language, cv }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || typeof result.draft !== "string") {
        throw new Error(result.error || "Could not generate a draft. Try again.");
      }
      onChange({ draft: result.draft, draftLanguage: language });
      requestAnimationFrame(() => draftField.current?.focus());
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof SyntaxError ? "Could not generate a draft. Try again." : (cause as Error).message);
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter.draft);
      setCopied(true);
    } catch {
      draftField.current?.select();
    }
  }

  return (
    <div className="form-stack">
      <div className="letter-cv">
        <span>{cv.trim() ? "Master CV is saved" : "Save your master CV to generate a draft"}</span>
        <button type="button" className="button button-quiet" onClick={onEditCv} disabled={busy}>{cv.trim() ? "Edit master CV" : "Add master CV"}</button>
      </div>
      <form className="form-stack" onSubmit={generate}>
        <Field label="Why this company">
          <textarea rows={2} value={letter.why} onChange={(event) => edit({ why: event.target.value })} maxLength={limits.note} required disabled={busy} />
        </Field>
        <Field label="A relevant experience">
          <textarea rows={2} value={letter.experience} onChange={(event) => edit({ experience: event.target.value })} maxLength={limits.note} required disabled={busy} />
        </Field>
        <Field label="What I would bring">
          <textarea rows={2} value={letter.contribution} onChange={(event) => edit({ contribution: event.target.value })} maxLength={limits.note} required disabled={busy} />
        </Field>
        <Field label="Job posting text">
          <textarea rows={4} value={letter.posting} onChange={(event) => edit({ posting: event.target.value })} placeholder="Paste the relevant parts of the posting" maxLength={limits.posting} required disabled={busy} />
        </Field>
        <div className="form-footer">
          <Field label="Draft language">
            <select value={letter.language} onChange={(event) => edit({ language: event.target.value as Language })} disabled={busy}>
              <option value="en">English</option>
              <option value="ja">Japanese</option>
            </select>
          </Field>
          <button type="submit" className="button button-primary" disabled={busy || !cv.trim()}>
            <Sparkles size={17} /> {busy ? "Generating…" : letter.draft ? "Generate again" : "Generate draft"}
          </button>
        </div>
        <small className="muted">Generation sends these three notes, the posting text, and your CV to Claude.</small>
      </form>
      {busy && <p className="muted letter-generation" role="status">Writing and checking your draft…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {(letter.draftLanguage || letter.draft) && (
        <div className="letter-output">
          <div className="letter-draft-header">
            <h3>Cover letter draft</h3>
            <button type="button" className="button button-outline" onClick={copy} disabled={!letter.draft}><Copy size={16} /> {copied ? "Copied" : "Copy draft"}</button>
          </div>
          <textarea
            aria-label="Cover letter draft"
            lang={letter.draftLanguage ?? letter.language}
            rows={9}
            value={letter.draft}
            onChange={(event) => edit({ draft: event.target.value })}
            ref={draftField}
            disabled={busy}
          />
          {wordTotal !== null && (
            <p className={wordTotal > maxDraftWords ? "error" : "muted"}>
              {wordTotal} {wordTotal === 1 ? "word" : "words"}{wordTotal > maxDraftWords && " · Shorten to under 300 words"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
