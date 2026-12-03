import { useCallback, useEffect, useState } from "react";
import * as api from "./api";
import AnswerView from "./components/AnswerView";
import AskPanel from "./components/AskPanel";
import DocumentPanel from "./components/DocumentPanel";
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

  // Run an action, show its error (if any) in one place.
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
      try {
        setPassages(await api.search(query, mode, selectedId));
      } finally {
        setWorking(false);
      }
    });

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Retrieva</h1>
        <p className="text-sm text-slate-400">
          Hybrid search (dense + keyword, fused with RRF) with cited answers.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-red-500 bg-red-950 p-3 text-sm"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[320px_1fr]">
        <DocumentPanel
          documents={documents}
          selectedId={selectedId}
          busy={uploading}
          onUpload={upload}
          onDelete={remove}
          onSelect={setSelectedId}
        />
        <div className="space-y-4">
          <AskPanel
            busy={working}
            disabled={documents.length === 0}
            onAsk={ask}
            onSearch={searchPassages}
          />
          {answer && <AnswerView result={answer} />}
          {passages && (
            <SourceList
              title={`Passages (${passages.mode})`}
              passages={passages.results}
            />
          )}
        </div>
      </div>
    </div>
  );
}
