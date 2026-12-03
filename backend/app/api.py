"""HTTP routes."""

import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, UploadFile, status

from app.answer import Answer, answer_question
from app.errors import (
    DocumentLoadingError,
    DocumentTooLargeError,
    GenerationError,
    UnsupportedFileTypeError,
    VectorStoreError,
)
from app.indexing import index_file
from app.loaders import SUPPORTED_EXTENSIONS
from app.rrf import Result
from app.schemas import (
    AnswerRequest,
    AnswerResponse,
    DeleteOut,
    DocumentId,
    DocumentOut,
    ResultOut,
    SearchRequest,
    SearchResponse,
    SourceOut,
)

router = APIRouter(prefix="/api")
READ_CHUNK_BYTES = 1024 * 1024


def _result_out(result: Result) -> dict:
    hit = result.hit
    return {
        "chunk_id": hit.chunk_id,
        "document_id": hit.document_id,
        "file_name": hit.file_name,
        "chunk_index": hit.chunk_index,
        "page_number": hit.page_number,
        "heading": hit.heading,
        "text": hit.text,
        "score": result.score,
        "dense_rank": result.dense_rank,
        "dense_score": result.dense_score,
        "dense_rrf": result.dense_rrf,
        "sparse_rank": result.sparse_rank,
        "sparse_score": result.sparse_score,
        "sparse_rrf": result.sparse_rrf,
    }


def _answer_out(question: str, mode: str, answer: Answer) -> AnswerResponse:
    return AnswerResponse(
        question=question,
        mode=mode,
        answer=answer.answer,
        insufficient_context=answer.insufficient_context,
        cited_sources=answer.cited,
        sources=[
            SourceOut(source_number=s.number, **_result_out(s.result))
            for s in answer.sources
        ],
        context_truncated=answer.truncated,
    )


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/documents", response_model=list[DocumentOut])
def list_documents(request: Request):
    return [vars(d) for d in request.app.state.services.store.list_documents()]


@router.post("/documents", response_model=DocumentOut)
def upload_document(file: UploadFile, request: Request):
    """Validate an upload, then extract, chunk, embed and index it."""
    services = request.app.state.services
    if not file.filename:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file needs a name.")

    # Keep only the base name so a crafted filename cannot escape the temp folder.
    file_name = Path(file.filename).name
    if Path(file_name).suffix.lower() not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "Only .txt, .md, .pdf and .docx files are supported.",
        )

    max_bytes = services.max_upload_bytes
    contents = bytearray()
    while chunk := file.file.read(READ_CHUNK_BYTES):
        contents.extend(chunk)
        if len(contents) > max_bytes:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"The file is larger than {max_bytes // (1024 * 1024)} MB.",
            )
    if not contents:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The file is empty.")

    try:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / file_name
            path.write_bytes(bytes(contents))
            indexed = index_file(path, store=services.store, embedder=services.embedder)
    except DocumentLoadingError as error:
        code = {
            UnsupportedFileTypeError: status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            DocumentTooLargeError: status.HTTP_413_CONTENT_TOO_LARGE,
        }.get(type(error), status.HTTP_422_UNPROCESSABLE_CONTENT)
        raise HTTPException(code, str(error)) from error
    return vars(indexed)


@router.delete("/documents/{document_id}", response_model=DeleteOut)
def delete_document(document_id: DocumentId, request: Request):
    deleted = request.app.state.services.store.delete_document(document_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found.")
    return DeleteOut(document_id=document_id, deleted_chunks=deleted)


@router.post("/search", response_model=SearchResponse)
def search(body: SearchRequest, request: Request):
    results = request.app.state.services.retriever.search(
        body.query,
        mode=body.mode,
        limit=body.limit,
        document_id=body.document_id,
    )
    return SearchResponse(
        query=body.query,
        mode=body.mode,
        results=[ResultOut(**_result_out(r)) for r in results],
    )


@router.post("/answer", response_model=AnswerResponse)
def answer(body: AnswerRequest, request: Request):
    services = request.app.state.services
    result = answer_question(
        body.question,
        retriever=services.retriever,
        generate=services.generate,
        mode=body.mode,
        limit=body.limit,
        document_id=body.document_id,
    )
    return _answer_out(body.question, body.mode, result)


def register_error_handlers(app) -> None:
    from fastapi.responses import JSONResponse

    @app.exception_handler(VectorStoreError)
    async def vector_store_error(_: Request, error: VectorStoreError):
        return JSONResponse({"detail": str(error)}, status.HTTP_503_SERVICE_UNAVAILABLE)

    @app.exception_handler(GenerationError)
    async def generation_error(_: Request, error: GenerationError):
        return JSONResponse({"detail": str(error)}, status.HTTP_502_BAD_GATEWAY)
