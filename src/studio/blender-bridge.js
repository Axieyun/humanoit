import {douyinMaterialManifest} from './material-export.js'

export const BLENDER_BRIDGE_VERSION=1

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number(v)))
const round4=v=>Math.round(v*1e4)/1e4
const hexColor=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback

const STOCKING_PRESETS=Object.freeze({
  oilShine:Object.freeze({
    label:'Oil-shine 5-15D',baseColor:'#352d3e',roughness:.18,minSheer:.24,maxEdgeOpacity:.92,
    fresnelPower:2.6,anisotropic:.42,sheenWeight:.65,sheenRoughness:.32,coatWeight:.35,coatRoughness:.08,ior:1.48
  }),
  sheer35D:Object.freeze({
    label:'Classic sheer 35D',baseColor:'#18151d',roughness:.38,minSheer:.36,maxEdgeOpacity:.86,
    fresnelPower:2.2,anisotropic:.24,sheenWeight:.42,sheenRoughness:.45,coatWeight:0,coatRoughness:.25,ior:1.45
  }),
  otkWhite:Object.freeze({
    label:'White over-knee',baseColor:'#ebe9f0',roughness:.62,minSheer:.78,maxEdgeOpacity:.96,
    fresnelPower:1.8,anisotropic:.12,sheenWeight:.55,sheenRoughness:.58,coatWeight:0,coatRoughness:.4,ior:1.46
  }),
  garterStocking:Object.freeze({
    label:'Lace-top garter stocking',baseColor:'#25212c',roughness:.34,minSheer:.3,maxEdgeOpacity:.9,
    fresnelPower:2.3,anisotropic:.28,sheenWeight:.48,sheenRoughness:.38,coatWeight:.08,coatRoughness:.18,ior:1.46
  }),
  vineLaceTights:Object.freeze({
    label:'Vine-lace tights',baseColor:'#17151d',roughness:.42,minSheer:.28,maxEdgeOpacity:.94,
    fresnelPower:2.1,anisotropic:.18,sheenWeight:.44,sheenRoughness:.48,coatWeight:0,coatRoughness:.3,ior:1.46
  }),
  otkColored:Object.freeze({
    label:'Colored over-knee',baseColor:'#7b355b',roughness:.48,minSheer:.74,maxEdgeOpacity:.95,
    fresnelPower:1.9,anisotropic:.16,sheenWeight:.5,sheenRoughness:.5,coatWeight:0,coatRoughness:.35,ior:1.46
  }),
  hosiery:Object.freeze({
    label:'Sheer knit',baseColor:'#241f2b',roughness:.52,minSheer:.34,maxEdgeOpacity:.88,
    fresnelPower:2.1,anisotropic:.2,sheenWeight:.4,sheenRoughness:.48,coatWeight:0,coatRoughness:.3,ior:1.45
  }),
  silk:Object.freeze({
    label:'Silk hosiery',baseColor:'#4d414a',roughness:.32,minSheer:.3,maxEdgeOpacity:.88,
    fresnelPower:2.4,anisotropic:.34,sheenWeight:.58,sheenRoughness:.35,coatWeight:.12,coatRoughness:.14,ior:1.47
  })
})

const FABRIC_PRESETS=Object.freeze({
  chiffon:Object.freeze({
    baseColor:'#e6d9df',opticalDepth:.68,transmissionWeight:.38,minSheer:.34,maxEdgeOpacity:.78,
    fresnelPower:1.9,roughness:.46,sheenWeight:.5,ior:1.42,translucentMix:.18
  }),
  patent:Object.freeze({
    baseColor:'#111117',roughness:.07,coatWeight:1,coatRoughness:.04,ior:1.61,specularIorLevel:.55
  })
})

const HAIR_PALETTES=Object.freeze({
  'rose-champagne':'#e8cfc8',
  silver:'#dde1ea',
  'milk-tea':'#cbb39e',
  'ash-blonde':'#ddd2be',
  'sakura-pink':'#f0cbd7',
  obsidian:'#1b181d'
})

const LIGHT_PRESETS=Object.freeze({
  butterfly:Object.freeze({
    keyColor:[1,.953,.933],keyEnergy:140,keySize:.9,keyElevationDeg:42,
    fillColor:[.839,.91,1],fillEnergy:42,fillSize:1.2,
    rimColor:[1,.89,.937],rimEnergy:58,rimSize:.7
  }),
  ring:Object.freeze({
    keyColor:[1,.957,.929],keyEnergy:120,keySize:1.1,keyElevationDeg:24,
    fillColor:[.851,.925,1],fillEnergy:68,fillSize:1.3,
    rimColor:[1,.851,.91],rimEnergy:52,rimSize:.8
  }),
  flash:Object.freeze({
    keyColor:[1,1,1],keyEnergy:210,keySize:.35,keyElevationDeg:16,
    fillColor:[.78,.867,1],fillEnergy:16,fillSize:1,
    rimColor:[1,.878,.933],rimEnergy:38,rimSize:.6
  }),
  overcast:Object.freeze({
    keyColor:[.961,.969,1],keyEnergy:92,keySize:1.8,keyElevationDeg:50,
    fillColor:[.867,.914,1],fillEnergy:62,fillSize:1.8,
    rimColor:[.906,.937,1],rimEnergy:28,rimSize:1.2
  })
})

