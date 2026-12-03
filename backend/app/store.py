"""Qdrant vector store holding a dense and a sparse vector for every chunk."""

from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from uuid import NAMESPACE_URL, uuid5

from qdrant_client import QdrantClient, models
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from app.chunking import Chunk
from app.errors import VectorStoreError

DENSE = "dense"
SPARSE = "sparse"
PAGE_SIZE = 256


@dataclass(frozen=True)
class Hit:
    """One chunk returned by a search, with the score of that search branch."""

    chunk_id: str
    document_id: str
    file_name: str
    chunk_index: int
    text: str
    score: float
    page_number: int | None = None
    heading: str | None = None


@dataclass(frozen=True)
class StoredDocument:
    document_id: str
    file_name: str
    chunk_count: int


@contextmanager
def _qdrant_errors(action: str) -> Iterator[None]:
    try:
        yield
    except (UnexpectedResponse, ResponseHandlingException, OSError) as error:
        raise VectorStoreError(f"Vector database failed to {action}.") from error


def _document_filter(document_id: str | None) -> models.Filter | None:
    if document_id is None:
        return None
    return models.Filter(
        must=[
            models.FieldCondition(
                key="document_id", match=models.MatchValue(value=document_id)
            )
        ]
    )


class VectorStore:
    """Use a Qdrant server when ``url`` is given, otherwise a local data folder."""

    def __init__(
        self,
        *,
        dimensions: int,
        collection: str = "retrieva_chunks",
        path: str = "./data/qdrant",
        url: str | None = None,
        client: QdrantClient | None = None,
    ) -> None:
        self.dimensions = dimensions
        self.collection = collection
        self.client = client or (
            QdrantClient(url=url) if url else QdrantClient(path=path)
        )
        self._ensure_collection()

    def close(self) -> None:
        self.client.close()

    def _ensure_collection(self) -> None:
        with _qdrant_errors("open the collection"):
            if self.client.collection_exists(self.collection):
                params = self.client.get_collection(self.collection).config.params
                dense = params.vectors
                if not isinstance(dense, dict) or dense[DENSE].size != self.dimensions:
                    raise VectorStoreError(
                        f"Collection '{self.collection}' uses a different embedding "
                        "size. Delete it or the data folder and re-upload documents."
                    )
                return
            self.client.create_collection(
                self.collection,
                vectors_config={
                    DENSE: models.VectorParams(
                        size=self.dimensions, distance=models.Distance.COSINE
                    )
                },
                sparse_vectors_config={SPARSE: models.SparseVectorParams()},
            )

    def add_chunks(
        self,
        file_name: str,
        chunks: Sequence[Chunk],
        dense_vectors: Sequence[Sequence[float]],
        sparse_vectors: Sequence[tuple[list[int], list[float]]],
    ) -> int:
        """Insert or update chunks. Re-adding the same chunk overwrites it."""
        if not len(chunks) == len(dense_vectors) == len(sparse_vectors):
            raise ValueError("chunks and vectors must have the same length.")

        points = [
            models.PointStruct(
                id=str(uuid5(NAMESPACE_URL, chunk.chunk_id)),
                vector={
                    DENSE: list(dense),
                    SPARSE: models.SparseVector(indices=indices, values=values),
                },
                payload={
                    "chunk_id": chunk.chunk_id,
                    "document_id": chunk.document_id,
                    "file_name": file_name,
                    "chunk_index": chunk.chunk_index,
                    "page_number": chunk.page_number,
                    "heading": chunk.heading,
                    "text": chunk.text,
                },
            )
            for chunk, dense, (indices, values) in zip(
                chunks, dense_vectors, sparse_vectors, strict=True
            )
        ]
        with _qdrant_errors("store document chunks"):
            self.client.upsert(self.collection, points=points, wait=True)
        return len(points)

    def search_dense(
        self,
        vector: Sequence[float],
        limit: int,
        document_id: str | None = None,
    ) -> list[Hit]:
        if len(vector) != self.dimensions:
            raise VectorStoreError("Query vector size does not match the collection.")
        return self._query(list(vector), DENSE, limit, document_id)

    def search_sparse(
        self,
        indices: list[int],
        values: list[float],
        limit: int,
        document_id: str | None = None,
    ) -> list[Hit]:
        query = models.SparseVector(indices=indices, values=values)
        return self._query(query, SPARSE, limit, document_id)

    def _query(self, query, using: str, limit: int, document_id: str | None):
        with _qdrant_errors("search"):
            response = self.client.query_points(
                self.collection,
                query=query,
                using=using,
                query_filter=_document_filter(document_id),
                limit=limit,
                with_payload=True,
            )
        return [_to_hit(point) for point in response.points]

    def list_documents(self) -> list[StoredDocument]:
        """Return every stored document with its chunk count."""
        counts: dict[str, int] = {}
        names: dict[str, str] = {}
        offset = None
        with _qdrant_errors("list documents"):
            while True:
                points, offset = self.client.scroll(
                    self.collection,
                    limit=PAGE_SIZE,
                    offset=offset,
                    with_payload=["document_id", "file_name"],
                    with_vectors=False,
                )
                for point in points:
                    payload = point.payload or {}
                    document_id = payload["document_id"]
                    counts[document_id] = counts.get(document_id, 0) + 1
                    names[document_id] = payload.get("file_name", "")
                if offset is None:
                    break
        return sorted(
            (StoredDocument(i, names[i], counts[i]) for i in counts),
            key=lambda document: document.file_name.lower(),
        )

    def delete_document(self, document_id: str) -> int:
        """Delete all chunks of a document and return how many were removed."""
        selector = _document_filter(document_id)
        with _qdrant_errors("delete the document"):
            count = self.client.count(
                self.collection, count_filter=selector, exact=True
            ).count
            if count:
                self.client.delete(
                    self.collection,
                    points_selector=models.FilterSelector(filter=selector),
                    wait=True,
                )
        return count


def _to_hit(point: models.ScoredPoint) -> Hit:
    payload = point.payload or {}
    try:
        return Hit(
            chunk_id=payload["chunk_id"],
            document_id=payload["document_id"],
            file_name=payload["file_name"],
            chunk_index=payload["chunk_index"],
            text=payload["text"],
            score=point.score,
            page_number=payload.get("page_number"),
            heading=payload.get("heading"),
        )
    except KeyError as error:
        raise VectorStoreError("Stored chunk is missing required fields.") from error
