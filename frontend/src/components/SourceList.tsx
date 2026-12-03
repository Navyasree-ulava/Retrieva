import type { Passage, Source } from "../types";
import FileBadge from "./FileBadge";

function fixed(value: number | null, digits = 3) {
  return value === null ? "–" : value.toFixed(digits);
}

function Branch({
  label,
  rank,
  score,
  rrf,
  color,
  share,
}: {
  label: string;
  rank: number | null;
  score: number | null;
  rrf: number;
  color: string;
  share: number;
}) {
  return (
    <tr className="align-middle">
      <td className="py-1 pr-4 font-medium text-slate-300">{label}</td>
      <td className="pr-4">{rank === null ? "–" : `#${rank}`}</td>
      <td className="pr-4">{fixed(score)}</td>
      <td className="pr-4">{fixed(rrf, 4)}</td>
      <td className="w-24">
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className={`h-full rounded-full ${color}`} style={{ width: `${share}%` }} />
        </div>
      </td>
    </tr>
  );
}

function Details({ passage }: { passage: Passage }) {
  const total = passage.dense_rrf + passage.sparse_rrf;
  const share = (part: number) => (total > 0 ? (part / total) * 100 : 0);
  return (
    <details className="group mt-3 text-xs text-slate-400">
      <summary className="cursor-pointer select-none font-medium text-slate-300 hover:text-white">
        Retrieval details
      </summary>
      <table className="mt-2">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="pr-4 font-medium">Branch</th>
            <th className="pr-4 font-medium">Rank</th>
            <th className="pr-4 font-medium">Raw score</th>
            <th className="pr-4 font-medium">RRF part</th>
            <th className="font-medium">Share</th>
          </tr>
        </thead>
        <tbody>
          <Branch
            label="Dense"
            rank={passage.dense_rank}
            score={passage.dense_score}
            rrf={passage.dense_rrf}
            color="bg-sky-400"
            share={share(passage.dense_rrf)}
          />
          <Branch
            label="Sparse"
            rank={passage.sparse_rank}
            score={passage.sparse_score}
            rrf={passage.sparse_rrf}
            color="bg-violet-400"
            share={share(passage.sparse_rrf)}
          />
        </tbody>
      </table>
    </details>
  );
}

interface Props {
  title: string;
  passages: (Passage | Source)[];
  cited?: number[];
}

export default function SourceList({ title, passages, cited = [] }: Props) {
  if (passages.length === 0) {
    return (
      <p className="card p-5 text-sm text-slate-400">No matching passages found.</p>
    );
  }
  const best = Math.max(...passages.map((passage) => passage.score)) || 1;

  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </h3>
      <ol className="space-y-3">
        {passages.map((passage, index) => {
          const number = "source_number" in passage ? passage.source_number : null;
          const isCited = number !== null && cited.includes(number);
          return (
            <li
              key={passage.chunk_id}
              id={number !== null ? `source-${number}` : undefined}
              style={{ animationDelay: `${index * 60}ms` }}
              className={`card animate-fade-up p-4 text-sm ${
                isCited ? "ring-1 ring-sky-400/60" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <FileBadge fileName={passage.file_name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">
                      {number !== null ? `[Source ${number}]` : `#${index + 1}`}
                    </span>
                    <span className="truncate text-slate-300">{passage.file_name}</span>
                    {passage.page_number && (
                      <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-xs text-slate-300">
                        page {passage.page_number}
                      </span>
                    )}
                    {passage.heading && (
                      <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-xs text-slate-300">
                        {passage.heading}
                      </span>
                    )}
                    {isCited && (
                      <span className="rounded-md bg-sky-400/15 px-1.5 py-0.5 text-xs font-medium text-sky-300">
                        Cited
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400"
                        style={{ width: `${Math.max((passage.score / best) * 100, 4)}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500">
                      score {fixed(passage.score, 4)}
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-200">
                {passage.text}
              </p>
              <Details passage={passage} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
