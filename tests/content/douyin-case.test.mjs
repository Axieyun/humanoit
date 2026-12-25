import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDouyinCase,douyinCaseById,douyinCasePresets} from '../../src/content/douyin-cases.js'
import {catalog} from '../../src/app/project-catalog.js'
import {readDouyinShoe} from '../../src/content/douyin-shoes.js'

test('Yujie soft-V showcase composes Epic face, vine-lace tights and a safe barefoot preview',()=>{
  const recipe=douyinCasePresets[0]
  assert.equal(recipe.id,'yujie-soft-v-bow-vine')
  const state=applyDouyinCase(undefined,recipe.id)
  assert.equal(state.engine,'epic')
  assert.equal(state.preset,'douyinYujie')
  assert.equal(state.head.douyinProfile.preset,'mature-yujie')
  assert.equal(state.look.renderStyle,'douyin')
  assert.equal(state.look.douyinLightPreset,'douyinButterfly')
  assert.equal(state.look.caseId,recipe.id)
  assert.equal(state.look.shoesVisible,false)
  assert.equal(state.caseShoeRecipe,'bowMaryJane')
  assert.equal(state.look.groom.cut,'waves')
  assert.equal(state.look.groom.density,12000)
  assert.equal(state.look.douyinGroom.curtain8Bangs,76)
  const stocking=state.wardrobe.items.find(item=>item.type==='stocking')
  assert.ok(stocking)
  assert.equal(stocking.douyinMaterial,'vineLaceTights')
  assert.equal(stocking.regions.leg.material.shader,'vineLaceTights')
  assert.equal(state.wardrobe.items.some(item=>item.type==='projectShoes'),false)
  assert.equal(readDouyinShoe('bowMaryJane').bow,true)
  assert.equal(readDouyinShoe('bowMaryJane').strap,true)
})

test('showcase lookup falls back safely and keeps recipe IDs stable',()=>{
  assert.equal(douyinCaseById('missing').id,douyinCasePresets[0].id)
  assert.equal(douyinCaseById('yujie-soft-v-bow-vine').shoe,'bowMaryJane')
})

test('Douyin launcher cards carry a self-describing case token',async()=>{
  const recipe=douyinCasePresets[0]
  const row=(await catalog('douyin')).find(item=>item.name===recipe.name)
  assert.equal(row.caseId,recipe.id)
  assert.equal(row.preset,'case:'+recipe.id)
  assert.match(row.path,/Douyin Beauty Case/)
})
