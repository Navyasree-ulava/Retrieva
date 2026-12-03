import { useState } from "react";
import type { Mode } from "../types";
import { SearchIcon, SparkleIcon, Spinner } from "./Icons";

interface Props {
  busy: boolean;
  disabled: boolean;
  onAsk: (question: string) => void;
  onSearch: (query: string, mode: Mode) => void;
}

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "hybrid", label: "Hybrid", hint: "Dense + keyword, fused with RRF" },
  { value: "dense", label: "Dense", hint: "Semantic similarity" },
  { value: "sparse", label: "Sparse", hint: "Keyword matching" },
];

const MAX_LENGTH = 2000;

export default function AskPanel({ busy, disabled, onAsk, onSearch }: Props) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("hybrid");
  const empty = !text.trim();
  const blocked = busy || disabled || empty;

  return (
    <section className="card p-5">
      <h2 className="text-lg font-semibold">Ask your documents</h2>

      <div className="relative mt-3">
        <textarea
          aria-label="Question"
          value={text}
          maxLength={MAX_LENGTH}
          rows={3}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !blocked) {
              onAsk(text.trim());
            }
          }}
          placeholder="For example: How many remote work days are allowed?"
          className="w-full resize-none rounded-xl border border-white/10 bg-black/30 p-4 pb-7 text-[15px] leading-relaxed placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
        />
        <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-slate-500">
          {text.length}/{MAX_LENGTH} · Ctrl+Enter to ask
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          disabled={blocked}
          onClick={() => onAsk(text.trim())}
          className="btn-primary"
        >
          {busy ? <Spinner className="h-4 w-4" /> : <SparkleIcon className="h-4 w-4" />}
          {busy ? "Working…" : "Ask"}
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="radiogroup"
            aria-label="Retrieval mode"
            className="flex rounded-xl border border-white/10 bg-black/20 p-1"
          >
            {MODES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                title={option.hint}
                onClick={() => setMode(option.value)}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  mode === option.value
                    ? "bg-white/10 font-medium text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={blocked}
            onClick={() => onSearch(text.trim(), mode)}
            className="btn-ghost"
          >
            <SearchIcon className="h-4 w-4" />
            Search passages
          </button>
        </div>
      </div>

      {disabled && (
        <p className="mt-4 text-sm text-slate-400">Upload a document to get started.</p>
      )}
    </section>
  );
}
