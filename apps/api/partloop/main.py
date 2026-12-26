from contextlib import asynccontextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from .config import Settings
from .db import create_database_engine
from .health import router as health_router
from .models import Base
from .secondlife import router as secondlife_router
from .catalogue import get_catalogue
from .recovery import router as recovery_router

HTTP_ERROR_CODES = {404: "not_found", 405: "method_not_allowed", 409: "conflict", 422: "invalid_input", 503: "service_unavailable"}


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        engine = create_database_engine(settings.database_url)
        try:
            get_catalogue()
            Base.metadata.create_all(engine)
            migration = Config()
            migration.set_main_option("script_location", str(Path(__file__).with_name("migrations")))
            with engine.begin() as connection:
                connection.exec_driver_sql("BEGIN IMMEDIATE")
                migration.attributes["connection"] = connection
                command.upgrade(migration, "head")
            application.state.repair_max_percent = settings.repair_max_percent
            application.state.engine = engine
            yield
        finally:
            engine.dispose()

    application = FastAPI(
        title="PartLoop API",
        version="0.3.0",
        description="Electronics assessment and component recovery.",
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Accept", "Content-Type"],
    )

    @application.exception_handler(HTTPException)
    async def handle_http_error(_request: Request, error: HTTPException):
        return JSONResponse(
            status_code=error.status_code,
            content={
                "code": HTTP_ERROR_CODES.get(error.status_code, "http_error"),
                "message": str(error.detail),
            },
            headers=error.headers,
        )

    @application.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, error: RequestValidationError):
        details = [
            {"field": ".".join(map(str, issue["loc"])), "message": issue["msg"]}
            for issue in error.errors()
        ]
        return JSONResponse(status_code=422, content={
            "code": "invalid_input", "message": "Check the submitted fields.", "details": details,
        })

    application.include_router(health_router)
    application.include_router(secondlife_router)
    application.include_router(recovery_router)
    return application


app = create_app()
