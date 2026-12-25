// Ready-to-open Douyin showcase cases. These are data-only recipes that
// compose the existing Epic body, face, portrait, clothing and export paths.
// They contain no private meshes, images or third-party assets.
import {project} from '../app/models.js'
import {bodyPreset} from '../app/studio-presets.js'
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
  name:'轻熟御姐 · 柔和 V 脸 · 藤蔓网纹袜 · 赤足预览',
  shortName:'御姐柔 V · 赤足预览',
  description:'成熟气质、柔和小 V 脸和藤蔓网纹袜的抖音人像案例，默认赤足预览以便先验收腿型。',
  bodyPreset:'douyinYujie',facePreset:'douyin',profile:'mature-yujie',
  iris:'milk-tea',makeup:'clean-glow',hair:'curtain-wisp',hairColor:'#211c25',
  stocking:'vineLaceTights',shoe:'bowMaryJane',shoesVisible:false,outfit:['slipDress'],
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
  item.regions.whole.fit.length=125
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
  const body=bodyPreset(recipe.bodyPreset)
  next.engine='epic';next.preset=recipe.bodyPreset;next.name=recipe.name
  next.detail=clone(body?.detail??next.detail)
  next.sourceRaw=body?.sourceRaw??next.sourceRaw
  // A case can be applied to a parked or previously fitted document.  Clear
  // authored pose data first, otherwise an old A/T-pose survives the recipe
  // and makes the feminine body card read like a neutral mannequin.
  next.pose='study';next.fittedArms=false
  next.angles={};next.translations={};next.poseOffsets=null
  delete next.poseGround;delete next.keepRootHeight;delete next.footContact
  next.detail.forearmProfile=true
  next.head=applyDouyinProfile(faceSettings(recipe.facePreset,next.head),recipe.profile,{replace:true})
  const iris=byId(douyinIrisPresets,recipe.iris),makeup=byId(douyinMakeupPresets,recipe.makeup)
  next.look={...next.look,clothing:true,shade:'studio',renderStyle:'douyin',light:recipe.light,
    douyinLightPreset:recipe.light,douyinPortraitLens:recipe.lensMm,hair:'studio',showHair:true,
    hairColor:recipe.hairColor,skin:'#d7a890',realisticShading:{...next.look.realisticShading,douyinBeauty:makeup.settings.beauty},
    pipelineSettings:{...next.look.pipelineSettings},eyeDouyin:100}
  Object.assign(next.look,clone(iris.look))
  // Keep the contact-lens optical layer present without enlarging the eyes
  // into an anime or Western editorial proportion.
  next.look.eyeDouyin=62
  next.look=applyDouyinHairProfile(next.look,recipe.hair)
  next.look.groom={...hairSettings('waves'),...next.look.groom,title:recipe.name}
  next.look=applyDouyinGroom(next.look,{crownLift:78,curtain8Bangs:76,babyHairCount:860,babyHairRadiusMm:.045})
  applyPipeline(next.look,{...makeup.settings,beauty:makeup.settings.beauty,coldPink:0,glitter:34,midfaceBlush:42,faceContour:28,eyeLookAtCamera:true})
  next.wardrobe=createWardrobe()
  for(const id of recipe.outfit)addGarmentPreset(next,id)
  setVineLace(addGarment(next.wardrobe,'stocking',{name:'藤蔓网纹连裤袜',fitVersion:2}))
  if(recipe.shoesVisible!==false)addCaseShoes(next.wardrobe,recipe)
  next.look.stockings=0;next.look.stockTop=100;next.look.shoesVisible=recipe.shoesVisible!==false
  next.look.caseId=recipe.id;next.caseId=recipe.id;next.caseShoeRecipe=recipe.shoe
  return next
}

export function douyinCaseById(id){return findCase(id)}
