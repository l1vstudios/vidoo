"""Adapter connecting VIDOO to the OMP Google Flow automation engine."""
import base64
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

SKILL_ROOT = os.path.expanduser("~/.omp/agent/skills/google-flow-automation")
EXECUTOR_PATH = os.path.join(SKILL_ROOT, "executor.py")
DEFAULT_DB_PATH = os.environ.get("FLOW_DB_PATH", os.path.join(SKILL_ROOT, "jobs.sqlite"))

def run_omp_flow(job_id, prompt, model="Nano Banana 3", aspect_ratio="16:9", resolution="Standard", output_count=1, timeout=600, references=None, dry_run=False):
    """
    Executes an image generation job via the OMP Google Flow deterministic executor.
    Respects hard single-submission invariants and reference manifests.
    """
    if not os.path.exists(EXECUTOR_PATH):
        raise RuntimeError(f"OMP Google Flow executor not found at {EXECUTOR_PATH}")

    os.makedirs(SKILL_ROOT, exist_ok=True)
    
    # Write prompt to temp file to avoid unsafe shell interpolation
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", delete=False, suffix=".txt") as tf:
        tf.write(prompt)
        prompt_file = tf.name

    try:
        cmd = [
            sys.executable,
            EXECUTOR_PATH,
            "run",
            "--job-id", job_id,
            "--prompt-file", prompt_file,
            "--model", model,
            "--aspect-ratio", aspect_ratio,
            "--resolution", resolution,
            "--output-count", str(output_count),
            "--output-directory", os.path.expanduser("~/Downloads"),
            "--output-filename", f"{job_id}.png",
            "--timeout", str(timeout)
        ]

        if dry_run:
            cmd.append("--dry-run")

        if references and len(references) > 0:
            # Write reference manifest if supported or pass via env/args
            manifest_path = prompt_file + ".manifest.json"
            manifest = [
                {
                    "asset_id": f"ref_{idx}",
                    "path": os.path.abspath(ref_path),
                    "role": "reference",
                    "order": idx + 1
                }
                for idx, ref_path in enumerate(references)
                if os.path.exists(ref_path)
            ]
            with open(manifest_path, "w", encoding="utf-8") as mf:
                json.dump(manifest, mf)
            cmd.extend(["--reference-manifest", manifest_path])

        env = os.environ.copy()
        env["FLOW_DB_PATH"] = DEFAULT_DB_PATH

        res = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout + 30,
            env=env
        )

        if res.returncode != 0:
            err_output = res.stderr.strip() or res.stdout.strip() or "Unknown OMP executor error"
            raise RuntimeError(f"OMP Google Flow execution failed: {err_output}")

        output_dir = os.path.expanduser("~/Downloads")
        output_filename = f"{job_id}.png"
        output_path = os.path.join(output_dir, output_filename)

        if dry_run:
            return output_path

        for line in res.stdout.splitlines():
            if "successfully completed and downloaded to" in line:
                parts = line.split("successfully completed and downloaded to")
                if len(parts) > 1:
                    output_path = parts[1].strip()

        if not os.path.exists(output_path):
            raise RuntimeError(f"Completed successfully but output file not found at {output_path}")

        return output_path

    finally:
        if os.path.exists(prompt_file):
            try:
                os.unlink(prompt_file)
            except:
                pass
        if os.path.exists(prompt_file + ".manifest.json"):
            try:
                os.unlink(prompt_file + ".manifest.json")
            except:
                pass

def health_check():
    """Performs health check on OMP Google Flow environment."""
    checks = {
        "skill_root_exists": os.path.exists(SKILL_ROOT),
        "executor_exists": os.path.exists(EXECUTOR_PATH),
        "sqlite_accessible": os.path.exists(DEFAULT_DB_PATH) or os.access(SKILL_ROOT, os.W_OK),
        "cdp_connectivity": False,
        "playwright_available": False
    }

    try:
        import playwright.async_api
        checks["playwright_available"] = True
    except ImportError:
        pass

    try:
        import urllib.request
        req = urllib.request.urlopen("http://127.0.0.1:9222/json/version", timeout=3)
        checks["cdp_connectivity"] = req.status == 200
    except:
        checks["cdp_connectivity"] = False

    ok = all(checks.values())
    return {
        "ok": ok,
        "checks": checks,
        "error": None if ok else "OMP Google Flow skill or executor missing."
    }

if __name__ == "__main__":
    request = json.load(sys.stdin)
    print(run_omp_flow(**request))
