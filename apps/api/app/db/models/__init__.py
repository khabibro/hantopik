"""Import every model module so Base.metadata sees all tables (used by Alembic)."""

from app.db.models.auth import DevOutbox, MagicLink, RefreshToken
from app.db.models.identity import AppUser
from app.db.models.learner import Consent, LearnerProfile
from app.db.models.ops import Event, Flag

__all__ = [
    "AppUser",
    "Consent",
    "DevOutbox",
    "Event",
    "Flag",
    "LearnerProfile",
    "MagicLink",
    "RefreshToken",
]
