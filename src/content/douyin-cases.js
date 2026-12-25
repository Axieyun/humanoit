// Ready-to-open Douyin showcase cases. These are data-only recipes that
// compose the existing Epic body, face, portrait, clothing and export paths.
// They contain no private meshes, images or third-party assets.
import {project} from '../app/models.js'
import {faceSettings} from '../head/catalog.js'
import {applyDouyinProfile} from '../head/douyin-profile.js'
import {douyinIrisPresets} from '../portrait/douyin-iris.js'
import {applyDouyinHairProfile} from '../portrait/douyin-hair.js'
import {douyinMakeupPresets} from '../portrait/douyin-makeup.js'
import {applyDouyinGroom} from '../hair-studio/douyin-groom.js'
import {settings as hairSettings} from '../hair-studio/curves.js'
import {selectFillPipeline,setPipelineValues,fillPipelines} from '../studio/preview-pipelines.js'
import {createWardrobe,addGarment} from '../clothing/wardrobe.js'
import {normalizeMaterial} from '../clothing/shader-settings.js'
import {readDouyinShoe} from './douyin-shoes.js'
import {addGarmentPreset} from '../clothing/atelier.js'

const clone=structuredClone

export const douyinCasePresets=Object.freeze([Object.freeze({
  id:'yujie-soft-v-bow-vine',
  name:'轻熟御姐 · 柔和 V 脸 · 蝴蝶结高跟 · 藤蔓网纹袜',
  shortName:'御姐柔 V · 蝴蝶结高跟',
  description:'成熟气质、柔和小 V 脸、藤蔓网纹袜和蝴蝶结玛丽珍高跟的抖音人像案例。',
  bodyPreset:'douyinYujie',facePreset:'douyin',profile:'soft-v',
  iris:'milk-tea',makeup:'pure-desire',hair:'curtain-wisp',hairColor:'#4a3437',
  stocking:'vineLaceTights',shoe:'bowMaryJane',outfit:['slipDress'],
  light:'douyinButterfly',lensMm:85
})])

const findCase=id=>douyinCasePresets.find(item=>item.id===id)||douyinCasePresets[0]
const byId=(list,id)=>list.find(item=>item.id===id)||list[0]

function setVineLace(item){
  for(const [key,region] of Object.entries(item.regions)){
    region.material=normalizeMaterial({
      ...region.material,shader:'vineLaceTights',color:'#17151d',opacity:key==='band'?.88:.78,
      vineScale:18,vineContrast:.82,vineTwist:.42
    },'vineLaceTights')
  }
  item.name='藤蔓网纹连裤袜'
  item.preset='vineLaceTights'
  item.douyinMaterial='vineLaceTights'
  return item
}

function addCaseShoes(wardrobe,recipe){
  const shoe=readDouyinShoe(recipe.shoe)
  const item=addGarment(wardrobe,'projectShoes',{
    name:'蝴蝶结高跟鞋',geometry:{version:1,closed:true,shoe},
    regions:{bow:{material:{color:shoe.bowColor??'#f0a6bd',roughness:.22,metalness:0,opacity:1}}}
  })
  item.preset=recipe.shoe
  item.douyinShoe=recipe.shoe
  item.heelHeightMm=shoe.heelHeightMm
  // Portrait heels need a little toe-box allowance. The Epic foot proxy is
  // measured from the ankle and can be a few millimetres longer than the
  // neutral last, which would otherwise leave the toes breaking through.
  item.regions.whole.fit.length=132
  item.regions.whole.fit.ease=0
  item.bow={enabled:true,color:shoe.bowColor??'#f0a6bd',scale:1.12}
  return item
}

function applyPipeline(look,settings){
  selectFillPipeline(look,'douyin')
  setPipelineValues(look,fillPipelines.find(item=>item.id==='douyin'),settings)
}

// Apply a complete case to an existing project. Passing no state creates a
// portable Epic project, which is convenient for tests and scripted examples.
export function applyDouyinCase(state,id=douyinCasePresets[0].id){
  const recipe=findCase(id)
  const next=clone(state??project(recipe.bodyPreset,'epic'))
  next.engine='epic';next.preset=recipe.bodyPreset;next.name=recipe.name
  next.head=applyDouyinProfile(faceSettings(recipe.facePreset,next.head),recipe.profile,{replace:true})
  const iris=byId(douyinIrisPresets,recipe.iris),makeup=byId(douyinMakeupPresets,recipe.makeup)
  next.look={...next.look,clothing:true,shade:'studio',renderStyle:'douyin',light:recipe.light,
    douyinLightPreset:recipe.light,douyinPortraitLens:recipe.lensMm,hair:'studio',showHair:true,
    hairColor:recipe.hairColor,realisticShading:{...next.look.realisticShading,douyinBeauty:makeup.settings.beauty},
    pipelineSettings:{...next.look.pipelineSettings},eyeDouyin:100}
  Object.assign(next.look,clone(iris.look))
  next.look=applyDouyinHairProfile(next.look,recipe.hair)
  next.look.groom={...hairSettings('waves'),...next.look.groom,title:recipe.name}
  next.look=applyDouyinGroom(next.look,{crownLift:78,curtain8Bangs:76,babyHairCount:860,babyHairRadiusMm:.045})
  applyPipeline(next.look,{...makeup.settings,beauty:makeup.settings.beauty,coldPink:78,eyeLookAtCamera:true})
  next.wardrobe=createWardrobe()
  for(const id of recipe.outfit)addGarmentPreset(next,id)
  setVineLace(addGarment(next.wardrobe,'stocking',{name:'藤蔓网纹连裤袜',fitVersion:2}))
  addCaseShoes(next.wardrobe,recipe)
  next.look.stockings=0;next.look.stockTop=100;next.look.caseId=recipe.id;next.caseId=recipe.id
  return next
}

export function douyinCaseById(id){return findCase(id)}
