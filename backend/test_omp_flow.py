"""Automated tests for VIDOO OMP Google Flow image generation provider integration."""
import unittest
import os
import json
import tempfile
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from omp_flow_adapter import health_check, run_omp_flow

class TestOMPGoogleFlowIntegration(unittest.TestCase):
    def test_health_check_structure(self):
        result = health_check()
        self.assertIn("ok", result)
        self.assertIn("checks", result)
        self.assertIn("skill_root_exists", result["checks"])
        self.assertIn("executor_exists", result["checks"])

    def test_dry_run_execution(self):
        with tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".txt") as tf:
            tf.write("Master character close-up test prompt for BUDI")
            prompt_path = tf.name

        try:
            # Test dry-run via executor directly or adapter
            job_id = "test-job-001"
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
            if os.path.exists(prompt_path):
                os.unlink(prompt_path)

if __name__ == "__main__":
    unittest.main()
