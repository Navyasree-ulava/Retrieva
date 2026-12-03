import { useCallback, useEffect, useState } from "react";
import * as api from "./api";
import AnswerView from "./components/AnswerView";
import AskPanel from "./components/AskPanel";
import DocumentPanel from "./components/DocumentPanel";
import EmptyState from "./components/EmptyState";
import { AlertIcon, CloseIcon, SearchIcon } from "./components/Icons";
import Skeleton from "./components/Skeleton";
import SourceList from "./components/SourceList";
import type {
  AnswerResponse,
  DocumentInfo,
  Mode,
  SearchResponse,
} from "./types";

export default function App() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<AnswerResponse | null>(null);
  const [passages, setPassages] = useState<SearchResponse | null>(null);

  const refresh = useCallback(async () => {
    setDocuments(await api.listDocuments());
  }, []);

  // Run an action and show its error (if any) in one place.
  const run = useCallback(async (action: () => Promise<void>) => {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => {
    void run(refresh);
  }, [run, refresh]);

  const upload = (file: File) =>
    run(async () => {
      setUploading(true);
      try {
        await api.uploadDocument(file);
        await refresh();
      } finally {
        setUploading(false);
      }
    });

  const remove = (document: DocumentInfo) =>
    run(async () => {
      if (!window.confirm(`Delete ${document.file_name}?`)) return;
      await api.deleteDocument(document.document_id);
      if (selectedId === document.document_id) setSelectedId(null);
      await refresh();
    });

  const ask = (question: string) =>
    run(async () => {
      setWorking(true);
      setPassages(null);
      setAnswer(null);
      try {
        setAnswer(await api.ask(question, selectedId));
      } finally {
        setWorking(false);
      }
    });

  const searchPassages = (query: string, mode: Mode) =>
    run(async () => {
      setWorking(true);
      setAnswer(null);
      setPassages(null);
      try {
        setPassages(await api.search(query, mode, selectedId));
      } finally {
        setWorking(false);
      }
    });

  const showEmptyState = !working && !answer && !passages;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-400 text-slate-950 shadow-lg shadow-sky-500/25">
            <SearchIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Retrieva</h1>
            <p className="text-sm text-slate-400">
              Search your documents by meaning and keywords. Get cited answers.
            </p>
          </div>
        </div>
        <div className="flex gap-2 text-xs font-medium text-slate-300">
          {["Dense", "Sparse", "RRF"].map((label) => (
            <span
              key={label}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1"
            >
              {label}
            </span>
          ))}
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError(null)}
            className="rounded-md p-1 text-rose-200 hover:bg-white/10"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid items-start gap-6 md:grid-cols-[330px_1fr]">
        <div className="md:sticky md:top-6">
          <DocumentPanel
            documents={documents}
            selectedId={selectedId}
            busy={uploading}
            onUpload={upload}
            onDelete={remove}
            onSelect={setSelectedId}
          />
        </div>

        <div className="space-y-5">
          <AskPanel
            busy={working}
            disabled={documents.length === 0}
            onAsk={ask}
            onSearch={searchPassages}
          />
          {working && <Skeleton />}
          {answer && <AnswerView result={answer} />}
          {passages && (
            <div className="animate-fade-up">
              <SourceList
                title={`Passages (${passages.mode})`}
                passages={passages.results}
              />
            </div>
          )}
          {showEmptyState && <EmptyState />}
        </div>
      </div>

      <footer className="mt-12 text-center text-xs text-slate-500">
        Embeddings run locally. Only the question and the retrieved passages are sent
        to the LLM.
      </footer>
    </div>
  );
}
