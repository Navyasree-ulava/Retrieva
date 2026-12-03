"""Request and response models for the HTTP API."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field

DocumentId = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    mode: Literal["hybrid", "dense", "sparse"] = "hybrid"
    limit: int = Field(default=5, ge=1, le=20)
    document_id: DocumentId | None = None


class AnswerRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    mode: Literal["hybrid", "dense", "sparse"] = "hybrid"
    limit: int = Field(default=5, ge=1, le=20)
    document_id: DocumentId | None = None


class DocumentOut(BaseModel):
    document_id: str
    file_name: str
    chunk_count: int


class DeleteOut(BaseModel):
    document_id: str
    deleted_chunks: int


class ResultOut(BaseModel):
    chunk_id: str
    document_id: str
    file_name: str
    chunk_index: int
    page_number: int | None
    heading: str | None
    text: str
    score: float
    dense_rank: int | None
    dense_score: float | None
    dense_rrf: float
    sparse_rank: int | None
    sparse_score: float | None
    sparse_rrf: float


class SearchResponse(BaseModel):
    query: str
    mode: str
    results: list[ResultOut]


class SourceOut(ResultOut):
    source_number: int


class AnswerResponse(BaseModel):
    question: str
    mode: str
    answer: str
    insufficient_context: bool
    cited_sources: list[int]
    sources: list[SourceOut]
    context_truncated: bool
