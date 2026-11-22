from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile

import pytest

from app.errors import RagError
from app.extractor import DocumentExtractor


def test_docx_expansion_is_bounded_before_extraction() -> None:
    data = BytesIO()
    with ZipFile(data, "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", "types")
        archive.writestr("word/document.xml", b"x" * 50_000_001)
    with pytest.raises(RagError) as error:
        DocumentExtractor().validate("guide.docx",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            data.getvalue(), 10_000_000)
    assert error.value.code == "DOCUMENT_EXPANSION_LIMIT"
