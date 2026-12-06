from fastapi.responses import JSONResponse


class ApiError(Exception):
    """An error rendered with the standard shape {"error": {"code", "message", "details"?}}."""

    def __init__(
        self, status_code: int, code: str, message: str, details: object | None = None
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


def error_response(
    status_code: int, code: str, message: str, details: object | None = None
) -> JSONResponse:
    body: dict[str, object] = {"code": code, "message": message}
    if details is not None:
        body["details"] = details
    return JSONResponse(status_code=status_code, content={"error": body})
