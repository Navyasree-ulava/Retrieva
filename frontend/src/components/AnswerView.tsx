import type { AnswerResponse } from "../types";
import { AlertIcon, SparkleIcon } from "./Icons";
import SourceList from "./SourceList";

function jumpToSource(number: number) {
  document
    .getElementById(`source-${number}`)
    ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
}

function withCitationChips(text: string) {
  return text.split(/(\[Source \d+\])/g).map((part, index) => {
    const match = /^\[Source (\d+)\]$/.exec(part);
    if (!match) return part;
    const number = Number(match[1]);
    return (
      <button
        key={index}
        type="button"
        aria-label={`Source ${number}`}
        title={`Jump to source ${number}`}
        onClick={() => jumpToSource(number)}
        className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-md bg-sky-400/15 px-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30 transition hover:bg-sky-400/30"
      >
        {number}
      </button>
    );
  });
}

export default function AnswerView({ result }: { result: AnswerResponse }) {
  const warn = result.insufficient_context;
  return (
    <div className="animate-fade-up space-y-5">
      <section
        className={`card relative overflow-hidden p-5 ${
          warn ? "ring-1 ring-amber-400/50" : ""
        }`}
      >
        <div
          className={`absolute inset-y-0 left-0 w-1 ${
            warn ? "bg-amber-400" : "bg-gradient-to-b from-sky-400 to-violet-400"
          }`}
        />
        <div className="flex items-center gap-2">
          {warn ? (
            <AlertIcon className="h-4 w-4 text-amber-300" />
          ) : (
            <SparkleIcon className="h-4 w-4 text-sky-300" />
          )}
          <h3 className="font-semibold">Answer</h3>
        </div>
        {warn && (
          <p className="mt-2 text-xs font-medium uppercase tracking-wide text-amber-300">
            Not enough information in your documents
          </p>
        )}
        <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">
          {withCitationChips(result.answer)}
        </p>
      </section>

      {result.sources.length > 0 && (
        <SourceList title="Sources" passages={result.sources} cited={result.cited_sources} />
      )}
      {result.context_truncated && (
        <p className="text-xs text-slate-500">
          Some retrieved passages did not fit in the model context.
        </p>
      )}
    </div>
  );
}
