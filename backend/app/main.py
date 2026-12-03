"""Retrieva FastAPI application."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.answer import Generator, llm_generator
from app.api import register_error_handlers, router
from app.config import get_settings
from app.embeddings import DIMENSIONS, Embedder
from app.search import Retriever
from app.store import VectorStore

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@dataclass
class Services:
    """Everything the routes need. Tests pass in fakes."""

    store: VectorStore
    embedder: Embedder
    generate: Generator
    max_upload_bytes: int

    @property
    def retriever(self) -> Retriever:
        return Retriever(self.store, self.embedder)


def build_services() -> Services:
    settings = get_settings()
    embedder = Embedder()
    embedder.embed_query("warm up")  # load the model now so the first question is fast
    return Services(
        store=VectorStore(
            dimensions=DIMENSIONS,
            path=settings.qdrant_path,
            url=settings.qdrant_url or None,
        ),
        embedder=embedder,
        generate=llm_generator(
            settings.llm_provider, settings.llm_api_key, settings.llm_model
        ),
        max_upload_bytes=settings.max_upload_mb * 1024 * 1024,
    )


def create_app(services: Services | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.services = services or build_services()
        try:
            yield
        finally:
            app.state.services.store.close()

    app = FastAPI(title="Retrieva", lifespan=lifespan)
    app.include_router(router)
    register_error_handlers(app)

    # After `npm run build` the API also serves the UI from a single process.
    if FRONTEND_DIST.is_dir():
        app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="ui")
    return app


app = create_app()
