import pytest

from app.chunking import Chunk
from app.errors import VectorStoreError
from app.store import VectorStore

DIM = 4


def make_chunk(document_id: str, index: int, text: str) -> Chunk:
    return Chunk(
        chunk_id=f"{document_id}-{index}".ljust(64, "x"),
        document_id=document_id,
        chunk_index=index,
        text=text,
        page_number=index + 1,
        heading="Intro",
    )


@pytest.fixture
def store():
    store = VectorStore(dimensions=DIM, path=":memory:")
    yield store
    store.close()


def fill(store, document_id="a" * 8, name="a.txt"):
    chunks = [
        make_chunk(document_id, 0, "remote work policy"),
        make_chunk(document_id, 1, "security incident handbook"),
    ]
    dense = [[1, 0, 0, 0], [0, 1, 0, 0]]
    sparse = [([1, 5], [1.0, 1.0]), ([2, 6], [1.0, 1.0])]
    assert store.add_chunks(name, chunks, dense, sparse) == 2
    return chunks


def test_dense_search_ranks_by_cosine_similarity(store):
    fill(store)
    hits = store.search_dense([0, 1, 0, 0], limit=2)
    assert [h.chunk_index for h in hits] == [1, 0]
    assert hits[0].text == "security incident handbook"
    assert hits[0].page_number == 2 and hits[0].heading == "Intro"
    assert hits[0].file_name == "a.txt"


def test_sparse_search_matches_shared_indices(store):
    fill(store)
    hits = store.search_sparse([1], [1.0], limit=5)
    assert [h.chunk_index for h in hits] == [0]


def test_document_filter_limits_both_branches(store):
    fill(store, "a" * 8, "a.txt")
    fill(store, "b" * 8, "b.txt")
    dense = store.search_dense([1, 0, 0, 0], limit=10, document_id="b" * 8)
    sparse = store.search_sparse([1], [1.0], limit=10, document_id="b" * 8)
    assert {h.document_id for h in dense + sparse} == {"b" * 8}


def test_list_and_delete_documents(store):
    fill(store, "a" * 8, "a.txt")
    fill(store, "b" * 8, "b.txt")
    listed = store.list_documents()
    assert [(d.file_name, d.chunk_count) for d in listed] == [
        ("a.txt", 2),
        ("b.txt", 2),
    ]
    assert store.delete_document("a" * 8) == 2
    assert [d.file_name for d in store.list_documents()] == ["b.txt"]
    assert store.delete_document("a" * 8) == 0


def test_adding_same_chunks_twice_does_not_duplicate(store):
    fill(store)
    fill(store)
    assert store.list_documents()[0].chunk_count == 2


def test_wrong_query_size_and_mismatched_inputs_are_rejected(store):
    with pytest.raises(VectorStoreError):
        store.search_dense([1, 0], limit=1)
    with pytest.raises(ValueError):
        store.add_chunks("a.txt", [make_chunk("a" * 8, 0, "x")], [], [])


def test_reopening_with_other_dimensions_fails_clearly(tmp_path):
    first = VectorStore(dimensions=DIM, path=str(tmp_path))
    first.close()
    with pytest.raises(VectorStoreError, match="different embedding size"):
        VectorStore(dimensions=DIM + 1, path=str(tmp_path))
