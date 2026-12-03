import type { AnswerResponse } from "../types";
import { AlertIcon, SparkleIcon } from "./Icons";
import RichText from "./RichText";
import SourceCard from "./SourceCard";

const MODE_LABEL = { hybrid: "Hybrid", dense: "Dense", sparse: "Sparse" };

export default function AnswerView({ result }: { result: AnswerResponse }) {
  const warn = result.insufficient_context;
  const cited = result.sources.filter((s) => result.cited_sources.includes(s.source_number));
  const others = result.sources.filter((s) => !result.cited_sources.includes(s.source_number));

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-white/10 px-4 py-2.5 text-sm text-slate-100">
          {result.question}
        </p>
      </div>

      <section
        className={`card relative overflow-hidden p-5 pl-6 ${warn ? "ring-1 ring-amber-400/50" : ""}`}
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
          <span className="ml-auto rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400">
            {MODE_LABEL[result.mode]} retrieval
          </span>
        </div>
        {warn && (
          <p className="mt-2 text-xs font-medium uppercase tracking-wide text-amber-300">
            Not enough information in your documents
          </p>
        )}
        <div className="mt-3">
          <RichText text={result.answer} />
        </div>
      </section>

      {cited.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
            Sources
            <span className="ml-2 font-normal normal-case tracking-normal text-slate-500">
              {cited.length} cited
            </span>
          </h3>
          <ol className="space-y-3">
            {cited.map((source, index) => (
              <SourceCard
                key={source.chunk_id}
                passage={source}
                query={result.question}
                label={`Source ${source.source_number}`}
                anchorId={`source-${source.source_number}`}
                cited
                index={index}
              />
            ))}
          </ol>
        </section>
      )}

      {others.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer select-none text-sm text-slate-400 hover:text-slate-200">
            {others.length} other retrieved {others.length === 1 ? "passage" : "passages"} not
            cited
          </summary>
          <ol className="mt-3 space-y-3">
            {others.map((source, index) => (
              <SourceCard
                key={source.chunk_id}
                passage={source}
                query={result.question}
                label={`Source ${source.source_number}`}
                anchorId={`source-${source.source_number}`}
                index={index}
              />
            ))}
          </ol>
        </details>
      )}

      {result.context_truncated && (
        <p className="text-xs text-slate-500">
          Some retrieved passages did not fit in the model context.
        </p>
      )}
    </div>
  );
}
