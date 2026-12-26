from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import text

from partloop.config import Settings
from partloop.db import create_database_engine
from partloop.main import create_app
from partloop.models import Assessment, Base, CompatibilityDecision, Component, Device


class SecondLifeTests(unittest.TestCase):
    def setUp(self):
        self.settings = Settings("sqlite://", ())
        self.client = self.enterContext(TestClient(create_app(self.settings)))
        self.answers = {
            "device_id": "thinkpad-t480",
            "variant": "20L5",
            "symptoms": ["overheating"],
            "safety_checked": True,
            "observations": ["fan_noise"],
            "economics": {
                "currency": "INR", "repair_minor": 125000,
                "replacement_minor": 200000, "additional_months": 12,
            },
        }

    def create(self, answers=None):
        response = self.client.post("/v1/assessments", json=answers if answers is not None else self.answers)
        self.assertEqual(response.status_code, 201, response.text)
        return "/v1/assessments/" + response.json()["id"]

    def test_catalogue_search_and_component_provenance(self):
        results = self.client.get("/v1/devices", params={"q": "lenovo 20L6"}).json()
        self.assertEqual([item["id"] for item in results], ["thinkpad-t480"])
        self.assertEqual(self.client.get("/v1/devices?q=dell").json(), [])
        device = self.client.get("/v1/devices/thinkpad-t480").json()
        parts = self.client.get("/v1/devices/thinkpad-t480/components").json()
        self.assertEqual(len(parts), 8)
        self.assertEqual(parts, device["components"])
        for part in parts:
            self.assertEqual(part["compatibility"], "UNKNOWN")
            self.assertTrue(all(device["sources"][source]["url"].startswith("https://")
                                for source in part["source_ids"]))
        self.assertEqual(self.client.get("/v1/devices/missing").status_code, 404)

    def test_suspected_fault_and_exact_costs(self):
        url = self.create()
        result = self.client.post(url + "/evaluate").json()["result"]
        self.assertEqual(result["action"], "professional_inspection")
        fan = next(part for part in result["findings"] if part["component_id"] == "fan")
        self.assertTrue(fan["suspected"])
        self.assertEqual(fan["condition"], "UNTESTED")
        self.assertEqual(result["economics"]["upfront_savings_minor"], 75000)
        self.assertEqual(result["economics"]["repair_minor_per_month"], 10417)
        self.assertEqual(self.client.get(url).json()["result"], result)

    def test_reported_tests_and_threshold(self):
        self.answers["tests"] = {"fan": {"condition": "FAILED", "evidence": "Technician documented failed fan."}}
        url = self.create()
        result = self.client.post(url + "/evaluate").json()["result"]
        self.assertEqual(result["action"], "repair")
        fan = next(part for part in result["findings"] if part["component_id"] == "fan")
        self.assertFalse(fan["suspected"])
        self.assertEqual(fan["condition"], "FAILED")
        self.answers["economics"]["repair_minor"] = 160001
        update = self.client.put(url, json=self.answers)
        self.assertEqual(update.status_code, 200)
        self.assertIsNone(update.json()["result"])
        self.assertEqual(self.client.post(url + "/evaluate").json()["result"]["action"], "replacement")

    def test_hazards_override_estimate_and_block_handover(self):
        for hazard in ("swelling", "smoke", "burning", "liquid", "electrical"):
            with self.subTest(hazard=hazard):
                answers = {**self.answers, "hazards": [hazard], "goal": "recover"}
                safety = self.client.post("/v1/safety-screen", json={"safety_checked": True, "hazards": [hazard]})
                self.assertEqual(safety.json()["status"], "BLOCKED")
                url = self.create(answers)
                result = self.client.post(url + "/evaluate").json()["result"]
                self.assertEqual(result["action"], "professional_inspection")
                self.assertEqual(result["findings"], [])
                self.assertIsNone(result["economics"])
                self.assertEqual(self.client.post(url + "/donor", json={"confirmed": True}).status_code, 409)

    def test_incomplete_and_invalid_inputs(self):
        url = self.create({"device_id": "thinkpad-t480"})
        response = self.client.post(url + "/evaluate")
        self.assertEqual(response.status_code, 422)
        self.assertIsNone(self.client.get(url).json()["result"])
        self.assertEqual(self.client.post("/v1/safety-screen", json={}).json()["status"], "PENDING")
        for invalid in (
            {"variant": "unlisted"}, {"tests": {"wrong": {"condition": "FAILED", "evidence": "Long enough"}}},
            {"symptoms": ["none", "display"]}, {"observations": ["invented"]},
        ):
            self.assertEqual(self.client.put(url, json={**self.answers, **invalid}).status_code, 422)
        costs = self.answers["economics"]
        for invalid in ({"repair_minor": -1}, {"replacement_minor": 0}, {"repair_minor": 2.5}, {"additional_months": 0}):
            response = self.client.post("/v1/repair-economics", json={**costs, **invalid})
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.json()["code"], "invalid_input")
        self.assertEqual(self.client.get("/v1/assessments/invalid").status_code, 422)

    def test_confirmed_handover_is_idempotent_and_locks_assessment(self):
        self.answers["goal"] = "recover"
        url = self.create()
        self.assertEqual(self.client.post(url + "/donor", json={"confirmed": True}).status_code, 409)
        self.assertEqual(self.client.post(url + "/evaluate").json()["result"]["action"], "component_recovery")
        self.assertEqual(self.client.post(url + "/donor", json={"confirmed": False}).status_code, 422)
        donor = self.client.post(url + "/donor", json={"confirmed": True}).json()
        self.assertEqual(donor, self.client.post(url + "/donor", json={"confirmed": True}).json())
        self.assertEqual(self.client.get("/v1/recovery/donors").json(), [donor])
        self.assertEqual(donor["variant"], "20L5")
        self.assertEqual({part["condition"] for part in donor["components"]}, {"UNTESTED"})
        self.assertEqual({part["compatibility"] for part in donor["components"]}, {"UNKNOWN"})
        self.assertEqual(self.client.put(url, json=self.answers).status_code, 409)

    def test_recycling_and_zero_cost_are_supported(self):
        self.answers["goal"] = "recycle"
        self.answers["economics"]["repair_minor"] = 0
        result = self.client.post(self.create() + "/evaluate").json()["result"]
        self.assertEqual(result["action"], "responsible_recycling")
        self.assertEqual(result["economics"]["repair_minor_per_month"], 0)

    def test_phase_one_rows_and_phase_two_results_survive_restart(self):
        with TemporaryDirectory() as directory:
            settings = Settings(f"sqlite:///{(Path(directory) / 'previous.sqlite3').as_posix()}", ())
            engine = create_database_engine(settings.database_url)
            Base.metadata.create_all(engine, tables=[
                Device.__table__, Component.__table__, Assessment.__table__, CompatibilityDecision.__table__,
            ])
            with engine.begin() as connection:
                connection.execute(text("INSERT INTO assessments VALUES (1, NULL, 'Existing record')"))
            engine.dispose()
            with TestClient(create_app(settings)) as api:
                saved = api.post("/v1/assessments", json=self.answers).json()
                url = "/v1/assessments/" + saved["id"]
                self.assertEqual(api.post(url + "/evaluate").status_code, 200)
                self.assertEqual(api.post(url + "/donor", json={"confirmed": True}).status_code, 200)
            restarted = create_app(settings)
            with TestClient(restarted) as api:
                self.assertEqual(api.get(url).json()["result"]["action"], "professional_inspection")
                self.assertEqual(len(api.get("/v1/recovery/donors").json()), 1)
                with restarted.state.engine.connect() as connection:
                    self.assertEqual(connection.scalar(text("SELECT reported_symptoms FROM assessments")), "Existing record")
