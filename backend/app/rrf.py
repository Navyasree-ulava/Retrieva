"""Weighted Reciprocal Rank Fusion of dense and sparse rankings."""

from collections.abc import Sequence
from dataclasses import dataclass
from math import isfinite

from app.store import Hit

RRF_K = 60
DENSE_WEIGHT = 1.5
SPARSE_WEIGHT = 1.0


@dataclass(frozen=True)
class Result:
    """A ranked chunk plus how each search branch scored it."""

    hit: Hit
    score: float
    dense_rank: int | None = None
    dense_score: float | None = None
    dense_rrf: float = 0.0
    sparse_rank: int | None = None
    sparse_score: float | None = None
    sparse_rrf: float = 0.0


def reciprocal_rank_fusion(
    dense_hits: Sequence[Hit],
    sparse_hits: Sequence[Hit],
    *,
    limit: int,
    k: int = RRF_K,
    dense_weight: float = DENSE_WEIGHT,
    sparse_weight: float = SPARSE_WEIGHT,
) -> list[Result]:
    """Fuse two ranked lists: ``score = sum(weight / (k + rank))`` per chunk.

    Ties are broken by the best rank in either list, then by chunk ID, so the
    order is deterministic.
    """
    if limit <= 0 or k <= 0:
        raise ValueError("limit and k must be greater than zero.")
    for weight in (dense_weight, sparse_weight):
        if not isfinite(weight) or weight <= 0:
            raise ValueError("weights must be finite and greater than zero.")

    fused: dict[str, dict] = {}
    branches = (
        ("dense", dense_hits, dense_weight),
        ("sparse", sparse_hits, sparse_weight),
    )
    for name, hits, weight in branches:
        for rank, hit in enumerate(hits, start=1):
            entry = fused.setdefault(hit.chunk_id, {"hit": hit, "best_rank": rank})
            if f"{name}_rank" in entry:  # ignore a repeated chunk within one list
                continue
            contribution = weight / (k + rank)
            entry[f"{name}_rank"] = rank
            entry[f"{name}_score"] = hit.score
            entry[f"{name}_rrf"] = contribution
            entry["best_rank"] = min(entry["best_rank"], rank)

    def total(entry: dict) -> float:
        return entry.get("dense_rrf", 0.0) + entry.get("sparse_rrf", 0.0)

    ranked = sorted(
        fused.values(),
        key=lambda e: (-total(e), e["best_rank"], e["hit"].chunk_id),
    )
    return [
        Result(
            hit=entry["hit"],
            score=total(entry),
            dense_rank=entry.get("dense_rank"),
            dense_score=entry.get("dense_score"),
            dense_rrf=entry.get("dense_rrf", 0.0),
            sparse_rank=entry.get("sparse_rank"),
            sparse_score=entry.get("sparse_score"),
            sparse_rrf=entry.get("sparse_rrf", 0.0),
        )
        for entry in ranked[:limit]
    ]
