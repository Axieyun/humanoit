import test from 'node:test'
import assert from 'node:assert/strict'
import {applyContactMorphs,normalizeContactMorphs} from '../../src/epic/contact-morphs.js'

const rest={stature:1.6,positions:Float32Array.from({length:90},(_,i)=>i%3===1?.6:(i%3===2?.08:(i%6?-.03:.03)))}
test('contact morphs are strict no-op at zero',()=>{
  const out=applyContactMorphs(rest,{enabled:false,navel:100},{pose:'sitting'})
  assert.deepEqual(Array.from(out.positions),Array.from(rest.positions))
})
test('contact morphs clamp and keep finite positions',()=>{
  const s=normalizeContactMorphs({enabled:true,navel:200,compression:140,stockingBands:[.6,2]})
  assert.equal(s.navel,100);assert.equal(s.compression,100);assert.deepEqual(s.stockingBands,[.6,1.15])
  const out=applyContactMorphs(rest,s,{pose:'sitting'})
  assert.ok(Array.from(out.positions).every(Number.isFinite))
})

