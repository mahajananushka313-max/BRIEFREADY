import uuid

from app.models.evidence import Evidence
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.source_document import SourceDocument
from app.models.user import User
from app.services.evidence_service import verify_project_evidence


def _seed_project(db_session):
    uid = str(uuid.uuid4())
    user = User(
        id=uid,
        email=f"ev-{uid[:8]}@example.com",
        full_name="Evidence Tester",
        password_hash="hashed",
        role="USER",
        account_role="freelancer",
        onboarding_completed=True,
    )
    project = Project(
        id=str(uuid.uuid4()),
        user_id=uid,
        name="Evidence Verification Project",
        status="active",
    )
    db_session.add_all([user, project])
    db_session.flush()
    return project


def _add_doc_and_req(db_session, project_id: str, filename: str, text: str):
    doc = SourceDocument(
        id=str(uuid.uuid4()),
        project_id=project_id,
        filename=filename,
        mime_type="text/plain",
        storage_path=f"/tmp/{filename}",
        extracted_text=text,
    )
    req = Requirement(
        id=str(uuid.uuid4()),
        project_id=project_id,
        title="Sample Requirement",
        description="Sample description",
        category="functional",
        priority="high",
        status="confirmed",
    )
    db_session.add_all([doc, req])
    db_session.flush()
    return doc, req


def test_exact_evidence_match_is_verified(db_session):
    project = _seed_project(db_session)
    text = "The checkout flow must support Apple Pay and Google Pay."
    excerpt = "support Apple Pay and Google Pay"
    start = text.index(excerpt)
    end = start + len(excerpt)

    doc, req = _add_doc_and_req(db_session, project.id, "notes.txt", text)
    ev = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req.id,
        source_document_id=doc.id,
        excerpt=excerpt,
        start_offset=start,
        end_offset=end,
    )
    db_session.add(ev)
    db_session.commit()

    results = verify_project_evidence(db_session, project.id)
    assert len(results) == 1
    assert results[0].verification_status == "verified"
    assert f"chars {start}-{end}" in results[0].location_label


def test_incorrect_offsets_with_matching_text_needs_review(db_session):
    project = _seed_project(db_session)
    text = "Users can export their project brief as a PDF document."
    excerpt = "export their project brief as a PDF"
    actual_start = text.index(excerpt)

    doc, req = _add_doc_and_req(db_session, project.id, "spec.txt", text)
    ev = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req.id,
        source_document_id=doc.id,
        excerpt=excerpt,
        start_offset=0,
        end_offset=10,
    )
    db_session.add(ev)
    db_session.commit()

    results = verify_project_evidence(db_session, project.id)
    assert results[0].verification_status == "needs_review"
    assert results[0].start_offset == actual_start
    assert results[0].end_offset == actual_start + len(excerpt)


def test_fabricated_excerpt_is_unsupported(db_session):
    project = _seed_project(db_session)
    text = "The dashboard will display weekly active projects."
    doc, req = _add_doc_and_req(db_session, project.id, "notes.txt", text)
    ev = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req.id,
        source_document_id=doc.id,
        excerpt="Blockchain smart contract integration is mandatory.",
        start_offset=0,
        end_offset=49,
    )
    db_session.add(ev)
    db_session.commit()

    results = verify_project_evidence(db_session, project.id)
    assert results[0].verification_status == "unsupported"
    assert results[0].location_label == "Excerpt not found in source document"


def test_empty_source_document_is_unsupported(db_session):
    project = _seed_project(db_session)
    doc, req = _add_doc_and_req(db_session, project.id, "empty.txt", "")
    ev = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req.id,
        source_document_id=doc.id,
        excerpt="Some excerpt",
        start_offset=0,
        end_offset=12,
    )
    db_session.add(ev)
    db_session.commit()

    results = verify_project_evidence(db_session, project.id)
    assert results[0].verification_status == "unsupported"
    assert results[0].location_label == "Source text unavailable"


def test_whitespace_differences_and_unicode_and_repeated_phrases(db_session):
    project = _seed_project(db_session)
    text = "Phase 1:   café   menu.\nPhase 2: café menu."
    # Exact offset pointing to the second occurrence
    second_start = text.rindex("café menu")
    second_end = second_start + len("café menu")

    doc1, req1 = _add_doc_and_req(db_session, project.id, "unicode.txt", text)
    doc2, req2 = _add_doc_and_req(db_session, project.id, "ws.txt", "Line   one\n\nLine two")

    ev_unicode = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req1.id,
        source_document_id=doc1.id,
        excerpt="café menu",
        start_offset=second_start,
        end_offset=second_end,
    )
    ev_ws = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req2.id,
        source_document_id=doc2.id,
        excerpt="Line one Line two",
        start_offset=0,
        end_offset=5,
    )
    ev_oob = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req2.id,
        source_document_id=doc2.id,
        excerpt="Nonexistent",
        start_offset=0,
        end_offset=9999,
    )
    db_session.add_all([ev_unicode, ev_ws, ev_oob])
    db_session.commit()

    results = {r.id: r for r in verify_project_evidence(db_session, project.id)}
    assert results[ev_unicode.id].verification_status == "verified"
    assert results[ev_unicode.id].start_offset == second_start
    assert results[ev_ws.id].verification_status == "needs_review"
    assert results[ev_oob.id].verification_status == "unsupported"
