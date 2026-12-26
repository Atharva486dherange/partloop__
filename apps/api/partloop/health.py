import logging
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

router = APIRouter(tags=["system"])
logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    service: Literal["partloop-api"] = "partloop-api"
    status: Literal["ok"] = "ok"
    database: Literal["reachable"] = "reachable"


class ErrorResponse(BaseModel):
    code: str
    message: str


@router.get("/health", responses={503: {"model": ErrorResponse}})
def health(request: Request) -> HealthResponse:
    """Check readiness by executing a lightweight query against SQLite."""
    try:
        with request.app.state.engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as error:
        logger.exception("Database health query failed")
        raise HTTPException(503, "Database unavailable") from error
    return HealthResponse()
