import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeMaterial,shaderOptions,stockingFoldSlot} from '../../src/clothing/shader-settings.js'

test('five stocking classes and three analytic fabrics carry no extra texture requirement',()=>{
  for(const id of ['oilShine','otkColored','otkWhite','garterStocking','vineLaceTights','sheer35D','chiffon','pinstripe','patent']){
    const m=normalizeMaterial({shader:id})
    assert.equal(m.shader,id)
    assert.equal(typeof m.opacity,'number')
  }
  assert.ok(shaderOptions.length>=20)
  assert.equal(stockingFoldSlot('stocking','leg','oilShine'),true)
})

