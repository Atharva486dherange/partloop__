from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


class Symptom(StrEnum):
    CHARGING = "charging"
    DISPLAY = "display"
    PERFORMANCE = "performance"
    HEAT = "overheating"
    STORAGE = "storage"
    KEYBOARD = "keyboard"
    WIRELESS = "wireless"
    NONE = "none"


class Hazard(StrEnum):
    SWELLING = "swelling"
    SMOKE = "smoke"
    BURNING = "burning"
    LIQUID = "liquid"
    ELECTRICAL = "electrical"


class Condition(StrEnum):
    WORKING = "WORKING"
    DEGRADED = "DEGRADED"
    FAILED = "FAILED"
    UNTESTED = "UNTESTED"
    UNKNOWN = "UNKNOWN"


class MoneyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    currency: Literal["INR", "USD", "EUR", "GBP"]
    repair_minor: int = Field(strict=True, ge=0, le=100_000_000)
    replacement_minor: int = Field(strict=True, gt=0, le=100_000_000)
    additional_months: int = Field(strict=True, ge=1, le=240)


class SafetyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    safety_checked: bool = Field(default=False, strict=True)
    hazards: set[Hazard] = Field(default_factory=set, max_length=5)


class ComponentTest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    condition: Literal[Condition.WORKING, Condition.DEGRADED, Condition.FAILED]
    evidence: Annotated[str, StringConstraints(min_length=8, max_length=240)]


class AssessmentInput(SafetyInput):
    device_id: str = Field(min_length=1, max_length=60)
    variant: str | None = Field(default=None, max_length=30)
    symptoms: set[Symptom] = Field(default_factory=set, max_length=8)
    observations: set[str] = Field(default_factory=set, max_length=10)
    tests: dict[str, ComponentTest] = Field(default_factory=dict, max_length=8)
    economics: MoneyInput | None = None
    goal: Literal["repair", "recover", "recycle"] = "repair"


SAFETY_SOURCE = "https://download.lenovo.com/pccbbs/mobiles_pdf/t480_ug_en.pdf#page=10"
FIRE_SOURCE = "https://www.usfa.fema.gov/blog/lithium-ion-batteries/"
SYMPTOM_PARTS = {
    Symptom.CHARGING: {"battery", "motherboard"},
    Symptom.DISPLAY: {"display", "motherboard"},
    Symptom.PERFORMANCE: {"ram", "storage"},
    Symptom.HEAT: {"fan"},
    Symptom.STORAGE: {"storage"},
    Symptom.KEYBOARD: {"keyboard"},
    Symptom.WIRELESS: {"wireless"},
}
OBSERVATION_PART = {
    "battery_runtime": "battery",
    "charger_disconnects": "motherboard",
    "external_display_works": "display",
    "fan_noise": "fan",
    "drive_missing": "storage",
    "memory_error": "ram",
    "keyboard_keys": "keyboard",
    "wifi_missing": "wireless",
}


class SafetyResult(BaseModel):
    status: Literal["CLEAR", "PENDING", "BLOCKED"]
    message: str
    sources: list[str]


def screen_safety(answers: SafetyInput) -> SafetyResult:
    if answers.hazards:
        if Hazard.SMOKE in answers.hazards:
            return SafetyResult(status="BLOCKED", message=(
                "If the device is smoking or on fire, move away and call local emergency services "
                "from a safe location. Keep others away from the device."
            ), sources=[SAFETY_SOURCE, FIRE_SOURCE])
        return SafetyResult(status="BLOCKED", message=(
            "Stop using and charging the device. Keep it closed and contact Lenovo support "
            "or a qualified technician for safe handling guidance."
        ), sources=[SAFETY_SOURCE])
    if not answers.safety_checked:
        return SafetyResult(status="PENDING", message="Complete the safety check before continuing.", sources=[])
    return SafetyResult(status="CLEAR", message="You reported no listed warning signs.", sources=[SAFETY_SOURCE])


class EconomicsResult(MoneyInput):
    upfront_savings_minor: int
    repair_minor_per_month: int
    repair_max_percent: int
    repair_within_threshold: bool


def compare_costs(estimate: MoneyInput, threshold: int) -> EconomicsResult:
    return EconomicsResult(
        **estimate.model_dump(),
        upfront_savings_minor=estimate.replacement_minor - estimate.repair_minor,
        repair_minor_per_month=(2 * estimate.repair_minor + estimate.additional_months)
        // (2 * estimate.additional_months),
        repair_max_percent=threshold,
        repair_within_threshold=estimate.repair_minor * 100 <= estimate.replacement_minor * threshold,
    )


class Finding(BaseModel):
    component_id: str
    condition: Condition
    suspected: bool
    user_reported_evidence: str | None = None


class Evaluation(BaseModel):
    action: Literal["repair", "replacement", "professional_inspection", "component_recovery", "responsible_recycling"]
    explanation: str
    safety: SafetyResult
    economics: EconomicsResult | None = None
    findings: list[Finding] = Field(default_factory=list)


def evaluate(answers: AssessmentInput, component_ids: list[str], threshold: int) -> Evaluation:
    safety = screen_safety(answers)
    if safety.status == "BLOCKED":
        return Evaluation(action="professional_inspection", explanation=safety.message, safety=safety)
    if safety.status != "CLEAR" or not answers.symptoms or answers.economics is None:
        raise ValueError("Select a device, record symptoms, complete the safety check and enter the three estimates.")

    suspects = set().union(*(SYMPTOM_PARTS.get(symptom, set()) for symptom in answers.symptoms))
    suspects.update(OBSERVATION_PART[observation] for observation in answers.observations)
    findings = []
    for part in component_ids:
        result = answers.tests.get(part)
        findings.append(Finding(
            component_id=part,
            condition=result.condition if result else Condition.UNTESTED,
            suspected=part in suspects and result is None,
            user_reported_evidence=result.evidence if result else None,
        ))

    economics = compare_costs(answers.economics, threshold)
    decision = {"safety": safety, "findings": findings, "economics": economics}
    if answers.goal == "recycle":
        return Evaluation(action="responsible_recycling", explanation=(
            "You selected retirement. Use an electronics recycler that accepts this type of device."
        ), **decision)
    if answers.goal == "recover":
        return Evaluation(action="component_recovery", explanation=(
            "You selected recovery. Record candidates for inspection and individual testing. "
            "A transfer still requires evidence for the receiving device."
        ), **decision)
    if not any(test.condition in (Condition.DEGRADED, Condition.FAILED) for test in answers.tests.values()):
        return Evaluation(action="professional_inspection", explanation=(
            "No independently tested fault was reported. Have a technician confirm the cause and repair scope before committing to a quote."
        ), **decision)
    if economics.repair_within_threshold:
        return Evaluation(action="repair", explanation=(
            f"The reported repair estimate is within {threshold}% of replacement cost. "
            "Review the reported fault and the quoted repair scope before proceeding."
        ), **decision)
    return Evaluation(action="replacement", explanation=(
        f"The reported repair estimate exceeds {threshold}% of replacement cost. "
        "Compare the replacement offer with the repair quote and your useful-life estimate."
    ), **decision)
