import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDouyinHairProfile,douyinHairColors,douyinHairPresets,normalizeDouyinHair,validateDouyinHair} from '../../src/portrait/douyin-hair.js'

test('Douyin hair presets clamp vellus and crown controls and keep profile metadata',()=>{
  assert.equal(douyinHairPresets.length,3)
  for(const preset of douyinHairPresets){
    const profile=validateDouyinHair(preset.id)
    assert.equal(profile.preset,preset.id)
    assert.ok(profile.vellusOpacity>=0&&profile.vellusOpacity<=100)
    assert.ok(profile.crownLift>=0&&profile.crownLift<=100)
    const look=applyDouyinHairProfile({groom:{width:62,frizz:6}},preset.id)
    assert.equal(look.douyinHair.preset,preset.id)
    assert.ok(look.groom.width>=20&&look.groom.width<=140)
  }
})

test('Douyin hair normalization is safe for malformed values and colors are clean presets',()=>{
  const p=normalizeDouyinHair({preset:'curtain-wisp',crownLift:999,vellusDensity:-20,motion:'bad'})
  assert.equal(p.crownLift,100)
  assert.equal(p.vellusDensity,0)
  assert.equal(p.motion,42)
  assert.equal(douyinHairColors.length,4)
  assert.throws(()=>validateDouyinHair({preset:'unknown'}),/Unsupported Douyin hair preset/)
})
