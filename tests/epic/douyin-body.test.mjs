import test from 'node:test'
import assert from 'node:assert/strict'
import {breastSettings} from '../../src/epic/breasts.js'
import {builtInBodies} from '../../src/content/body-presets.js'

test('five Douyin body cards expose bounded cleavage and push-up controls',()=>{
  const ids=['douyinChunyu','douyinYujie','douyinHourglassS','douyinSweetPetite','douyinGolden169']
  for(const id of ids){
    const card=builtInBodies.find(v=>v.id===id)
    assert.ok(card)
    const shape=breastSettings(card.detail.breasts)
    assert.ok(shape.left.cleavage>=0&&shape.left.cleavage<=100)
    assert.ok(shape.left.pushUp>=0&&shape.left.pushUp<=100)
    assert.ok(card.detail.proportions.waist<=0)
  }
})

