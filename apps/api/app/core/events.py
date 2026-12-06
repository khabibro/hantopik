import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.db.models import Event


def record_event(
    db: Session, name: str, user_id: uuid.UUID | None = None, props: dict[str, Any] | None = None
) -> None:
    """Add a product event to the session (committed with the caller's transaction).

    Never put personal data (e.g. email addresses) in props.
    """
    db.add(Event(name=name, user_id=user_id, props=props or {}))
