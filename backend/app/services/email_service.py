import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_password_reset_email(to_email: str, raw_token: str) -> bool:
    """Send password reset email via configured SMTP provider. Returns True if sent."""
    host = (settings.SMTP_HOST or "").strip()
    port = int(settings.SMTP_PORT or 587)
    user = (settings.SMTP_USER or "").strip()
    password = (settings.SMTP_PASSWORD or "").strip()
    sender = (settings.SMTP_FROM or user).strip()
    frontend_url = (settings.FRONTEND_URL or "https://briefready-f.onrender.com").rstrip("/")

    if not host or not user or not password or not sender:
        logger.warning("SMTP is not configured; skipping password reset email delivery.")
        return False

    reset_link = f"{frontend_url}/reset-password?token={raw_token}"
    msg = EmailMessage()
    msg["Subject"] = "Reset your BriefReady password"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"You requested a password reset for your BriefReady account.\n\n"
        f"Open this link to set a new password (expires in 30 minutes):\n{reset_link}\n\n"
        f"If you did not request this, you can safely ignore this email."
    )

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(user, password)
            refused = server.send_message(msg)
            if refused:
                logger.warning("SMTP refused recipient(s): %s", list(refused.keys()))
                return False
        return True
    except Exception as exc:
        logger.error("Failed to send password reset email: %s: %s", type(exc).__name__, str(exc))
        return False


def send_project_invitation_email(
    to_email: str,
    project_name: str,
    inviter_name: str,
    inviter_role: str,
    recipient_role: str,
    raw_token: str,
) -> bool:
    """Send branded Cherry Voltage project collaboration invitation email."""
    host = (settings.SMTP_HOST or "").strip()
    port = int(settings.SMTP_PORT or 587)
    user = (settings.SMTP_USER or "").strip()
    password = (settings.SMTP_PASSWORD or "").strip()
    sender = (settings.SMTP_FROM or user).strip()
    frontend_url = (settings.FRONTEND_URL or "https://briefready-f.onrender.com").rstrip("/")

    if not host or not user or not password or not sender:
        logger.warning("SMTP is not configured; skipping project invitation email delivery.")
        return False

    invite_link = f"{frontend_url}/invitations/accept?token={raw_token}"
    msg = EmailMessage()
    msg["Subject"] = f"You've been invited to collaborate on {project_name} — BriefReady"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"You've been invited to collaborate on {project_name}.\n\n"
        f"{inviter_name} ({inviter_role}) invited you as a {recipient_role}.\n\n"
        f"View Invitation (expires in 7 days):\n{invite_link}\n"
    )
    msg.add_alternative(
        f"""
        <div style="background:#170F15;color:#FFF0F4;font-family:DM Sans,Arial,sans-serif;padding:32px;border-radius:16px;">
          <h2 style="color:#FF7FA8;margin:0 0 12px;">You've been invited to collaborate</h2>
          <p style="color:#E0C9D2;font-size:14px;line-height:1.6;">
            <strong>{inviter_name}</strong> ({inviter_role}) invited you to collaborate on
            <strong>{project_name}</strong> as a <strong>{recipient_role}</strong>.
          </p>
          <p style="margin:24px 0;">
            <a href="{invite_link}" style="background:#E85D87;color:#20131D;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700;font-size:13px;">
              View Invitation
            </a>
          </p>
          <p style="color:#C4AAB7;font-size:12px;">This invitation expires in 7 days.</p>
        </div>
        """,
        subtype="html",
    )

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(user, password)
            refused = server.send_message(msg)
            if refused:
                logger.warning("SMTP refused invitation recipient(s): %s", list(refused.keys()))
                return False
        return True
    except Exception as exc:
        logger.error("Failed to send project invitation email: %s: %s", type(exc).__name__, str(exc))
        return False
