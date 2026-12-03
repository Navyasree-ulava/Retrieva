import { excerpt, shortNames } from "../text";
import type { Mode, Passage } from "../types";
import FileBadge from "./FileBadge";
import Highlight from "./Highlight";

export type Comparison = Record<Mode, Passage[]>;

const COLUMNS: { mode: Mode; title: string; blurb: string; tone: string }[] = [
  {
    mode: "dense",
    title: "Dense",
    blurb: "Matches by meaning, even with different words.",
    tone: "text-sky-300",
  },
  {
    mode: "sparse",
    title: "Sparse",
    blurb: "Matches the exact words you typed.",
    tone: "text-violet-300",
  },
  {
    mode: "hybrid",
    title: "Hybrid (RRF)",
    blurb: "Fuses both rankings. This is what answers use by default.",
    tone: "text-emerald-300",
  },
];

const SHORT: Record<Mode, string> = { dense: "D", sparse: "S", hybrid: "H" };

function RankChips({ chunkId, ranks }: { chunkId: string; ranks: Record<Mode, Map<string, number>> }) {
  return (
    <div className="mt-2 flex gap-1.5 text-[11px]">
      {(["dense", "sparse", "hybrid"] as Mode[]).map((mode) => {
        const rank = ranks[mode].get(chunkId);
        return (
          <span
            key={mode}
            title={`${mode} rank`}
            className={`rounded-md px-1.5 py-0.5 font-medium ${
              rank ? "bg-white/10 text-slate-200" : "bg-white/[0.03] text-slate-600"
            }`}
          >
            {SHORT[mode]} {rank ? `#${rank}` : "–"}
          </span>
        );
      })}
    </div>
  );
}

export default function CompareView({ query, lists }: { query: string; lists: Comparison }) {
  const ranks = Object.fromEntries(
    (Object.keys(lists) as Mode[]).map((mode) => [
      mode,
      new Map(lists[mode].map((passage, index) => [passage.chunk_id, index + 1])),
    ]),
  ) as Record<Mode, Map<string, number>>;

  const names = shortNames(Object.values(lists).flat().map((passage) => passage.file_name));

  return (
    <div className="animate-fade-up space-y-4">
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-white/10 px-4 py-2.5 text-sm text-slate-100">
          {query}
        </p>
      </div>
      <p className="text-sm text-slate-400">
        The same question searched three ways. Each passage shows its rank in all three (D =
        dense, S = sparse, H = hybrid). A dash means that method did not return it.
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map(({ mode, title, blurb, tone }) => (
          <section key={mode} className="card p-4">
            <h3 className={`font-semibold ${tone}`}>{title}</h3>
            <p className="mt-0.5 text-xs text-slate-400">{blurb}</p>
            {lists[mode].length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No matching passages.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {lists[mode].map((passage, index) => (
                  <li key={passage.chunk_id} className="rounded-xl border border-white/10 p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold">
                        {index + 1}
                      </span>
                      <FileBadge fileName={passage.file_name} />
                      <div className="min-w-0">
                        <div className="line-clamp-2 font-medium leading-snug text-slate-200" title={passage.file_name}>
                          {names.get(passage.file_name)}
                        </div>
                        {passage.page_number && (
                          <div className="text-slate-500">page {passage.page_number}</div>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 leading-relaxed text-slate-300">
                      <Highlight text={excerpt(passage.text, query, 170)} query={query} />
                    </p>
                    <RankChips chunkId={passage.chunk_id} ranks={ranks} />
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
