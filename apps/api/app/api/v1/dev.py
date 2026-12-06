"""Dev-only tools (D-009). Mounted ONLY when APP_ENV is local or test; otherwise 404."""

import re
from datetime import datetime

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import select

from app.core.deps import DbDep
from app.core.errors import ApiError
from app.db.models import DevOutbox

router = APIRouter(prefix="/dev", tags=["dev"])

LINK_RE = re.compile(r"https?://\S+")


class OutboxOut(BaseModel):
    email: str
    subject: str
    body: str
    link: str | None
    created_at: datetime


@router.get("/outbox", response_model=OutboxOut)
def latest_outbox(db: DbDep, email: str = Query(min_length=3, max_length=254)) -> OutboxOut:
    row = db.scalar(
        select(DevOutbox)
        .where(DevOutbox.email == email.strip())
        .order_by(DevOutbox.created_at.desc(), DevOutbox.id.desc())
        .limit(1)
    )
    if row is None:
        raise ApiError(404, "not_found", "No email for that address")
    match = LINK_RE.search(row.body)
    return OutboxOut(
        email=row.email,
        subject=row.subject,
        body=row.body,
        link=match.group(0) if match else None,
        created_at=row.created_at,
    )
