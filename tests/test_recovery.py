from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from partloop.config import Settings
from partloop.main import create_app
from partloop.recovery_solver import SolverError, compare_plans

ROOT = "/v1/recovery/"


def part(category="keyboard", condition="WORKING", *, fru=None, cost=18000, independent=True):
    return {"category": category, "fru": fru or ("01HX431" if category == "keyboard" else "01AV421"),
            "condition": condition, "profile": "de-backlit" if category == "keyboard" else "internal",
            "identity_evidence": "Exact label or configuration lookup",
            "test_status": ("INDEPENDENT" if independent else "SELF_REPORTED") if condition == "WORKING" else "UNTESTED",
            "test_evidence": "External technician bench record" if condition == "WORKING" else "",
            "cost_minor": cost}


def asset(tag, role, parts, **options):
    return {"tag": tag, "variant": "20L5", "role": role, "parts": parts, **{"safety": "CLEAR", **options}}


class RecoveryTests(TestCase):
    def setUp(self):
        self.api = self.enterContext(TestClient(create_app(Settings("sqlite://", ()))))

    def register(self, values):
        response = self.api.post(ROOT + "inventory", json=values)
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def plan(self, amount=40000, scenario="live"):
        response = self.api.post(ROOT + "plans", json={"budget_minor": amount, "scenario": scenario})
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_demo_and_real_solver_outperform_baseline(self):
        response = self.api.post(ROOT + "demo/reset", json={"confirmed": True})
        self.assertEqual(len(response.json()), 12)
        plan = self.plan(scenario="demo")
        self.assertEqual(plan["solver"]["status"], "OPTIMAL")
        self.assertEqual((plan["baseline"]["restored"], plan["optimized"]["restored"]), (1, 2))
        self.assertEqual((plan["baseline"]["cost_minor"], plan["optimized"]["cost_minor"]), (40000, 40000))
        self.assertEqual(len({edge["source_id"] for edge in plan["optimized"]["transfers"]}), 2)
        self.assertTrue(all(edge["eligible"] and edge["status"] == "VERIFIED" for edge in plan["optimized"]["transfers"]))
        baseline = self.api.post(ROOT + "baseline", json={"scenario": "demo", "budget_minor": 40000})
        self.assertEqual(baseline.json(), plan["baseline"])
        self.assertEqual(self.plan(scenario="demo")["optimized"], plan["optimized"])
        self.assertEqual(self.api.get(ROOT + "inventory").json(), [])

    def test_competing_recipients_budget_and_equal_results(self):
        self.register(asset("A", "RECIPIENT", [part(condition="FAILED")]))
        self.register(asset("B", "RECIPIENT", [part(condition="MISSING")]))
        self.register(asset("D", "DONOR", [part()]))
        affordable = self.plan(18000)
        self.assertEqual((affordable["baseline"]["restored"], affordable["optimized"]["restored"]), (1, 1))
        self.assertEqual(len(affordable["optimized"]["transfers"]), 1)
        self.assertEqual(self.plan(17999)["optimized"]["restored"], 0)

    def test_primary_and_secondary_priorities(self):
        self.register(asset("A", "RECIPIENT", [part(condition="FAILED", cost=200)]))
        self.register(asset("B", "RECIPIENT", [part(condition="FAILED", cost=100)]))
        self.register(asset("C", "DONOR", [part()], working=True))
        self.register(asset("D", "DONOR", [part()]))
        selected = self.plan(150)["optimized"]
        self.assertEqual(selected["restored"], 1)
        self.assertEqual(selected["cost_minor"], 100)
        self.assertFalse(selected["transfers"][0]["damages_donor"])

    def test_evidence_unknown_incompatible_unverified_and_unsafe_excluded(self):
        recipient = self.register(asset("A", "RECIPIENT", [part(condition="FAILED")]))
        untested = self.register(asset("B", "DONOR", [part(independent=False)]))
        unknown = self.register(asset("C", "DONOR", [part(fru="OTHER")]))
        self.register(asset("D", "DONOR", [part()], safety="UNSAFE"))
        incompatible = part()
        incompatible["profile"] = "internal"
        mismatch = self.register(asset("E", "DONOR", [incompatible]))
        graph = self.api.get(ROOT + "graph").json()
        self.assertEqual({edge["status"] for edge in graph["edges"]}, {"VERIFIED", "UNKNOWN", "INCOMPATIBLE"})
        self.assertFalse(any(edge["eligible"] for edge in graph["edges"]))
        for device, expected in ((untested, "VERIFIED"), (unknown, "UNKNOWN"), (mismatch, "INCOMPATIBLE")):
            result = self.api.post(ROOT + "compatibility", json={
                "source_id": device["parts"][0]["id"], "slot_id": recipient["parts"][0]["id"],
            })
            self.assertEqual(result.json()["status"], expected)
            self.assertTrue(result.json()["sources"])
        self.assertEqual(self.plan()["optimized"]["restored"], 0)

    def test_all_required_positions_must_be_resolved(self):
        self.register(asset("A", "RECIPIENT", [part(condition="FAILED"), part("battery", "MISSING")]))
        self.register(asset("B", "DONOR", [part()]))
        plan = self.plan()["optimized"]
        self.assertEqual((plan["restored"], plan["reused"]), (0, 0))
        self.assertEqual(plan["transfers"], [])

    def test_confirm_movement_donor_impact_history_and_roundtrip(self):
        target = self.register(asset("A", "RECIPIENT", [part(condition="FAILED")]))
        source = self.register(asset("B", "DONOR", [part()], working=True))
        plan = self.plan()
        self.assertEqual(next(row["after"] for row in plan["optimized"]["assets"] if row["tag"] == "B"),
                         "Loses required part")
        path = ROOT + "plans/" + plan["id"] + "/confirm"
        self.assertEqual(self.api.post(path, json={"confirmed": False}).status_code, 422)
        confirmed = self.api.post(path, json={"confirmed": True})
        self.assertEqual(confirmed.status_code, 200, confirmed.text)
        self.assertTrue(confirmed.json()["completed_at"])
        self.assertEqual(confirmed.json(), self.api.post(path, json={"confirmed": True}).json())
        moved = self.api.get(ROOT + "passports/" + source["parts"][0]["id"]).json()
        self.assertEqual(moved["source_id"], source["id"])
        self.assertEqual(moved["asset_id"], target["id"])
        self.assertEqual(len(moved["history"]), 1)
        self.assertFalse(self.api.get(ROOT + "inventory/" + source["id"]).json()["working"])
        self.assertTrue(self.api.get(ROOT + "inventory/" + target["id"]).json()["working"])
        self.assertEqual(confirmed.json(), self.api.get(ROOT + "reports/" + plan["id"]).json())

    def test_stale_plan_blocks_after_archive_and_rejects_duplicate_asset(self):
        self.register(asset("A", "RECIPIENT", [part(condition="FAILED")]))
        source = self.register(asset("B", "DONOR", [part()]))
        self.assertEqual(self.api.post(ROOT + "inventory", json=asset("b", "DONOR", [])).status_code, 409)
        report = self.plan()
        self.assertEqual(self.api.request("DELETE", ROOT + "inventory/" + source["id"],
                                          json={"confirmed": True}).status_code, 200)
        self.assertEqual(self.api.post(ROOT + f'plans/{report["id"]}/confirm',
                                       json={"confirmed": True}).status_code, 409)

    def test_demo_reset_preserves_live_inventory_and_saved_reports(self):
        self.register(asset("LIVE-01", "HOLD", []))
        self.api.post(ROOT + "demo/reset", json={"confirmed": True})
        old_plan = self.plan(scenario="demo")
        response = self.api.post(ROOT + "demo/reset", json={"confirmed": True})
        self.assertEqual(len(response.json()), 12)
        self.assertEqual(len(self.api.get(ROOT + "inventory").json()), 1)
        self.assertEqual(self.api.get(ROOT + "reports/" + old_plan["id"]).json(), old_plan)
        self.assertEqual(self.api.post(ROOT + f'plans/{old_plan["id"]}/confirm',
                                       json={"confirmed": True}).status_code, 409)

    def test_secondlife_import_is_idempotent_and_requires_review(self):
        response = self.api.post("/v1/assessments", json={
            "device_id": "thinkpad-t480", "variant": "20L6", "symptoms": ["keyboard"], "safety_checked": True,
            "tests": {"keyboard": {"condition": "WORKING", "evidence": "User noted keys working"}},
            "economics": {"currency": "INR", "repair_minor": 1000, "replacement_minor": 2000,
                          "additional_months": 6}, "goal": "recover",
        })
        assessment = "/v1/assessments/" + response.json()["id"]
        self.api.post(assessment + "/evaluate")
        self.api.post(assessment + "/donor", json={"confirmed": True})
        identifier = response.json()["id"]
        imported = self.api.post(ROOT + "import/" + identifier).json()
        self.assertEqual(imported, self.api.post(ROOT + "import/" + identifier).json())
        self.assertEqual(imported["safety"], "UNKNOWN")
        keyboard = next(part for part in imported["parts"] if part["category"] == "keyboard")
        self.assertEqual((keyboard["condition"], keyboard["test_status"]), ("WORKING", "SELF_REPORTED"))

    def test_invalid_input_empty_inventory_and_solver_failure(self):
        self.assertEqual(self.api.post(ROOT + "plans", json={"budget_minor": -1}).status_code, 422)
        self.assertEqual(self.api.post(ROOT + "inventory", json=asset("B", "DONOR", [part(), part()])).status_code, 422)
        empty = self.plan()
        self.assertEqual(empty["optimized"]["restored"], 0)
        self.assertEqual(empty["solver"]["status"], "OPTIMAL")
        with patch("partloop.recovery.compare_plans", side_effect=SolverError("invalid model")):
            self.assertEqual(self.api.post(ROOT + "plans", json={"budget_minor": 1}).status_code, 503)
        self.assertEqual(len(self.api.get(ROOT + "plans").json()), 1)

    def test_time_limit_returns_feasible_baseline_and_restart_persists(self):
        with TemporaryDirectory() as directory:
            settings = Settings(f"sqlite:///{(Path(directory) / 'phase3.sqlite3').as_posix()}", ())
            with TestClient(create_app(settings)) as api:
                assets = api.post(ROOT + "demo/reset", json={"confirmed": True}).json()
                fallback = compare_plans(assets, 40000, time_limit=0)
                self.assertEqual(fallback["solver"]["status"], "FEASIBLE")
                self.assertEqual(fallback["optimized"], fallback["baseline"])
                report = api.post(ROOT + "plans", json={"budget_minor": 40000, "scenario": "demo"}).json()
            with TestClient(create_app(settings)) as api:
                self.assertEqual(api.get(ROOT + "reports/" + report["id"]).json(), report)
                self.assertEqual(len(api.get(ROOT + "inventory?scenario=demo").json()), 12)
