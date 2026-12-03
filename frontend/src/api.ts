import type {
  AnswerResponse,
  DocumentInfo,
  Mode,
  SearchResponse,
} from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail)) message = "Please check your input.";
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const listDocuments = () => request<DocumentInfo[]>("/documents");

export function uploadDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<DocumentInfo>("/documents", { method: "POST", body: form });
}

export const deleteDocument = (id: string) =>
  request<unknown>(`/documents/${id}`, { method: "DELETE" });

export const search = (
  query: string,
  mode: Mode,
  documentId: string | null,
) =>
  request<SearchResponse>(
    "/search",
    post({ query, mode, document_id: documentId }),
  );

export const ask = (
  question: string,
  mode: Mode,
  documentId: string | null,
) =>
  request<AnswerResponse>(
    "/answer",
    post({ question, mode, document_id: documentId }),
  );
