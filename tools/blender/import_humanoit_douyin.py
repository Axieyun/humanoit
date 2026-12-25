#!/usr/bin/env python3
"""Humanoit Douyin CG Lossless GLB One-Click Importer for Blender 4.2 / 5.3.

Usage (headless CLI):
    blender --background --python tools/blender/import_humanoit_douyin.py -- \\
        --glb character.glb [--materials materials.json] [--out out.blend] \\
        [--render preview.png] [--report report.json]

Usage (Blender Scripting workspace):
    import sys
    sys.path.append("/path/to/humanoit/tools/blender")
    from import_humanoit_douyin import import_humanoit_douyin
    report = import_humanoit_douyin("character.glb", materials_path="materials.json")

Usage (pure-Python self-test outside Blender, no bpy required):
    python tools/blender/import_humanoit_douyin.py --self-test
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
from pathlib import Path
from typing import Any

try:
    import bpy  # type: ignore
except ImportError:
    bpy = None

try:
    from mathutils import Vector  # type: ignore
except ImportError:
    Vector = None


BRIDGE_VERSION = 1
DEFAULT_SSS_RADIUS = (1.0, 0.25, 0.28)

STOCKING_PRESETS: dict[str, dict[str, Any]] = {
    "oilShine": {
        "label": "Oil-shine 5-15D",
        "baseColor": "#352d3e",
        "roughness": 0.18,
        "minSheer": 0.24,
        "maxEdgeOpacity": 0.92,
        "fresnelPower": 2.6,
        "anisotropic": 0.42,
        "sheenWeight": 0.65,
        "sheenRoughness": 0.32,
        "coatWeight": 0.35,
        "coatRoughness": 0.08,
        "ior": 1.48,
    },
    "sheer35D": {
        "label": "Classic sheer 35D",
        "baseColor": "#18151d",
        "roughness": 0.38,
        "minSheer": 0.36,
        "maxEdgeOpacity": 0.86,
        "fresnelPower": 2.2,
        "anisotropic": 0.24,
        "sheenWeight": 0.42,
        "sheenRoughness": 0.45,
        "coatWeight": 0.0,
        "coatRoughness": 0.25,
        "ior": 1.45,
    },
    "otkWhite": {
        "label": "White over-knee",
        "baseColor": "#ebe9f0",
        "roughness": 0.62,
        "minSheer": 0.78,
        "maxEdgeOpacity": 0.96,
        "fresnelPower": 1.8,
        "anisotropic": 0.12,
        "sheenWeight": 0.55,
        "sheenRoughness": 0.58,
        "coatWeight": 0.0,
        "coatRoughness": 0.40,
        "ior": 1.46,
    },
    "garterStocking": {
        "label": "Lace-top garter stocking",
        "baseColor": "#25212c",
        "roughness": 0.34,
        "minSheer": 0.30,
        "maxEdgeOpacity": 0.90,
        "fresnelPower": 2.3,
        "anisotropic": 0.28,
        "sheenWeight": 0.48,
        "sheenRoughness": 0.38,
        "coatWeight": 0.08,
        "coatRoughness": 0.18,
        "ior": 1.46,
    },
    "vineLaceTights": {
        "label": "Vine-lace tights",
        "baseColor": "#17151d",
        "roughness": 0.42,
        "minSheer": 0.28,
        "maxEdgeOpacity": 0.94,
        "fresnelPower": 2.1,
        "anisotropic": 0.18,
        "sheenWeight": 0.44,
        "sheenRoughness": 0.48,
        "coatWeight": 0.0,
        "coatRoughness": 0.30,
        "ior": 1.46,
    },
    "otkColored": {
        "label": "Colored over-knee",
        "baseColor": "#7b355b",
        "roughness": 0.48,
        "minSheer": 0.74,
        "maxEdgeOpacity": 0.95,
        "fresnelPower": 1.9,
        "anisotropic": 0.16,
        "sheenWeight": 0.50,
        "sheenRoughness": 0.50,
        "coatWeight": 0.0,
        "coatRoughness": 0.35,
        "ior": 1.46,
    },
    "hosiery": {
        "label": "Sheer knit",
        "baseColor": "#241f2b",
        "roughness": 0.52,
        "minSheer": 0.34,
        "maxEdgeOpacity": 0.88,
        "fresnelPower": 2.1,
        "anisotropic": 0.20,
        "sheenWeight": 0.40,
        "sheenRoughness": 0.48,
        "coatWeight": 0.0,
        "coatRoughness": 0.30,
        "ior": 1.45,
    },
    "silk": {
        "label": "Silk hosiery",
        "baseColor": "#4d414a",
        "roughness": 0.32,
        "minSheer": 0.30,
        "maxEdgeOpacity": 0.88,
        "fresnelPower": 2.4,
        "anisotropic": 0.34,
        "sheenWeight": 0.58,
        "sheenRoughness": 0.35,
        "coatWeight": 0.12,
        "coatRoughness": 0.14,
        "ior": 1.47,
    },
}

FABRIC_PRESETS: dict[str, dict[str, Any]] = {
    "chiffon": {
        "baseColor": "#e6d9df",
        "opticalDepth": 0.68,
        "transmissionWeight": 0.38,
        "minSheer": 0.34,
        "maxEdgeOpacity": 0.78,
        "fresnelPower": 1.9,
        "roughness": 0.46,
        "sheenWeight": 0.50,
        "ior": 1.42,
        "translucentMix": 0.18,
    },
    "patent": {
        "baseColor": "#111117",
        "roughness": 0.07,
        "coatWeight": 1.0,
        "coatRoughness": 0.04,
        "ior": 1.61,
        "specularIorLevel": 0.55,
    },
}

HAIR_PALETTES: dict[str, str] = {
    "rose-champagne": "#e8cfc8",
    "silver": "#dde1ea",
    "milk-tea": "#cbb39e",
    "ash-blonde": "#ddd2be",
    "sakura-pink": "#f0cbd7",
    "obsidian": "#1b181d",
}

LIGHT_PRESETS: dict[str, dict[str, Any]] = {
    "butterfly": {
        "keyColor": [1.0, 0.953, 0.933],
        "keyEnergy": 140.0,
        "keySize": 0.9,
        "keyElevationDeg": 42.0,
        "fillColor": [0.839, 0.910, 1.0],
        "fillEnergy": 42.0,
        "fillSize": 1.2,
        "rimColor": [1.0, 0.890, 0.937],
        "rimEnergy": 58.0,
        "rimSize": 0.7,
    },
    "ring": {
        "keyColor": [1.0, 0.957, 0.929],
        "keyEnergy": 120.0,
        "keySize": 1.1,
        "keyElevationDeg": 24.0,
        "fillColor": [0.851, 0.925, 1.0],
        "fillEnergy": 68.0,
        "fillSize": 1.3,
        "rimColor": [1.0, 0.851, 0.910],
        "rimEnergy": 52.0,
        "rimSize": 0.8,
    },
    "flash": {
        "keyColor": [1.0, 1.0, 1.0],
        "keyEnergy": 210.0,
        "keySize": 0.35,
        "keyElevationDeg": 16.0,
        "fillColor": [0.780, 0.867, 1.0],
        "fillEnergy": 16.0,
        "fillSize": 1.0,
        "rimColor": [1.0, 0.878, 0.933],
        "rimEnergy": 38.0,
        "rimSize": 0.6,
    },
    "overcast": {
        "keyColor": [0.961, 0.969, 1.0],
        "keyEnergy": 92.0,
        "keySize": 1.8,
        "keyElevationDeg": 50.0,
        "fillColor": [0.867, 0.914, 1.0],
        "fillEnergy": 62.0,
        "fillSize": 1.8,
        "rimColor": [0.906, 0.937, 1.0],
        "rimEnergy": 28.0,
        "rimSize": 1.2,
    },
}


# ---------------------------------------------------------------------------
# Pure-Python config, manifest adapter, and classifiers (bpy-independent)
# ---------------------------------------------------------------------------


def clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(value)))


def hex_to_linear_rgba(hex_color: str) -> tuple[float, float, float, float]:
    """Convert #rrggbb sRGB hex to linear-light RGBA for Blender sockets."""
    raw = str(hex_color or "#ffffff").strip().lstrip("#")
    if len(raw) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", raw):
        raw = "ffffff"
    channels = []
    for i in (0, 2, 4):
        s = int(raw[i : i + 2], 16) / 255.0
        lin = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
        channels.append(round(lin, 6))
    return (channels[0], channels[1], channels[2], 1.0)


