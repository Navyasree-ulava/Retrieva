import type { AnswerResponse } from "../types";
import SourceList from "./SourceList";

function withCitationBadges(text: string) {
  return text.split(/(\[Source \d+\])/g).map((part, index) =>
    /^\[Source \d+\]$/.test(part) ? (
      <span
        key={index}
        className="mx-0.5 rounded bg-accent/20 px-1 text-xs font-semibold text-accent"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export default function AnswerView({ result }: { result: AnswerResponse }) {
  return (
    <div className="space-y-4">
      <section
        className={`rounded-lg border p-4 ${
          result.insufficient_context ? "border-amber-500" : "border-border"
        } bg-surface`}
      >
        <h3 className="font-semibold">Answer</h3>
        {result.insufficient_context && (
          <p className="mt-1 text-xs uppercase tracking-wide text-amber-400">
            Not enough information in your documents
          </p>
        )}
        <p className="mt-2 whitespace-pre-wrap">
          {withCitationBadges(result.answer)}
        </p>
      </section>
      {result.sources.length > 0 && (
        <SourceList
          title="Sources"
          passages={result.sources}
          cited={result.cited_sources}
        />
      )}
      {result.context_truncated && (
        <p className="text-xs text-slate-400">
          Some retrieved passages did not fit in the model context.
        </p>
      )}
    </div>
  );
}
