import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDouyinProfile,douyinProfilePresets,normalizeDouyinProfile,setDouyinProfileControl,validateDouyinProfile} from '../../src/head/douyin-profile.js'
import {douyinElineGuard} from '../../src/head/coupling.js'

test('Douyin profile presets stay bounded and expose the youthful geometry controls',()=>{
  assert.equal(douyinProfilePresets.length,3)
  for(const preset of douyinProfilePresets){
    const p=validateDouyinProfile(preset)
    assert.equal(p.preset,preset.id)
    for(const value of Object.values(p.controls))assert.ok(value>=0&&value<=100)
    const head=applyDouyinProfile({},p,{replace:true})
    assert.ok(head.anatomy.left.aegyoSalVolume>0)
    assert.ok(head.anatomy.left.eyeSphereScale>=2&&head.anatomy.left.eyeSphereScale<=8)
    assert.ok(head.values.philtrumLength<=0)
  }
})

test('Douyin profile setter clamps unsafe values and preserves a neutral profile',()=>{
  const head={douyinProfile:normalizeDouyinProfile('pure-youth')}
  assert.equal(setDouyinProfileControl(head,'vLine',999),100)
  assert.equal(head.douyinProfile.controls.vLine,100)
  assert.throws(()=>setDouyinProfileControl(head,'missing',20),/Unknown Douyin profile control/)
  const neutral={x:new Float32Array([.01,.02,.03]),y:new Float32Array([.01,.02,.03])}
  assert.deepEqual(douyinElineGuard(neutral.x,neutral.y,0),neutral.x)
})

test('E-line guard only tucks a protruding mouth point',()=>{
  const anchor=new Float32Array([0,1.6-.064,.132, .08,1.6-.064,.132, 0,1.6-.015,.132])
  const vertices=new Float32Array(anchor)
  vertices[2]=.15
  const out=douyinElineGuard(vertices,anchor,100)
  assert.ok(out[2]<vertices[2])
  assert.equal(out[5],vertices[5])
  assert.equal(out[8],vertices[8])
})
