import pytest
from docx import Document
from reportlab.pdfgen import canvas

from app.chunking import Section, chunk_section, normalize_text
from app.errors import (
    CorruptedDocumentError,
    DocumentDecodingError,
    EmptyDocumentError,
    NoExtractableTextError,
    UnsupportedFileTypeError,
)
from app.loaders import load_document


def test_normalize_text_cleans_whitespace_and_keeps_paragraphs():
    raw = "a  b\t c\r\n\r\n\r\n\r\nnext\x00 line  "
    assert normalize_text(raw) == "a b c\n\nnext line"


def test_chunking_uses_overlapping_windows():
    section = Section(index=0, text=" ".join(f"w{i}" for i in range(25)))
    chunks = chunk_section(
        section, document_id="d" * 64, chunk_size=10, chunk_overlap=2
    )
    assert [c.text.split()[0] for c in chunks] == ["w0", "w8", "w16"]
    assert chunks[1].text.split()[:2] == ["w8", "w9"]
    assert [c.chunk_index for c in chunks] == [0, 1, 2]
    assert len({c.chunk_id for c in chunks}) == 3


def test_chunk_ids_are_deterministic_and_metadata_is_kept():
    section = Section(index=1, text="hello world", page_number=3, heading="Intro")
    first = chunk_section(section, document_id="d" * 64)
    second = chunk_section(section, document_id="d" * 64)
    assert first == second
    assert first[0].page_number == 3 and first[0].heading == "Intro"


@pytest.mark.parametrize("size,overlap", [(0, 0), (5, 5), (5, -1)])
def test_chunking_rejects_bad_parameters(size, overlap):
    with pytest.raises(ValueError):
        chunk_section(
            Section(index=0, text="a b c"),
            document_id="d" * 64,
            chunk_size=size,
            chunk_overlap=overlap,
        )


def test_text_and_markdown_load(tmp_path):
    for name in ("note.txt", "note.md"):
        path = tmp_path / name
        path.write_text("Remote work  is allowed.\n\nTwo days.", encoding="utf-8")
        document = load_document(path)
        assert document.file_name == name
        assert len(document.document_id) == 64
        assert document.sections[0].text == "Remote work is allowed.\n\nTwo days."
        assert document.chunks()


def test_same_content_gives_same_document_id(tmp_path):
    a, b = tmp_path / "a.txt", tmp_path / "b.txt"
    a.write_text("same words here", encoding="utf-8")
    b.write_text("same words here", encoding="utf-8")
    assert load_document(a).document_id == load_document(b).document_id


def test_non_utf8_and_empty_text_are_rejected(tmp_path):
    bad = tmp_path / "bad.txt"
    bad.write_bytes(b"\xff\xfe\x00bad")
    with pytest.raises(DocumentDecodingError):
        load_document(bad)

    empty = tmp_path / "empty.txt"
    empty.write_text("  \n\n ", encoding="utf-8")
    with pytest.raises(EmptyDocumentError):
        load_document(empty)


def test_unsupported_extension_is_rejected(tmp_path):
    path = tmp_path / "data.csv"
    path.write_text("a,b", encoding="utf-8")
    with pytest.raises(UnsupportedFileTypeError):
        load_document(path)


def test_pdf_pages_become_sections_with_page_numbers(tmp_path):
    path = tmp_path / "doc.pdf"
    pdf = canvas.Canvas(str(path))
    pdf.drawString(72, 720, "First page about onboarding.")
    pdf.showPage()
    pdf.drawString(72, 720, "Second page about security.")
    pdf.save()

    document = load_document(path)
    assert [s.page_number for s in document.sections] == [1, 2]
    assert "security" in document.sections[1].text


def test_pdf_without_text_and_corrupt_pdf_are_rejected(tmp_path):
    blank = tmp_path / "blank.pdf"
    pdf = canvas.Canvas(str(blank))
    pdf.showPage()
    pdf.save()
    with pytest.raises(NoExtractableTextError):
        load_document(blank)

    corrupt = tmp_path / "corrupt.pdf"
    corrupt.write_bytes(b"not a pdf")
    with pytest.raises(CorruptedDocumentError):
        load_document(corrupt)


def test_docx_sections_follow_headings(tmp_path):
    path = tmp_path / "doc.docx"
    document = Document()
    document.add_heading("Leave", level=1)
    document.add_paragraph("Employees get 25 days.")
    document.add_heading("Remote", level=1)
    document.add_paragraph("Two days from home.")
    document.save(path)

    loaded = load_document(path)
    assert [s.heading for s in loaded.sections] == ["Leave", "Remote"]
    assert loaded.chunks()[1].heading == "Remote"


def test_corrupt_docx_is_rejected(tmp_path):
    path = tmp_path / "bad.docx"
    path.write_bytes(b"not a zip")
    with pytest.raises(CorruptedDocumentError):
        load_document(path)
