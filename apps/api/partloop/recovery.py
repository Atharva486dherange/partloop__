from datetime import datetime, timezone
from functools import lru_cache
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .assessment_models import RecoveryDonor, SecondLifeAssessment
from .recovery_compatibility import compatibility, graph_for
from .recovery_models import Asset, Passport, Plan
from .recovery_schema import AssetInput, Budget, CompatibilityQuery, Confirmation, Scenario
from .recovery_solver import SolverError, compare_plans
from .recovery_store import asset_record, demo_assets, find_asset, inventory, passport_record, save_asset

router = APIRouter(prefix="/v1/recovery", tags=["Recovery Lab"])


@lru_cache(maxsize=1)
def demo_preview():
    """Run the solver on the bundled fixture without opening the workspace database."""
    assets = []
    for record in demo_assets():
        asset = record.model_dump()
        asset["id"] = asset["tag"]
        for part in asset["parts"]:
            part["id"] = f"{asset['tag']}:{part['category']}"
        assets.append(asset)
    budget = 40_000
    result = compare_plans(assets, budget)
    preview = {"asset_count": len(assets), "budget_minor": budget}
    for strategy in ("baseline", "optimized"):
        outcome = result[strategy]
        preview[strategy] = {
            "restored": outcome["restored"],
            "cost_minor": outcome["cost_minor"],
            "transfers": [
                {"donor": transfer["donor_id"], "recipient": transfer["recipient_id"], "category": transfer["category"]}
                for transfer in outcome["transfers"]
            ],
        }
    return preview


@router.get("/demo/preview")
def get_demo_preview():
    try:
        return demo_preview()
    except SolverError as error:
        raise HTTPException(503, "The demo preview is temporarily unavailable.") from error


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def begin_write(session):
    session.execute(text("BEGIN IMMEDIATE"))


def plan_record(plan):
    return {"id": plan.id, "scenario": plan.scenario, "created_at": plan.created_at,
            "completed_at": plan.completed_at, **plan.payload}


def find_plan(session, plan_id):
    plan = session.get(Plan, str(plan_id))
    if plan is None:
        raise HTTPException(404, "Recovery report was not found.")
    return plan


@router.get("/inventory")
def get_inventory(request: Request, scenario: Scenario = "live"):
    with Session(request.app.state.engine) as session:
        return inventory(session, scenario)


@router.post("/inventory", status_code=201)
def add_inventory(values: AssetInput, request: Request, scenario: Scenario = "live"):
    with Session(request.app.state.engine) as session:
        begin_write(session)
        result = save_asset(session, values, scenario)
        session.commit()
        return result


@router.get("/inventory/{asset_id}")
def get_asset(asset_id: UUID, request: Request):
    with Session(request.app.state.engine) as session:
        return asset_record(session, find_asset(session, str(asset_id)))


@router.put("/inventory/{asset_id}")
def update_asset(asset_id: UUID, values: AssetInput, request: Request):
    with Session(request.app.state.engine) as session:
        begin_write(session)
        asset = find_asset(session, str(asset_id))
        result = save_asset(session, values, asset.scenario, asset=asset)
        session.commit()
        return result


@router.delete("/inventory/{asset_id}")
def remove_asset(asset_id: UUID, values: Confirmation, request: Request):
    if not values.confirmed:
        raise HTTPException(422, "Confirm before archiving an asset.")
    with Session(request.app.state.engine) as session:
        begin_write(session)
        asset = find_asset(session, str(asset_id))
        asset.active = False
        session.commit()
        return {"archived": str(asset_id)}


@router.post("/import/{assessment_id}")
def import_donor(assessment_id: UUID, request: Request):
    origin = str(assessment_id)
    with Session(request.app.state.engine) as session:
        begin_write(session)
        existing = session.scalar(select(Asset).where(Asset.origin == origin))
        if existing:
            if not existing.active:
                raise HTTPException(409, "This handover was already imported and archived.")
            return asset_record(session, existing)
        donor = session.get(RecoveryDonor, origin)
        assessment = session.get(SecondLifeAssessment, origin)
        if donor is None or assessment is None or assessment.result is None:
            raise HTTPException(404, "No completed SecondLife donor handover was found.")
        if assessment.result["safety"]["status"] != "CLEAR":
            raise HTTPException(409, "The SecondLife safety screen blocks this import.")
        values = AssetInput(tag="SL-" + origin, variant=donor.device["selected_variant"] or "unknown",
                            role="DONOR", safety="UNKNOWN", configuration="Imported from SecondLife",
                            parts=[{"category": part["id"], "fru": part["part_number"] or "",
                                    "condition": part["condition"],
                                    "test_status": "SELF_REPORTED" if part["user_reported_evidence"] else "UNTESTED",
                                    "test_evidence": part["user_reported_evidence"] or ""}
                                   for part in donor.components])
        result = save_asset(session, values, "live", origin=origin)
        session.commit()
        return result


@router.get("/passports/{part_id}")
def get_passport(part_id: UUID, request: Request):
    with Session(request.app.state.engine) as session:
        part = session.get(Passport, str(part_id))
        if part is None or part.details["condition"] == "MISSING":
            raise HTTPException(404, "Component passport was not found.")
        return passport_record(part)


