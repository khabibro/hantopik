from fastapi import APIRouter

from app.api.v1 import auth, dev, health, me
from app.core.config import Settings


def build_router(settings: Settings) -> APIRouter:
    router = APIRouter(prefix="/api/v1")
    router.include_router(health.router)
    router.include_router(auth.router)
    router.include_router(me.router)
    if settings.dev_tools_enabled:  # D-009: not mounted at all in staging/production
        router.include_router(dev.router)
    return router
