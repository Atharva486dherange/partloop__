from datetime import date
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, Field, HttpUrl

from .config import ROOT


class Source(BaseModel):
    title: str
    url: HttpUrl


class CatalogComponent(BaseModel):
    id: str
    name: str
    interface_form: str
    specification: str
    constraint: str
    source_ids: list[str]
    part_number: str | None
    reference_frus: list[str] = Field(default_factory=list)
    verification: Literal["VERIFIED"]
    compatibility: Literal["UNKNOWN"]


class DeviceSummary(BaseModel):
    id: str
    manufacturer: str
    model: str
    variants: list[str]
    illustration: str
    verification: Literal["VERIFIED"]
    verified_on: date
    summary: str


class CatalogDevice(DeviceSummary):
    sources: dict[str, Source]
    components: list[CatalogComponent]


@lru_cache
def get_catalogue() -> dict[str, CatalogDevice]:
    devices = [
        CatalogDevice.model_validate_json(source.read_text(encoding="utf-8"))
        for source in sorted((ROOT / "data").glob("*.json"))
    ]
    catalogue = {device.id: device for device in devices}
    if not catalogue or len(catalogue) != len(devices):
        raise ValueError("The device catalogue must have unique entries.")
    for device in devices:
        if len({part.id for part in device.components}) != len(device.components):
            raise ValueError(f"Duplicate component in {device.id}")
        if any(not part.source_ids or set(part.source_ids) - device.sources.keys()
               for part in device.components):
            raise ValueError(f"Missing component source in {device.id}")
    return catalogue
