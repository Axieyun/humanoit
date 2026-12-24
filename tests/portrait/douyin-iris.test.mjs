import test from 'node:test'
import assert from 'node:assert/strict'
import {irisEditor,diameter,irisCentre} from '../../src/portrait/iris.js'
import {douyinIrisPresets,douyinEyeIds} from '../../src/portrait/douyin-iris.js'
import {materialPreset,readMaterialPreset,applyMaterialPreset} from '../../src/portrait/eye-settings.js'

test('Douyin iris is bit-for-bit inert when eyeDouyin is 0 and paints pearl sclera + luminous lower crescent when 100',()=>{
  const ed=irisEditor(1)
  const baseLook={eyeColor:'#845229',eyeIris:70,eyePupil:42,eyeRing:55,eyeVeins:0,eyeDouyin:0}
  ed.update(baseLook)
  const offSnap=Uint8Array.from(ed.map.image.data)

  ed.update({...baseLook,eyeDouyin:0,eyeCrescent:95,eyeGlowColor:'#f8d0d4'})
  assert.deepEqual(ed.map.image.data,offSnap,'eyeDouyin=0 must be bit-for-bit identical')

  const rose=douyinIrisPresets[0].look
  const radius=ed.update(rose)
  assert.ok(radius>6&&radius<8,'iris radius should stay within anatomical bounds')
  const {data,width}=ed.map.image
  const pixels=width/diameter
  const [cx,cy]=irisCentre(1)
  const px=(u,v)=>{
    const x=Math.round((u+cx+diameter/2)*pixels-.5)
    const y=Math.round((v+cy+diameter/2)*pixels-.5)
    const k=(y*width+x)*4
    return [data[k],data[k+1],data[k+2]]
  }
  const lum=rgb=>rgb[0]*.299+rgb[1]*.587+rgb[2]*.114

  // Clean pearl sclera well outside iris.
  const sclera=px(8.5,0)
  assert.ok(lum(sclera)>225,`expected bright pearl sclera >225, got ${sclera}`)
  // Deep velvet pupil at center.
  const pupil=px(0,0)
  assert.ok(lum(pupil)<20,`expected deep obsidian pupil <20, got ${pupil}`)
  // Lower crescent (v < 0) must be substantially brighter than upper velvet depth (v > 0).
  const lower=px(0,-radius*.60)
  const upper=px(0,+radius*.60)
  assert.ok(lum(lower)>lum(upper)+35,`expected luminous lower crescent (${lum(lower).toFixed(1)}) > upper depth (${lum(upper).toFixed(1)})`)
})

test('Douyin iris presets roundtrip cleanly and remain backwards-compatible with legacy eye preset files',()=>{
  assert.equal(douyinIrisPresets.length,8)
  for(const preset of douyinIrisPresets){
    const file=materialPreset(preset.look,preset.name)
    const parsed=readMaterialPreset(JSON.stringify(file))
    assert.equal(parsed.left.eyeDouyin,100)
    assert.equal(parsed.left.eyeGlowColor,preset.look.eyeGlowColor)
    const target={}
    applyMaterialPreset(target,parsed)
    assert.equal(target.eyeDouyin,100)
    assert.equal(target.eyeRimColor,preset.look.eyeRimColor)
  }
  // Legacy preset JSON omitting all new douyin keys must still parse cleanly with defaults.
  const legacy=materialPreset({eyeColor:'#648db4',eyeInnerMix:50},'Legacy Blue')
  for(const id of douyinEyeIds){
    delete legacy.left[id]
    delete legacy.right[id]
  }
  const parsedLegacy=readMaterialPreset(legacy)
  assert.equal(parsedLegacy.left.eyeDouyin,0)
  assert.equal(parsedLegacy.right.eyeDouyin,0)
})
