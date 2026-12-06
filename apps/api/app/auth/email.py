"""Email sending (D-009). A real provider arrives with P1.5."""

import logging
from typing import Protocol

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import ApiError
from app.db.models import DevOutbox

logger = logging.getLogger("hantopik.email")


class EmailSender(Protocol):
    def send(self, *, to: str, subject: str, body: str) -> None: ...


class ConsoleEmailSender:
    """Dev/test only: logs the message and stores it in dev_outbox (read via GET /dev/outbox).

    Logged at WARNING so the link shows in the `make dev` console; at DEBUG under test.
    """

    def __init__(self, db: Session, level: int = logging.WARNING) -> None:
        self.db = db
        self.level = level

    def send(self, *, to: str, subject: str, body: str) -> None:
        logger.log(self.level, "dev email to %s | %s\n%s", to, subject, body)
        self.db.add(DevOutbox(email=to, subject=subject, body=body))


class UnconfiguredEmailSender:
    """staging/production until P1.5: refuse rather than log sign-in links."""

    def send(self, *, to: str, subject: str, body: str) -> None:
        raise ApiError(503, "email_unavailable", "Email delivery is not configured")


def get_email_sender(settings: Settings, db: Session) -> EmailSender:
    if settings.dev_tools_enabled:
        level = logging.DEBUG if settings.app_env == "test" else logging.WARNING
        return ConsoleEmailSender(db, level)
    return UnconfiguredEmailSender()


def magic_link_email(link: str) -> tuple[str, str]:
    subject = "Your HanTopik sign-in link"
    body = (
        "Use this link to sign in to HanTopik. It works once and expires in 15 minutes.\n\n"
        f"{link}\n\n"
        "If you did not ask for it, you can ignore this email."
    )
    return subject, body
