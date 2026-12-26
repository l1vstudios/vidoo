"""Adapter connecting VIDOO to the OMP Google Flow automation engine."""
import asyncio
import base64
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from PIL import Image

SKILL_ROOT = os.path.expanduser("~/.omp/agent/skills/google-flow-automation")
EXECUTOR_PATH = os.path.join(SKILL_ROOT, "executor.py")
DEFAULT_DB_PATH = os.environ.get("FLOW_DB_PATH", os.path.join(SKILL_ROOT, "jobs.sqlite"))

def job_marker(job_id):
    return "VIDOO_" + job_id.replace("-", "")[:12].upper()

def find_flow_page(browser):
    return next((page for context in browser.contexts for page in context.pages if "flow.google.com" in page.url), None)

async def flow_cards(page):
    return await page.evaluate("""() => {
        return Array.from(document.querySelectorAll('img'))
            .filter(img => img.src && (img.src.includes('googleusercontent') || img.src.includes('asb')))
            .map(img => ({src: img.src, prompt: img.closest('.batch-container')?.textContent || ''}));
    }""")

def select_new_card(cards, previous_sources, asset_id):
    marker = re.compile(r"@" + re.escape(asset_id) + r"(?![A-Z0-9_])")
    return next((card for card in cards if card["src"] not in previous_sources and marker.search(card["prompt"])), None)

async def flow_page():
    from playwright.async_api import async_playwright
    playwright = await async_playwright().start()
    browser = await playwright.chromium.connect_over_cdp("http://127.0.0.1:9222")
    return playwright, browser, find_flow_page(browser)

async def watch_flow_progress(job_id, asset_id, ready):
    playwright = browser = None
    try:
        playwright, browser, page = await asyncio.wait_for(flow_page(), timeout=4)
        # Record existing batches before the executor submits this job.
        if page:
            await asyncio.wait_for(page.evaluate("""() => {
                window.__vidooProgressBaseline = new WeakSet(document.querySelectorAll('.batch-container'));
            }"""), timeout=2)
        ready.set()
        last_progress = 0
        while True:
            if page is None or page.is_closed():
                page = find_flow_page(browser)
                if page is None:
                    await asyncio.sleep(0.5)
                    continue
            progress = await asyncio.wait_for(page.evaluate(r"""marker => {
                for (const batch of document.querySelectorAll('.batch-container')) {
                    if (window.__vidooProgressBaseline?.has(batch)) continue;
                    if (!batch.textContent.includes('@' + marker)) continue;
                    const tiles = batch.querySelector('.batch-tiles-section');
                    const bar = batch.querySelector('[role="progressbar"][aria-valuenow]');
                    if (bar) return Number(bar.getAttribute('aria-valuenow'));
                    const percentPattern = /(?:^|\s)(\d{1,3})\s*%/;
                    const percentage = tiles?.innerText.match(percentPattern)
                        || batch.innerText.match(/(?:^|\n)\s*(\d{1,3})\s*%\s*(?=\n|$)/);
                    if (percentage) return Number(percentage[1]);
                }
                return null;
            }""", asset_id), timeout=3)
            if progress is not None and last_progress < progress <= 100:
                last_progress = progress
                print(json.dumps({"event": "progress", "job_id": job_id, "progress": progress}), flush=True)
            await asyncio.sleep(0.5)
    except Exception as error:
        print(f"[Flow progress] {error}", file=sys.stderr)
    finally:
        ready.set()
        if browser:
            await browser.close()
        if playwright:
            await playwright.stop()

async def run_with_progress(request):
    asset_id = os.path.splitext(request.get("asset_name") or "")[0]
    if request.get("dry_run") or not asset_id:
        return await asyncio.to_thread(run_omp_flow, **request)
    ready = asyncio.Event()
    watcher = asyncio.create_task(watch_flow_progress(request["job_id"], job_marker(request["job_id"]), ready))
    try:
        await ready.wait()
        return await asyncio.to_thread(run_omp_flow, **request)
    finally:
        watcher.cancel()
        await asyncio.gather(watcher, return_exceptions=True)

async def capture_flow_sources():
    playwright, browser, page = await flow_page()
    try:
        return {card["src"] for card in await flow_cards(page)} if page else set()
    finally:
        await browser.close()
        await playwright.stop()

