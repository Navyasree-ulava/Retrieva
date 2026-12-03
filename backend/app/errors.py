"""Exceptions shared across the Retrieva backend."""


class DocumentLoadingError(Exception):
    """Base class for failures while reading an uploaded document."""


class UnsupportedFileTypeError(DocumentLoadingError):
    """The file extension is not supported."""


class DocumentTooLargeError(DocumentLoadingError):
    """The document exceeds the upload size limit."""


class EmptyDocumentError(DocumentLoadingError):
    """The document contains no usable text."""


class DocumentDecodingError(DocumentLoadingError):
    """The document bytes could not be decoded as UTF-8."""


class CorruptedDocumentError(DocumentLoadingError):
    """The document could not be parsed."""


class EncryptedDocumentError(DocumentLoadingError):
    """The document is password protected."""


class NoExtractableTextError(DocumentLoadingError):
    """The document has no machine-readable text (for example a scanned PDF)."""


class VectorStoreError(Exception):
    """The vector database failed or returned unexpected data."""


class GenerationError(Exception):
    """The LLM provider failed to produce an answer."""
