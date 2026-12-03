import { useState } from "react";
import { displayName, excerpt } from "../text";
import type { Passage } from "../types";
import FileBadge from "./FileBadge";
import Highlight from "./Highlight";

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
    <details className="mt-3 text-xs text-slate-400">
      <summary className="cursor-pointer select-none font-medium text-slate-300 hover:text-white">
        Retrieval details
      </summary>
      <table className="mt-2">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="pr-4 font-medium">Method</th>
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
  passage: Passage;
  query: string;
  label: string;
  cited?: boolean;
  anchorId?: string;
  index?: number;
}

/** One retrieved passage: a short highlighted excerpt that expands on demand. */
export default function SourceCard({
  passage,
  query,
  label,
  cited = false,
  anchorId,
  index = 0,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const short = excerpt(passage.text, query);
  const canExpand = passage.text.replace(/\s+/g, " ").trim().length > short.length;

  return (
    <li
      id={anchorId}
      style={{ animationDelay: `${index * 50}ms` }}
      className={`card animate-fade-up p-4 text-sm ${cited ? "ring-1 ring-sky-400/50" : ""}`}
    >
      <div className="flex items-center gap-3">
        <FileBadge fileName={passage.file_name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-white">{label}</span>
            {cited && (
              <span className="rounded-md bg-sky-400/15 px-1.5 py-0.5 text-xs font-medium text-sky-300">
                Cited
              </span>
            )}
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
          </div>
          <div className="truncate text-xs text-slate-400" title={passage.file_name}>
            {displayName(passage.file_name)}
          </div>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-300">
        <Highlight text={expanded ? passage.text : short} query={query} />
      </p>
      {canExpand && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-2 text-xs font-medium text-sky-300 hover:underline"
        >
          {expanded ? "Show less" : "Show full passage"}
        </button>
      )}
      <Details passage={passage} />
    </li>
  );
}
