import pytest

from app import sparse
from app.indexing import index_file
from app.rrf import reciprocal_rank_fusion
from app.search import Retriever
from app.store import Hit


def hit(chunk_id: str, score: float = 1.0) -> Hit:
    return Hit(chunk_id, "d" * 64, "f.txt", 0, f"text {chunk_id}", score)


# ---- sparse encoder -------------------------------------------------------


def test_sparse_encoding_is_sorted_deterministic_and_saturating():
    indices, values = sparse.encode("Remote remote REMOTE work")
    assert indices == sorted(indices) and len(indices) == 2
    assert sparse.encode("Remote remote REMOTE work") == (indices, values)

    k1 = sparse.K1
    expected = {
        "remote": (k1 + 1) * 3 / (k1 + 3),
        "work": (k1 + 1) * 1 / (k1 + 1),
    }
    by_index = dict(zip(indices, values, strict=True))
    for token, value in expected.items():
        assert by_index[sparse._token_index(token)] == pytest.approx(value)


def test_sparse_encoding_of_text_without_tokens_is_empty():
    assert sparse.encode("!!! ???") == ([], [])


# ---- reciprocal rank fusion -----------------------------------------------


def test_rrf_scores_follow_weighted_formula():
    results = reciprocal_rank_fusion(
        [hit("a"), hit("b")],
        [hit("b"), hit("c")],
        limit=10,
        k=60,
        dense_weight=1.5,
        sparse_weight=1.0,
    )
    by_id = {r.hit.chunk_id: r for r in results}
    assert by_id["a"].score == pytest.approx(1.5 / 61)
    assert by_id["b"].score == pytest.approx(1.5 / 62 + 1.0 / 61)
    assert by_id["c"].score == pytest.approx(1.0 / 62)
    assert [r.hit.chunk_id for r in results] == ["b", "a", "c"]
    assert (by_id["b"].dense_rank, by_id["b"].sparse_rank) == (2, 1)
    assert by_id["a"].sparse_rank is None and by_id["c"].dense_rank is None


def test_rrf_breaks_ties_by_best_rank_then_chunk_id_and_applies_limit():
    # Equal weights: x and y both score 1/61 + 1/62; rank tie -> chunk id order.
    results = reciprocal_rank_fusion(
        [hit("y"), hit("x")],
        [hit("x"), hit("y")],
        limit=1,
        dense_weight=1.0,
        sparse_weight=1.0,
    )
    assert [r.hit.chunk_id for r in results] == ["x"]


def test_rrf_ignores_repeated_chunks_within_a_list():
    results = reciprocal_rank_fusion([hit("a"), hit("a")], [], limit=5, k=60)
    assert results[0].score == pytest.approx(1.5 / 61)


@pytest.mark.parametrize(
    "kwargs",
    [{"limit": 0}, {"limit": 1, "k": 0}, {"limit": 1, "dense_weight": 0}],
)
def test_rrf_rejects_invalid_parameters(kwargs):
    with pytest.raises(ValueError):
        reciprocal_rank_fusion([hit("a")], [hit("a")], **kwargs)


# ---- end to end through store, sparse and dense search --------------------


@pytest.fixture
def corpus(tmp_path, store, embedder):
    files = {
        "remote.txt": "Employees may work remotely two days each week with approval.",
        "security.txt": "Report a security incident to the response team in an hour.",
        "release.txt": "Releases ship on Tuesday after the change review is approved.",
    }
    ids = {}
    for name, text in files.items():
        path = tmp_path / name
        path.write_text(text, encoding="utf-8")
        ids[name] = index_file(path, store=store, embedder=embedder).document_id
    return Retriever(store, embedder), ids


def test_each_search_mode_finds_the_relevant_document(corpus):
    retriever, ids = corpus
    for mode in ("hybrid", "dense", "sparse"):
        results = retriever.search("remote work days", mode=mode, limit=3)
        assert results[0].hit.document_id == ids["remote.txt"], mode


def test_hybrid_results_carry_both_branch_diagnostics(corpus):
    retriever, ids = corpus
    top = retriever.search("remote work days", mode="hybrid", limit=3)[0]
    assert top.dense_rank == 1 and top.sparse_rank == 1
    assert top.score == pytest.approx(top.dense_rrf + top.sparse_rrf)


def test_single_branch_modes_only_fill_their_own_diagnostics(corpus):
    retriever, _ = corpus
    dense = retriever.search("remote work", mode="dense")[0]
    keyword = retriever.search("remote work", mode="sparse")[0]
    assert dense.dense_rank == 1 and dense.sparse_rank is None
    assert keyword.sparse_rank == 1 and keyword.dense_rank is None


def test_keyword_search_matches_exact_terms_only(corpus):
    retriever, ids = corpus
    results = retriever.search("Tuesday", mode="sparse")
    assert [r.hit.document_id for r in results] == [ids["release.txt"]]
    assert retriever.search("zzzunknownzzz", mode="sparse") == []


def test_document_filter_restricts_results(corpus):
    retriever, ids = corpus
    results = retriever.search(
        "incident work releases", limit=10, document_id=ids["security.txt"]
    )
    assert {r.hit.document_id for r in results} == {ids["security.txt"]}


def test_blank_query_is_rejected(corpus):
    retriever, _ = corpus
    with pytest.raises(ValueError):
        retriever.search("   ")


def test_reindexing_the_same_file_does_not_duplicate_chunks(tmp_path, store, embedder):
    path = tmp_path / "a.txt"
    path.write_text("same content every time", encoding="utf-8")
    first = index_file(path, store=store, embedder=embedder)
    second = index_file(path, store=store, embedder=embedder)
    assert first == second
    assert [d.chunk_count for d in store.list_documents()] == [first.chunk_count]