async def download_new_image(previous_sources, asset_id, output_path, timeout):
    playwright, browser, page = await flow_page()
    try:
        if page is None:
            raise RuntimeError("Flow page is missing after image generation")
        deadline = asyncio.get_running_loop().time() + timeout
        while asyncio.get_running_loop().time() < deadline:
            card = select_new_card(await flow_cards(page), previous_sources, asset_id)
            if card:
                image_data = await page.evaluate("""async (src) => {
                    const fullSize = src.replace(/=s\\d+/, '=s1600');
                    const response = await fetch(fullSize);
                    if (!response.ok) throw new Error('Flow image fetch failed: ' + response.status);
                    const blob = await response.blob();
                    return await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = () => reject(reader.error);
                        reader.readAsDataURL(blob);
                    });
                }""", card["src"])
                raw = base64.b64decode(image_data.split(",", 1)[1])
                with Image.open(io.BytesIO(raw)) as image:
                    if image.width < 128 or image.height < 128:
                        raise RuntimeError("Flow image dimensions are too small")
                    image.save(output_path, format="PNG")
                return card["src"]
            await asyncio.sleep(3)
        raise RuntimeError(f"FLOW_STALE_IMAGE: no new image card for {asset_id} appeared within {timeout}s")
    finally:
        await browser.close()
        await playwright.stop()

def run_omp_flow(job_id, prompt, model="Nano Banana 3", aspect_ratio="16:9", resolution="Standard", output_count=1, timeout=600, references=None, dry_run=False, task_name=None, asset_name=None, **kwargs):
    """
    Executes an image generation job via the OMP Google Flow deterministic executor.
    Respects hard single-submission invariants and reference manifests.
    """
    if not os.path.exists(EXECUTOR_PATH):
        raise RuntimeError(f"OMP Google Flow executor not found at {EXECUTOR_PATH}")
    if not task_name or not asset_name:
        raise ValueError("Flow job must include a task name and canonical asset filename")

    os.makedirs(SKILL_ROOT, exist_ok=True)
    
    # Write prompt to temp file to avoid unsafe shell interpolation
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", delete=False, suffix=".txt") as tf:
        tf.write(f"@{job_marker(job_id)}\n\n")
        asset_id = os.path.splitext(asset_name)[0]
        if asset_id.startswith("STORYBOARD_") and not re.search(r"@" + re.escape(asset_id) + r"(?![A-Z0-9_])", prompt):
            tf.write(f"STORYBOARD ID:\n@{asset_id}\n\n")
        tf.write(prompt)
        prompt_file = tf.name

    staging_dir = tempfile.mkdtemp(prefix=f"vidoo-flow-{job_id}-")
    try:
        # Extract asset name / task name if provided in job or references
        output_dir = os.path.expanduser("~/Downloads")
        custom_subfolder = task_name
        safe_folder = "".join(c for c in str(custom_subfolder) if c.isalnum() or c in (' ', '_', '-')).strip() or "Vidoo_Assets"
        target_dir = os.path.join(output_dir, safe_folder)
        os.makedirs(target_dir, exist_ok=True)

        asset_filename = asset_name
        safe_filename = "".join(c for c in str(asset_filename) if c.isalnum() or c in (' ', '_', '-', '.')).strip() or f"{job_id}.png"
        if not safe_filename.lower().endswith(".png"):
            safe_filename += ".png"
        final_path = os.path.join(target_dir, safe_filename)
        staged_filename = f"{job_id}.png"
        staged_path = os.path.join(staging_dir, staged_filename)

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
            "--output-directory", staging_dir,
            "--output-filename", staged_filename,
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

        previous_sources = set() if dry_run else asyncio.run(capture_flow_sources())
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

        output_path = staged_path

        if dry_run:
            return final_path

        for line in res.stdout.splitlines():
            if "successfully completed and downloaded to" in line:
                parts = line.split("successfully completed and downloaded to")
                if len(parts) > 1:
                    output_path = parts[1].strip()

        expected_path = os.path.realpath(staged_path)
        if os.path.realpath(output_path) != expected_path:
            raise RuntimeError(f"FLOW_OUTPUT_MISMATCH: executor returned {output_path}, expected {expected_path}")

        # The executor may consider an image left on the page by an earlier job complete.
        # Wait for a new card, then use the official skill downloader for that card.
        try:
            asyncio.run(download_new_image(previous_sources, job_marker(job_id), expected_path, min(timeout, 120)))
        except Exception:
            if os.path.exists(expected_path):
                os.unlink(expected_path)
            raise

        if not os.path.isfile(expected_path) or os.path.getsize(expected_path) < 1000:
            raise RuntimeError(f"Completed successfully but valid output file not found at {expected_path}")

        os.replace(expected_path, final_path)
        return final_path

    finally:
        shutil.rmtree(staging_dir, ignore_errors=True)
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
    try:
        output_path = asyncio.run(run_with_progress(request))
        print(json.dumps({"ok": True, "job_id": request["job_id"], "output_path": output_path}), flush=True)
    except Exception as error:
        print(json.dumps({"ok": False, "job_id": request.get("job_id"), "error": str(error)}), flush=True)
        sys.exit(1)
