import { useState } from "react";
import type { Mode } from "../types";

interface Props {
  busy: boolean;
  disabled: boolean;
  onAsk: (question: string) => void;
  onSearch: (query: string, mode: Mode) => void;
}

export default function AskPanel({ busy, disabled, onAsk, onSearch }: Props) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("hybrid");
  const empty = !text.trim();

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-lg font-semibold">Ask your documents</h2>
      <textarea
        aria-label="Question"
        value={text}
        maxLength={2000}
        rows={3}
        onChange={(event) => setText(event.target.value)}
        placeholder="For example: How many remote work days are allowed?"
        className="mt-3 w-full rounded-md border border-border bg-background p-3 text-sm"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || disabled || empty}
          onClick={() => onAsk(text.trim())}
          className="rounded-md bg-accent px-4 py-2 font-medium text-slate-900 disabled:opacity-50"
        >
          {busy ? "Working…" : "Ask"}
        </button>
        <span className="text-sm text-slate-400">or show matching passages</span>
        <select
          aria-label="Retrieval mode"
          value={mode}
          onChange={(event) => setMode(event.target.value as Mode)}
          className="rounded-md border border-border bg-background px-2 py-2 text-sm"
        >
          <option value="hybrid">Hybrid (RRF)</option>
          <option value="dense">Dense (semantic)</option>
          <option value="sparse">Sparse (keyword)</option>
        </select>
        <button
          type="button"
          disabled={busy || disabled || empty}
          onClick={() => onSearch(text.trim(), mode)}
          className="rounded-md border border-border px-4 py-2 text-sm disabled:opacity-50"
        >
          Search passages
        </button>
      </div>
      {disabled && (
        <p className="mt-3 text-sm text-slate-400">
          Upload a document to get started.
        </p>
      )}
    </section>
  );
}
