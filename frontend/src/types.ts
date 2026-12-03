export type Mode = "hybrid" | "dense" | "sparse";

export interface DocumentInfo {
  document_id: string;
  file_name: string;
  chunk_count: number;
}

export interface Passage {
  chunk_id: string;
  document_id: string;
  file_name: string;
  chunk_index: number;
  page_number: number | null;
  heading: string | null;
  text: string;
  score: number;
  dense_rank: number | null;
  dense_score: number | null;
  dense_rrf: number;
  sparse_rank: number | null;
  sparse_score: number | null;
  sparse_rrf: number;
}

export interface Source extends Passage {
  source_number: number;
}

export interface SearchResponse {
  query: string;
  mode: Mode;
  results: Passage[];
}

export interface AnswerResponse {
  question: string;
  mode: Mode;
  answer: string;
  insufficient_context: boolean;
  cited_sources: number[];
  sources: Source[];
  context_truncated: boolean;
}
