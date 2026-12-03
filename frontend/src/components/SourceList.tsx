import type { Passage, Source } from "../types";

function fixed(value: number | null, digits = 3) {
  return value === null ? "–" : value.toFixed(digits);
}

function Details({ passage }: { passage: Passage }) {
  return (
    <details className="mt-2 text-xs text-slate-400">
      <summary className="cursor-pointer">Retrieval details</summary>
      <table className="mt-2">
        <thead>
          <tr className="text-left">
            <th className="pr-4 font-medium">Branch</th>
            <th className="pr-4 font-medium">Rank</th>
            <th className="pr-4 font-medium">Raw score</th>
            <th className="font-medium">RRF part</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="pr-4">Dense</td>
            <td className="pr-4">{passage.dense_rank ?? "–"}</td>
            <td className="pr-4">{fixed(passage.dense_score)}</td>
            <td>{fixed(passage.dense_rrf, 4)}</td>
          </tr>
          <tr>
            <td className="pr-4">Sparse</td>
            <td className="pr-4">{passage.sparse_rank ?? "–"}</td>
            <td className="pr-4">{fixed(passage.sparse_score)}</td>
            <td>{fixed(passage.sparse_rrf, 4)}</td>
          </tr>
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
    return <p className="text-sm text-slate-400">No matching passages found.</p>;
  }
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ol className="space-y-3">
        {passages.map((passage, index) => {
          const number = "source_number" in passage ? passage.source_number : null;
          const isCited = number !== null && cited.includes(number);
          return (
            <li
              key={passage.chunk_id}
              className={`rounded-md border p-3 text-sm ${
                isCited ? "border-accent" : "border-border"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-200">
                  {number !== null ? `[Source ${number}]` : `#${index + 1}`}
                </span>
                <span>{passage.file_name}</span>
                {passage.page_number && <span>page {passage.page_number}</span>}
                {passage.heading && <span>{passage.heading}</span>}
                <span className="ml-auto">score {fixed(passage.score, 4)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{passage.text}</p>
              <Details passage={passage} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
