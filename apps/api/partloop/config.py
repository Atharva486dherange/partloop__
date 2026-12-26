from dataclasses import dataclass
import os
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import make_url

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"


@dataclass(frozen=True)
class Settings:
    database_url: str
    cors_origins: tuple[str, ...]
    repair_max_percent: int = 80

    @classmethod
    def from_env(cls) -> "Settings":
        values = {**dotenv_values(ROOT / ".env"), **os.environ}
        url = make_url(values.get("PARTLOOP_DATABASE_URL") or "sqlite:///data/partloop.sqlite3")
        if url.get_backend_name() == "sqlite" and url.database not in (None, "", ":memory:"):
            path = Path(url.database)
            url = url.set(database=(ROOT / path).as_posix())
        origins = values.get("PARTLOOP_CORS_ORIGINS", DEFAULT_ORIGINS) or ""
        threshold = int(values.get("PARTLOOP_REPAIR_MAX_PERCENT") or "80")
        if not 1 <= threshold <= 100:
            raise ValueError("PARTLOOP_REPAIR_MAX_PERCENT must be between 1 and 100.")
        return cls(url.render_as_string(hide_password=False), tuple(
            origin.strip() for origin in origins.split(",") if origin.strip()
        ), threshold)
