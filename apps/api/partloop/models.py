from datetime import datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, Enum, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class CompatibilityStatus(StrEnum):
    VERIFIED = "VERIFIED"
    INCOMPATIBLE = "INCOMPATIBLE"
    UNKNOWN = "UNKNOWN"


class Device(Base):
    __tablename__ = "devices"
    __table_args__ = (UniqueConstraint("manufacturer", "model", "revision"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    manufacturer: Mapped[str]
    model: Mapped[str]
    revision: Mapped[str]


class Component(Base):
    __tablename__ = "components"
    __table_args__ = (UniqueConstraint("device_id", "part_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id"), index=True)
    part_number: Mapped[str]
    category: Mapped[str]


class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int | None] = mapped_column(ForeignKey("devices.id"), index=True)
    reported_symptoms: Mapped[str] = mapped_column(Text)


class CompatibilityDecision(Base):
    __tablename__ = "compatibility_decisions"
    __table_args__ = (
        UniqueConstraint("source_component_id", "target_device_id"),
        CheckConstraint(
            "status = 'UNKNOWN' OR (evidence_url IS NOT NULL AND length(trim(evidence_url)) > 0 "
            "AND reviewed_at IS NOT NULL AND length(trim(rationale)) > 0)",
            name="ck_compatibility_review_required",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    source_component_id: Mapped[int] = mapped_column(ForeignKey("components.id"), index=True)
    target_device_id: Mapped[int] = mapped_column(ForeignKey("devices.id"), index=True)
    status: Mapped[CompatibilityStatus] = mapped_column(
        Enum(CompatibilityStatus, native_enum=False, create_constraint=True, validate_strings=True),
        default=CompatibilityStatus.UNKNOWN, server_default=CompatibilityStatus.UNKNOWN.value,
    )
    evidence_url: Mapped[str | None]
    rationale: Mapped[str] = mapped_column(Text, default="", server_default="")
    reviewed_at: Mapped[datetime | None]
