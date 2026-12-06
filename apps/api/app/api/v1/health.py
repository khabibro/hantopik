import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.session import get_db

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


class Health(BaseModel):
    status: Literal["ok"]
    version: str
    db: Literal["ok"]


@router.get("/health", response_model=Health)
def health(db: Annotated[Session, Depends(get_db)]) -> Health:
    """Liveness + database round-trip. 503 `db_unavailable` if Postgres cannot be reached."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.warning("health: database check failed: %s", exc.__class__.__name__)
        raise ApiError(503, "db_unavailable", "Database is unavailable") from exc
    return Health(status="ok", version="0.1.0", db="ok")
