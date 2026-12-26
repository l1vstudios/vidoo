"""Offline checks for Flow output naming and result handling."""
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import omp_flow_adapter as adapter


class FlowOutputTest(unittest.TestCase):
    def test_new_card_is_matched_to_its_asset_even_when_flow_lists_newest_first(self):
        previous = {"ratna-url"}
        cards = [
            {"src": "kevin-url", "prompt": "MASTER REFERENCES: @CHAR_KEVIN_01"},
            {"src": "ratna-url", "prompt": "MASTER REFERENCES: @CHAR_IBU_RATNA_01"},
        ]
        self.assertEqual(adapter.select_new_card(cards, previous, "CHAR_KEVIN_01")["src"], "kevin-url")
        self.assertIsNone(adapter.select_new_card(cards, previous, "CHAR_SITI_01"))

    def test_validated_output_moves_to_canonical_task_filename(self):
        with tempfile.TemporaryDirectory() as home:
            skill = Path(home, "skill")
            skill.mkdir()
            executor = skill / "executor.py"
            executor.write_text("# mocked", encoding="utf-8")
            staged_paths = []

            def fake_run(cmd, **_kwargs):
                directory = cmd[cmd.index("--output-directory") + 1]
                filename = cmd[cmd.index("--output-filename") + 1]
                staged_paths.append(Path(directory, filename))
                prompt_file = Path(cmd[cmd.index("--prompt-file") + 1])
                self.assertEqual(prompt_file.read_text().splitlines()[0], "@VIDOO_JOB1")
                return SimpleNamespace(returncode=0, stdout="[SUCCESS] completed", stderr="")

            async def fake_download(_previous, marker, output_path, _timeout):
                self.assertEqual(marker, "VIDOO_JOB1")
                Path(output_path).write_bytes(b"x" * 1024)

            async def fake_capture():
                return set()

            with patch.dict(os.environ, {"HOME": home}), \
                 patch.object(adapter, "SKILL_ROOT", str(skill)), \
                 patch.object(adapter, "EXECUTOR_PATH", str(executor)), \
                 patch.object(adapter, "capture_flow_sources", side_effect=fake_capture), \
                 patch.object(adapter, "download_new_image", side_effect=fake_download), \
                 patch.object(adapter.subprocess, "run", side_effect=fake_run):
                output = adapter.run_omp_flow("job-1", "A portrait", task_name="Test", asset_name="CHAR_KEVIN_01.png")

            self.assertEqual(output, str(Path(home, "Downloads", "Test", "CHAR_KEVIN_01.png")))
            self.assertEqual(Path(output).read_bytes(), b"x" * 1024)
            self.assertFalse(staged_paths[0].exists())


if __name__ == "__main__":
    unittest.main()
