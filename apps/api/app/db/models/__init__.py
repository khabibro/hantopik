"""Import every model module so Base.metadata sees all tables (used by Alembic)."""

from app.db.models.identity import AppUser
from app.db.models.ops import Event, Flag

__all__ = ["AppUser", "Event", "Flag"]
