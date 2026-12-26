from datetime import datetime

from sqlalchemy import ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from .models import Base


class SecondLifeAssessment(Base):
    __tablename__ = "secondlife_assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    answers: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict | None] = mapped_column(JSON)
    updated_at: Mapped[datetime]


class RecoveryDonor(Base):
    __tablename__ = "recovery_donors"

    assessment_id: Mapped[str] = mapped_column(ForeignKey("secondlife_assessments.id"), primary_key=True)
    device: Mapped[dict] = mapped_column(JSON)
    components: Mapped[list] = mapped_column(JSON)
    registered_at: Mapped[datetime]
