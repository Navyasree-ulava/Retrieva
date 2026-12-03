import { useState } from "react";
import type { Mode } from "../types";
import { SparkleIcon, Spinner } from "./Icons";

interface Props {
  busy: boolean;
  disabled: boolean;
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  onAsk: (question: string) => void;
  onCompare: (question: string) => void;
}

const MODES: { value: Mode; label: string; hint: string }[] = [
  {
    value: "hybrid",
    label: "Hybrid",
    hint: "Merges meaning-based and keyword rankings with RRF. Best overall.",
  },
  {
    value: "dense",
    label: "Dense",
    hint: "Finds passages with a similar meaning, even without shared words.",
  },
  {
    value: "sparse",
    label: "Sparse",
    hint: "Finds passages that contain your exact words.",
  },
];

const MAX_LENGTH = 2000;

export default function AskPanel({ busy, disabled, mode, onModeChange, onAsk, onCompare }: Props) {
  const [text, setText] = useState("");
  const blocked = busy || disabled || !text.trim();
  const current = MODES.find((option) => option.value === mode)!;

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
          placeholder="For example: What information must be included in a policy exception request?"
          className="w-full resize-none rounded-xl border border-white/10 bg-black/30 p-4 pb-7 text-[15px] leading-relaxed placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
        />
        <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-slate-500">
          Ctrl+Enter to ask
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={blocked}
            onClick={() => onAsk(text.trim())}
            className="btn-primary"
          >
            {busy ? <Spinner className="h-4 w-4" /> : <SparkleIcon className="h-4 w-4" />}
            {busy ? "Working…" : "Ask"}
          </button>
          <button
            type="button"
            disabled={blocked}
            onClick={() => onCompare(text.trim())}
            className="btn-ghost"
            title="Run the same question through dense, sparse and hybrid search, without the LLM"
          >
            Compare methods
          </button>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end gap-2">
            <span className="text-xs text-slate-400">Retrieval</span>
            <div
              role="radiogroup"
              aria-label="Retrieval method"
              className="flex rounded-xl border border-white/10 bg-black/20 p-1"
            >
              {MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === option.value}
                  title={option.hint}
                  onClick={() => onModeChange(option.value)}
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
          </div>
          <p className="mt-1.5 max-w-xs text-xs text-slate-500">{current.hint}</p>
        </div>
      </div>

      {disabled && (
        <p className="mt-4 text-sm text-slate-400">Upload a document to get started.</p>
      )}
    </section>
  );
}