@router.post("/compatibility")
def evaluate_compatibility(query: CompatibilityQuery, request: Request):
    with Session(request.app.state.engine) as session:
        assets = inventory(session, query.scenario)
        parts = {part["id"]: (asset, part) for asset in assets for part in asset["parts"]}
        if query.source_id not in parts or query.slot_id not in parts:
            raise HTTPException(404, "The source or destination is missing from this inventory.")
        donor, source = parts[query.source_id]
        recipient, target = parts[query.slot_id]
        return compatibility(donor, source, recipient, target).record()


@router.get("/graph")
def get_graph(request: Request, scenario: Scenario = "live", plan_id: UUID | None = None):
    with Session(request.app.state.engine) as session:
        assets = find_plan(session, plan_id).payload["inventory"] if plan_id else inventory(session, scenario)
    return {"assets": assets, "edges": graph_for(assets)}


def compute(request, values, baseline_only=False):
    with Session(request.app.state.engine) as session:
        snapshot = inventory(session, values.scenario)
    try:
        return snapshot, compare_plans(snapshot, values.budget_minor, baseline_only=baseline_only)
    except SolverError as error:
        raise HTTPException(503, "The recovery solver could not produce a validated plan.") from error


@router.post("/baseline")
def baseline(values: Budget, request: Request):
    _, result = compute(request, values, baseline_only=True)
    return result["baseline"]


@router.post("/plans", status_code=201)
def optimize(values: Budget, request: Request):
    snapshot, result = compute(request, values)
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        plan = Plan(id=str(uuid4()), scenario=values.scenario, created_at=now(),
                    payload={"inventory": snapshot, "budget_minor": values.budget_minor, "currency": values.currency,
                             **result})
        session.add(plan)
        session.commit()
        return plan_record(plan)


@router.get("/plans")
def list_plans(request: Request, scenario: Scenario = "live"):
    with Session(request.app.state.engine) as session:
        rows = session.scalars(select(Plan).where(Plan.scenario == scenario).order_by(
            Plan.created_at.desc(), Plan.id.desc()).limit(50))
        return [{"id": row.id, "created_at": row.created_at, "completed_at": row.completed_at,
                 "restored": row.payload["optimized"]["restored"]} for row in rows]


@router.get("/plans/{plan_id}")
@router.get("/reports/{plan_id}")
def get_plan(plan_id: UUID, request: Request):
    with Session(request.app.state.engine) as session:
        return plan_record(find_plan(session, plan_id))


@router.post("/plans/{plan_id}/confirm")
def confirm_plan(plan_id: UUID, values: Confirmation, request: Request):
    if not values.confirmed:
        raise HTTPException(422, "Confirm completion only after every listed physical transfer is complete.")
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        begin_write(session)
        plan = find_plan(session, plan_id)
        if plan.completed_at:
            return plan_record(plan)
        transfers = plan.payload["optimized"]["transfers"]
        if not transfers:
            raise HTTPException(409, "This plan has no transfers to confirm.")
        current = inventory(session, plan.scenario)
        if current != plan.payload["inventory"]:
            raise HTTPException(409, "Inventory has changed since this plan. Generate a new plan before recording transfers.")
        eligible = {(edge["source_id"], edge["slot_id"]) for edge in graph_for(current) if edge["eligible"]}
        timestamp = now()
        for edge in transfers:
            if (edge["source_id"], edge["slot_id"]) not in eligible:
                raise HTTPException(409, "A proposed transfer is no longer eligible.")
            part = session.get(Passport, edge["source_id"])
            slot = session.get(Passport, edge["slot_id"])
            donor = session.get(Asset, edge["donor_id"])
            slot.active = False
            part.asset_id = slot.asset_id
            part.details = {**part.details, "required": slot.details["required"], "cost_minor": slot.details["cost_minor"]}
            part.history = [*part.history, {"plan_id": plan.id, "from": edge["donor_id"],
                                           "to": edge["recipient_id"], "confirmed_at": timestamp}]
            if edge["damages_donor"]:
                donor.details = {**donor.details, "working": False}
        for asset_id in {edge["recipient_id"] for edge in transfers}:
            recipient = session.get(Asset, asset_id)
            recipient.details = {**recipient.details, "role": "HOLD", "working": True}
        plan.completed_at = timestamp
        session.commit()
        return plan_record(plan)


@router.post("/demo/reset")
def reset_demo(values: Confirmation, request: Request):
    if not values.confirmed:
        raise HTTPException(422, "Confirm before replacing the demonstration inventory.")
    with Session(request.app.state.engine) as session:
        begin_write(session)
        for asset in session.scalars(select(Asset).where(Asset.scenario == "demo", Asset.active)):
            asset.active = False
            asset.tag = f"ARCHIVE-{asset.id}"
        session.flush()
        for asset in demo_assets():
            save_asset(session, asset, "demo")
        result = inventory(session, "demo")
        session.commit()
        return result
