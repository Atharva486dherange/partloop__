from sqlalchemy import JSON, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class RecoveryBase(DeclarativeBase):
    pass


class Asset(RecoveryBase):
    __tablename__ = "recovery_assets"
    __table_args__ = (UniqueConstraint("scenario", "tag"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    scenario: Mapped[str] = mapped_column(String(4))
    tag: Mapped[str] = mapped_column(String(48))
    origin: Mapped[str | None] = mapped_column(String(36), unique=True)
    active: Mapped[bool]
    details: Mapped[dict] = mapped_column(JSON)


class Passport(RecoveryBase):
    __tablename__ = "recovery_passports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("recovery_assets.id"))
    asset_id: Mapped[str] = mapped_column(ForeignKey("recovery_assets.id"), index=True)
    active: Mapped[bool]
    details: Mapped[dict] = mapped_column(JSON)
    history: Mapped[list] = mapped_column(JSON)


class Plan(RecoveryBase):
    __tablename__ = "recovery_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    scenario: Mapped[str] = mapped_column(String(4))
    created_at: Mapped[str] = mapped_column(String(40))
    completed_at: Mapped[str | None] = mapped_column(String(40))
    payload: Mapped[dict] = mapped_column(JSON)