function linearLuminance(hex){
  const raw=hex.slice(1)
  const ch=[0,2,4].map(i=>{
    const s=parseInt(raw.slice(i,i+2),16)/255
    return s<=.04045?s/12.92:((s+.055)/1.055)**2.4
  })
  return .2126*ch[0]+.7152*ch[1]+.0722*ch[2]
}

// Pure-JS Blender 4.2 / 5.3 config builder matching Humanoit's douyinMaterialManifest.
export function buildBlenderBridgeConfig(look={},options={}){
  const sourceLook=look??{}
  let manifest=douyinMaterialManifest(sourceLook)
  if(!manifest){
    if(!options.force)return null
    manifest=douyinMaterialManifest({...sourceLook,renderStyle:'douyin'})
  }
  const beauty=round4(clamp(manifest.beauty,0,1))
  const coldPinkRaw=sourceLook.pipelineSettings?.douyin?.coldPink??sourceLook.realisticShading?.coldPink??74
  const coldPink=round4(clamp((Number.isFinite(Number(coldPinkRaw))?Number(coldPinkRaw):74)/100,0,1))

  const stockingType=Object.hasOwn(STOCKING_PRESETS,options.stockingType)?options.stockingType:'sheer35D'
  const hairPalette=typeof options.hairPalette==='string'&&options.hairPalette.trim()?options.hairPalette.trim():'rose-champagne'
  const hairColor=Object.hasOwn(HAIR_PALETTES,hairPalette)
    ?HAIR_PALETTES[hairPalette]
    :hexColor(options.hairPalette,hexColor(sourceLook.hairColor,HAIR_PALETTES['rose-champagne']))
  const paleHair=linearLuminance(hairColor)>=.28

  const rawLens=Number(options.lensMm??75)
  const lensMm=round4(clamp(Number.isFinite(rawLens)?rawLens:75,70,85))

  const bakeCatchlights=options.bakeCatchlights!==undefined
    ?Boolean(options.bakeCatchlights)
    :(sourceLook.bakeCatchlights!==undefined?Boolean(sourceLook.bakeCatchlights):true)

  const bp=options.breastPhysics
  const physicsEnabled=bp!==false
  const bpObj=bp&&typeof bp==='object'?bp:{}

  const lightPreset=Object.hasOwn(LIGHT_PRESETS,options.lightPreset)
    ?options.lightPreset
    :(Object.hasOwn(LIGHT_PRESETS,sourceLook.douyinLightPreset)?sourceLook.douyinLightPreset:'butterfly')
  const exposure=Number.isFinite(Number(sourceLook.exposure))?Number(sourceLook.exposure):0

  return {
    version:BLENDER_BRIDGE_VERSION,
    manifest,
    beauty,
    skin:{
      subsurfaceMethod:'RANDOM_WALK',
      subsurfaceRadius:[1.0,0.25,0.28],
      subsurfaceWeight:round4(0.42*beauty),
      subsurfaceScale:0.008,
      ior:1.4,
      specularIorLevel:0.42,
      normalStrength:round4(1.0+(0.60-1.0)*beauty),
      coatWeight:0.0,
      coldPink,
      toneTargetHex:'#f1c8d5',
      colorSpaces:{
        BaseColor:'sRGB',
        Roughness:'Non-Color',
        Normal:'Non-Color',
        Cavity:'Non-Color',
        Occlusion:'Non-Color',
        GarmentMask:'Non-Color',
        Metallic:'Non-Color'
      }
    },
    eye:{
      corneaIor:1.336,
      transmissionWeight:1.0,
      corneaRoughness:0.02,
      corneaShadowVisible:false,
      irisClarityBoost:round4(0.12+0.16*beauty),
      bakeCatchlights,
      waterlineEnabled:true,
      catchlightStrength:round4(clamp((Number(sourceLook.eyeCatchlight??86)||86)/100,0,1)),
      crescentStrength:round4(clamp((Number(sourceLook.eyeCrescent??76)||76)/100,0,1)),
      crescentTint:hexColor(sourceLook.eyeGlowColor,'#ecc6be')
    },
    stocking:{
      type:stockingType,
      preset:{...STOCKING_PRESETS[stockingType]}
    },
    fabrics:{
      chiffon:{...FABRIC_PRESETS.chiffon},
      patent:{...FABRIC_PRESETS.patent}
    },
    hair:{
      model:'CHIANG',
      parametrization:paleHair?'DIRECT_COLORING':'MELANIN_CONCENTRATION',
      palette:hairPalette,
      color:hairColor,
      roughness:0.24,
      radialRoughness:0.36,
      coat:0.15,
      ior:1.55,
      paleMode:paleHair
    },
    physics:{
      enabled:physicsEnabled,
      bones:['breast_l','breast_r'],
      optionalBones:['glute_l','glute_r'],
      stiffness:round4(clamp(bpObj.stiffness??0.58,0.05,1.0)),
      damping:round4(clamp(bpObj.damping??0.34,0.05,1.0)),
      waterBalloonCoupling:round4(clamp(bpObj.waterBalloonCoupling??0.42,0.0,1.0))
    },
    camera:{
      lensMm,
      sensorWidthMm:36,
      dofFstop:2.8
    },
    lighting:{
      preset:lightPreset,
      params:{...LIGHT_PRESETS[lightPreset]},
      colorManagement:{
        viewTransform:'AgX',
        look:'AgX - Medium Low Contrast',
        exposure
      }
    }
  }
}

