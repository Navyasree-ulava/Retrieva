"""Sparse lexical vectors for keyword search.

Each token is hashed to a stable index and weighted with a saturated term
frequency, ``(k1 + 1) * tf / (k1 + tf)``. Qdrant scores a query against a chunk
with the dot product of the two sparse vectors. There is no IDF or length
normalization, so this is BM25-style rather than full BM25.
"""

import hashlib
import re
from collections import Counter

FEATURE_SPACE = 2**20
K1 = 1.2
TOKEN_PATTERN = re.compile(r"[a-z0-9_][a-z0-9_-]*")

SparseVector = tuple[list[int], list[float]]


def tokenize(text: str) -> list[str]:
    return TOKEN_PATTERN.findall(text.lower())


def _token_index(token: str) -> int:
    digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
    return int.from_bytes(digest, byteorder="big") % FEATURE_SPACE


def encode(text: str) -> SparseVector:
    """Return sorted ``(indices, values)``. Empty if the text has no tokens."""
    weights: dict[int, float] = {}
    for token, frequency in Counter(tokenize(text)).items():
        index = _token_index(token)
        weight = (K1 + 1.0) * frequency / (K1 + frequency)
        weights[index] = weights.get(index, 0.0) + weight

    indices = sorted(weights)
    return indices, [weights[index] for index in indices]
