"""Automated tests for VIDOO OMP Google Flow image generation provider integration."""
import unittest
import os
import json
import tempfile
import sys
import subprocess

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from omp_flow_adapter import health_check, run_omp_flow
import omp_flow_adapter

class TestOMPGoogleFlowIntegration(unittest.TestCase):
    def test_health_check_structure(self):
        result = health_check()
        self.assertIn("ok", result)
        self.assertIn("checks", result)
        self.assertIn("skill_root_exists", result["checks"])
        self.assertIn("executor_exists", result["checks"])

    def test_dry_run_execution(self):
        with tempfile.TemporaryDirectory() as directory:
            original_db = omp_flow_adapter.DEFAULT_DB_PATH
            omp_flow_adapter.DEFAULT_DB_PATH = os.path.join(directory, "jobs.sqlite")
            # Test dry-run via executor directly or adapter
            job_id = "test-job-001"
            try:
                out = run_omp_flow(
                    job_id=job_id,
                    prompt="Master character close-up test prompt for BUDI",
                    model="Nano Banana 2.1",
                    aspect_ratio="16:9",
                    resolution="1K",
                    dry_run=True
                )
                self.assertTrue(out)
            finally:
                omp_flow_adapter.DEFAULT_DB_PATH = original_db

    def test_stdin_adapter_uses_skill_executor(self):
        with tempfile.TemporaryDirectory() as directory:
            env = {**os.environ, "FLOW_DB_PATH": os.path.join(directory, "jobs.sqlite")}
            result = subprocess.run(
                [sys.executable, omp_flow_adapter.__file__],
                input=json.dumps({"job_id": "stdin-dry-run", "prompt": "Original test image", "dry_run": True}),
                text=True, capture_output=True, env=env, timeout=30,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("stdin-dry-run.png", result.stdout)

if __name__ == "__main__":
    unittest.main()
