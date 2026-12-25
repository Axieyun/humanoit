import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

import {douyinMaterialManifest} from '../../src/studio/material-export.js'
import {
  BLENDER_BRIDGE_VERSION,
  buildBlenderBridgeConfig,
  generateBlenderImportScript
} from '../../src/studio/blender-bridge.js'

const repoRoot=resolve(fileURLToPath(new URL('../..',import.meta.url)))
const importerPy=join(repoRoot,'tools','blender','import_humanoit_douyin.py')

function findPython(){
  for(const bin of ['python','python3','py']){
    try{
      execFileSync(bin,['--version'],{stdio:'pipe'})
      return bin
    }catch{}
  }
  throw Error('Python interpreter not found on PATH.')
}

const PYTHON=findPython()

test('buildBlenderBridgeConfig returns null for neutral Realistic look unless forced',()=>{
  assert.equal(BLENDER_BRIDGE_VERSION,1)
  assert.equal(buildBlenderBridgeConfig({renderStyle:'realistic'}),null)
  assert.equal(buildBlenderBridgeConfig({}),null)
  assert.equal(generateBlenderImportScript({renderStyle:'realistic'}),null)

  const forced=buildBlenderBridgeConfig({renderStyle:'realistic'},{force:true})
  assert.ok(forced)
  assert.equal(forced.manifest.profile,'douyin-cg')
})

test('buildBlenderBridgeConfig emits exact calibrated Douyin Blender parameters and manifest parity',()=>{
  const look={
    renderStyle:'douyin',
    realisticShading:{douyinBeauty:.88},
    eyeCatchlight:94,
    eyeCrescent:76,
    eyeGlowColor:'#d6a7a2',
    exposure:.15
  }
  const manifest=douyinMaterialManifest(look)
  const cfg=buildBlenderBridgeConfig(look,{
    stockingType:'oilShine',
    hairPalette:'rose-champagne',
    lensMm:85,
    bakeCatchlights:true,
    breastPhysics:{stiffness:.62,damping:.31,waterBalloonCoupling:.45}
  })

  // Deterministic JSON round-trip
  assert.deepEqual(JSON.parse(JSON.stringify(cfg)),cfg)
  assert.deepEqual(cfg.manifest,manifest)
  assert.equal(cfg.beauty,.88)

  // Skin restoration (冷白皮带点粉嫩)
  assert.equal(cfg.skin.subsurfaceMethod,'RANDOM_WALK')
  assert.deepEqual(cfg.skin.subsurfaceRadius,[1.0,0.25,0.28])
  assert.equal(cfg.skin.subsurfaceWeight,Math.round(.42*.88*1e4)/1e4)
  assert.equal(cfg.skin.subsurfaceScale,0.008)
  assert.equal(cfg.skin.ior,1.4)
  assert.equal(cfg.skin.specularIorLevel,0.42)
  assert.equal(cfg.skin.normalStrength,Math.round((1.0-.4*.88)*1e4)/1e4)
  assert.equal(cfg.skin.coatWeight,0.0)
  assert.equal(cfg.skin.colorSpaces.BaseColor,'sRGB')
  assert.equal(cfg.skin.colorSpaces.Roughness,'Non-Color')
  assert.equal(cfg.skin.colorSpaces.Normal,'Non-Color')

  // Eye / Cornea / Lacrimal restoration
  assert.equal(cfg.eye.corneaIor,1.336)
  assert.equal(cfg.eye.transmissionWeight,1.0)
  assert.equal(cfg.eye.corneaRoughness,0.02)
  assert.equal(cfg.eye.corneaShadowVisible,false)
  assert.equal(cfg.eye.bakeCatchlights,true)

  // Stockings & Douyin fabrics
  assert.equal(cfg.stocking.type,'oilShine')
  assert.equal(cfg.stocking.preset.roughness,0.18)
  assert.equal(cfg.fabrics.patent.ior,1.61)
  assert.equal(cfg.fabrics.patent.roughness,0.07)
  assert.equal(cfg.fabrics.patent.coatWeight,1)
  assert.equal(cfg.fabrics.patent.coatRoughness,0.04)
  assert.equal(cfg.fabrics.chiffon.ior,1.42)

  // Pale-hair Chiang restoration
  assert.equal(cfg.hair.model,'CHIANG')
  assert.equal(cfg.hair.parametrization,'DIRECT_COLORING')
  assert.equal(cfg.hair.roughness,0.24)
  assert.equal(cfg.hair.radialRoughness,0.36)

  // Elastic soft-body bones
  assert.equal(cfg.physics.enabled,true)
  assert.deepEqual(cfg.physics.bones,['breast_l','breast_r'])
  assert.deepEqual(cfg.physics.optionalBones,['glute_l','glute_r'])
  assert.equal(cfg.physics.stiffness,0.62)
  assert.equal(cfg.physics.damping,0.31)
  assert.equal(cfg.physics.waterBalloonCoupling,0.45)

  // Portrait camera lens bounds (70..85mm)
  assert.equal(cfg.camera.lensMm,85)
  assert.equal(cfg.camera.sensorWidthMm,36)
  assert.equal(buildBlenderBridgeConfig(look,{lensMm:35}).camera.lensMm,70)
  assert.equal(buildBlenderBridgeConfig(look,{lensMm:135}).camera.lensMm,85)
  assert.equal(buildBlenderBridgeConfig(look).camera.lensMm,75)
})

