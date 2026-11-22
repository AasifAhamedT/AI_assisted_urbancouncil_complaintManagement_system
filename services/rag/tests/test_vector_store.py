from pathlib import Path

from app.chunker import TextChunk
from app.vector_store import ChromaVectorStore


def test_embedded_chroma_replaces_versions_and_deletes_without_embedding_downloads(tmp_path: Path) -> None:
    store = ChromaVectorStore(tmp_path / "vectors")
    chunk = TextChunk(id="doc:v1:1", document_id="doc", document_title="Test document",
        version=1, location="Test section", text="Authorized sample")
    store.replace_document([chunk], [[1.0, 0.0, 0.0]])
    assert store.query([1.0, 0.0, 0.0], 1)[0].chunk.version == 1
    replacement = TextChunk(id="doc:v2:1", document_id="doc", document_title="Test document",
        version=2, location="Test section", text="Updated authorized sample")
    store.replace_document([replacement], [[1.0, 0.0, 0.0]])
    assert store.query([1.0, 0.0, 0.0], 1)[0].chunk.version == 2
    store.remove_document("doc")
    assert store.query([1.0, 0.0, 0.0], 1) == []
