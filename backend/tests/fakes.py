import hashlib
import math

from app import sparse
from app.embeddings import DIMENSIONS


class FakeEmbedder:
    """Bag-of-words vectors: texts that share words are close in cosine distance."""

    dimensions = DIMENSIONS

    def embed_documents(self, texts):
        return [self._vector(text) for text in texts]

    def embed_query(self, text):
        return self._vector(text)

    def _vector(self, text):
        vector = [0.0] * DIMENSIONS
        for token in sparse.tokenize(text):
            bucket = int(hashlib.md5(token.encode()).hexdigest(), 16) % DIMENSIONS
            vector[bucket] += 1.0
        norm = math.sqrt(sum(v * v for v in vector)) or 1.0
        return [v / norm for v in vector]


class FakeLLM:
    """Records prompts and replies with a canned answer."""

    def __init__(self, reply="Employees may work remotely two days a week [Source 1]."):
        self.reply = reply
        self.calls = []

    def __call__(self, system_prompt, user_prompt):
        self.calls.append((system_prompt, user_prompt))
        return self.reply
