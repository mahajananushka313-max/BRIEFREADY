from pydantic import BaseModel, Field, ValidationError

from app.ai.gemini_client import AIAnalysisError, GeminiClient
from app.ai.prompts import build_extraction_prompt
from app.models.source_document import SourceDocument


class ExtractedRequirementItem(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str = ""
    category: str = "functional"
    priority: str = "medium"
    status: str = "needs_clarification"
    is_information_gap: bool = False
    is_ai_suggestion: bool = False
    confidence_score: float = Field(default=0.7, ge=0.0, le=1.0)
    evidence_quotes: list[str] = Field(default_factory=list)


class ExtractedClarificationItem(BaseModel):
    question: str = Field(..., min_length=1)
    why_necessary: str = ""
    related_requirement_title: str | None = None
    priority: str = "medium"
    decision_or_risk_affected: str = ""


class ExtractedDeliverableItem(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str = ""
    due_phase: str = "Phase 1"


class AIExtractionOutput(BaseModel):
    requirements: list[ExtractedRequirementItem] = Field(default_factory=list)
    clarifications: list[ExtractedClarificationItem] = Field(default_factory=list)
    deliverables: list[ExtractedDeliverableItem] = Field(default_factory=list)


def run_demo_extraction(documents: list[SourceDocument]) -> AIExtractionOutput:
    """Deterministic Demo Mode extraction using real substrings from source documents."""
    first_doc = documents[0]
    text = first_doc.extracted_text.strip()
    first_sentence = text.split(".")[0].strip() if "." in text else text[:120].strip()
    quote = first_sentence if first_sentence and first_sentence in text else text[:80].strip()

    return AIExtractionOutput(
        requirements=[
            ExtractedRequirementItem(
                title="Primary Stated Project Requirement (Demo)",
                description=f"Extracted from {first_doc.filename} in Demo Mode.",
                category="functional",
                priority="high",
                status="confirmed",
                is_information_gap=False,
                is_ai_suggestion=False,
                confidence_score=0.95,
                evidence_quotes=[quote] if quote else [],
            ),
            ExtractedRequirementItem(
                title="Missing Non-Functional SLA & Uptime Target",
                description="Detected information gap: no explicit uptime SLA or latency target found.",
                category="non_functional",
                priority="medium",
                status="missing",
                is_information_gap=True,
                is_ai_suggestion=False,
                confidence_score=0.85,
                evidence_quotes=[],
            ),
            ExtractedRequirementItem(
                title="AI-Suggested Milestone: Discovery & Sign-Off",
                description="[AI Suggestion] Recommended initial alignment milestone before build.",
                category="milestone",
                priority="medium",
                status="needs_clarification",
                is_information_gap=False,
                is_ai_suggestion=True,
                confidence_score=0.65,
                evidence_quotes=[],
            ),
        ],
        clarifications=[
            ExtractedClarificationItem(
                question="What are the target uptime SLA and performance benchmarks?",
                why_necessary="No non-functional SLA targets were stated in the source documents.",
                related_requirement_title="Missing Non-Functional SLA & Uptime Target",
                priority="high",
                decision_or_risk_affected="Infrastructure sizing and hosting cost.",
            )
        ],
        deliverables=[
            ExtractedDeliverableItem(
                title="Requirements & Architecture Sign-Off Package (Demo)",
                description="Structured project brief and confirmed scope baseline.",
                due_phase="Phase 1",
            )
        ],
    )


def run_gemini_extraction(
    documents: list[SourceDocument], client: GeminiClient | None = None
) -> AIExtractionOutput:
    """Run structured extraction via Gemini and validate with Pydantic."""
    combined = "\n\n".join(
        f"--- Document: {doc.filename} (id={doc.id}) ---\n{doc.extracted_text}"
        for doc in documents
    )
    prompt = build_extraction_prompt(combined)
    gemini = client or GeminiClient()
    raw_json = gemini.generate_json(prompt, response_schema=AIExtractionOutput)
    try:
        return AIExtractionOutput.model_validate(raw_json)
    except ValidationError as exc:
        raise AIAnalysisError(f"AI output failed schema validation: {exc}") from exc
