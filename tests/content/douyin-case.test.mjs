import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDouyinCase,douyinCaseById,douyinCasePresets} from '../../src/content/douyin-cases.js'
import {readDouyinShoe} from '../../src/content/douyin-shoes.js'

test('Yujie soft-V showcase composes Epic face, butterfly heels and vine-lace tights',()=>{
  const recipe=douyinCasePresets[0]
  assert.equal(recipe.id,'yujie-soft-v-bow-vine')
  const state=applyDouyinCase(undefined,recipe.id)
  assert.equal(state.engine,'epic')
  assert.equal(state.preset,'douyinYujie')
  assert.equal(state.head.douyinProfile.preset,'soft-v')
  assert.equal(state.look.renderStyle,'douyin')
  assert.equal(state.look.douyinLightPreset,'douyinButterfly')
  assert.equal(state.look.caseId,recipe.id)
  assert.equal(state.look.groom.cut,'waves')
  assert.equal(state.look.groom.density,12000)
  assert.equal(state.look.douyinGroom.curtain8Bangs,76)
  const stocking=state.wardrobe.items.find(item=>item.type==='stocking')
  assert.ok(stocking)
  assert.equal(stocking.douyinMaterial,'vineLaceTights')
  assert.equal(stocking.regions.leg.material.shader,'vineLaceTights')
  const shoes=state.wardrobe.items.find(item=>item.type==='projectShoes')
  assert.ok(shoes)
  assert.equal(shoes.douyinShoe,'bowMaryJane')
  assert.equal(shoes.heelHeightMm,85)
  assert.equal(shoes.geometry.shoe.bow,true)
  assert.equal(shoes.geometry.shoe.strap,true)
  assert.equal(shoes.geometry.shoe.instepStrap,true)
  assert.equal(shoes.regions.whole.fit.length,132)
  assert.equal(readDouyinShoe('bowMaryJane').bow,true)
  assert.equal(readDouyinShoe('bowMaryJane').strap,true)
})

test('showcase lookup falls back safely and keeps recipe IDs stable',()=>{
  assert.equal(douyinCaseById('missing').id,douyinCasePresets[0].id)
  assert.equal(douyinCaseById('yujie-soft-v-bow-vine').shoe,'bowMaryJane')
})
