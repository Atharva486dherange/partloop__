from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .assessment_models import RecoveryDonor, SecondLifeAssessment
from .assessment_rules import (
    OBSERVATION_PART, AssessmentInput, EconomicsResult, Evaluation, MoneyInput,
    SafetyInput, SafetyResult, Symptom, compare_costs, evaluate, screen_safety,
)
from .catalogue import CatalogComponent, CatalogDevice, DeviceSummary, get_catalogue


router = APIRouter(prefix="/v1", tags=["SecondLife"])


class AssessmentResponse(BaseModel):
    id: UUID
    answers: AssessmentInput
    result: Evaluation | None
    updated_at: datetime
    donor_registered: bool


class Confirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmed: StrictBool


class DonorComponent(BaseModel):
    id: str
    name: str
    part_number: str | None
    verification: Literal["VERIFIED"]
    compatibility: Literal["UNKNOWN"]
    condition: Literal["WORKING", "DEGRADED", "FAILED", "UNTESTED", "UNKNOWN"]
    user_reported_evidence: str | None


class DonorResponse(BaseModel):
    assessment_id: UUID
    device: DeviceSummary
    variant: str | None
    components: list[DonorComponent]
    registered_at: datetime


def device_for(device_id: str) -> CatalogDevice:
    device = get_catalogue().get(device_id)
    if device is None:
        raise HTTPException(404, "Device is not in the verified catalogue.")
    return device


def validated_device(answers: AssessmentInput) -> CatalogDevice:
    device = device_for(answers.device_id)
    if answers.variant is not None and answers.variant not in device.variants:
        raise HTTPException(422, "Choose a listed machine type or leave it unknown.")
    if Symptom.NONE in answers.symptoms and len(answers.symptoms) > 1:
        raise HTTPException(422, "Choose either no symptoms or one or more reported symptoms.")
    if answers.observations - OBSERVATION_PART.keys():
        raise HTTPException(422, "One or more observations are unsupported.")
    if answers.tests.keys() - {part.id for part in device.components}:
        raise HTTPException(422, "Test results must refer to a component on this device.")
    return device


def fetch_assessment(session: Session, assessment_id: UUID) -> SecondLifeAssessment:
    record = session.get(SecondLifeAssessment, str(assessment_id))
    if record is None:
        raise HTTPException(404, "Saved assessment was not found.")
    return record


def assessment_response(record: SecondLifeAssessment, registered: bool) -> AssessmentResponse:
    return AssessmentResponse(
        id=UUID(record.id), answers=record.answers, result=record.result,
        updated_at=record.updated_at, donor_registered=registered,
    )


def donor_response(record: RecoveryDonor) -> DonorResponse:
    return DonorResponse(
        assessment_id=UUID(record.assessment_id), device=record.device,
        variant=record.device["selected_variant"], components=record.components,
        registered_at=record.registered_at,
    )


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.get("/devices")
def list_devices(q: Annotated[str, Query(max_length=80)] = "") -> list[DeviceSummary]:
    terms = q.casefold().split()
    return [DeviceSummary.model_validate(device.model_dump()) for device in get_catalogue().values()
            if all(term in " ".join((device.manufacturer, device.model, *device.variants)).casefold()
                   for term in terms)]


@router.get("/devices/{device_id}")
def device_details(device_id: str) -> CatalogDevice:
    return device_for(device_id)


@router.get("/devices/{device_id}/components")
def list_components(device_id: str) -> list[CatalogComponent]:
    return device_for(device_id).components


@router.post("/safety-screen")
def safety_screen(answers: SafetyInput) -> SafetyResult:
    return screen_safety(answers)


@router.post("/repair-economics")
def repair_economics(estimate: MoneyInput, request: Request) -> EconomicsResult:
    return compare_costs(estimate, request.app.state.repair_max_percent)


@router.post("/assessments", status_code=201)
def create_assessment(answers: AssessmentInput, request: Request) -> AssessmentResponse:
    validated_device(answers)
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        record = SecondLifeAssessment(id=str(uuid4()), answers=answers.model_dump(mode="json"), updated_at=now())
        session.add(record)
        session.commit()
        return assessment_response(record, False)


@router.get("/assessments/{assessment_id}")
def assessment_details(assessment_id: UUID, request: Request) -> AssessmentResponse:
    with Session(request.app.state.engine) as session:
        record = fetch_assessment(session, assessment_id)
        return assessment_response(record, session.get(RecoveryDonor, record.id) is not None)


@router.put("/assessments/{assessment_id}")
def update_assessment(assessment_id: UUID, answers: AssessmentInput, request: Request) -> AssessmentResponse:
    validated_device(answers)
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        session.execute(text("BEGIN IMMEDIATE"))
        record = fetch_assessment(session, assessment_id)
        if session.get(RecoveryDonor, record.id) is not None:
            raise HTTPException(409, "This assessment has already been handed over to Recovery Lab.")
        record.answers = answers.model_dump(mode="json")
        record.result = None
        record.updated_at = now()
        session.commit()
        return assessment_response(record, False)


@router.post("/assessments/{assessment_id}/evaluate")
def evaluate_assessment(assessment_id: UUID, request: Request) -> AssessmentResponse:
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        session.execute(text("BEGIN IMMEDIATE"))
        record = fetch_assessment(session, assessment_id)
        registered = session.get(RecoveryDonor, record.id) is not None
        if registered:
            return assessment_response(record, True)
        answers = AssessmentInput.model_validate(record.answers)
        device = validated_device(answers)
        try:
            result = evaluate(answers, [part.id for part in device.components], request.app.state.repair_max_percent)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        record.result = result.model_dump(mode="json")
        record.updated_at = now()
        session.commit()
        return assessment_response(record, False)


@router.post("/assessments/{assessment_id}/donor")
def register_donor(assessment_id: UUID, confirmation: Confirmation, request: Request) -> DonorResponse:
    if not confirmation.confirmed:
        raise HTTPException(422, "Confirm the donor handover before registering this device.")
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        session.execute(text("BEGIN IMMEDIATE"))
        assessment = fetch_assessment(session, assessment_id)
        existing = session.get(RecoveryDonor, assessment.id)
        if existing is not None:
            return donor_response(existing)
        if assessment.result is None:
            raise HTTPException(409, "Evaluate the assessment before donor handover.")
        result = Evaluation.model_validate(assessment.result)
        if result.safety.status != "CLEAR":
            raise HTTPException(409, "The safety screen blocks donor handover.")
        answers = AssessmentInput.model_validate(assessment.answers)
        device = device_for(answers.device_id)
        findings = {finding.component_id: finding for finding in result.findings}
        components = [
            DonorComponent(
                id=part.id, name=part.name, part_number=part.part_number,
                verification=part.verification, compatibility=part.compatibility,
                condition=findings[part.id].condition if part.id in findings else "UNTESTED",
                user_reported_evidence=findings[part.id].user_reported_evidence if part.id in findings else None,
            ).model_dump(mode="json")
            for part in device.components
        ]
        donor = RecoveryDonor(
            assessment_id=assessment.id, registered_at=now(),
            device={**DeviceSummary.model_validate(device.model_dump()).model_dump(mode="json"),
                    "selected_variant": answers.variant},
            components=components,
        )
        session.add(donor)
        session.commit()
        return donor_response(donor)


@router.get("/recovery/donors")
def list_donors(request: Request) -> list[DonorResponse]:
    with Session(request.app.state.engine) as session:
        return [donor_response(record) for record in session.scalars(
            select(RecoveryDonor).order_by(RecoveryDonor.registered_at.desc())
        )]
