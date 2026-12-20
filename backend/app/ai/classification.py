from app.ai.extraction import ExtractedRequirementItem

VALID_STATUSES = {"confirmed", "needs_clarification", "missing"}


def classify_requirement(item: ExtractedRequirementItem) -> ExtractedRequirementItem:
    """Enforce classification invariants:
    - AI suggestions/inferences can never be marked 'confirmed'.
    - Missing requirements are marked as information gaps.
    """
    status = item.status if item.status in VALID_STATUSES else "needs_clarification"
    is_gap = item.is_information_gap or status == "missing"

    if is_gap:
        status = "missing"
    elif item.is_ai_suggestion and status == "confirmed":
        status = "needs_clarification"

    return item.model_copy(
        update={
            "status": status,
            "is_information_gap": is_gap,
        }
    )
