from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.api.v1 import build_router
from app.core.config import Settings, get_settings
from app.core.errors import ApiError, error_response


def create_app(settings: Settings | None = None) -> FastAPI:
    # get_settings() raises at startup if JWT_SECRET is missing (except APP_ENV=test), D-007.
    settings = settings or get_settings()
    app = FastAPI(title="HanTopik API", version="0.1.0", docs_url="/api/docs")
    app.state.settings = settings

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return error_response(exc.status_code, exc.code, exc.message, exc.details)

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
        return error_response(exc.status_code, f"http_{exc.status_code}", str(exc.detail))

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Only type/loc/msg: `ctx` can hold exception objects (not JSON) and `input` would echo
        # the submitted data back.
        details = [{k: e[k] for k in ("type", "loc", "msg") if k in e} for e in exc.errors()]
        return error_response(422, "validation_error", "Request validation failed", details)

    app.include_router(build_router(settings))
    return app


app = create_app()
