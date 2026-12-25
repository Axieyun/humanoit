import test from 'node:test'
import assert from 'node:assert/strict'
import {moods,douyinLightPresets} from '../../src/studio/rig-light.js'

test('six Douyin capture moods remain selectable independently of render style',()=>{
  for(const id of ['douyinButterfly','darkFlashCCD','overcastConcrete','koreanCafe','softboxIndoor','crimsonHorror']){
    assert.ok(moods[id]);assert.ok(moods[id].hemi&&moods[id].key&&moods[id].fill&&moods[id].edge)
  }
  assert.equal(douyinLightPresets.crimsonHorror.cameraLockedKey,true)
})

