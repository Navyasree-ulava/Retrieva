import { useRef } from "react";
import type { DocumentInfo } from "../types";

interface Props {
  documents: DocumentInfo[];
  selectedId: string | null;
  busy: boolean;
  onUpload: (file: File) => void;
  onDelete: (document: DocumentInfo) => void;
  onSelect: (id: string | null) => void;
}

export default function DocumentPanel({
  documents,
  selectedId,
  busy,
  onUpload,
  onDelete,
  onSelect,
}: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="text-lg font-semibold">Documents</h2>
      <p className="mt-1 text-sm text-slate-400">
        Upload .txt, .md, .pdf or .docx files.
      </p>

      <input
        ref={input}
        type="file"
        accept=".txt,.md,.pdf,.docx"
        aria-label="Upload document"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onUpload(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="mt-3 w-full rounded-md bg-accent px-3 py-2 font-medium text-slate-900 disabled:opacity-50"
      >
        {busy ? "Indexing…" : "Upload a document"}
      </button>

      {documents.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">No documents yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {documents.map((document) => (
            <li
              key={document.document_id}
              className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm ${
                selectedId === document.document_id
                  ? "border-accent"
                  : "border-border"
              }`}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="scope"
                  aria-label={`Search only ${document.file_name}`}
                  checked={selectedId === document.document_id}
                  onChange={() => onSelect(document.document_id)}
                />
                <span className="truncate" title={document.file_name}>
                  {document.file_name}
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  {document.chunk_count} chunks
                </span>
              </label>
              <button
                type="button"
                aria-label={`Delete ${document.file_name}`}
                onClick={() => onDelete(document)}
                className="text-slate-400 hover:text-red-400"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {selectedId && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="mt-3 text-sm text-accent"
        >
          Search all documents
        </button>
      )}
    </section>
  );
}