def srgb_luminance(hex_color: str) -> float:
    r, g, b, _ = hex_to_linear_rgba(hex_color)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _parse_json_maybe(value: Any) -> Any:
    if isinstance(value, str):
        stripped = value.strip()
        if stripped.startswith("{") and stripped.endswith("}"):
            try:
                return json.loads(stripped)
            except json.JSONDecodeError:
                return None
    if isinstance(value, dict):
        return value
    if hasattr(value, "to_dict"):
        try:
            return value.to_dict()
        except Exception:
            return None
    return None


def extract_douyin_manifest(
    glb_extras: dict[str, Any] | None = None,
    materials_doc: dict[str, Any] | None = None,
    override_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Extract & merge Humanoit's `douyinBeauty` manifest from GLB extras or materials.json."""
    candidates: list[dict[str, Any]] = []

    if isinstance(override_config, dict):
        m = _parse_json_maybe(override_config.get("manifest"))
        if isinstance(m, dict):
            candidates.append(m)

    if isinstance(materials_doc, dict):
        for key in ("douyin", "douyinBeauty"):
            m = _parse_json_maybe(materials_doc.get(key))
            if isinstance(m, dict):
                candidates.append(m)

    if isinstance(glb_extras, dict):
        if "profile" in glb_extras and "beauty" in glb_extras:
            candidates.append(glb_extras)
        for key in ("douyinBeauty", "douyin"):
            m = _parse_json_maybe(glb_extras.get(key))
            if isinstance(m, dict):
                candidates.append(m)
        nested = _parse_json_maybe(glb_extras.get("extras"))
        if isinstance(nested, dict):
            m = _parse_json_maybe(nested.get("douyinBeauty"))
            if isinstance(m, dict):
                candidates.append(m)

    merged: dict[str, Any] = {
        "version": 1,
        "profile": "douyin-cg",
        "beauty": 0.88,
        "coordinateSpace": "Humanoit canonical face p, +Z forward, metres",
        "bakedChannels": {
            "BaseColor": ["cold-milk-pink-tone", "douyin-makeup-layers", "neck-shared-tone"],
            "Roughness": ["dual-lobe-regional-roughness", "aegyo-sal", "nose-tip", "jelly-lip"],
            "Normal": ["pore-softening-40-percent", "makeup-structural-relief"],
            "EyeAlbedo": ["douyin-iris", "dual-catchlights"],
            "EyeExtras": ["cornea-parallax-ior-1.336", "waterline-meniscus"],
        },
        "materialMapping": {
            "blender": {
                "baseColor": "Principled BSDF Base Color",
                "roughness": "Roughness",
                "normal": "Normal Map Color",
                "ior": 1.4,
                "subsurface": "Random Walk / Burley, warm red-pink radius",
            }
        },
    }
    for cand in candidates:
        for k, v in cand.items():
            if v is not None:
                merged[k] = v

    merged["beauty"] = clamp(merged.get("beauty", 0.88), 0.0, 1.0)
    return merged


def resolve_skin_params(beauty: float, overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    b = clamp(beauty, 0.0, 1.0)
    ov = overrides if isinstance(overrides, dict) else {}
    radius = ov.get("subsurfaceRadius", DEFAULT_SSS_RADIUS)
    if not isinstance(radius, (list, tuple)) or len(radius) != 3:
        radius = DEFAULT_SSS_RADIUS
    return {
        "subsurfaceMethod": str(ov.get("subsurfaceMethod", "RANDOM_WALK")),
        "subsurfaceRadius": [float(radius[0]), float(radius[1]), float(radius[2])],
        "subsurfaceWeight": round(float(ov.get("subsurfaceWeight", 0.42 * b)), 4),
        "subsurfaceScale": float(ov.get("subsurfaceScale", 0.008)),
        "ior": float(ov.get("ior", 1.4)),
        "specularIorLevel": float(ov.get("specularIorLevel", 0.42)),
        "normalStrength": round(float(ov.get("normalStrength", 1.0 + (0.60 - 1.0) * b)), 4),
        "coatWeight": float(ov.get("coatWeight", 0.0)),
    }


def resolve_douyin_config(
    glb_extras: dict[str, Any] | None = None,
    materials_doc: dict[str, Any] | None = None,
    override_config: dict[str, Any] | None = None,
    cli_overrides: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build complete, deterministic Blender restoration config."""
    ov = override_config if isinstance(override_config, dict) else {}
    cli = cli_overrides if isinstance(cli_overrides, dict) else {}

    manifest = extract_douyin_manifest(glb_extras, materials_doc, ov)
    beauty = clamp(cli.get("beauty", ov.get("beauty", manifest.get("beauty", 0.88))), 0.0, 1.0)
    manifest["beauty"] = beauty

    skin = resolve_skin_params(beauty, ov.get("skin"))

    eye_ov = ov.get("eye") if isinstance(ov.get("eye"), dict) else {}
    baked_eye = manifest.get("bakedChannels", {}).get("EyeAlbedo", [])
    default_bake_catchlights = (
        "dual-catchlights" in baked_eye if isinstance(baked_eye, list) else True
    )
    bake_catchlights = bool(
        cli.get("bakeCatchlights", eye_ov.get("bakeCatchlights", default_bake_catchlights))
    )
    eye = {
        "corneaIor": float(eye_ov.get("corneaIor", 1.336)),
        "transmissionWeight": float(eye_ov.get("transmissionWeight", 1.0)),
        "corneaRoughness": float(eye_ov.get("corneaRoughness", 0.02)),
        "corneaShadowVisible": bool(eye_ov.get("corneaShadowVisible", False)),
        "irisClarityBoost": round(float(eye_ov.get("irisClarityBoost", 0.12 + 0.16 * beauty)), 4),
        "bakeCatchlights": bake_catchlights,
        "waterlineEnabled": bool(eye_ov.get("waterlineEnabled", True)),
    }

    stocking_ov = ov.get("stocking") if isinstance(ov.get("stocking"), dict) else {}
    stocking_type = str(cli.get("stockingType") or stocking_ov.get("type") or "sheer35D")
    if stocking_type not in STOCKING_PRESETS:
        stocking_type = "sheer35D"
    stocking = {
        "type": stocking_type,
        "preset": dict(STOCKING_PRESETS[stocking_type]),
    }

    hair_ov = ov.get("hair") if isinstance(ov.get("hair"), dict) else {}
    hair_palette = str(cli.get("hairPalette") or hair_ov.get("palette") or "rose-champagne")
    hair_color = str(hair_ov.get("color") or HAIR_PALETTES.get(hair_palette, "#e8cfc8"))
    if hair_palette in HAIR_PALETTES and cli.get("hairPalette"):
        hair_color = HAIR_PALETTES[hair_palette]
    pale_mode = bool(hair_ov.get("paleMode", srgb_luminance(hair_color) >= 0.28))
    hair = {
        "model": "CHIANG",
        "parametrization": "DIRECT_COLORING" if pale_mode else "MELANIN_CONCENTRATION",
        "palette": hair_palette,
        "color": hair_color,
        "roughness": float(hair_ov.get("roughness", 0.24)),
        "radialRoughness": float(hair_ov.get("radialRoughness", 0.36)),
        "coat": float(hair_ov.get("coat", 0.15)),
        "ior": float(hair_ov.get("ior", 1.55)),
        "paleMode": pale_mode,
    }

    phys_ov = ov.get("physics") if isinstance(ov.get("physics"), dict) else {}
    physics = {
        "enabled": bool(phys_ov.get("enabled", True)),
        "bones": list(phys_ov.get("bones", ["breast_l", "breast_r"])),
        "optionalBones": list(phys_ov.get("optionalBones", ["glute_l", "glute_r"])),
        "stiffness": round(clamp(phys_ov.get("stiffness", 0.58), 0.05, 1.0), 4),
        "damping": round(clamp(phys_ov.get("damping", 0.34), 0.05, 1.0), 4),
        "waterBalloonCoupling": round(
            clamp(phys_ov.get("waterBalloonCoupling", 0.42), 0.0, 1.0), 4
        ),
    }

    cam_ov = ov.get("camera") if isinstance(ov.get("camera"), dict) else {}
    raw_lens = cli.get("lensMm", cam_ov.get("lensMm", ov.get("lensMm", 75.0)))
    camera = {
        "lensMm": round(clamp(float(raw_lens if raw_lens is not None else 75.0), 70.0, 85.0), 2),
        "sensorWidthMm": float(cam_ov.get("sensorWidthMm", 36.0)),
        "dofFstop": float(cam_ov.get("dofFstop", 2.8)),
    }

    light_ov = ov.get("lighting") if isinstance(ov.get("lighting"), dict) else {}
    light_preset_name = str(light_ov.get("preset", "butterfly"))
    if light_preset_name not in LIGHT_PRESETS:
        light_preset_name = "butterfly"
    cm_ov = (
        light_ov.get("colorManagement")
        if isinstance(light_ov.get("colorManagement"), dict)
        else {}
    )
    lighting = {
        "preset": light_preset_name,
        "params": dict(LIGHT_PRESETS[light_preset_name]),
        "colorManagement": {
            "viewTransform": str(cm_ov.get("viewTransform", "AgX")),
            "look": str(cm_ov.get("look", "AgX - Medium Low Contrast")),
            "exposure": float(cm_ov.get("exposure", 0.0)),
        },
    }

    return {
        "version": BRIDGE_VERSION,
        "manifest": manifest,
        "beauty": beauty,
        "skin": skin,
        "eye": eye,
        "stocking": stocking,
        "fabrics": {k: dict(v) for k, v in FABRIC_PRESETS.items()},
        "hair": hair,
        "physics": physics,
        "camera": camera,
        "lighting": lighting,
    }


def classify_material(name: str, default_stocking: str = "sheer35D") -> tuple[str, str | None]:
    """Map Humanoit / MetaHuman material names to Douyin restoration categories."""
    low = re.sub(r"[\s\-]+", "_", (name or "").strip().lower())
    compact = low.replace("_", "")

    if not compact:
        return ("other", None)

    # Eyelashes / brows must not be mistaken for pale hair or eye shells.
    if any(tok in compact for tok in ("eyelash", "lash", "eyebrow", "brow", "teeth", "enamel", "gum", "nail")):
        return ("other", None)

    # Combined cornea-and-iris shader exported by src/portrait/cornea.js.
    if "cornea" in compact and "iris" in compact:
        return ("eye_combined", "cornea_and_iris")

    # Outer transparent eye shells / tear film / waterline.
    if any(tok in compact for tok in ("cornea", "eyeshell", "lacrimal", "waterline", "tearfilm", "eyeedge")):
        return ("cornea", "waterline" if ("lacrimal" in compact or "waterline" in compact or "tear" in compact or "eyeedge" in compact) else "cornea")

    # Iris / eyeball materials.
    if any(tok in compact for tok in ("iris", "eyeleft", "eyeright", "sclera")) or low == "eye" or low.startswith("eye_"):
        return ("iris", "eye")

    # Specific Douyin fabrics first.
    if any(tok in compact for tok in ("patent", "pvc", "latex", "vinyl")):
        return ("patent", "patent")
    if "chiffon" in compact:
        return ("chiffon", "chiffon")

    # Stocking presets (exact shader keys or generic stocking/hosiery/tights).
    stocking_tokens = (
        ("oilshine", "oilShine"),
        ("sheer35d", "sheer35D"),
        ("otkwhite", "otkWhite"),
        ("otkcolored", "otkColored"),
        ("garterstocking", "garterStocking"),
        ("garter", "garterStocking"),
        ("vinelacetights", "vineLaceTights"),
        ("vinelace", "vineLaceTights"),
        ("silkhosiery", "silk"),
        ("hosiery", "hosiery"),
        ("stocking", default_stocking),
        ("tights", default_stocking),
    )
    for tok, preset_key in stocking_tokens:
        if tok in compact:
            return ("stocking", preset_key if preset_key in STOCKING_PRESETS else default_stocking)

    # Hair / groom meshes.
    if any(tok in compact for tok in ("hair", "groom", "strand", "bangs", "ponytail", "locks")):
        return ("hair", "chiang")

    # Skin (Face, Body, Fitted body, Head, LOD0..LOD5to7).
    if any(tok in compact for tok in ("fittedbody", "headshader", "bodyshader", "face", "body", "skin", "head", "neck")) or re.search(r"lod[0-7]", compact):
        region = "face" if any(tok in compact for tok in ("face", "head", "lod")) else "body"
        return ("skin", region)

    return ("other", None)


def classify_soft_body_bone(bone_name: str) -> tuple[str, str, str] | None:
    """Return (role, side, mirror_name) for elastic soft-body bones, or None."""
    raw = (bone_name or "").strip()
    low = raw.lower()
    exact_map = {
        "breast_l": ("breast", "l", "breast_r"),
        "breast_r": ("breast", "r", "breast_l"),
        "glute_l": ("glute", "l", "glute_r"),
        "glute_r": ("glute", "r", "glute_l"),
    }
    if low in exact_map:
        return exact_map[low]
    m = re.match(r"^(breast|pectoral|glute|buttock)(?:[_\-.]?\d+)?[_\-.]([lr])$", low)
    if m:
        kind = "breast" if m.group(1) in ("breast", "pectoral") else "glute"
        side = m.group(2)
        other = "r" if side == "l" else "l"
        mirror = re.sub(r"([_\-.])[lr]$", rf"\g<1>{other}", raw, flags=re.IGNORECASE)
        return (kind, side, mirror)
    return None


def validate_report(report: dict[str, Any]) -> list[str]:
    """Validate structural invariants of a restoration report."""
    failures: list[str] = []
    cfg = report.get("resolved_config") or {}
    skin = cfg.get("skin") or {}
    eye = cfg.get("eye") or {}
    cam = cfg.get("camera") or {}

    if skin.get("subsurfaceRadius") != [1.0, 0.25, 0.28]:
        failures.append(f"Unexpected skin subsurfaceRadius: {skin.get('subsurfaceRadius')}")
    if abs(float(skin.get("ior", 0.0)) - 1.4) > 1e-4:
        failures.append(f"Unexpected skin IOR: {skin.get('ior')}")
    if float(skin.get("coatWeight", 1.0)) != 0.0:
        failures.append(f"Skin global coatWeight must be 0.0, got {skin.get('coatWeight')}")
    if abs(float(eye.get("corneaIor", 0.0)) - 1.336) > 1e-4:
        failures.append(f"Unexpected cornea IOR: {eye.get('corneaIor')}")
    lens = float(cam.get("lensMm", 0.0))
    if not (70.0 <= lens <= 85.0):
        failures.append(f"Portrait lensMm out of [70, 85] bounds: {lens}")
    return failures


# ---------------------------------------------------------------------------
# Blender 4.2 / 5.3 bpy helpers & restoration passes
# ---------------------------------------------------------------------------


def _require_bpy() -> None:
    if bpy is None:
        raise RuntimeError(
            "Blender 'bpy' module is not available. Run inside Blender or pass --self-test."
        )


def _blender_version_str() -> str:
    if bpy is None:
        return "standalone-python"
    return ".".join(str(x) for x in bpy.app.version)


def _ensure_nodes(mat: Any) -> Any:
    if hasattr(mat, "use_nodes") and not mat.use_nodes:
        try:
            mat.use_nodes = True
        except Exception:
            pass
    return mat.node_tree


def _set_enum_safe(target: Any, prop_name: str, preferred: tuple[str, ...]) -> str | None:
    if not hasattr(target, prop_name):
        return None
    for val in preferred:
        if not val:
            continue
        try:
            setattr(target, prop_name, val)
            return getattr(target, prop_name, val)
        except Exception:
            continue
    return None


def _find_socket(sockets: Any, names: tuple[str, ...]) -> Any:
    for n in names:
        sock = sockets.get(n)
        if sock is not None:
            return sock
    return None


def _set_socket_safe(
    node: Any,
    names: str | tuple[str, ...],
    value: Any,
    override_linked: bool = False,
) -> bool:
    key_tuple = (names,) if isinstance(names, str) else tuple(names)
    sock = _find_socket(node.inputs, key_tuple)
    if sock is None:
        return False
    if sock.is_linked and not override_linked:
        return False
    try:
        cur = sock.default_value
        if isinstance(value, (list, tuple)):
            if hasattr(cur, "__len__"):
                n = len(cur)
                if len(value) == n:
                    sock.default_value = tuple(value)
                elif len(value) == 3 and n == 4:
                    sock.default_value = (value[0], value[1], value[2], 1.0)
                elif len(value) == 4 and n == 3:
                    sock.default_value = (value[0], value[1], value[2])
                else:
                    sock.default_value = tuple(value[:n])
            else:
                sock.default_value = float(value[0])
        else:
            if hasattr(cur, "__len__"):
                n = len(cur)
                sock.default_value = tuple([float(value)] * (3 if n == 3 else 4))
            else:
                sock.default_value = float(value)
        return True
    except Exception:
        return False


def _set_image_colorspace(image: Any, target: str) -> None:
    if image is None or not hasattr(image, "colorspace_settings"):
        return
    preferred = (target,) if target == "sRGB" else ("Non-Color", "Raw", "Linear")
    _set_enum_safe(image.colorspace_settings, "name", preferred)


def _set_material_transparent(mat: Any) -> None:
    # Blender 4.2 / 5.3 EEVEE Next uses surface_render_method; 3.x/4.1 used blend_method.
    _set_enum_safe(mat, "surface_render_method", ("BLENDED", "DITHERED"))
    _set_enum_safe(mat, "blend_method", ("BLEND", "HASHED"))
    _set_enum_safe(mat, "shadow_method", ("NONE", "HASHED"))


def _set_mesh_shadow_visibility(obj: Any, visible: bool) -> None:
    if hasattr(obj, "visible_shadow"):
        obj.visible_shadow = visible
    if hasattr(obj, "cycles_visibility") and hasattr(obj.cycles_visibility, "shadow"):
        obj.cycles_visibility.shadow = visible


def _find_or_create_principled(nt: Any) -> tuple[Any, Any]:
    out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if out is None:
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        out.location = (420, 0)
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (0, 0)
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return bsdf, out


def _walk_upstream_nodes(socket: Any, visited: set[Any] | None = None) -> list[Any]:
    seen = visited if visited is not None else set()
    result: list[Any] = []
    if socket is None or not socket.is_linked:
        return result
    for link in socket.links:
        node = link.from_node
        if node in seen:
            continue
        seen.add(node)
        result.append(node)
        for inp in node.inputs:
            if inp.is_linked:
                result.extend(_walk_upstream_nodes(inp, seen))
    return result


def _enforce_texture_colorspaces(bsdf: Any) -> None:
    base_sock = _find_socket(bsdf.inputs, ("Base Color",))
    for node in _walk_upstream_nodes(base_sock):
        if node.type == "TEX_IMAGE" and node.image:
            _set_image_colorspace(node.image, "sRGB")

    for sock_names in (("Roughness",), ("Normal",), ("Metallic",), ("Alpha",)):
        sock = _find_socket(bsdf.inputs, sock_names)
        for node in _walk_upstream_nodes(sock):
            if node.type == "TEX_IMAGE" and node.image:
                _set_image_colorspace(node.image, "Non-Color")


def _extract_glb_extras(objects: list[Any], scene: Any) -> dict[str, Any]:
    """Scan imported objects & scene custom properties for `douyinBeauty`."""
    found: dict[str, Any] = {}
    targets: list[Any] = list(objects) + [scene]
    for obj in targets:
        if obj is None:
            continue
        for key in ("douyinBeauty", "douyin"):
            if key in obj:
                parsed = _parse_json_maybe(obj[key])
                if isinstance(parsed, dict):
                    found["douyinBeauty"] = parsed
                    return found
        if getattr(obj, "data", None) is not None:
            for key in ("douyinBeauty", "douyin"):
                if key in obj.data:
                    parsed = _parse_json_maybe(obj.data[key])
                    if isinstance(parsed, dict):
                        found["douyinBeauty"] = parsed
                        return found
    return found


def _restore_skin_material(mat: Any, cfg: dict[str, Any], region: str) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, _ = _find_or_create_principled(nt)
    skin = cfg["skin"]
    actions: list[str] = []

    _enforce_texture_colorspaces(bsdf)
    method = _set_enum_safe(
        bsdf, "subsurface_method", (skin["subsurfaceMethod"], "RANDOM_WALK", "BURLEY")
    )
    if method:
        actions.append(f"subsurface_method={method}")

    _set_socket_safe(bsdf, ("Subsurface Radius",), skin["subsurfaceRadius"])
    _set_socket_safe(bsdf, ("Subsurface Weight", "Subsurface"), skin["subsurfaceWeight"])
    _set_socket_safe(bsdf, ("Subsurface Scale",), skin["subsurfaceScale"])
    _set_socket_safe(bsdf, ("Subsurface IOR",), skin["ior"])
    _set_socket_safe(bsdf, ("IOR",), skin["ior"])
    _set_socket_safe(bsdf, ("Specular IOR Level", "Specular"), skin["specularIorLevel"])
    _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), skin["coatWeight"])
    actions.append(
        f"sss_weight={skin['subsurfaceWeight']},radius={skin['subsurfaceRadius']},ior={skin['ior']}"
    )

    # Weaken pore normal strength without double-attenuating on re-runs.
    norm_sock = _find_socket(bsdf.inputs, ("Normal",))
    for node in _walk_upstream_nodes(norm_sock):
        if node.type == "NORMAL_MAP":
            base_strength = float(node.get("humanoit_base_normal_strength", node.inputs["Strength"].default_value))
            node["humanoit_base_normal_strength"] = base_strength
            node.inputs["Strength"].default_value = round(base_strength * skin["normalStrength"], 4)
            actions.append(f"pore_normal_strength={node.inputs['Strength'].default_value}")

    mat["douyin_restored"] = "skin"
    return {"name": mat.name, "category": "skin", "preset": region, "actions": actions}


def _restore_cornea_material(
    mat: Any, cfg: dict[str, Any], subtype: str, mesh_objects: list[Any]
) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, out = _find_or_create_principled(nt)
    eye = cfg["eye"]
    actions: list[str] = []

    _set_socket_safe(bsdf, ("Base Color",), (1.0, 1.0, 1.0, 1.0), override_linked=True)
    _set_socket_safe(bsdf, ("IOR",), eye["corneaIor"])
    _set_socket_safe(bsdf, ("Transmission Weight", "Transmission"), eye["transmissionWeight"])
    _set_socket_safe(bsdf, ("Roughness",), eye["corneaRoughness"])
    _set_socket_safe(bsdf, ("Specular IOR Level", "Specular"), 0.5)
    _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.25)
    _set_socket_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.01)
    _set_material_transparent(mat)

    # Cycles transparent-shadow bypass so wet cornea never blackens the iris.
    lp = nt.nodes.get("Humanoit_CorneaLightPath") or nt.nodes.new("ShaderNodeLightPath")
    lp.name = "Humanoit_CorneaLightPath"
    lp.location = (60, 260)

    transp = nt.nodes.get("Humanoit_CorneaShadowBypass") or nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.name = "Humanoit_CorneaShadowBypass"
    transp.location = (60, -240)
    transp.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)

    mix = nt.nodes.get("Humanoit_CorneaShadowMix") or nt.nodes.new("ShaderNodeMixShader")
    mix.name = "Humanoit_CorneaShadowMix"
    mix.location = (280, 0)

    nt.links.new(lp.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    nt.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    actions.append(f"cornea_ior={eye['corneaIor']},transmission=1.0,shadow_bypass=True")

    if not eye["corneaShadowVisible"]:
        for obj in mesh_objects:
            if obj.type == "MESH" and obj.data and mat in list(obj.data.materials):
                _set_mesh_shadow_visibility(obj, False)
                actions.append(f"visible_shadow=False:{obj.name}")

    mat["douyin_restored"] = "cornea"
    return {"name": mat.name, "category": "cornea", "preset": subtype, "actions": actions}


def _restore_iris_material(mat: Any, cfg: dict[str, Any], combined: bool = False) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, _ = _find_or_create_principled(nt)
    eye = cfg["eye"]
    beauty = cfg["beauty"]
    actions: list[str] = []

    _enforce_texture_colorspaces(bsdf)
    _set_socket_safe(bsdf, ("IOR",), eye["corneaIor"])
    _set_socket_safe(bsdf, ("Roughness",), 0.08 if combined else 0.14)

    # Respect bakeCatchlights: avoid double-glare when dual catchlights are baked.
    if eye["bakeCatchlights"]:
        _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.35 if combined else 0.0)
        _set_socket_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.04)
        mat["douyin_catchlights_baked"] = True
        actions.append("bakeCatchlights=True")
    else:
        _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), 0.85 if combined else 0.45)
        _set_socket_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.015)
        mat["douyin_catchlights_baked"] = False
        actions.append("bakeCatchlights=False,live_wet_coat=True")

    # Gentle iris clarity lift (idempotent node).
    base_sock = _find_socket(bsdf.inputs, ("Base Color",))
    if base_sock is not None and base_sock.is_linked:
        existing = nt.nodes.get("Humanoit_IrisClarity")
        if existing is None:
            src_socket = base_sock.links[0].from_socket
            hsv = nt.nodes.new("ShaderNodeHueSaturation")
            hsv.name = "Humanoit_IrisClarity"
            hsv.location = (bsdf.location.x - 200, bsdf.location.y + 120)
            nt.links.new(src_socket, hsv.inputs["Color"])
            nt.links.new(hsv.outputs["Color"], base_sock)
        else:
            hsv = existing
        hsv.inputs["Saturation"].default_value = round(1.0 + 0.08 * beauty, 4)
        hsv.inputs["Value"].default_value = round(1.0 + 0.06 * beauty, 4)
        actions.append(f"iris_clarity_boost={eye['irisClarityBoost']}")

    mat["douyin_restored"] = "eye_combined" if combined else "iris"
    return {
        "name": mat.name,
        "category": "eye_combined" if combined else "iris",
        "preset": "cornea_and_iris" if combined else "iris",
        "actions": actions,
    }


def _restore_stocking_material(mat: Any, preset_key: str, cfg: dict[str, Any]) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, _ = _find_or_create_principled(nt)
    preset = STOCKING_PRESETS.get(preset_key, cfg["stocking"]["preset"])
    actions: list[str] = []

    _enforce_texture_colorspaces(bsdf)
    _set_socket_safe(bsdf, ("Base Color",), hex_to_linear_rgba(preset["baseColor"]))
    _set_socket_safe(bsdf, ("Roughness",), preset["roughness"])
    _set_socket_safe(bsdf, ("IOR",), preset["ior"])
    _set_socket_safe(bsdf, ("Anisotropic",), preset["anisotropic"])
    _set_socket_safe(bsdf, ("Sheen Weight", "Sheen"), preset["sheenWeight"])
    _set_socket_safe(bsdf, ("Sheen Roughness",), preset["sheenRoughness"])
    _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), preset["coatWeight"])
    _set_socket_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), preset["coatRoughness"])
    _set_material_transparent(mat)

    # Physically grounded Fresnel sheer-to-opaque alpha ramp.
    lw = nt.nodes.get("Humanoit_StockingLayerWeight") or nt.nodes.new("ShaderNodeLayerWeight")
    lw.name = "Humanoit_StockingLayerWeight"
    lw.location = (bsdf.location.x - 620, bsdf.location.y - 260)
    lw.inputs["Blend"].default_value = 0.35

    pw = nt.nodes.get("Humanoit_StockingFresnelPow") or nt.nodes.new("ShaderNodeMath")
    pw.name = "Humanoit_StockingFresnelPow"
    pw.operation = "POWER"
    pw.location = (bsdf.location.x - 440, bsdf.location.y - 260)
    pw.inputs[1].default_value = float(preset["fresnelPower"])

    mr = nt.nodes.get("Humanoit_StockingSheerMap") or nt.nodes.new("ShaderNodeMapRange")
    mr.name = "Humanoit_StockingSheerMap"
    mr.clamp = True
    mr.location = (bsdf.location.x - 240, bsdf.location.y - 260)
    mr.inputs["From Min"].default_value = 0.0
    mr.inputs["From Max"].default_value = 1.0
    mr.inputs["To Min"].default_value = float(preset["minSheer"])
    mr.inputs["To Max"].default_value = float(preset["maxEdgeOpacity"])

    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    nt.links.new(pw.outputs["Value"], mr.inputs["Value"])

    alpha_sock = _find_socket(bsdf.inputs, ("Alpha",))
    if alpha_sock is not None:
        if alpha_sock.is_linked and alpha_sock.links[0].from_node.name not in (
            "Humanoit_StockingSheerMap",
            "Humanoit_StockingAlphaMul",
        ):
            orig_sock = alpha_sock.links[0].from_socket
            mul = nt.nodes.get("Humanoit_StockingAlphaMul") or nt.nodes.new("ShaderNodeMath")
            mul.name = "Humanoit_StockingAlphaMul"
            mul.operation = "MULTIPLY"
            mul.use_clamp = True
            mul.location = (bsdf.location.x - 90, bsdf.location.y - 320)
            nt.links.new(orig_sock, mul.inputs[0])
            nt.links.new(mr.outputs["Result"], mul.inputs[1])
            nt.links.new(mul.outputs["Value"], alpha_sock)
        else:
            nt.links.new(mr.outputs["Result"], alpha_sock)

    actions.append(
        f"preset={preset_key},sheer={preset['minSheer']}..{preset['maxEdgeOpacity']},aniso={preset['anisotropic']}"
    )
    mat["douyin_restored"] = f"stocking:{preset_key}"
    return {"name": mat.name, "category": "stocking", "preset": preset_key, "actions": actions}


def _restore_chiffon_material(mat: Any, cfg: dict[str, Any]) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, out = _find_or_create_principled(nt)
    ch = cfg["fabrics"]["chiffon"]

    _enforce_texture_colorspaces(bsdf)
    _set_socket_safe(bsdf, ("Base Color",), hex_to_linear_rgba(ch["baseColor"]))
    _set_socket_safe(bsdf, ("Roughness",), ch["roughness"])
    _set_socket_safe(bsdf, ("Transmission Weight", "Transmission"), ch["transmissionWeight"])
    _set_socket_safe(bsdf, ("Sheen Weight", "Sheen"), ch["sheenWeight"])
    _set_socket_safe(bsdf, ("IOR",), ch["ior"])
    _set_material_transparent(mat)

    lw = nt.nodes.get("Humanoit_ChiffonLayerWeight") or nt.nodes.new("ShaderNodeLayerWeight")
    lw.name = "Humanoit_ChiffonLayerWeight"
    lw.location = (bsdf.location.x - 420, bsdf.location.y - 240)
    lw.inputs["Blend"].default_value = 0.40

    mr = nt.nodes.get("Humanoit_ChiffonBeerLambert") or nt.nodes.new("ShaderNodeMapRange")
    mr.name = "Humanoit_ChiffonBeerLambert"
    mr.clamp = True
    mr.location = (bsdf.location.x - 220, bsdf.location.y - 240)
    mr.inputs["To Min"].default_value = float(ch["minSheer"])
    mr.inputs["To Max"].default_value = float(ch["maxEdgeOpacity"])
    nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
    alpha_sock = _find_socket(bsdf.inputs, ("Alpha",))
    if alpha_sock is not None and not alpha_sock.is_linked:
        nt.links.new(mr.outputs["Result"], alpha_sock)

    translucent = nt.nodes.get("Humanoit_ChiffonTranslucent") or nt.nodes.new("ShaderNodeBsdfTranslucent")
    translucent.name = "Humanoit_ChiffonTranslucent"
    translucent.location = (bsdf.location.x, bsdf.location.y - 340)
    translucent.inputs["Color"].default_value = hex_to_linear_rgba(ch["baseColor"])

    mix = nt.nodes.get("Humanoit_ChiffonMix") or nt.nodes.new("ShaderNodeMixShader")
    mix.name = "Humanoit_ChiffonMix"
    mix.location = (out.location.x - 180, out.location.y)
    mix.inputs["Fac"].default_value = float(ch["translucentMix"])
    nt.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    nt.links.new(translucent.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])

    mat["douyin_restored"] = "chiffon"
    return {
        "name": mat.name,
        "category": "chiffon",
        "preset": "chiffon",
        "actions": [f"beer_lambert_sheer={ch['minSheer']}..{ch['maxEdgeOpacity']},transmission={ch['transmissionWeight']}"],
    }


def _restore_patent_material(mat: Any, cfg: dict[str, Any]) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, _ = _find_or_create_principled(nt)
    pat = cfg["fabrics"]["patent"]

    _enforce_texture_colorspaces(bsdf)
    _set_socket_safe(bsdf, ("Roughness",), pat["roughness"])
    _set_socket_safe(bsdf, ("Coat Weight", "Clearcoat"), pat["coatWeight"])
    _set_socket_safe(bsdf, ("Coat Roughness", "Clearcoat Roughness"), pat["coatRoughness"])
    _set_socket_safe(bsdf, ("IOR",), pat["ior"])
    _set_socket_safe(bsdf, ("Coat IOR",), pat["ior"])
    _set_socket_safe(bsdf, ("Specular IOR Level", "Specular"), pat["specularIorLevel"])

    mat["douyin_restored"] = "patent"
    return {
        "name": mat.name,
        "category": "patent",
        "preset": "patent",
        "actions": [f"roughness={pat['roughness']},coat=1.0,coat_roughness={pat['coatRoughness']},ior={pat['ior']}"],
    }


def _restore_hair_material(mat: Any, cfg: dict[str, Any]) -> dict[str, Any]:
    nt = _ensure_nodes(mat)
    bsdf, out = _find_or_create_principled(nt)
    hair_cfg = cfg["hair"]
    actions: list[str] = []

    hair_node = nt.nodes.get("Humanoit_ChiangHairBSDF") or nt.nodes.new("ShaderNodeBsdfHairPrincipled")
    hair_node.name = "Humanoit_ChiangHairBSDF"
    hair_node.location = (out.location.x - 260, out.location.y + 180)

    model = _set_enum_safe(hair_node, "model", (hair_cfg["model"], "CHIANG"))
    param_fallbacks = ("COLOR", "DIRECT_COLORING") if hair_cfg.get("paleMode", True) else ("MELANIN", "MELANIN_CONCENTRATION")
    param = _set_enum_safe(
        hair_node,
        "parametrization",
        (hair_cfg["parametrization"], *param_fallbacks),
    )

    # Preserve existing Base Color texture if present; otherwise apply calibrated pale tone.
    base_sock = _find_socket(bsdf.inputs, ("Base Color",))
    if base_sock is not None and base_sock.is_linked:
        src = base_sock.links[0].from_socket
        if "Color" in hair_node.inputs:
            nt.links.new(src, hair_node.inputs["Color"])
            actions.append("linked_existing_hair_color_map")
    else:
        _set_socket_safe(hair_node, ("Color",), hex_to_linear_rgba(hair_cfg["color"]))

    _set_socket_safe(hair_node, ("Roughness",), hair_cfg["roughness"])
    _set_socket_safe(hair_node, ("Radial Roughness",), hair_cfg["radialRoughness"])
    _set_socket_safe(hair_node, ("Coat",), hair_cfg["coat"])
    _set_socket_safe(hair_node, ("IOR",), hair_cfg["ior"])

    nt.links.new(hair_node.outputs["BSDF"], out.inputs["Surface"])
    actions.append(
        f"model={model},parametrization={param},rough={hair_cfg['roughness']},radial={hair_cfg['radialRoughness']}"
    )
    mat["douyin_restored"] = f"hair:{hair_cfg['palette']}"
    return {
        "name": mat.name,
        "category": "hair",
        "preset": hair_cfg["palette"],
        "actions": actions,
    }


def _bone_has_rotation_keyframes(armature_obj: Any, bone_name: str) -> bool:
    ad = getattr(armature_obj, "animation_data", None)
    action = getattr(ad, "action", None) if ad else None
    if action is None:
        return False
    prefix = f'pose.bones["{bone_name}"].rotation_'
    # Guard Blender 4.x (action.fcurves) vs Blender 5.x layered action slots.
    fcurves = getattr(action, "fcurves", None)
    if fcurves is not None:
        return any(fc.data_path.startswith(prefix) for fc in fcurves)
    layers = getattr(action, "layers", None) or []
    for layer in layers:
        for strip in getattr(layer, "strips", None) or []:
            for bag in getattr(strip, "channelbags", None) or []:
                for fc in getattr(bag, "fcurves", None) or []:
                    if fc.data_path.startswith(prefix):
                        return True
    return False


def _setup_soft_body_bones(armatures: list[Any], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    phys = cfg["physics"]
    if not phys.get("enabled", True):
        return []

    results: list[dict[str, Any]] = []
    for arm in armatures:
        if arm.type != "ARMATURE" or not getattr(arm, "pose", None):
            continue
        pose_bones = arm.pose.bones
        for pb in pose_bones:
            match = classify_soft_body_bone(pb.name)
            if match is None:
                continue
            role, side, mirror_name = match
            pb["douyin_bounce_stiffness"] = float(phys["stiffness"])
            pb["douyin_bounce_damping"] = float(phys["damping"])
            pb["douyin_water_balloon_coupling"] = float(phys["waterBalloonCoupling"])
            pb["douyin_spring_phase"] = 0.0

            # Non-destructive spring driver on custom property (never overwrites keyframes).
            driver_added = False
            try:
                fcurve = pb.driver_add('["douyin_spring_phase"]')
                drv = fcurve.driver
                drv.type = "SCRIPTED"
                while len(drv.variables):
                    drv.variables.remove(drv.variables[-1])

                parent_name = pb.parent.name if pb.parent else ""
                if parent_name:
                    var_p = drv.variables.new()
                    var_p.name = "pz"
                    var_p.type = "TRANSFORMS"
                    var_p.targets[0].id = arm
                    var_p.targets[0].bone_target = parent_name
                    var_p.targets[0].transform_type = "LOC_Z"
                    var_p.targets[0].transform_space = "WORLD_SPACE"
                else:
                    var_p = None

                has_mirror = mirror_name in pose_bones
                if has_mirror:
                    var_m = drv.variables.new()
                    var_m.name = "mz"
                    var_m.type = "TRANSFORMS"
                    var_m.targets[0].id = arm
                    var_m.targets[0].bone_target = mirror_name
                    var_m.targets[0].transform_type = "LOC_Z"
                    var_m.targets[0].transform_space = "WORLD_SPACE"

                stiff = float(phys["stiffness"])
                damp = float(phys["damping"])
                coup = float(phys["waterBalloonCoupling"])
                omega = round(4.0 + 10.0 * stiff, 3)
                decay = round(1.0 + 4.0 * damp, 3)
                base_term = f"pz * {round(0.35 * (1.0 - damp), 4)}" if var_p else "0.0"
                mirror_term = f" + mz * {round(0.25 * coup, 4)}" if has_mirror else ""
                drv.expression = f"({base_term}{mirror_term}) * sin(frame * {round(omega * 0.04, 4)}) / {decay}"
                driver_added = True
            except Exception:
                driver_added = False

            keyed = _bone_has_rotation_keyframes(arm, pb.name)
            results.append(
                {
                    "armature": arm.name,
                    "bone": pb.name,
                    "role": role,
                    "side": side,
                    "mirror": mirror_name,
                    "keyframes_preserved": keyed,
                    "driver_added": driver_added,
                    "properties": {
                        "douyin_bounce_stiffness": float(phys["stiffness"]),
                        "douyin_bounce_damping": float(phys["damping"]),
                        "douyin_water_balloon_coupling": float(phys["waterBalloonCoupling"]),
                    },
                }
            )
    return results


def _compute_portrait_bounds(objects: list[Any]) -> tuple[tuple[float, float, float], float]:
    """Estimate character face target (x, y, z) and front distance in Blender coords."""
    xs, ys, zs = [], [], []
    head_pos = None

    for obj in objects:
        if obj.type == "ARMATURE" and getattr(obj, "pose", None):
            for candidate in ("head", "Head", "FACIAL_C_FacialRoot"):
                if candidate in obj.pose.bones:
                    world_pt = obj.matrix_world @ obj.pose.bones[candidate].head
                    head_pos = (float(world_pt.x), float(world_pt.y), float(world_pt.z))
                    break
        if obj.type == "MESH" and obj.bound_box:
            for corner in obj.bound_box:
                pt = obj.matrix_world @ Vector(corner)
                xs.append(float(pt.x))
                ys.append(float(pt.y))
                zs.append(float(pt.z))

    if xs and ys and zs:
        cx = 0.5 * (min(xs) + max(xs))
        cy = 0.5 * (min(ys) + max(ys))
        height = max(0.2, max(zs) - min(zs))
        face_z = head_pos[2] if head_pos else (min(zs) + height * 0.88)
        target = (head_pos[0] if head_pos else cx, head_pos[1] if head_pos else cy, face_z)
        dist = max(0.85, min(2.4, height * 0.72))
        return target, dist
    return (0.0, 0.0, 1.56), 1.25


def _look_at(obj: Any, target_xyz: tuple[float, float, float]) -> None:
    direction = Vector(target_xyz) - obj.location
    if direction.length > 1e-6:
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def _setup_studio_camera_and_lights(
    scene: Any, imported_objects: list[Any], cfg: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, Any]]:
    cam_cfg = cfg["camera"]
    light_cfg = cfg["lighting"]

    # Configure Cycles + AgX color management safely across Blender 4.2 & 5.3.
    _set_enum_safe(scene.render, "engine", ("CYCLES",))
    cm = light_cfg["colorManagement"]
    vt = _set_enum_safe(scene.view_settings, "view_transform", (cm["viewTransform"], "AgX", "Filmic"))
    lk = _set_enum_safe(
        scene.view_settings,
        "look",
        (cm["look"], "AgX - Medium Low Contrast", "AgX - Base Contrast", "None"),
    )
    scene.view_settings.exposure = float(cm["exposure"])

    col = bpy.data.collections.get("Humanoit_Douyin_Studio")
    if col is None:
        col = bpy.data.collections.new("Humanoit_Douyin_Studio")
        scene.collection.children.link(col)

    target, dist = _compute_portrait_bounds(imported_objects)
    tx, ty, tz = target

    # 75mm portrait camera facing the front of the character (-Y in Blender after glTF import).
    cam_data = bpy.data.cameras.get("Humanoit_Douyin_Camera") or bpy.data.cameras.new(
        "Humanoit_Douyin_Camera"
    )
    cam_data.lens = float(cam_cfg["lensMm"])
    cam_data.sensor_width = float(cam_cfg["sensorWidthMm"])
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = float(dist)
    cam_data.dof.aperture_fstop = float(cam_cfg["dofFstop"])

    cam_obj = bpy.data.objects.get("Humanoit_Douyin_Camera")
    if cam_obj is None:
        cam_obj = bpy.data.objects.new("Humanoit_Douyin_Camera", cam_data)
        col.objects.link(cam_obj)
    cam_obj.location = (tx, ty - dist, tz + 0.02)
    _look_at(cam_obj, target)
    scene.camera = cam_obj

    # Douyin Butterfly key + Soft Cool Ring fill + Soft Peach rim lights.
    lp = light_cfg["params"]
    elev = math.radians(float(lp["keyElevationDeg"]))
    key_radius = max(1.3, dist * 1.15)
    light_specs = [
        (
            "Humanoit_Douyin_Key_Butterfly",
            "DISK",
            lp["keyColor"],
            lp["keyEnergy"],
            lp["keySize"],
            (tx, ty - key_radius * math.cos(elev), tz + key_radius * math.sin(elev)),
        ),
        (
            "Humanoit_Douyin_Fill_Ring",
            "DISK",
            lp["fillColor"],
            lp["fillEnergy"],
            lp["fillSize"],
            (tx, ty - dist * 0.92, tz - 0.06),
        ),
        (
            "Humanoit_Douyin_Rim_Peach",
            "RECTANGLE",
            lp["rimColor"],
            lp["rimEnergy"],
            lp["rimSize"],
            (tx + 0.78, ty + 0.95, tz + 0.35),
        ),
    ]
    created_lights: list[str] = []
    for lname, shape, color, energy, size, loc in light_specs:
        ldata = bpy.data.lights.get(lname) or bpy.data.lights.new(lname, type="AREA")
        ldata.type = "AREA"
        _set_enum_safe(ldata, "shape", (shape, "RECTANGLE"))
        ldata.color = tuple(color[:3])
        ldata.energy = float(energy)
        ldata.size = float(size)
        lobj = bpy.data.objects.get(lname)
        if lobj is None:
            lobj = bpy.data.objects.new(lname, ldata)
            col.objects.link(lobj)
        lobj.location = loc
        _look_at(lobj, target)
        created_lights.append(lname)

    return (
        {
            "name": cam_obj.name,
            "lens_mm": cam_data.lens,
            "sensor_width_mm": cam_data.sensor_width,
            "target": list(target),
        },
        {
            "preset": light_cfg["preset"],
            "lights": created_lights,
            "view_transform": vt,
            "look": lk,
            "exposure": float(cm["exposure"]),
        },
    )


def import_humanoit_douyin(
    glb_path: str,
    materials_path: str | None = None,
    out_blend: str | None = None,
    render_path: str | None = None,
    report_path: str | None = None,
    config_override: dict[str, Any] | None = None,
    cli_overrides: dict[str, Any] | None = None,
    setup_studio: bool = True,
    clear_scene: bool = False,
) -> dict[str, Any]:
    """One-click Blender 4.2 / 5.3 importer for Humanoit Douyin CG GLB assets."""
    _require_bpy()
    glb_abs = os.path.abspath(glb_path)
    if not os.path.isfile(glb_abs):
        raise FileNotFoundError(f"GLB file not found: {glb_abs}")

    materials_doc: dict[str, Any] | None = None
    materials_abs: str | None = None
    if materials_path:
        materials_abs = os.path.abspath(materials_path)
        if os.path.isfile(materials_abs):
            with open(materials_abs, "r", encoding="utf-8") as fh:
                materials_doc = json.load(fh)
    else:
        sibling = os.path.join(os.path.dirname(glb_abs), "materials.json")
        if os.path.isfile(sibling):
            materials_abs = sibling
            with open(sibling, "r", encoding="utf-8") as fh:
                materials_doc = json.load(fh)

    if clear_scene:
        bpy.ops.wm.read_factory_settings(use_empty=True)

    before_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_abs)
    imported_objs = [o for o in bpy.data.objects if o not in before_objs]

    scene = bpy.context.scene
    glb_extras = _extract_glb_extras(imported_objs, scene)
    cfg = resolve_douyin_config(glb_extras, materials_doc, config_override, cli_overrides)

    warnings: list[str] = []
    if not glb_extras and not (materials_doc and ("douyin" in materials_doc or "douyinBeauty" in materials_doc)):
        warnings.append("No embedded douyinBeauty manifest found; used calibrated defaults.")

    # Gather unique materials from imported meshes.
    mesh_objs = [o for o in imported_objs if o.type == "MESH"]
    armatures = [o for o in imported_objs if o.type == "ARMATURE"]
    seen_mats: set[Any] = set()
    converted_materials: list[dict[str, Any]] = []

    for obj in mesh_objs:
        if not obj.data:
            continue
        for mat in obj.data.materials:
            if mat is None or mat in seen_mats:
                continue
            seen_mats.add(mat)
            cat, sub = classify_material(mat.name, default_stocking=cfg["stocking"]["type"])
            if cat == "skin":
                converted_materials.append(_restore_skin_material(mat, cfg, sub or "body"))
            elif cat == "cornea":
                converted_materials.append(_restore_cornea_material(mat, cfg, sub or "cornea", mesh_objs))
            elif cat == "eye_combined":
                converted_materials.append(_restore_iris_material(mat, cfg, combined=True))
            elif cat == "iris":
                converted_materials.append(_restore_iris_material(mat, cfg, combined=False))
            elif cat == "stocking":
                converted_materials.append(_restore_stocking_material(mat, sub or cfg["stocking"]["type"], cfg))
            elif cat == "chiffon":
                converted_materials.append(_restore_chiffon_material(mat, cfg))
            elif cat == "patent":
                converted_materials.append(_restore_patent_material(mat, cfg))
            elif cat == "hair":
                converted_materials.append(_restore_hair_material(mat, cfg))

    physics_bones = _setup_soft_body_bones(armatures, cfg)
    camera_setup = None
    lighting_setup = None
    if setup_studio:
        camera_setup, lighting_setup = _setup_studio_camera_and_lights(scene, imported_objs, cfg)

    if out_blend:
        out_abs = os.path.abspath(out_blend)
        os.makedirs(os.path.dirname(out_abs), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=out_abs)

    if render_path:
        ren_abs = os.path.abspath(render_path)
        os.makedirs(os.path.dirname(ren_abs), exist_ok=True)
        scene.render.filepath = ren_abs
        scene.render.image_settings.file_format = "PNG"
        bpy.ops.render.render(write_still=True)

    report: dict[str, Any] = {
        "bridge_version": BRIDGE_VERSION,
        "blender_version": _blender_version_str(),
        "source_glb": glb_abs,
        "source_materials_json": materials_abs,
        "resolved_config": cfg,
        "converted_materials": converted_materials,
        "physics_bones": physics_bones,
        "camera_setup": camera_setup,
        "lighting_setup": lighting_setup,
        "warnings": warnings,
        "failed_checks": [],
    }
    report["failed_checks"] = validate_report(report)
    report["status"] = "ok" if not report["failed_checks"] else "failed"

    if report_path:
        rep_abs = os.path.abspath(report_path)
        os.makedirs(os.path.dirname(rep_abs), exist_ok=True)
        with open(rep_abs, "w", encoding="utf-8") as fh:
            json.dump(report, fh, indent=2)

    return report


# ---------------------------------------------------------------------------
# CLI & standalone self-test (no bpy required)
# ---------------------------------------------------------------------------


def parse_cli_args(argv: list[str] | None = None) -> argparse.Namespace:
    args_list = list(sys.argv[1:] if argv is None else argv)
    if "--" in args_list:
        args_list = args_list[args_list.index("--") + 1 :]
    parser = argparse.ArgumentParser(
        prog="import_humanoit_douyin.py",
        description="Humanoit Douyin CG lossless GLB importer for Blender 4.2 / 5.3.",
    )
    parser.add_argument("--glb", help="Path to exported Humanoit .glb file")
    parser.add_argument("--materials", help="Optional sidecar materials.json path")
    parser.add_argument("--out", help="Optional output .blend filepath")
    parser.add_argument("--render", help="Optional preview render PNG filepath")
    parser.add_argument("--report", help="Optional JSON verification report filepath")
    parser.add_argument("--lens", type=float, help="Portrait lens in mm (clamped 70..85)")
    parser.add_argument("--stocking", help="Default stocking preset (oilShine, sheer35D, otkWhite, ...)")
    parser.add_argument("--hair-palette", dest="hair_palette", help="Hair palette (rose-champagne, silver, milk-tea, ...)")
    parser.add_argument("--no-studio", action="store_true", help="Skip 75mm camera and lighting rig setup")
    parser.add_argument("--clear-scene", action="store_true", help="Clear default scene before importing")
    parser.add_argument("--self-test", action="store_true", help="Run pure-Python self-tests without bpy")
    return parser.parse_args(args_list)


def run_self_test() -> dict[str, Any]:
    """Validate pure-Python config parser, shader resolver, classifiers, and manifest adapter."""
    sample_materials_json = {
        "format": "Humanoit surface",
        "version": 1,
        "douyin": {
            "version": 1,
            "profile": "douyin-cg",
            "beauty": 0.9,
            "bakedChannels": {
                "BaseColor": ["cold-milk-pink-tone", "douyin-makeup-layers"],
                "Roughness": ["dual-lobe-regional-roughness"],
                "Normal": ["pore-softening-40-percent"],
                "EyeAlbedo": ["douyin-iris", "dual-catchlights"],
                "EyeExtras": ["cornea-parallax-ior-1.336", "waterline-meniscus"],
            },
            "materialMapping": {"blender": {"ior": 1.4}},
        },
    }
    sample_glb_extras = {
        "douyinBeauty": {
            "version": 1,
            "profile": "douyin-cg",
            "beauty": 0.85,
        }
    }

    cfg = resolve_douyin_config(
        glb_extras=sample_glb_extras,
        materials_doc=sample_materials_json,
        cli_overrides={"lensMm": 85, "stockingType": "oilShine", "hairPalette": "rose-champagne"},
    )

    assert cfg["beauty"] == 0.85, f"Expected GLB extras beauty precedence 0.85, got {cfg['beauty']}"
    assert cfg["skin"]["subsurfaceMethod"] == "RANDOM_WALK"
    assert cfg["skin"]["subsurfaceRadius"] == [1.0, 0.25, 0.28]
    assert abs(cfg["skin"]["subsurfaceWeight"] - round(0.42 * 0.85, 4)) < 1e-6
    assert cfg["skin"]["subsurfaceScale"] == 0.008
    assert cfg["skin"]["ior"] == 1.4
    assert cfg["skin"]["specularIorLevel"] == 0.42
    assert abs(cfg["skin"]["normalStrength"] - round(1.0 - 0.40 * 0.85, 4)) < 1e-6
    assert cfg["skin"]["coatWeight"] == 0.0
    assert cfg["eye"]["corneaIor"] == 1.336
    assert cfg["eye"]["transmissionWeight"] == 1.0
    assert cfg["eye"]["corneaRoughness"] == 0.02
    assert cfg["eye"]["corneaShadowVisible"] is False
    assert cfg["eye"]["bakeCatchlights"] is True
    assert cfg["stocking"]["type"] == "oilShine"
    assert cfg["fabrics"]["patent"]["ior"] == 1.61
    assert cfg["fabrics"]["patent"]["roughness"] == 0.07
    assert cfg["fabrics"]["patent"]["coatWeight"] == 1.0
    assert cfg["fabrics"]["patent"]["coatRoughness"] == 0.04
    assert cfg["hair"]["model"] == "CHIANG"
    assert cfg["hair"]["parametrization"] == "DIRECT_COLORING"
    assert cfg["hair"]["roughness"] == 0.24
    assert cfg["hair"]["radialRoughness"] == 0.36
    assert cfg["camera"]["lensMm"] == 85.0
    assert cfg["camera"]["sensorWidthMm"] == 36.0

    # Lens clamping checks
    clamped_lo = resolve_douyin_config(cli_overrides={"lensMm": 35})
    clamped_hi = resolve_douyin_config(cli_overrides={"lensMm": 135})
    assert clamped_lo["camera"]["lensMm"] == 70.0
    assert clamped_hi["camera"]["lensMm"] == 85.0

    # Material classification parity checks across Humanoit & MetaHuman names
    expected_mats = {
        "Face": ("skin", "face"),
        "Body": ("skin", "body"),
        "Fitted body": ("skin", "body"),
        "head_shader_shader": ("skin", "face"),
        "Eye": ("iris", "eye"),
        "EyeLeft": ("iris", "eye"),
        "Cornea": ("cornea", "cornea"),
        "Cornea and iris": ("eye_combined", "cornea_and_iris"),
        "EyeShell": ("cornea", "cornea"),
        "LacrimalFluid": ("cornea", "waterline"),
        "Stocking": ("stocking", "oilShine"),
        "Stocking_sheer35D": ("stocking", "sheer35D"),
        "Stocking_otkWhite": ("stocking", "otkWhite"),
        "garterStocking_mat": ("stocking", "garterStocking"),
        "vineLaceTights": ("stocking", "vineLaceTights"),
        "Chiffon_Dress": ("chiffon", "chiffon"),
        "Patent_Boots": ("patent", "patent"),
        "Hair_Main": ("hair", "chiang"),
        "Eyelashes": ("other", None),
    }
    for mat_name, expected in expected_mats.items():
        actual = classify_material(mat_name, default_stocking="oilShine")
        assert actual == expected, f"classify_material({mat_name!r})={actual}, expected {expected}"

    # Elastic soft-body bone classification checks
    assert classify_soft_body_bone("breast_l") == ("breast", "l", "breast_r")
    assert classify_soft_body_bone("breast_r") == ("breast", "r", "breast_l")
    assert classify_soft_body_bone("glute_l") == ("glute", "l", "glute_r")
    assert classify_soft_body_bone("glute_r") == ("glute", "r", "glute_l")
    assert classify_soft_body_bone("spine_04") is None

    # CLI parser check (simulating Blender's '--' separator)
    ns = parse_cli_args(
        ["--background", "--", "--glb", "a.glb", "--materials", "materials.json", "--out", "out.blend", "--lens", "75"]
    )
    assert ns.glb == "a.glb" and ns.materials == "materials.json" and ns.out == "out.blend" and ns.lens == 75.0

    # Report validator check
    mock_report = {"resolved_config": cfg, "converted_materials": [], "warnings": []}
    failures = validate_report(mock_report)
    assert failures == [], f"Unexpected report failures: {failures}"

    return {
        "status": "ok",
        "bridge_version": BRIDGE_VERSION,
        "blender_version": _blender_version_str(),
        "failed_checks": failures,
        "checked_materials": len(expected_mats),
        "stocking_presets": sorted(STOCKING_PRESETS.keys()),
    }


def main(argv: list[str] | None = None) -> int:
    args = parse_cli_args(argv)
    if args.self_test:
        result = run_self_test()
        print(json.dumps(result, indent=2))
        return 0 if result["status"] == "ok" else 1

    if not args.glb:
        raise SystemExit("Missing --glb <path.glb> (or pass --self-test for standalone validation).")

    cli_overrides: dict[str, Any] = {}
    if args.lens is not None:
        cli_overrides["lensMm"] = args.lens
    if args.stocking:
        cli_overrides["stockingType"] = args.stocking
    if args.hair_palette:
        cli_overrides["hairPalette"] = args.hair_palette

    report = import_humanoit_douyin(
        glb_path=args.glb,
        materials_path=args.materials,
        out_blend=args.out,
        render_path=args.render,
        report_path=args.report,
        cli_overrides=cli_overrides,
        setup_studio=not args.no_studio,
        clear_scene=args.clear_scene,
    )
    print(json.dumps({"status": report["status"], "converted_materials": len(report["converted_materials"]), "failed_checks": report["failed_checks"]}))
    return 0 if report["status"] == "ok" else 1


if __name__ == "__main__":
    raise SystemExit(main())
