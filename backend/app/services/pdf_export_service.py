from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, status
from fpdf import FPDF, XPos, YPos
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.models.clarification import Clarification
from app.models.client_share import ApprovalRecord
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.lifecycle import AcceptanceCriterion, ProjectRisk
from app.models.project import Project
from app.models.requirement import Requirement
from app.services.scope_service import calculate_readiness

FONTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
FONT_REGULAR = FONTS_DIR / "mangal.ttf"
FONT_BOLD = FONTS_DIR / "mangalb.ttf"


class _BriefPDF(FPDF):
    def __init__(self, project_name: str, version: int):
        super().__init__()
        self._project_name = project_name
        self._version = version
        self._font_family = "Helvetica"
        if FONT_REGULAR.exists():
            self.add_font("BriefFont", "", str(FONT_REGULAR))
            if FONT_BOLD.exists():
                self.add_font("BriefFont", "B", str(FONT_BOLD))
            else:
                self.add_font("BriefFont", "B", str(FONT_REGULAR))
            self._font_family = "BriefFont"

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font(self._font_family, "", 8)
        self.set_text_color(120, 120, 130)
        self.cell(0, 8, f"BriefReady  |  {self._project_name} (Brief v{self._version})", align="L")
        self.ln(8)

    def footer(self):
        self.set_y(-15)
        self.set_font(self._font_family, "", 8)
        self.set_text_color(120, 120, 130)
        self.cell(0, 10, f"Page {self.page_no()}", align="C")


def generate_brief_pdf(
    db: Session,
    brief_id: str,
    mode: Literal["full", "client", "internal"] = "full",
) -> tuple[bytes, str]:
    brief = db.query(Brief).filter(Brief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brief not found")

    project = db.query(Project).filter(Project.id == brief.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    reqs = db.query(Requirement).filter(Requirement.project_id == project.id).all()
    delivs = db.query(Deliverable).filter(Deliverable.project_id == project.id).all()
    criteria = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.project_id == project.id).all()
    clarifs = db.query(Clarification).filter(Clarification.project_id == project.id).all()
    evs = db.query(Evidence).filter(Evidence.project_id == project.id).all()
    risks = db.query(ProjectRisk).filter(ProjectRisk.project_id == project.id).all()
    approval = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.project_id == project.id, ApprovalRecord.brief_id == brief.id)
        .order_by(ApprovalRecord.created_at.desc())
        .first()
    )
    readiness = calculate_readiness(db, project.id)

    pdf = _BriefPDF(project.name, brief.version)
    ff = pdf._font_family
    pdf.set_auto_page_break(auto=True, margin=18)

    # Cover Page
    pdf.add_page()
    pdf.set_font(ff, "B", 24)
    pdf.set_text_color(88, 28, 135)
    pdf.cell(0, 14, "BriefReady", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font(ff, "", 11)
    pdf.set_text_color(100, 100, 110)
    pdf.cell(0, 8, "From scattered conversations to structured clarity.", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(14)

    pdf.set_font(ff, "B", 20)
    pdf.set_text_color(20, 20, 30)
    pdf.multi_cell(0, 10, project.name)
    pdf.ln(4)

    pdf.set_font(ff, "", 11)
    pdf.cell(0, 7, f"Brief: {brief.title} (Version {brief.version})", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.cell(0, 7, f"Brief Status: {brief.status.upper()}  |  Export Mode: {mode.upper()}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    if project.client_name:
        pdf.cell(0, 7, f"Client: {project.client_name}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    if approval and approval.status == "approved":
        approver = approval.client_name or "Client"
        pdf.cell(0, 7, f"Approved By: {approver} at {approval.approved_at}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    else:
        pdf.cell(0, 7, "Approval Status: Not yet approved by client", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.cell(0, 7, f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    # Body Pages
    pdf.add_page()

    def section(title: str):
        pdf.ln(4)
        pdf.set_font(ff, "B", 13)
        pdf.set_text_color(88, 28, 135)
        pdf.cell(0, 8, title, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font(ff, "", 10)
        pdf.set_text_color(30, 30, 40)

    section("1. Project Overview & Brief Content")
    pdf.multi_cell(0, 5.5, project.description or "No project description provided.")
    pdf.ln(2)
    pdf.multi_cell(0, 5.5, brief.content_markdown or "No brief markdown content.")

    section(f"2. Requirements ({len(reqs)})")
    if not reqs:
        pdf.cell(0, 6, "No requirements recorded.", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    else:
        for r in reqs:
            pdf.multi_cell(0, 5.5, f"- [{r.status.upper()}] {r.title}: {r.description or ''}")

    section(f"3. Deliverables & Acceptance Criteria ({len(delivs)})")
    if not delivs:
        pdf.cell(0, 6, "No deliverables defined.", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    else:
        for d in delivs:
            pdf.set_font(ff, "B", 10)
            pdf.cell(0, 6, f"* {d.title} ({d.status})", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
            pdf.set_font(ff, "", 9.5)
            d_crits = [c for c in criteria if c.deliverable_id == d.id]
            for c in d_crits:
                pdf.multi_cell(0, 5, f"   - [{c.status}] {c.title}")

    section("4. ReadyCheck & Clarifications")
    pdf.cell(0, 6, f"ReadyCheck Score: {readiness.score}/100 ({readiness.category})", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    open_c = [c for c in clarifs if c.status == "open"]
    pdf.cell(0, 6, f"Open Clarifications: {len(open_c)} of {len(clarifs)}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    if mode in {"full", "internal"}:
        section(f"5. EvidenceTrace References ({len(evs)})")
        for ev in evs[:20]:
            pdf.multi_cell(0, 5, f"- [{ev.verification_status}] \"{ev.excerpt}\" ({ev.location_label or ''})")

        section(f"6. Internal Risk Summary ({len(risks)})")
        for rk in risks:
            pdf.multi_cell(0, 5, f"- [{rk.severity} {rk.risk_score}] {rk.title}: {rk.mitigation or ''}")

    raw_bytes = bytes(pdf.output())
    safe_name = "".join(ch if (ch.isascii() and (ch.isalnum() or ch in "-_")) else "_" for ch in project.name)[:40] or "project"
    filename = f"{safe_name}_brief_v{brief.version}_{mode}.pdf"
    return raw_bytes, filename
