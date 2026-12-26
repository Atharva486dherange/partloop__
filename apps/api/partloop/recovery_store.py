from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select

from .recovery_compatibility import part_documentation
from .recovery_models import Asset, Passport
from .recovery_schema import AssetInput


def asset_record(session, asset):
    parts = session.scalars(select(Passport).where(Passport.asset_id == asset.id, Passport.active)
                            .order_by(Passport.id))
    return {"id": asset.id, "tag": asset.tag, "scenario": asset.scenario, "origin": asset.origin,
            **asset.details, "parts": [passport_record(part) for part in parts]}


def passport_record(part):
    info = part.details
    return {"id": part.id, "source_id": part.source_id, "asset_id": part.asset_id,
            "active": part.active, **info, "history": part.history, **part_documentation(info)}


def inventory(session, scenario):
    assets = session.scalars(select(Asset).where(Asset.scenario == scenario, Asset.active).order_by(Asset.tag))
    return [asset_record(session, asset) for asset in assets]


def find_asset(session, asset_id):
    asset = session.get(Asset, asset_id)
    if asset is None or not asset.active:
        raise HTTPException(404, "Inventory device was not found.")
    return asset


def save_asset(session, values: AssetInput, scenario, asset=None, origin=None):
    duplicate = session.scalar(select(Asset).where(Asset.scenario == scenario, Asset.tag == values.tag))
    if duplicate and (asset is None or duplicate.id != asset.id):
        raise HTTPException(409, "This asset ID has already been assigned in this workspace.")
    if asset is None:
        if len(inventory(session, scenario)) >= 60:
            raise HTTPException(422, "The workspace supports up to 60 active assets.")
        asset = Asset(id=str(uuid4()), scenario=scenario, tag=values.tag, origin=origin, active=True)
        session.add(asset)
    asset.tag = values.tag
    asset.details = values.model_dump(exclude={"tag", "parts"})
    session.flush()
    existing = {part.id: part for part in session.scalars(select(Passport).where(
        Passport.asset_id == asset.id, Passport.active))}
    for value in values.parts:
        details = value.model_dump(exclude={"id"})
        if value.id is not None:
            part = existing.pop(value.id, None)
            if not part or part.details["category"] != value.category:
                raise HTTPException(422, "This passport does not belong to the device and position being edited.")
            if part.history and (part.details["fru"] != value.fru or value.condition == "MISSING"):
                raise HTTPException(409, "Keep the transferred passport's identity or register a separate replacement.")
        else:
            part = Passport(id=str(uuid4()), asset_id=asset.id, source_id=asset.id, active=True, history=[])
            session.add(part)
        part.details = details
    for part in existing.values():
        part.active = False
    session.flush()
    return asset_record(session, asset)


def demo_assets():
    def part(category, condition, *, unknown=False, reported=False):
        fru, profile = ("01HX431", "de-backlit") if category == "keyboard" else ("01AV421", "internal")
        return {"category": category, "fru": "UNKNOWN-FRU" if unknown else fru, "profile": profile,
                "identity_evidence": "Synthetic exact label or original configuration record",
                "condition": condition,
                "test_status": ("SELF_REPORTED" if reported else "INDEPENDENT") if condition == "WORKING" else "UNTESTED",
                "test_evidence": "Synthetic independent bench-test record" if condition == "WORKING" and not reported
                else "Synthetic operator observation" if reported else "", "cost_minor": 18000 if category == "keyboard" else 22000}

    def asset(tag, role, parts, **details):
        return AssetInput(tag="DEMO-" + tag, variant="20L5", role=role,
                          configuration="Synthetic T480 recovery scenario", parts=parts,
                          **{"safety": "CLEAR", **details})

    return [
        asset("01", "RECIPIENT", [part("keyboard", "FAILED"), part("battery", "FAILED")]),
        asset("02", "RECIPIENT", [part("keyboard", "FAILED")]),
        asset("03", "RECIPIENT", [part("battery", "MISSING")]),
        asset("04", "RECIPIENT", [part("keyboard", "MISSING", unknown=True)]),
        asset("05", "RECIPIENT", [part("keyboard", "FAILED")], safety="UNSAFE"),
        asset("06", "RECIPIENT", [part("fan", "FAILED")]),
        asset("07", "DONOR", [part("keyboard", "WORKING")]),
        asset("08", "DONOR", [part("battery", "WORKING")]),
        asset("09", "DONOR", [part("keyboard", "WORKING", reported=True)]),
        asset("10", "DONOR", [part("battery", "WORKING")], safety="UNSAFE"),
        asset("11", "DONOR", [part("keyboard", "WORKING", unknown=True)]),
        asset("12", "HOLD", [part("keyboard", "UNTESTED")], safety="UNKNOWN"),
    ]
