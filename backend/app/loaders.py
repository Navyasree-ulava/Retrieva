"""Extract text from TXT, Markdown, PDF and DOCX files."""

from dataclasses import dataclass
from pathlib import Path
from zipfile import BadZipFile

from docx import Document
from docx.opc.exceptions import PackageNotFoundError
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from app.chunking import Chunk, Section, chunk_section, content_hash, normalize_text
from app.errors import (
    CorruptedDocumentError,
    DocumentDecodingError,
    EmptyDocumentError,
    EncryptedDocumentError,
    NoExtractableTextError,
    UnsupportedFileTypeError,
)

SUPPORTED_EXTENSIONS = {".txt", ".md", ".pdf", ".docx"}


@dataclass(frozen=True)
class LoadedDocument:
    document_id: str
    file_name: str
    sections: list[Section]

    def chunks(self) -> list[Chunk]:
        """Split every section into chunks, numbering them across the document."""
        chunks: list[Chunk] = []
        for section in self.sections:
            chunks.extend(
                chunk_section(
                    section,
                    document_id=self.document_id,
                    starting_chunk_index=len(chunks),
                )
            )
        return chunks


def load_document(path: Path) -> LoadedDocument:
    """Read a supported file and return its sections of normalized text."""
    extension = path.suffix.lower()
    readers = {
        ".txt": _read_text,
        ".md": _read_text,
        ".pdf": _read_pdf,
        ".docx": _read_docx,
    }
    reader = readers.get(extension)
    if reader is None:
        raise UnsupportedFileTypeError(
            f"Unsupported file type: {extension or 'no extension'}"
        )

    sections = reader(path)
    # The ID is a hash of the text, so uploading the same content twice is idempotent.
    document_id = content_hash(
        "\n\n".join(
            f"{section.heading}\n{section.text}" if section.heading else section.text
            for section in sections
        )
    )
    return LoadedDocument(document_id, path.name, sections)


def _read_text(path: Path) -> list[Section]:
    try:
        raw = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as error:
        raise DocumentDecodingError("Document must use UTF-8 encoding.") from error

    text = normalize_text(raw)
    if not text:
        raise EmptyDocumentError("Document contains no usable text.")
    return [Section(index=0, text=text)]


def _read_pdf(path: Path) -> list[Section]:
    try:
        reader = PdfReader(path)
    except (PdfReadError, OSError) as error:
        raise CorruptedDocumentError("PDF could not be parsed.") from error

    if reader.is_encrypted:
        raise EncryptedDocumentError("Password-protected PDFs are not supported.")

    sections: list[Section] = []
    for page_number, page in enumerate(reader.pages, start=1):
        try:
            text = normalize_text(page.extract_text() or "")
        except (KeyError, TypeError, ValueError) as error:
            raise CorruptedDocumentError(
                f"Unable to extract text from PDF page {page_number}."
            ) from error
        if text:
            sections.append(
                Section(index=len(sections), text=text, page_number=page_number)
            )

    if not sections:
        raise NoExtractableTextError(
            "PDF contains no extractable text and may require OCR."
        )
    return sections


def _read_docx(path: Path) -> list[Section]:
    try:
        document = Document(path)
    except (BadZipFile, PackageNotFoundError, ValueError, KeyError) as error:
        raise CorruptedDocumentError("DOCX document could not be parsed.") from error

    sections: list[Section] = []
    heading: str | None = None
    paragraphs: list[str] = []

    def flush() -> None:
        text = normalize_text("\n\n".join(paragraphs))
        if text:
            sections.append(Section(index=len(sections), text=text, heading=heading))
        paragraphs.clear()

    for paragraph in document.paragraphs:
        text = normalize_text(paragraph.text)
        if not text:
            continue
        style = paragraph.style.name if paragraph.style is not None else ""
        if style.lower().startswith("heading"):
            flush()
            heading = text
        else:
            paragraphs.append(text)
    flush()

    # A document that is only a heading still has something to index.
    if not sections and heading:
        sections.append(Section(index=0, text=heading, heading=heading))
    if not sections:
        raise EmptyDocumentError("DOCX document contains no usable text.")
    return sections
