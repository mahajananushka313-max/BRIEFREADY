from dataclasses import dataclass

from app.models.source_document import SourceDocument


@dataclass
class VerifiedEvidenceSpan:
    source_document_id: str
    excerpt: str
    start_offset: int
    end_offset: int
    relevance_score: float


def map_quotes_to_documents(
    quotes: list[str], documents: list[SourceDocument]
) -> list[VerifiedEvidenceSpan]:
    """Map verbatim quotes to exact character offsets in SourceDocument.extracted_text.
    Never fabricates offsets or quotes; unverified quotes are discarded.
    """
    verified: list[VerifiedEvidenceSpan] = []
    seen: set[tuple[str, int, int]] = set()

    for raw_quote in quotes:
        quote = raw_quote.strip()
        if not quote:
            continue
        for doc in documents:
            idx = doc.extracted_text.find(quote)
            if idx != -1:
                end_idx = idx + len(quote)
                key = (doc.id, idx, end_idx)
                if key not in seen:
                    seen.add(key)
                    verified.append(
                        VerifiedEvidenceSpan(
                            source_document_id=doc.id,
                            excerpt=quote,
                            start_offset=idx,
                            end_offset=end_idx,
                            relevance_score=0.95,
                        )
                    )
                break
    return verified
