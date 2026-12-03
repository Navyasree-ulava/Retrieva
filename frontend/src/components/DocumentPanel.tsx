import { useRef, useState } from "react";
import type { DocumentInfo } from "../types";
import { displayName } from "../text";
import FileBadge from "./FileBadge";
import { Spinner, TrashIcon, UploadIcon } from "./Icons";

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
  const [dragging, setDragging] = useState(false);

  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Library</h2>
        {documents.length > 0 && (
          <span className="text-xs text-slate-400">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </span>
        )}
      </div>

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
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file && !busy) onUpload(file);
        }}
        className={`mt-4 flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragging
            ? "border-sky-400 bg-sky-400/10"
            : "border-white/15 hover:border-sky-400/60 hover:bg-white/[0.03]"
        } disabled:cursor-wait disabled:opacity-70`}
      >
        {busy ? (
          <>
            <Spinner className="h-6 w-6 text-sky-300" />
            <span className="text-sm font-medium">Indexing…</span>
            <span className="text-xs text-slate-400">
              Extracting, chunking and embedding
            </span>
          </>
        ) : (
          <>
            <UploadIcon className="h-6 w-6 text-sky-300" />
            <span className="text-sm font-medium">Drop a file or click to upload</span>
            <span className="text-xs text-slate-400">.txt · .md · .pdf · .docx</span>
          </>
        )}
      </button>

      {documents.length === 0 ? (
        <p className="mt-5 text-center text-sm text-slate-400">No documents yet.</p>
      ) : (
        <ul className="mt-5 space-y-2">
          {documents.map((document) => {
            const selected = selectedId === document.document_id;
            return (
              <li
                key={document.document_id}
                className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                  selected
                    ? "border-sky-400/70 bg-sky-400/10"
                    : "border-white/10 hover:border-white/20 hover:bg-white/[0.03]"
                }`}
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name="scope"
                    className="sr-only"
                    aria-label={`Search only ${document.file_name}`}
                    checked={selected}
                    onChange={() => onSelect(document.document_id)}
                  />
                  <FileBadge fileName={document.file_name} />
                  <span className="min-w-0">
                    <span
                      className="line-clamp-2 break-words text-sm font-medium leading-snug"
                      title={document.file_name}
                    >
                      {displayName(document.file_name)}
                    </span>
                    <span className="block text-xs text-slate-400">
                      {document.chunk_count}{" "}
                      {document.chunk_count === 1 ? "chunk" : "chunks"}
                      {selected && " · searching only this"}
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`Delete ${document.file_name}`}
                  onClick={() => onDelete(document)}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {documents.length > 0 && (
        <p className="mt-4 text-xs text-slate-400">
          {selectedId ? (
            <>
              Scoped to one document.{" "}
              <button
                type="button"
                onClick={() => onSelect(null)}
                className="font-medium text-sky-300 hover:underline"
              >
                Search all documents
              </button>
            </>
          ) : (
            "Searching all documents. Click one to narrow the search."
          )}
        </p>
      )}
    </section>
  );
}
