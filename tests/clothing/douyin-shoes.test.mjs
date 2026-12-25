import test from 'node:test'
import assert from 'node:assert/strict'
import {douyinShoes,douyinShoeParts,readDouyinShoe} from '../../src/content/douyin-shoes.js'
import {solveHeelFootPose} from '../../src/posing/heel-stance.js'

test('Douyin shoes validate and generate their procedural regions',()=>{
  for(const id of Object.keys(douyinShoes)){
    const shoe=readDouyinShoe(id),parts=douyinShoeParts(id)
    assert.equal(parts.length,4+(shoe.bow?1:0)+(shoe.instepStrap?1:0))
    assert.equal(shoe.heelHeightMm,douyinShoes[id].height)
    if(shoe.bow)assert.ok(parts.some(part=>part.region==='bow'))
  }
})
test('105 mm heel stays bounded and returns a plantar-flex pose',()=>{
  const p=solveHeelFootPose(105)
  assert.ok(p.anklePitchRad>0&&p.anklePitchRad<1.1)
  assert.equal(p.toeDorsiflexRad,-.92*p.anklePitchRad)
  assert.ok(p.floorErrorMm<1)
})

