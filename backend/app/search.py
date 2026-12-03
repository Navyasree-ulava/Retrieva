"""Dense, sparse and hybrid search over the vector store."""

from typing import Literal

from app import sparse
from app.embeddings import Embedder
from app.rrf import Result, reciprocal_rank_fusion
from app.store import Hit, VectorStore

Mode = Literal["hybrid", "dense", "sparse"]
CANDIDATES = 20  # how many hits each branch contributes to the fusion


def _single_branch(hits: list[Hit], branch: str) -> list[Result]:
    """Wrap one branch's hits as results, keeping its raw score and rank."""
    return [
        Result(
            hit=hit,
            score=hit.score,
            **{f"{branch}_rank": rank, f"{branch}_score": hit.score},
        )
        for rank, hit in enumerate(hits, start=1)
    ]


class Retriever:
    def __init__(self, store: VectorStore, embedder: Embedder) -> None:
        self.store = store
        self.embedder = embedder

    def search(
        self,
        query: str,
        *,
        mode: Mode = "hybrid",
        limit: int = 5,
        document_id: str | None = None,
    ) -> list[Result]:
        query = query.strip()
        if not query:
            raise ValueError("query cannot be empty.")

        candidates = max(CANDIDATES, limit)
        dense_hits: list[Hit] = []
        sparse_hits: list[Hit] = []

        if mode in ("hybrid", "dense"):
            vector = self.embedder.embed_query(query)
            dense_hits = self.store.search_dense(vector, candidates, document_id)

        if mode in ("hybrid", "sparse"):
            indices, values = sparse.encode(query)
            if indices:  # a query with no usable tokens has no keyword matches
                sparse_hits = self.store.search_sparse(
                    indices, values, candidates, document_id
                )

        if mode == "dense":
            return _single_branch(dense_hits, "dense")[:limit]
        if mode == "sparse":
            return _single_branch(sparse_hits, "sparse")[:limit]
        return reciprocal_rank_fusion(dense_hits, sparse_hits, limit=limit)
