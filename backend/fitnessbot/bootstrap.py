from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from fitnessbot.api.deployment_validation import router as validation_router
from fitnessbot.api.health import router
from fitnessbot.api.training import router as training_router
from fitnessbot.domain.training import Problem
from fitnessbot.infrastructure.app_logging import (
    RequestLoggingMiddleware,
    configure_logging,
    request_id_context,
)
from fitnessbot.infrastructure.settings import Settings


def configure_app(app: FastAPI, settings: Settings) -> None:
    configure_logging(settings.log_level)
    app.state.settings = settings
    app.include_router(router)
    app.include_router(training_router)

    @app.exception_handler(Problem)
    async def problem(request: Request, error: Problem) -> JSONResponse:
        return JSONResponse(
            {
                "code": "TRAINING_ERROR",
                "message": error.message,
                "request_id": request_id_context.get(),
            },
            status_code=error.status,
        )

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, error: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            {
                "code": "INVALID",
                "message": "请检查输入格式与必填项",
                "request_id": request_id_context.get(),
            },
            status_code=422,
        )

    app.include_router(validation_router)
    app.add_middleware(RequestLoggingMiddleware)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, error: HTTPException) -> JSONResponse:
        return JSONResponse(
            {
                "code": "NOT_FOUND" if error.status_code == 404 else "HTTP_ERROR",
                "message": "Not found" if error.status_code == 404 else "Request rejected",
                "request_id": request_id_context.get(),
            },
            status_code=error.status_code,
            headers=error.headers,
        )
