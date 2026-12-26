from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

Category = Literal["battery", "ram", "storage", "display", "keyboard", "fan", "motherboard", "wireless"]
Scenario = Literal["live", "demo"]
Condition = Literal["WORKING", "DEGRADED", "FAILED", "UNTESTED", "UNKNOWN", "MISSING"]
Profile = Literal["unspecified", "de-backlit", "internal", "external"]
UUIDText = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$")]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class PartInput(Input):
    id: UUIDText | None = None
    category: Category
    fru: str = Field(default="", max_length=32, pattern=r"^[\w.-]*$")
    profile: Profile = "unspecified"
    identity_evidence: str = Field(default="", max_length=350)
    condition: Condition = "UNKNOWN"
    test_status: Literal["UNTESTED", "SELF_REPORTED", "INDEPENDENT"] = "UNTESTED"
    test_evidence: str = Field(default="", max_length=350)
    required: bool = True
    cost_minor: int = Field(default=0, ge=0, le=100_000_000, strict=True)

    @field_validator("fru")
    @classmethod
    def normalize_fru(cls, value):
        return value.upper()

    @model_validator(mode="after")
    def validate_evidence(self):
        if self.test_status != "UNTESTED" and len(self.test_evidence) < 8:
            raise ValueError("Describe the test and identify its source.")
        if self.test_status != "UNTESTED" and self.condition not in {"WORKING", "DEGRADED", "FAILED"}:
            raise ValueError("A test result must have an observed condition.")
        if self.identity_evidence and (not self.fru or len(self.identity_evidence) < 8):
            raise ValueError("Provide the FRU and describe its label or configuration reference.")
        return self


class AssetInput(Input):
    tag: str = Field(min_length=1, max_length=48, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]*$")
    variant: Literal["20L5", "20L6", "unknown"] = "unknown"
    configuration: str = Field(default="", max_length=350)
    role: Literal["DONOR", "RECIPIENT", "HOLD"]
    safety: Literal["CLEAR", "UNSAFE", "UNKNOWN"] = "UNKNOWN"
    working: bool = Field(default=False, strict=True)
    parts: list[PartInput] = Field(default_factory=list, max_length=8)

    @field_validator("tag")
    @classmethod
    def normalize_tag(cls, value):
        return value.upper()

    @model_validator(mode="after")
    def validate_parts(self):
        if len({part.category for part in self.parts}) != len(self.parts):
            raise ValueError("Register one position per component category.")
        if self.working and self.role == "RECIPIENT":
            raise ValueError("A functioning device cannot be a restoration recipient.")
        if self.working and any(part.required and part.condition in {"FAILED", "MISSING"} for part in self.parts):
            raise ValueError("A functioning device cannot have a failed or missing required part.")
        return self


class Budget(Input):
    scenario: Scenario = "live"
    budget_minor: int = Field(ge=0, le=100_000_000, strict=True)
    currency: Literal["INR", "USD", "EUR", "GBP"] = "INR"


class Confirmation(Input):
    confirmed: bool = Field(strict=True)


class CompatibilityQuery(Input):
    source_id: UUIDText
    slot_id: UUIDText
    scenario: Scenario = "live"