function toPythonLiteral(value,indent=0){
  const pad=' '.repeat(indent)
  const inner=' '.repeat(indent+4)
  if(value===null||value===undefined)return 'None'
  if(typeof value==='boolean')return value?'True':'False'
  if(typeof value==='number')return Number.isFinite(value)?String(value):'0.0'
  if(typeof value==='string')return JSON.stringify(value)
  if(Array.isArray(value)){
    if(!value.length)return '[]'
    if(value.every(x=>typeof x==='number'||typeof x==='boolean'||typeof x==='string')){
      const oneLine='['+value.map(x=>toPythonLiteral(x,0)).join(', ')+']'
      if(oneLine.length<=88)return oneLine
    }
    return '[\n'+value.map(x=>inner+toPythonLiteral(x,indent+4)).join(',\n')+'\n'+pad+']'
  }
  const entries=Object.entries(value)
  if(!entries.length)return '{}'
  return '{\n'+entries.map(([k,v])=>`${inner}${JSON.stringify(k)}: ${toPythonLiteral(v,indent+4)}`).join(',\n')+'\n'+pad+'}'
}

// Generates a self-contained import_douyin_blender.py string ready for textureBundle().
export function generateBlenderImportScript(look={},options={}){
  const config=buildBlenderBridgeConfig(look,options)
  if(!config)return null

  const embeddedConfig=toPythonLiteral(config,0)
  const embeddedStockings=toPythonLiteral(STOCKING_PRESETS,0)

  return `#!/usr/bin/env python3
"""Self-contained Humanoit Douyin CG Importer for Blender 4.2 / 5.3.

Generated by Humanoit Blender Bridge v${BLENDER_BRIDGE_VERSION}.
Run headless:
    blender --background --python import_douyin_blender.py -- --glb character.glb [--materials materials.json] [--out out.blend] [--render preview.png] [--report report.json]
Run inside Blender Scripting workspace:
    import_humanoit_douyin("character.glb")
Run standalone self-test (no bpy required):
    python import_douyin_blender.py --self-test
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
from typing import Any

try:
    import bpy  # type: ignore
except ImportError:
    bpy = None

try:
    from mathutils import Vector  # type: ignore
except ImportError:
    Vector = None


HUMANOIT_DOUYIN_CONFIG = ${embeddedConfig}

STOCKING_PRESETS = ${embeddedStockings}


def hex_to_linear_rgba(hex_color: str) -> tuple[float, float, float, float]:
    raw = str(hex_color or "#ffffff").strip().lstrip("#")
    if len(raw) != 6 or not re.fullmatch(r"[0-9a-fA-F]{6}", raw):
        raw = "ffffff"
    out = []
    for i in (0, 2, 4):
        s = int(raw[i : i + 2], 16) / 255.0
        out.append(round(s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4, 6))
    return (out[0], out[1], out[2], 1.0)


def _parse_json_maybe(val: Any) -> Any:
    if isinstance(val, dict):
        return val
    if isinstance(val, str) and val.strip().startswith("{"):
        try:
            return json.loads(val)
        except json.JSONDecodeError:
            return None
    if hasattr(val, "to_dict"):
        try:
            return val.to_dict()
        except Exception:
            return None
    return None


def resolve_config(glb_extras: dict[str, Any] | None = None, materials_doc: dict[str, Any] | None = None) -> dict[str, Any]:
    cfg = json.loads(json.dumps(HUMANOIT_DOUYIN_CONFIG))
    manifest = dict(cfg.get("manifest") or {})
    if isinstance(materials_doc, dict):
        m = _parse_json_maybe(materials_doc.get("douyin") or materials_doc.get("douyinBeauty"))
        if isinstance(m, dict):
            manifest.update(m)
    if isinstance(glb_extras, dict):
        m = _parse_json_maybe(glb_extras.get("douyinBeauty") or glb_extras.get("douyin"))
        if isinstance(m, dict):
            manifest.update(m)
    beauty = max(0.0, min(1.0, float(manifest.get("beauty", cfg.get("beauty", 0.88)))))
    manifest["beauty"] = beauty
    cfg["manifest"] = manifest
    cfg["beauty"] = beauty
    cfg["skin"]["subsurfaceWeight"] = round(0.42 * beauty, 4)
    cfg["skin"]["normalStrength"] = round(1.0 + (0.60 - 1.0) * beauty, 4)
    cfg["camera"]["lensMm"] = round(max(70.0, min(85.0, float(cfg["camera"]["lensMm"]))), 2)
    return cfg


def classify_material(name: str, default_stocking: str | None = None) -> tuple[str, str | None]:
    low = re.sub(r"[\\s\\-]+", "_", (name or "").strip().lower())
    compact = low.replace("_", "")
    fallback = default_stocking or HUMANOIT_DOUYIN_CONFIG["stocking"]["type"]
    if not compact or any(t in compact for t in ("eyelash", "lash", "eyebrow", "brow", "teeth", "enamel", "gum", "nail")):
        return ("other", None)
    if "cornea" in compact and "iris" in compact:
        return ("eye_combined", "cornea_and_iris")
    if any(t in compact for t in ("cornea", "eyeshell", "lacrimal", "waterline", "tearfilm", "eyeedge")):
        return ("cornea", "waterline" if any(t in compact for t in ("lacrimal", "waterline", "tear", "eyeedge")) else "cornea")
    if any(t in compact for t in ("iris", "eyeleft", "eyeright", "sclera")) or low == "eye" or low.startswith("eye_"):
        return ("iris", "eye")
    if any(t in compact for t in ("patent", "pvc", "latex", "vinyl")):
        return ("patent", "patent")
    if "chiffon" in compact:
        return ("chiffon", "chiffon")
    for tok, key in (
        ("oilshine", "oilShine"),
        ("sheer35d", "sheer35D"),
        ("otkwhite", "otkWhite"),
        ("otkcolored", "otkColored"),
        ("garterstocking", "garterStocking"),
        ("garter", "garterStocking"),
        ("vinelacetights", "vineLaceTights"),
        ("vinelace", "vineLaceTights"),
        ("hosiery", "hosiery"),
        ("stocking", fallback),
        ("tights", fallback),
    ):
        if tok in compact:
            return ("stocking", key if key in STOCKING_PRESETS else fallback)
    if any(t in compact for t in ("hair", "groom", "strand", "bangs", "ponytail", "locks")):
        return ("hair", "chiang")
    if any(t in compact for t in ("fittedbody", "headshader", "bodyshader", "face", "body", "skin", "head", "neck")) or re.search(r"lod[0-7]", compact):
        return ("skin", "face" if any(t in compact for t in ("face", "head", "lod")) else "body")
    return ("other", None)


def classify_soft_body_bone(bone_name: str) -> tuple[str, str, str] | None:
    low = (bone_name or "").strip().lower()
    mapping = {
        "breast_l": ("breast", "l", "breast_r"),
        "breast_r": ("breast", "r", "breast_l"),
        "glute_l": ("glute", "l", "glute_r"),
        "glute_r": ("glute", "r", "glute_l"),
    }
    return mapping.get(low)


def _set_enum(target: Any, prop: str, choices: tuple[str, ...]) -> str | None:
    if not hasattr(target, prop):
        return None
    for val in choices:
        if not val:
            continue
        try:
            setattr(target, prop, val)
            return getattr(target, prop, val)
        except Exception:
            continue
    return None


def _set_socket(node: Any, names: tuple[str, ...], value: Any, override: bool = False) -> bool:
    sock = next((node.inputs.get(n) for n in names if node.inputs.get(n) is not None), None)
    if sock is None or (sock.is_linked and not override):
        return False
    try:
        cur = sock.default_value
        if isinstance(value, (list, tuple)) and hasattr(cur, "__len__"):
            n = len(cur)
            if len(value) == n:
                sock.default_value = tuple(value)
            elif len(value) == 3 and n == 4:
                sock.default_value = (value[0], value[1], value[2], 1.0)
            else:
                sock.default_value = tuple(value[:n])
        elif hasattr(cur, "__len__"):
            sock.default_value = tuple([float(value)] * len(cur))
        else:
            sock.default_value = float(value)
        return True
    except Exception:
        return False


def _walk_upstream(sock: Any, seen: set[Any] | None = None) -> list[Any]:
    visited = seen if seen is not None else set()
    nodes: list[Any] = []
    if sock is None or not sock.is_linked:
        return nodes
    for lk in sock.links:
        nd = lk.from_node
        if nd in visited:
            continue
        visited.add(nd)
        nodes.append(nd)
        for inp in nd.inputs:
            if inp.is_linked:
                nodes.extend(_walk_upstream(inp, visited))
    return nodes


def _ensure_principled(mat: Any) -> tuple[Any, Any, Any]:
    if hasattr(mat, "use_nodes") and not mat.use_nodes:
        try:
            mat.use_nodes = True
        except Exception:
            pass
    nt = mat.node_tree
    out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None) or nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return nt, bsdf, out


def _fix_colorspaces(bsdf: Any) -> None:
    for nd in _walk_upstream(bsdf.inputs.get("Base Color")):
        if nd.type == "TEX_IMAGE" and nd.image:
            _set_enum(nd.image.colorspace_settings, "name", ("sRGB",))
    for key in ("Roughness", "Normal", "Metallic", "Alpha"):
        for nd in _walk_upstream(bsdf.inputs.get(key)):
            if nd.type == "TEX_IMAGE" and nd.image:
                _set_enum(nd.image.colorspace_settings, "name", ("Non-Color", "Raw"))


def import_humanoit_douyin(
    glb_path: str,
    materials_path: str | None = None,
    out_blend: str | None = None,
    render_path: str | None = None,
    report_path: str | None = None,
    setup_studio: bool = True,
) -> dict[str, Any]:
    if bpy is None:
        raise RuntimeError("Run inside Blender (or use --self-test outside Blender).")

    glb_abs = os.path.abspath(glb_path)
    materials_doc = None
    mat_path = materials_path or os.path.join(os.path.dirname(glb_abs), "materials.json")
    if mat_path and os.path.isfile(mat_path):
        with open(mat_path, "r", encoding="utf-8") as fh:
            materials_doc = json.load(fh)

    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_abs)
    imported = [o for o in bpy.data.objects if o not in before]
    scene = bpy.context.scene

    glb_extras: dict[str, Any] = {}
    for obj in list(imported) + [scene]:
        if "douyinBeauty" in obj:
            glb_extras["douyinBeauty"] = obj["douyinBeauty"]
            break

    cfg = resolve_config(glb_extras, materials_doc)
    meshes = [o for o in imported if o.type == "MESH"]
    armatures = [o for o in imported if o.type == "ARMATURE"]
    converted: list[dict[str, Any]] = []
    seen_mats: set[Any] = set()

    for obj in meshes:
        if not obj.data:
            continue
        for mat in obj.data.materials:
            if mat is None or mat in seen_mats:
                continue
            seen_mats.add(mat)
            cat, sub = classify_material(mat.name, cfg["stocking"]["type"])
            if cat == "skin":
                nt, bsdf, _ = _ensure_principled(mat)
                _fix_colorspaces(bsdf)
                s = cfg["skin"]
                _set_enum(bsdf, "subsurface_method", (s["subsurfaceMethod"], "RANDOM_WALK", "BURLEY"))
                _set_socket(bsdf, ("Subsurface Radius",), s["subsurfaceRadius"])
                _set_socket(bsdf, ("Subsurface Weight", "Subsurface"), s["subsurfaceWeight"])
                _set_socket(bsdf, ("Subsurface Scale",), s["subsurfaceScale"])
                _set_socket(bsdf, ("IOR",), s["ior"])
                _set_socket(bsdf, ("Specular IOR Level", "Specular"), s["specularIorLevel"])
                _set_socket(bsdf, ("Coat Weight", "Clearcoat"), s["coatWeight"])
                for nd in _walk_upstream(bsdf.inputs.get("Normal")):
                    if nd.type == "NORMAL_MAP":
                        base_str = float(nd.get("humanoit_base_normal_strength", nd.inputs["Strength"].default_value))
                        nd["humanoit_base_normal_strength"] = base_str
                        nd.inputs["Strength"].default_value = round(base_str * s["normalStrength"], 4)
                converted.append({"name": mat.name, "category": "skin", "preset": sub})
            elif cat == "cornea":
                nt, bsdf, out = _ensure_principled(mat)
                e = cfg["eye"]
                _set_socket(bsdf, ("Base Color",), (1.0, 1.0, 1.0, 1.0), override=True)
                _set_socket(bsdf, ("IOR",), e["corneaIor"])
                _set_socket(bsdf, ("Transmission Weight", "Transmission"), e["transmissionWeight"])
                _set_socket(bsdf, ("Roughness",), e["corneaRoughness"])
                _set_enum(mat, "surface_render_method", ("BLENDED", "DITHERED"))
                _set_enum(mat, "blend_method", ("BLEND",))
                lp = nt.nodes.get("Humanoit_CorneaLightPath") or nt.nodes.new("ShaderNodeLightPath")
                lp.name = "Humanoit_CorneaLightPath"
                tr = nt.nodes.get("Humanoit_CorneaShadowBypass") or nt.nodes.new("ShaderNodeBsdfTransparent")
                tr.name = "Humanoit_CorneaShadowBypass"
                mx = nt.nodes.get("Humanoit_CorneaShadowMix") or nt.nodes.new("ShaderNodeMixShader")
                mx.name = "Humanoit_CorneaShadowMix"
                nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs["Fac"])
                nt.links.new(bsdf.outputs["BSDF"], mx.inputs[1])
                nt.links.new(tr.outputs["BSDF"], mx.inputs[2])
                nt.links.new(mx.outputs["Shader"], out.inputs["Surface"])
                for mobj in meshes:
                    if mobj.data and mat in list(mobj.data.materials) and hasattr(mobj, "visible_shadow"):
                        mobj.visible_shadow = False
                converted.append({"name": mat.name, "category": "cornea", "preset": sub})
            elif cat in ("iris", "eye_combined"):
                nt, bsdf, _ = _ensure_principled(mat)
                _fix_colorspaces(bsdf)
                e = cfg["eye"]
                b = cfg["beauty"]
                _set_socket(bsdf, ("IOR",), e["corneaIor"])
                _set_socket(bsdf, ("Roughness",), 0.08 if cat == "eye_combined" else 0.14)
                _set_socket(bsdf, ("Coat Weight", "Clearcoat"), (0.35 if e["bakeCatchlights"] else 0.85) if cat == "eye_combined" else 0.0)
                _set_socket(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.04 if e["bakeCatchlights"] else 0.015)
                base_sock = bsdf.inputs.get("Base Color")
                if base_sock is not None and base_sock.is_linked:
                    hsv = nt.nodes.get("Humanoit_IrisClarity")
                    if hsv is None:
                        src = base_sock.links[0].from_socket
                        hsv = nt.nodes.new("ShaderNodeHueSaturation")
                        hsv.name = "Humanoit_IrisClarity"
                        nt.links.new(src, hsv.inputs["Color"])
                        nt.links.new(hsv.outputs["Color"], base_sock)
                    hsv.inputs["Saturation"].default_value = round(1.0 + 0.08 * b, 4)
                    hsv.inputs["Value"].default_value = round(1.0 + 0.06 * b, 4)
                mat["douyin_catchlights_baked"] = bool(e["bakeCatchlights"])
                converted.append({"name": mat.name, "category": cat, "preset": sub})
            elif cat == "stocking":
                nt, bsdf, _ = _ensure_principled(mat)
                _fix_colorspaces(bsdf)
                pr = STOCKING_PRESETS.get(sub or "", cfg["stocking"]["preset"])
                _set_socket(bsdf, ("Base Color",), hex_to_linear_rgba(pr["baseColor"]))
                _set_socket(bsdf, ("Roughness",), pr["roughness"])
                _set_socket(bsdf, ("IOR",), pr["ior"])
                _set_socket(bsdf, ("Anisotropic",), pr["anisotropic"])
                _set_socket(bsdf, ("Sheen Weight", "Sheen"), pr["sheenWeight"])
                _set_socket(bsdf, ("Coat Weight", "Clearcoat"), pr["coatWeight"])
                _set_socket(bsdf, ("Coat Roughness", "Clearcoat Roughness"), pr["coatRoughness"])
                _set_enum(mat, "surface_render_method", ("BLENDED", "DITHERED"))
                _set_enum(mat, "blend_method", ("BLEND",))
                lw = nt.nodes.get("Humanoit_StockingLayerWeight") or nt.nodes.new("ShaderNodeLayerWeight")
                lw.name = "Humanoit_StockingLayerWeight"
                pw = nt.nodes.get("Humanoit_StockingFresnelPow") or nt.nodes.new("ShaderNodeMath")
                pw.name = "Humanoit_StockingFresnelPow"
                pw.operation = "POWER"
                pw.inputs[1].default_value = float(pr["fresnelPower"])
                mr = nt.nodes.get("Humanoit_StockingSheerMap") or nt.nodes.new("ShaderNodeMapRange")
                mr.name = "Humanoit_StockingSheerMap"
                mr.clamp = True
                mr.inputs["To Min"].default_value = float(pr["minSheer"])
                mr.inputs["To Max"].default_value = float(pr["maxEdgeOpacity"])
                nt.links.new(lw.outputs["Facing"], pw.inputs[0])
                nt.links.new(pw.outputs["Value"], mr.inputs["Value"])
                if bsdf.inputs.get("Alpha") is not None:
                    nt.links.new(mr.outputs["Result"], bsdf.inputs["Alpha"])
                converted.append({"name": mat.name, "category": "stocking", "preset": sub})
            elif cat == "chiffon":
                nt, bsdf, out = _ensure_principled(mat)
                _fix_colorspaces(bsdf)
                ch = cfg["fabrics"]["chiffon"]
                _set_socket(bsdf, ("Roughness",), ch["roughness"])
                _set_socket(bsdf, ("Transmission Weight", "Transmission"), ch["transmissionWeight"])
                _set_socket(bsdf, ("Sheen Weight", "Sheen"), ch["sheenWeight"])
                _set_socket(bsdf, ("IOR",), ch["ior"])
                _set_enum(mat, "surface_render_method", ("BLENDED", "DITHERED"))
                _set_enum(mat, "blend_method", ("BLEND",))
                lw = nt.nodes.get("Humanoit_ChiffonLayerWeight") or nt.nodes.new("ShaderNodeLayerWeight")
                lw.name = "Humanoit_ChiffonLayerWeight"
                mr = nt.nodes.get("Humanoit_ChiffonBeerLambert") or nt.nodes.new("ShaderNodeMapRange")
                mr.name = "Humanoit_ChiffonBeerLambert"
                mr.clamp = True
                mr.inputs["To Min"].default_value = float(ch["minSheer"])
                mr.inputs["To Max"].default_value = float(ch["maxEdgeOpacity"])
                nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
                if bsdf.inputs.get("Alpha") is not None and not bsdf.inputs["Alpha"].is_linked:
                    nt.links.new(mr.outputs["Result"], bsdf.inputs["Alpha"])
                tr = nt.nodes.get("Humanoit_ChiffonTranslucent") or nt.nodes.new("ShaderNodeBsdfTranslucent")
                tr.name = "Humanoit_ChiffonTranslucent"
                tr.inputs["Color"].default_value = hex_to_linear_rgba(ch["baseColor"])
                mx = nt.nodes.get("Humanoit_ChiffonMix") or nt.nodes.new("ShaderNodeMixShader")
                mx.name = "Humanoit_ChiffonMix"
                mx.inputs["Fac"].default_value = float(ch["translucentMix"])
                nt.links.new(bsdf.outputs["BSDF"], mx.inputs[1])
                nt.links.new(tr.outputs["BSDF"], mx.inputs[2])
                nt.links.new(mx.outputs["Shader"], out.inputs["Surface"])
                converted.append({"name": mat.name, "category": "chiffon", "preset": "chiffon"})
            elif cat == "patent":
                nt, bsdf, _ = _ensure_principled(mat)
                _fix_colorspaces(bsdf)
                pat = cfg["fabrics"]["patent"]
                _set_socket(bsdf, ("Roughness",), pat["roughness"])
                _set_socket(bsdf, ("Coat Weight", "Clearcoat"), pat["coatWeight"])
                _set_socket(bsdf, ("Coat Roughness", "Clearcoat Roughness"), pat["coatRoughness"])
                _set_socket(bsdf, ("IOR",), pat["ior"])
                _set_socket(bsdf, ("Coat IOR",), pat["ior"])
                converted.append({"name": mat.name, "category": "patent", "preset": "patent"})
            elif cat == "hair":
                nt, bsdf, out = _ensure_principled(mat)
                h = cfg["hair"]
                hn = nt.nodes.get("Humanoit_ChiangHairBSDF") or nt.nodes.new("ShaderNodeBsdfHairPrincipled")
                hn.name = "Humanoit_ChiangHairBSDF"
                _set_enum(hn, "model", (h["model"], "CHIANG"))
                param_choices = (h["parametrization"], "COLOR", "DIRECT_COLORING") if h.get("paleMode", True) else (h["parametrization"], "MELANIN", "MELANIN_CONCENTRATION")
                _set_enum(hn, "parametrization", param_choices)
                base_sock = bsdf.inputs.get("Base Color")
                if base_sock is not None and base_sock.is_linked and "Color" in hn.inputs:
                    nt.links.new(base_sock.links[0].from_socket, hn.inputs["Color"])
                else:
                    _set_socket(hn, ("Color",), hex_to_linear_rgba(h["color"]))
                _set_socket(hn, ("Roughness",), h["roughness"])
                _set_socket(hn, ("Radial Roughness",), h["radialRoughness"])
                _set_socket(hn, ("Coat",), h["coat"])
                _set_socket(hn, ("IOR",), h["ior"])
                nt.links.new(hn.outputs["BSDF"], out.inputs["Surface"])
                converted.append({"name": mat.name, "category": "hair", "preset": h["palette"]})

    phys = cfg["physics"]
    physics_bones: list[dict[str, Any]] = []
    if phys.get("enabled", True):
        for arm in armatures:
            for pb in arm.pose.bones:
                match = classify_soft_body_bone(pb.name)
                if match is None:
                    continue
                role, side, mirror = match
                pb["douyin_bounce_stiffness"] = float(phys["stiffness"])
                pb["douyin_bounce_damping"] = float(phys["damping"])
                pb["douyin_water_balloon_coupling"] = float(phys["waterBalloonCoupling"])
                pb["douyin_spring_phase"] = 0.0
                driver_added = False
                try:
                    fc = pb.driver_add('["douyin_spring_phase"]')
                    drv = fc.driver
                    drv.type = "SCRIPTED"
                    while len(drv.variables):
                        drv.variables.remove(drv.variables[-1])
                    if pb.parent:
                        vp = drv.variables.new()
                        vp.name = "pz"
                        vp.type = "TRANSFORMS"
                        vp.targets[0].id = arm
                        vp.targets[0].bone_target = pb.parent.name
                        vp.targets[0].transform_type = "LOC_Z"
                        vp.targets[0].transform_space = "WORLD_SPACE"
                    if mirror in arm.pose.bones:
                        vm = drv.variables.new()
                        vm.name = "mz"
                        vm.type = "TRANSFORMS"
                        vm.targets[0].id = arm
                        vm.targets[0].bone_target = mirror
                        vm.targets[0].transform_type = "LOC_Z"
                        vm.targets[0].transform_space = "WORLD_SPACE"
                    stiff, damp, coup = float(phys["stiffness"]), float(phys["damping"]), float(phys["waterBalloonCoupling"])
                    p_expr = f"pz * {round(0.35 * (1.0 - damp), 4)}" if pb.parent else "0.0"
                    m_expr = f" + mz * {round(0.25 * coup, 4)}" if mirror in arm.pose.bones else ""
                    drv.expression = f"({p_expr}{m_expr}) * sin(frame * {round((4.0 + 10.0 * stiff) * 0.04, 4)}) / {round(1.0 + 4.0 * damp, 3)}"
                    driver_added = True
                except Exception:
                    driver_added = False
                physics_bones.append({"armature": arm.name, "bone": pb.name, "role": role, "side": side, "driver_added": driver_added})

    if setup_studio:
        _set_enum(scene.render, "engine", ("CYCLES",))
        cm = cfg["lighting"]["colorManagement"]
        _set_enum(scene.view_settings, "view_transform", (cm["viewTransform"], "AgX", "Filmic"))
        _set_enum(scene.view_settings, "look", (cm["look"], "AgX - Medium Low Contrast", "None"))
        scene.view_settings.exposure = float(cm["exposure"])
        target = Vector((0.0, 0.0, 1.56))
        dist = 1.25
        cam_data = bpy.data.cameras.get("Humanoit_Douyin_Camera") or bpy.data.cameras.new("Humanoit_Douyin_Camera")
        cam_data.lens = float(cfg["camera"]["lensMm"])
        cam_data.sensor_width = float(cfg["camera"]["sensorWidthMm"])
        cam_obj = bpy.data.objects.get("Humanoit_Douyin_Camera") or bpy.data.objects.new("Humanoit_Douyin_Camera", cam_data)
        if cam_obj.name not in scene.collection.objects:
            scene.collection.objects.link(cam_obj)
        cam_obj.location = (target.x, target.y - dist, target.z + 0.02)
        cam_obj.rotation_euler = (target - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
        scene.camera = cam_obj
        lp = cfg["lighting"]["params"]
        elev = math.radians(float(lp["keyElevationDeg"]))
        for lname, shape, col, energy, size, loc in (
            ("Humanoit_Douyin_Key_Butterfly", "DISK", lp["keyColor"], lp["keyEnergy"], lp["keySize"], (target.x, target.y - 1.4 * math.cos(elev), target.z + 1.4 * math.sin(elev))),
            ("Humanoit_Douyin_Fill_Ring", "DISK", lp["fillColor"], lp["fillEnergy"], lp["fillSize"], (target.x, target.y - dist * 0.92, target.z - 0.06)),
            ("Humanoit_Douyin_Rim_Peach", "RECTANGLE", lp["rimColor"], lp["rimEnergy"], lp["rimSize"], (target.x + 0.78, target.y + 0.95, target.z + 0.35)),
        ):
            ldata = bpy.data.lights.get(lname) or bpy.data.lights.new(lname, type="AREA")
            _set_enum(ldata, "shape", (shape, "RECTANGLE"))
            ldata.color = tuple(col[:3])
            ldata.energy = float(energy)
            ldata.size = float(size)
            lobj = bpy.data.objects.get(lname) or bpy.data.objects.new(lname, ldata)
            if lobj.name not in scene.collection.objects:
                scene.collection.objects.link(lobj)
            lobj.location = loc
            lobj.rotation_euler = (target - lobj.location).to_track_quat("-Z", "Y").to_euler()

    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend))
    if render_path:
        scene.render.filepath = os.path.abspath(render_path)
        bpy.ops.render.render(write_still=True)

    report = {
        "status": "ok",
        "bridge_version": cfg["version"],
        "resolved_config": cfg,
        "converted_materials": converted,
        "physics_bones": physics_bones,
        "warnings": [],
        "failed_checks": [],
    }
    if report_path:
        with open(os.path.abspath(report_path), "w", encoding="utf-8") as fh:
            json.dump(report, fh, indent=2)
    return report


def run_self_test() -> dict[str, Any]:
    cfg = resolve_config()
    assert cfg["skin"]["subsurfaceRadius"] == [1.0, 0.25, 0.28]
    assert abs(cfg["skin"]["ior"] - 1.4) < 1e-6
    assert abs(cfg["eye"]["corneaIor"] - 1.336) < 1e-6
    assert 70.0 <= float(cfg["camera"]["lensMm"]) <= 85.0
    assert cfg["hair"]["model"] == "CHIANG"
    assert classify_soft_body_bone("breast_l") == ("breast", "l", "breast_r")
    assert classify_material("Cornea") == ("cornea", "cornea")
    assert classify_material("Face") == ("skin", "face")
    return {"status": "ok", "bridge_version": cfg["version"], "config": cfg, "failed_checks": []}


def main(argv: list[str] | None = None) -> int:
    args_list = list(sys.argv[1:] if argv is None else argv)
    if "--" in args_list:
        args_list = args_list[args_list.index("--") + 1 :]
    parser = argparse.ArgumentParser(prog="import_douyin_blender.py")
    parser.add_argument("--glb")
    parser.add_argument("--materials")
    parser.add_argument("--out")
    parser.add_argument("--render")
    parser.add_argument("--report")
    parser.add_argument("--no-studio", action="store_true")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args(args_list)
    if args.self_test:
        print(json.dumps(run_self_test(), indent=2))
        return 0
    if not args.glb:
        raise SystemExit("Pass --glb <path.glb> or --self-test.")
    rep = import_humanoit_douyin(
        args.glb,
        materials_path=args.materials,
        out_blend=args.out,
        render_path=args.render,
        report_path=args.report,
        setup_studio=not args.no_studio,
    )
    print(json.dumps({"status": rep["status"], "converted_materials": len(rep["converted_materials"])}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`
}
