"""Turn an uploaded file into indexed chunks."""

from dataclasses import dataclass
from pathlib import Path

from app import sparse
from app.embeddings import Embedder
from app.loaders import load_document
from app.store import VectorStore


@dataclass(frozen=True)
class IndexedDocument:
    document_id: str
    file_name: str
    chunk_count: int


def index_file(
    path: Path,
    *,
    store: VectorStore,
    embedder: Embedder,
    file_name: str | None = None,
) -> IndexedDocument:
    """Extract, chunk, embed (dense and sparse) and store a document."""
    document = load_document(path)
    chunks = document.chunks()
    texts = [chunk.text for chunk in chunks]

    # Replace any earlier copy so re-uploading never leaves stale chunks behind.
    store.delete_document(document.document_id)
    store.add_chunks(
        file_name or document.file_name,
        chunks,
        embedder.embed_documents(texts),
        [sparse.encode(text) for text in texts],
    )
    return IndexedDocument(
        document.document_id, file_name or document.file_name, len(chunks)
    )
