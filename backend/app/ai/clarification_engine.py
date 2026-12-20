from app.ai.extraction import ExtractedClarificationItem


def deduplicate_and_format_clarifications(
    items: list[ExtractedClarificationItem],
) -> list[ExtractedClarificationItem]:
    """Remove redundant questions (case-insensitive) and enrich question text."""
    seen_questions: set[str] = set()
    result: list[ExtractedClarificationItem] = []

    for item in items:
        normalized = " ".join(item.question.lower().split())
        if not normalized or normalized in seen_questions:
            continue
        seen_questions.add(normalized)

        parts = [item.question.strip()]
        if item.why_necessary:
            parts.append(f"Why needed: {item.why_necessary.strip()}")
        if item.decision_or_risk_affected:
            parts.append(f"Impact: {item.decision_or_risk_affected.strip()}")

        result.append(
            item.model_copy(update={"question": " | ".join(parts)})
        )
    return result
