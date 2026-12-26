import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError, OperationalError

from partloop.config import Settings
from partloop.main import create_app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app(Settings("sqlite://", ("http://localhost:3000",)))
        self.client = self.enterContext(TestClient(self.app))

    def test_health_queries_database(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "service": "partloop-api", "status": "ok", "database": "reachable",
        })

    def test_database_failure_returns_service_unavailable(self):
        error = OperationalError("SELECT 1", {}, Exception("test database failure"))
        with patch.object(self.app.state.engine, "connect", side_effect=error):
            with self.assertLogs("partloop.health", level="ERROR"):
                response = self.client.get("/health")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "service_unavailable")

    def test_schema_and_foreign_keys(self):
        engine = self.app.state.engine
        self.assertEqual(set(inspect(engine).get_table_names()), {
            "devices", "components", "assessments", "compatibility_decisions", "secondlife_assessments", "recovery_donors", "recovery_assets", "recovery_passports", "recovery_plans", "partloop_recovery_version",
        })
        with engine.begin() as connection:
            with self.assertRaises(IntegrityError):
                connection.execute(text(
                    "INSERT INTO components (device_id, part_number, category) VALUES (99, 'A', 'display')"
                ))

    def test_compatibility_defaults_to_unknown_and_requires_review(self):
        with self.app.state.engine.begin() as connection:
            connection.execute(text("INSERT INTO devices VALUES (1, 'Fixture', 'A', '1')"))
            connection.execute(text("INSERT INTO components VALUES (1, 1, 'A', 'display')"))
            connection.execute(text(
                "INSERT INTO compatibility_decisions (source_component_id, target_device_id) VALUES (1, 1)"
            ))
            self.assertEqual(connection.scalar(text("SELECT status FROM compatibility_decisions")), "UNKNOWN")
            with self.assertRaises(IntegrityError):
                connection.execute(text("UPDATE compatibility_decisions SET status = 'VERIFIED'"))

    def test_cors_allowlist(self):
        allowed = self.client.get("/health", headers={"Origin": "http://localhost:3000"})
        denied = self.client.get("/health", headers={"Origin": "http://example.test"})
        self.assertEqual(allowed.headers["access-control-allow-origin"], "http://localhost:3000")
        self.assertNotIn("access-control-allow-origin", denied.headers)

    def test_openapi_and_not_found(self):
        self.assertIn("/health", self.client.get("/openapi.json").json()["paths"])
        response = self.client.get("/missing")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["code"], "not_found")
