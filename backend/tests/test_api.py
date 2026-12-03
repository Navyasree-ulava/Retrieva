import io

import pytest
from docx import Document
from fastapi.testclient import TestClient
from reportlab.pdfgen import canvas

from app.answer import INSUFFICIENT_CONTEXT_ANSWER
from app.main import create_app
from tests.fakes import FakeLLM


@pytest.fixture
def client(services):
    with TestClient(create_app(services)) as client:
        yield client


def upload(client, name, data, content_type="text/plain"):
    return client.post("/api/documents", files={"file": (name, data, content_type)})


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_full_flow_upload_search_answer_delete(client, services):
    services.generate = FakeLLM("Two remote days per week [Source 1].")
    text = b"Employees may work remotely two days each week with approval."
    uploaded = upload(client, "remote_policy.txt", text)
    assert uploaded.status_code == 200
    document = uploaded.json()
    assert document["file_name"] == "remote_policy.txt" and document["chunk_count"] == 1

    assert client.get("/api/documents").json() == [document]

    for mode in ("hybrid", "dense", "sparse"):
        found = client.post("/api/search", json={"query": "remote days", "mode": mode})
        assert found.status_code == 200, mode
        top = found.json()["results"][0]
        assert top["document_id"] == document["document_id"]
        assert top["file_name"] == "remote_policy.txt"

    hybrid = client.post("/api/search", json={"query": "remote days"}).json()
    top = hybrid["results"][0]
    assert top["dense_rank"] == 1 and top["sparse_rank"] == 1
    assert top["score"] == pytest.approx(top["dense_rrf"] + top["sparse_rrf"])

    answer = client.post("/api/answer", json={"question": "How many remote days?"})
    body = answer.json()
    assert answer.status_code == 200
    assert body["answer"] == "Two remote days per week [Source 1]."
    assert body["cited_sources"] == [1] and not body["insufficient_context"]
    assert body["sources"][0]["source_number"] == 1
    assert body["sources"][0]["file_name"] == "remote_policy.txt"

    deleted = client.delete(f"/api/documents/{document['document_id']}")
    assert deleted.json()["deleted_chunks"] == 1
    assert client.get("/api/documents").json() == []
    assert client.delete(f"/api/documents/{document['document_id']}").status_code == 404


def test_answer_without_documents_is_insufficient_context(client):
    body = client.post("/api/answer", json={"question": "Anything at all?"}).json()
    assert body["answer"] == INSUFFICIENT_CONTEXT_ANSWER
    assert body["insufficient_context"] and body["sources"] == []


def test_pdf_and_docx_uploads(client):
    pdf = io.BytesIO()
    page = canvas.Canvas(pdf)
    page.drawString(72, 720, "Quarterly security review happens in March.")
    page.save()
    assert upload(client, "review.pdf", pdf.getvalue()).status_code == 200

    word = io.BytesIO()
    document = Document()
    document.add_heading("Leave", level=1)
    document.add_paragraph("Employees get twenty five vacation days.")
    document.save(word)
    assert upload(client, "leave.docx", word.getvalue()).status_code == 200

    pages = {
        r["file_name"]: r
        for r in client.post(
            "/api/search", json={"query": "security review March", "limit": 5}
        ).json()["results"]
    }
    assert pages["review.pdf"]["page_number"] == 1
    leave = client.post("/api/search", json={"query": "vacation days"}).json()
    assert leave["results"][0]["heading"] == "Leave"


@pytest.mark.parametrize(
    "name,data,status",
    [
        ("notes.exe", b"data", 415),
        ("empty.txt", b"", 422),
        ("blank.txt", b"   \n ", 422),
        ("latin1.txt", b"\xff\xfe\x00bad", 422),
        ("broken.pdf", b"not a pdf", 422),
        ("broken.docx", b"not a zip", 422),
    ],
)
def test_invalid_uploads_are_rejected(client, name, data, status):
    assert upload(client, name, data).status_code == status


def test_oversized_upload_is_rejected(client, services):
    services.max_upload_bytes = 100
    assert upload(client, "big.txt", b"word " * 100).status_code == 413


def test_path_in_filename_is_reduced_to_basename(client):
    response = upload(client, "../../evil/../note.txt", b"safe content here")
    assert response.status_code == 200
    assert response.json()["file_name"] == "note.txt"


@pytest.mark.parametrize(
    "path,body",
    [
        ("/api/search", {"query": ""}),
        ("/api/search", {"query": "x", "mode": "fuzzy"}),
        ("/api/search", {"query": "x", "limit": 0}),
        ("/api/search", {"query": "x", "document_id": "not-a-hash"}),
        ("/api/answer", {"question": "x" * 2001}),
    ],
)
def test_invalid_requests_are_rejected(client, path, body):
    assert client.post(path, json=body).status_code == 422


def test_invalid_document_id_on_delete_is_rejected(client):
    assert client.delete("/api/documents/nope").status_code == 422


def test_generation_failure_returns_502(client, services):
    from app.errors import GenerationError

    def broken(system_prompt, user_prompt):
        raise GenerationError("LLM_API_KEY is not set.")

    services.generate = broken
    upload(client, "a.txt", b"remote work two days each week")
    response = client.post("/api/answer", json={"question": "remote days?"})
    assert response.status_code == 502
    assert "LLM_API_KEY" in response.json()["detail"]


@pytest.mark.parametrize("mode", ["hybrid", "dense", "sparse"])
def test_answer_uses_the_requested_retrieval_mode(client, services, mode):
    services.generate = FakeLLM("Two remote days [Source 1].")
    upload(client, "a.txt", b"Employees may work remotely two days each week.")
    body = client.post(
        "/api/answer", json={"question": "remote days", "mode": mode}
    ).json()
    assert body["mode"] == mode
    source = body["sources"][0]
    assert (source["dense_rank"] is not None) == (mode in ("hybrid", "dense"))
    assert (source["sparse_rank"] is not None) == (mode in ("hybrid", "sparse"))


def test_answer_rejects_unknown_mode(client):
    response = client.post("/api/answer", json={"question": "x", "mode": "magic"})
    assert response.status_code == 422