test('generateBlenderImportScript embeds HUMANOIT_DOUYIN_CONFIG matching douyinMaterialManifest and compiles cleanly in Python',()=>{
  const look={renderStyle:'douyin',realisticShading:{douyinBeauty:.82}}
  const opts={stockingType:'garterStocking',hairPalette:'silver',lensMm:75,bakeCatchlights:false}
  const expectedCfg=buildBlenderBridgeConfig(look,opts)
  const script=generateBlenderImportScript(look,opts)

  assert.equal(typeof script,'string')
  assert.ok(script.includes('HUMANOIT_DOUYIN_CONFIG = {'))
  assert.ok(script.includes('ShaderNodeBsdfHairPrincipled'))
  assert.ok(script.includes('ShaderNodeLightPath'))
  assert.ok(script.includes('Humanoit_Douyin_Key_Butterfly'))
  assert.ok(script.includes('Humanoit_Douyin_Fill_Ring'))

  const tempDir=mkdtempSync(join(tmpdir(),'humanoit-blender-bridge-'))
  try{
    const generatedPy=join(tempDir,'import_douyin_blender.py')
    writeFileSync(generatedPy,script,'utf8')

    // 1. py_compile both tools/blender/import_humanoit_douyin.py and generated script into tempDir (no repo __pycache__)
    const pyCompileSnippet='import py_compile, sys; [py_compile.compile(p, cfile=f"{sys.argv[1]}/{i}.pyc", doraise=True) for i, p in enumerate(sys.argv[2:])]'
    execFileSync(PYTHON,['-B','-c',pyCompileSnippet,tempDir,importerPy,generatedPy],{stdio:'pipe'})

    // 2. Execute standalone --self-test on tools/blender/import_humanoit_douyin.py
    const mainSelfTestRaw=execFileSync(PYTHON,['-B',importerPy,'--self-test'],{encoding:'utf8'})
    const mainSelfTest=JSON.parse(mainSelfTestRaw)
    assert.equal(mainSelfTest.status,'ok')
    assert.deepEqual(mainSelfTest.failed_checks,[])

    // 3. Execute --self-test on the generated script and assert exact config & manifest parity
    const genSelfTestRaw=execFileSync(PYTHON,['-B',generatedPy,'--self-test'],{encoding:'utf8'})
    const genSelfTest=JSON.parse(genSelfTestRaw)
    assert.equal(genSelfTest.status,'ok')
    assert.deepEqual(genSelfTest.failed_checks,[])
    assert.deepEqual(genSelfTest.config.manifest,douyinMaterialManifest(look))
    assert.deepEqual(genSelfTest.config,expectedCfg)
  }finally{
    rmSync(tempDir,{recursive:true,force:true})
  }
})
