"""Small standalone bridge from Bun to the installed Hermes ChatGPT image plugin."""
import base64
import contextlib
import importlib
import io
import json
import os
import sys


def main():
    root = os.environ.get("HERMES_AGENT_ROOT", "")
    if root:
        sys.path.insert(0, root)
    sys._hermes_pin_default_home = True
    with contextlib.redirect_stdout(sys.stderr):
        import hermes_bootstrap  # noqa: F401
        from PIL import Image, ImageOps
        plugin = importlib.import_module("plugins.image_gen.openai-codex")
        payload = json.load(sys.stdin)
        ratio = payload.get("aspectRatio", "9:16")
        sizes = {"9:16": "576x1024", "16:9": "1024x576", "1:1": "1024x1024"}
        if ratio not in sizes:
            raise ValueError("Unsupported aspect ratio")
        plugin.size_for = lambda _ratio: sizes[ratio]
        result = plugin.OpenAICodexImageGenProvider().generate(
            prompt=payload["prompt"],
            aspect_ratio="portrait" if ratio == "9:16" else "landscape" if ratio == "16:9" else "square",
            reference_image_urls=payload.get("references") or None,
        )
        if not result.get("success"):
            raise RuntimeError(str(result.get("error_type", "image_provider_error")))
        with Image.open(result["image"]) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            target = tuple(map(int, sizes[ratio].split("x")))
            image = ImageOps.fit(image, target, method=Image.Resampling.LANCZOS)
            output = io.BytesIO()
            image.save(output, format="PNG")
    print(json.dumps({"ok": True, "data": base64.b64encode(output.getvalue()).decode("ascii")}))


if __name__ == "__main__":
    try:
        main()
    except ModuleNotFoundError as error:
        print(json.dumps({"ok": False, "error": f"missing module: {error.name}"}))
        sys.exit(1)
    except Exception:
        print(json.dumps({"ok": False, "error": "image_bridge_error"}))
        sys.exit(1)
