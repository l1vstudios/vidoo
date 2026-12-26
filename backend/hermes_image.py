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
        sys.path.insert(0, os.path.join(root, "plugins", "image_gen"))
    sys._hermes_pin_default_home = True
    
    # Ensure package hierarchy for plugins.image_gen exists in sys.modules
    import types
    if "plugins" not in sys.modules:
        p = types.ModuleType("plugins")
        p.__path__ = [os.path.join(root, "plugins")]
        sys.modules["plugins"] = p
    if "plugins.image_gen" not in sys.modules:
        ig = types.ModuleType("plugins.image_gen")
        ig.__path__ = [os.path.join(root, "plugins", "image_gen")]
        sys.modules["plugins.image_gen"] = ig
    with contextlib.redirect_stdout(sys.stderr):
        import hermes_bootstrap  # noqa: F401
        from PIL import Image, ImageOps
        import importlib.machinery
        import importlib.util
        import types
        
        # Load plugin package/module safely even with hyphens
        plugin_dir = os.path.join(root, "plugins", "image_gen", "openai-codex")
        if os.path.exists(plugin_dir):
            init_path = os.path.join(plugin_dir, "__init__.py")
            spec = importlib.util.spec_from_file_location("plugins.image_gen.openai_codex", init_path, submodule_search_locations=[plugin_dir])
            plugin = importlib.util.module_from_spec(spec)
            plugin.__package__ = "plugins.image_gen.openai_codex"
            sys.modules["plugins.image_gen.openai_codex"] = plugin
            spec.loader.exec_module(plugin)
        else:
            plugin = importlib.import_module("plugins.image_gen.openai_codex")
        payload = json.load(sys.stdin)
        ratio = payload.get("aspectRatio", "9:16")
        sizes = {"9:16": "576x1024", "16:9": "1024x576", "1:1": "1024x1024"}
        if ratio not in sizes:
            raise ValueError("Unsupported aspect ratio")
        plugin.size_for = lambda _ratio: sizes[ratio]
        refs = payload.get("references")
        if not refs:
            refs = None
        result = plugin.OpenAICodexImageGenProvider().generate(
            prompt=payload["prompt"],
            aspect_ratio="portrait" if ratio == "9:16" else "landscape" if ratio == "16:9" else "square",
            reference_image_urls=refs,
        )
        if not result.get("success"):
            err_msg = result.get("error") or result.get("error_type") or "image_provider_error"
            raise RuntimeError(str(err_msg))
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
    except Exception as err:
        print(json.dumps({"ok": False, "error": f"image_bridge_error: {str(err)}"}))
        sys.exit(1)
