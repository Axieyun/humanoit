import test from 'node:test'
import assert from 'node:assert/strict'
import {douyinMaterialManifest} from '../../src/studio/material-export.js'
import {douyinPortraitCamera,douyinPortraitLenses,readOptics} from '../../src/studio/optics.js'
import {douyinPortraitLights} from '../../src/studio/rig-light.js'

test('Douyin export manifest declares baked parity and engine mappings',()=>{
  assert.equal(douyinMaterialManifest({renderStyle:'realistic'}),null)
  const manifest=douyinMaterialManifest({renderStyle:'douyin',realisticShading:{douyinBeauty:.88}})
  assert.equal(manifest.profile,'douyin-cg')
  assert.ok(manifest.bakedChannels.Roughness.includes('dual-lobe-regional-roughness'))
  assert.equal(manifest.materialMapping.blender.ior,1.4)
  assert.equal(manifest.materialMapping.unity.roughness,'Smoothness = 1 - Roughness')
})

test('Douyin portrait lenses and butterfly light preset are bounded',()=>{
  assert.deepEqual(douyinPortraitLenses,[70,75,85])
  const camera=douyinPortraitCamera(undefined,85)
  assert.equal(camera.douyinPortrait,true)
  assert.ok(readOptics(camera,1).focal>80)
  assert.ok(douyinPortraitLights.key[1]>douyinPortraitLights.fill[1])
})
