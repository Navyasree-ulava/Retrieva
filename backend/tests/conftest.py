import pytest

from app.embeddings import DIMENSIONS
from app.main import Services
from app.store import VectorStore
from tests.fakes import FakeEmbedder, FakeLLM


@pytest.fixture
def store():
    store = VectorStore(dimensions=DIMENSIONS, path=":memory:")
    yield store
    store.close()


@pytest.fixture
def embedder():
    return FakeEmbedder()


@pytest.fixture
def llm():
    return FakeLLM()


@pytest.fixture
def services(store, embedder, llm):
    return Services(
        store=store, embedder=embedder, generate=llm, max_upload_bytes=1024 * 1024
    )
