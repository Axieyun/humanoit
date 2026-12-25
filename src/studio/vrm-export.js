// VRM 1.0 (VRMC_vrm + VRMC_springBone + VRMC_materials_mtoon) glTF 2.0 extension
// payload builder for Humanoit's Epic MetaHuman rig, ARKit/Douyin expressions,
// conservative eye-gaze limits, elastic soft-body springs, and Guoman shading.

import {DEFAULT_GUOMAN_STYLE,hexToLinearRgb,normalizeGuomanStyle} from './guoman-shader.js'

const clamp=(v,lo,hi)=>{
  const n=Number(v)
  return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):lo
}
const clampOr=(v,lo,hi,fallback)=>{
  const n=Number(v)
  return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback
}
const round4=v=>Math.round(v*1e4)/1e4

// All 55 official VRM 1.0 humanoid bones mapped from Humanoit's Epic MetaHuman skeleton.
export const EPIC_TO_VRM1_HUMANOID=Object.freeze({
  pelvis:'hips',
  spine_01:'spine',
  spine_03:'chest',
  spine_05:'upperChest',
  neck_01:'neck',
  head:'head',
  FACIAL_L_Eye:'leftEye',
  FACIAL_R_Eye:'rightEye',
  FACIAL_C_Jaw:'jaw',
  clavicle_l:'leftShoulder',
  upperarm_l:'leftUpperArm',
  lowerarm_l:'leftLowerArm',
  hand_l:'leftHand',
  clavicle_r:'rightShoulder',
  upperarm_r:'rightUpperArm',
  lowerarm_r:'rightLowerArm',
  hand_r:'rightHand',
  thigh_l:'leftUpperLeg',
  calf_l:'leftLowerLeg',
  foot_l:'leftFoot',
  ball_l:'leftToes',
  thigh_r:'rightUpperLeg',
  calf_r:'rightLowerLeg',
  foot_r:'rightFoot',
  ball_r:'rightToes',
  thumb_01_l:'leftThumbMetacarpal',
  thumb_02_l:'leftThumbProximal',
  thumb_03_l:'leftThumbDistal',
  index_01_l:'leftIndexProximal',
  index_02_l:'leftIndexIntermediate',
  index_03_l:'leftIndexDistal',
  middle_01_l:'leftMiddleProximal',
  middle_02_l:'leftMiddleIntermediate',
  middle_03_l:'leftMiddleDistal',
  ring_01_l:'leftRingProximal',
  ring_02_l:'leftRingIntermediate',
  ring_03_l:'leftRingDistal',
  pinky_01_l:'leftLittleProximal',
  pinky_02_l:'leftLittleIntermediate',
  pinky_03_l:'leftLittleDistal',
  thumb_01_r:'rightThumbMetacarpal',
  thumb_02_r:'rightThumbProximal',
  thumb_03_r:'rightThumbDistal',
  index_01_r:'rightIndexProximal',
  index_02_r:'rightIndexIntermediate',
  index_03_r:'rightIndexDistal',
  middle_01_r:'rightMiddleProximal',
  middle_02_r:'rightMiddleIntermediate',
  middle_03_r:'rightMiddleDistal',
  ring_01_r:'rightRingProximal',
  ring_02_r:'rightRingIntermediate',
  ring_03_r:'rightRingDistal',
  pinky_01_r:'rightLittleProximal',
  pinky_02_r:'rightLittleIntermediate',
  pinky_03_r:'rightLittleDistal'
})

// Fallback joint aliases for reduced/alternate Humanoit skeletons (eyes, jaw, spine).
const BONE_FALLBACK_ALIASES=Object.freeze({
  chest:['spine_02','spine_04','Chest'],
  upperChest:['spine_04','UpperChest'],
  neck:['neck_02','Neck'],
  leftEye:['eye_l','LeftEye','leftEye','Eye_L'],
  rightEye:['eye_r','RightEye','rightEye','Eye_R'],
  jaw:['jaw','Jaw']
})

// All 17 mandatory VRM 1.0 humanoid bones required for full VR/VTuber rig validation.
export const VRM1_REQUIRED_BONES=Object.freeze([
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot'
])

// Standard 18 VRM 1.0 expression presets mapped from UE 5.9 MetaHuman ARKit & Humanoit morphs.
// Each binding entry lists candidate morph names (ARKit first, Humanoit raw aliases second).
const exprSpec=(bindings,overrides={})=>Object.freeze({
  isBinary:false,
  overrideBlink:overrides.overrideBlink??'none',
  overrideLookAt:overrides.overrideLookAt??'none',
  overrideMouth:overrides.overrideMouth??'none',
  bindings:Object.freeze(bindings.map(([names,weight])=>Object.freeze({
    names:Object.freeze(Array.isArray(names)?names:[names]),
    weight
  })))
})

export const VRM1_EXPRESSION_MAP=Object.freeze({
  happy:exprSpec([
    [['mouthSmileLeft','mouthCornerPullL','smile'],.72],
    [['mouthSmileRight','mouthCornerPullR'],.72],
    [['cheekSquintLeft','eyeCheekRaiseL'],.28],
    [['cheekSquintRight','eyeCheekRaiseR'],.28]
  ]),
  angry:exprSpec([
    [['browDownLeft','browDownL'],.85],
    [['browDownRight','browDownR'],.85],
    [['noseSneerLeft','noseWrinkleL'],.35],
    [['noseSneerRight','noseWrinkleR'],.35],
    [['mouthFrownLeft','mouthCornerDepressL'],.32],
    [['mouthFrownRight','mouthCornerDepressR'],.32]
  ]),
  sad:exprSpec([
    [['browInnerUp','browRaiseInL'],.72],
    [['mouthFrownLeft','mouthCornerDepressL','frown'],.62],
    [['mouthFrownRight','mouthCornerDepressR'],.62]
  ]),
  relaxed:exprSpec([
    [['eyeBlinkLeft','eyeBlinkL'],.62],
    [['eyeBlinkRight','eyeBlinkR'],.62],
    [['mouthSmileLeft','mouthCornerPullL'],.36],
    [['mouthSmileRight','mouthCornerPullR'],.36]
  ],{overrideBlink:'block'}),
  surprised:exprSpec([
    [['browInnerUp','browRaiseInL'],.75],
    [['browOuterUpLeft','browRaiseOuterL'],.65],
    [['browOuterUpRight','browRaiseOuterR'],.65],
    [['eyeWideLeft','eyeWidenL'],.65],
    [['eyeWideRight','eyeWidenR'],.65],
    [['jawOpen'],.42],
    [['mouthFunnel','mouthFunnelU'],.32]
  ],{overrideBlink:'block',overrideMouth:'block'}),
  aa:exprSpec([
    [['jawOpen'],.78],
    [['mouthLowerDownLeft','mouthLowerLipDepressL'],.22],
    [['mouthLowerDownRight','mouthLowerLipDepressR'],.22]
  ]),
  ih:exprSpec([
    [['jawOpen'],.22],
    [['mouthStretchLeft','mouthStretchL'],.55],
    [['mouthStretchRight','mouthStretchR'],.55],
    [['mouthSmileLeft','mouthCornerPullL'],.26],
    [['mouthSmileRight','mouthCornerPullR'],.26]
  ]),
  ou:exprSpec([
    [['jawOpen'],.28],
    [['mouthPucker','mouthLipsPurseU'],.68],
    [['mouthFunnel','mouthFunnelU'],.42]
  ]),
  ee:exprSpec([
    [['jawOpen'],.34],
    [['mouthSmileLeft','mouthCornerPullL'],.45],
    [['mouthSmileRight','mouthCornerPullR'],.45],
    [['mouthStretchLeft','mouthStretchL'],.35],
    [['mouthStretchRight','mouthStretchR'],.35]
  ]),
  oh:exprSpec([
    [['jawOpen'],.52],
    [['mouthFunnel','mouthFunnelU'],.62],
    [['mouthPucker','mouthLipsPurseU'],.24]
  ]),
  blink:exprSpec([
    [['eyeBlinkLeft','eyeBlinkL','blink'],1],
    [['eyeBlinkRight','eyeBlinkR'],1]
  ]),
  blinkLeft:exprSpec([[['eyeBlinkLeft','eyeBlinkL','blinkL'],1]]),
  blinkRight:exprSpec([[['eyeBlinkRight','eyeBlinkR','blinkR'],1]]),
  lookUp:exprSpec([
    [['eyeLookUpLeft','eyeLookUpL'],1],
    [['eyeLookUpRight','eyeLookUpR'],1]
  ]),
  lookDown:exprSpec([
    [['eyeLookDownLeft','eyeLookDownL'],1],
    [['eyeLookDownRight','eyeLookDownR'],1]
  ]),
  lookLeft:exprSpec([
    [['eyeLookOutLeft','eyeLookLeftL'],1],
    [['eyeLookInRight','eyeLookLeftR'],1]
  ]),
  lookRight:exprSpec([
    [['eyeLookInLeft','eyeLookRightL'],1],
    [['eyeLookOutRight','eyeLookRightR'],1]
  ]),
  neutral:exprSpec([])
})

function toEntryMap(source){
  const map=new Map()
  if(!source)return map
  const iter=source instanceof Map?source.entries():Object.entries(source)
  for(const [k,v] of iter){
    if(typeof k==='string'&&v!==undefined&&v!==null)map.set(k,v)
  }
  return map
}

function nodeIndex(map,name){
  const v=map.get(name)
  return Number.isInteger(v)&&v>=0?v:null
}

function firstNodeIndex(map,names){
  for(const name of names){
    const idx=nodeIndex(map,name)
    if(idx!==null)return idx
  }
  return null
}

// Secondary spring categories auto-discovered from glTF node names.
const SECONDARY_CATEGORIES=[
  {key:'hair',pattern:/^(hair|pigtail|ponytail|bangs|ahoge)[_.\-\d]/i,stiffness:.75,dragForce:.4,gravityPower:.22,hitRadius:.022,groups:['Head','Chest']},
  {key:'earring',pattern:/^earring([_.\-\d]|$)/i,stiffness:.45,dragForce:.28,gravityPower:.45,hitRadius:.012,groups:['Head']},
  {key:'ribbon',pattern:/^(ribbon|bow|necktie)([_.\-\d]|$)/i,stiffness:.55,dragForce:.36,gravityPower:.32,hitRadius:.018,groups:['Head','Chest','Hips']},
  {key:'skirt',pattern:/^(skirt|hem|cloak|sleeve)([_.\-\d]|$)/i,stiffness:.65,dragForce:.45,gravityPower:.38,hitRadius:.032,groups:['Hips']}
]

function chainKeyAndOrder(name){
  const m=name.match(/^(.*?)[_.\-]?(\d+|root|base|mid|tip|end)$/i)
  if(!m||!m[1])return {chain:name,order:0}
  const suffix=m[2].toLowerCase()
  const rankMap={root:0,base:0,mid:50,tip:90,end:99}
  const order=suffix in rankMap?rankMap[suffix]:Number(suffix)
  return {chain:m[1],order:Number.isFinite(order)?order:0}
}

export function buildVrm1SpringBones(nodeIndexByName,options={}){
  const nodes=toEntryMap(nodeIndexByName)
  const colliders=[]
  const colliderGroups=[]
  const groupIdByName=new Map()

  const addBodyCollider=(groupName,candidates,offset,radius)=>{
    const idx=firstNodeIndex(nodes,candidates)
    if(idx===null)return null
    const colliderId=colliders.length
    colliders.push({
      node:idx,
      shape:{sphere:{offset:[...offset],radius}}
    })
    const groupId=colliderGroups.length
    colliderGroups.push({name:groupName,colliders:[colliderId]})
    groupIdByName.set(groupName,groupId)
    return groupId
  }

  addBodyCollider('Head',['head','Head'],[0,.04,.01],.095)
  addBodyCollider('Chest',['spine_04','spine_03','spine_05','chest','Chest'],[0,.02,.01],.115)
  addBodyCollider('Hips',['pelvis','hips','Hips'],[0,0,.01],.125)

  const chestCenter=firstNodeIndex(nodes,['spine_04','spine_03','spine_05','chest','Chest'])
  const headCenter=firstNodeIndex(nodes,['head','Head'])
  const springs=[]

  // Elastic water-balloon chest springs driven by options.breastPhysics.
  const bp=options.breastPhysics
  const breastEnabled=bp!==false&&bp?.enabled!==false
  if(breastEnabled){
    const bpObj=bp&&typeof bp==='object'?bp:{}
    const rawStiff=clampOr(bpObj.stiffness,.05,1,.58)
    const rawDamp=clampOr(bpObj.damping,.05,1,.34)
    const coupling=clampOr(bpObj.waterBalloonCoupling,0,1,.42)
    const stiffness=round4(clampOr(bpObj.vrmStiffness,.1,4,.45+1.45*rawStiff))
    const dragForce=round4(clampOr(bpObj.dragForce,.05,.95,.18+.72*rawDamp))
    const gravityPower=round4(clampOr(bpObj.gravityPower,0,1,.08+.24*coupling))
    const hitRadius=round4(clampOr(bpObj.hitRadius,.01,.15,.055))
    const chestGroups=groupIdByName.has('Chest')?[groupIdByName.get('Chest')]:[]

    for(const [sideLabel,baseName] of [['Breast_L','breast_l'],['Breast_R','breast_r']]){
      const chainEntries=[]
      for(const [name,idx] of nodes.entries()){
        if(!Number.isInteger(idx)||idx<0)continue
        if(name===baseName||name.startsWith(baseName+'_')){
          chainEntries.push({name,idx,order:name===baseName?-1:chainKeyAndOrder(name).order})
        }
      }
      if(!chainEntries.length)continue
      chainEntries.sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name))
      const spring={
        name:sideLabel,
        joints:chainEntries.map(({idx})=>({
          node:idx,
          hitRadius,
          stiffness,
          gravityPower,
          gravityDir:[0,-1,0],
          dragForce
        })),
        colliderGroups:chestGroups
      }
      if(chestCenter!==null)spring.center=chestCenter
      springs.push(spring)
    }
  }

  // Auto-discover hair, pigtail, earring, ribbon, and skirt secondary spring chains.
  const chains=new Map()
  for(const [name,idx] of nodes.entries()){
    if(!Number.isInteger(idx)||idx<0)continue
    const cat=SECONDARY_CATEGORIES.find(c=>c.pattern.test(name))
    if(!cat)continue
    const {chain,order}=chainKeyAndOrder(name)
    const bucketKey=cat.key+':'+chain
    if(!chains.has(bucketKey))chains.set(bucketKey,{cat,chain,items:[]})
    chains.get(bucketKey).items.push({name,idx,order})
  }

  for(const {cat,chain,items} of [...chains.values()].sort((a,b)=>a.chain.localeCompare(b.chain))){
    items.sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name))
    const groups=cat.groups.map(g=>groupIdByName.get(g)).filter(g=>g!==undefined)
    const spring={
      name:chain,
      joints:items.map(({idx},k)=>({
        node:idx,
        hitRadius:cat.hitRadius,
        // Taper stiffness softly along the strand so tips sway naturally.
        stiffness:round4(Math.max(.15,cat.stiffness*(1-.12*k))),
        gravityPower:cat.gravityPower,
        gravityDir:[0,-1,0],
        dragForce:cat.dragForce
      })),
      colliderGroups:groups
    }
    const center=cat.key==='hair'||cat.key==='earring'?headCenter:chestCenter
    if(center!==null)spring.center=center
    springs.push(spring)
  }

  return {
    specVersion:'1.0',
    colliders,
    colliderGroups,
    springs
  }
}

export function buildVrm1MToonExtension(guomanPresetId=DEFAULT_GUOMAN_STYLE,options={}){
  const overrides=options&&typeof options==='object'?options:{}
  const style=typeof guomanPresetId==='object'&&guomanPresetId!==null
    ?normalizeGuomanStyle({...guomanPresetId,...overrides})
    :normalizeGuomanStyle({preset:guomanPresetId,...overrides})

  // Blend chromatic shadowTint with subtle SSS terminator hue so MToon shadows never turn gray.
  const shadeColorFactor=[0,1,2].map(i=>round4(clamp(
    style.shadowTint[i]*(1-.22*style.terminatorStrength)+style.terminatorTint[i]*(.22*style.terminatorStrength),
    0,1
  )))
  const shadingShiftFactor=round4(clamp(-style.shadowThreshold+style.shadowFloor*.45,-1,1))
  const shadingToonyFactor=round4(clamp(style.celBlend*(1-.5*style.shadowSoftness),0,1))
  const giEqualizationFactor=round4(clamp(.45+style.shadowFloor*1.1,0,1))
  const parametricRimColorFactor=style.rimColor.map(c=>round4(clamp(c*style.rimStrength,0,1)))
  const parametricRimFresnelPowerFactor=round4(clamp(style.rimPower,0,100))
  const parametricRimLiftFactor=round4(clamp(style.backlitStrength*.45,0,1))
  const rimLightingMixFactor=round4(clamp(.4+.4*style.celBlend,0,1))

  const outlineEnabled=style.outline.enabled&&style.outline.widthMm>0
  const outlineWidthMode=outlineEnabled?'worldCoordinates':'none'
  const outlineWidthFactor=outlineEnabled?round4(clamp(style.outline.widthMm*.001,0,.05)):0

  const ext={
    specVersion:'1.0',
    transparentWithZWrite:Boolean(overrides.transparentWithZWrite),
    renderQueueOffsetNumber:Math.trunc(clampOr(overrides.renderQueueOffsetNumber,-9,9,0)),
    shadeColorFactor,
    shadingShiftFactor,
    shadingToonyFactor,
    giEqualizationFactor,
    matcapFactor:[1,1,1],
    parametricRimColorFactor,
    parametricRimFresnelPowerFactor,
    parametricRimLiftFactor,
    rimLightingMixFactor,
    outlineWidthMode,
    outlineWidthFactor,
    outlineLightingMixFactor:round4(clampOr(overrides.outlineLightingMixFactor,0,1,.65))
  }
  // Keep outline hex available when callers request non-MToon fallback metadata.
  if(overrides.includeOutlineColor){
    ext.outlineColorFactor=hexToLinearRgb(style.outline.colorHex,[.25,.12,.16])
  }
  return ext
}

function buildLookAt(look={},hasEyeBones=true){
  const limits=look?.gazeLimits??look?.eyeLookAtLimits??{}
  // Match Humanoit's conservative cameraGaze defaults (horizontal 0.78, vertical 0.64)
  // scaled to anatomical non-inverting VRM 1.0 eye rotation caps.
  const horizontal=clampOr(limits.horizontal,.2,1,.78)
  const vertical=clampOr(limits.vertical,.2,1,.64)
  const offset=Array.isArray(look?.eyeOffsetFromHeadBone)&&look.eyeOffsetFromHeadBone.length===3
    ?look.eyeOffsetFromHeadBone.map(v=>round4(clampOr(v,-.5,.5,0)))
    :[0,.06,0]
  const type=hasEyeBones?'bone':'expression'
  const rangeMap=(outScale)=>({inputMaxValue:90,outputScale:round4(outScale)})
  if(type==='bone'){
    return {
      offsetFromHeadBone:offset,
      type,
      rangeMapHorizontalInner:rangeMap(clamp(12*horizontal,3,12)),
      rangeMapHorizontalOuter:rangeMap(clamp(15*horizontal,4,15)),
      rangeMapVerticalDown:rangeMap(clamp(12*vertical,3,10)),
      rangeMapVerticalUp:rangeMap(clamp(14*vertical,3,12))
    }
  }
  return {
    offsetFromHeadBone:offset,
    type,
    rangeMapHorizontalInner:rangeMap(clamp(horizontal,.25,1)),
    rangeMapHorizontalOuter:rangeMap(clamp(horizontal,.25,1)),
    rangeMapVerticalDown:rangeMap(clamp(vertical,.25,1)),
    rangeMapVerticalUp:rangeMap(clamp(vertical,.25,1))
  }
}

function buildMeta(meta={}){
  const src=meta&&typeof meta==='object'?meta:{}
  const rawAuthors=Array.isArray(src.authors)?src.authors:(typeof src.author==='string'?[src.author]:[])
  const authors=rawAuthors.map(a=>String(a??'').trim()).filter(Boolean)
  return {
    name:typeof src.name==='string'&&src.name.trim()?src.name.trim():'Humanoit Avatar',
    version:typeof src.version==='string'&&src.version.trim()?src.version.trim():'1.0',
    authors:authors.length?authors:['Humanoit Creator'],
    licenseUrl:typeof src.licenseUrl==='string'&&src.licenseUrl.trim()?src.licenseUrl.trim():'https://vrm.dev/licenses/1.0/',
    avatarPermission:src.avatarPermission??'onlyAuthor',
    allowExcessivelyViolentUsage:Boolean(src.allowExcessivelyViolentUsage),
    allowExcessivelySexualUsage:Boolean(src.allowExcessivelySexualUsage),
    commercialUsage:src.commercialUsage??'personalNonProfit',
    allowPoliticalOrReligiousUsage:Boolean(src.allowPoliticalOrReligiousUsage),
    allowAntisocialOrHateUsage:Boolean(src.allowAntisocialOrHateUsage),
    creditNotation:src.creditNotation??'required',
    allowRedistribution:Boolean(src.allowRedistribution),
    modification:src.modification??'prohibited'
  }
}

function resolveMorphBind(morphMap,candidates,defaultNode){
  for(const name of candidates){
    if(!morphMap.has(name))continue
    const entry=morphMap.get(name)
    if(Number.isInteger(entry)&&entry>=0)return {node:defaultNode,index:entry}
    if(entry&&typeof entry==='object'&&Number.isInteger(entry.index)&&entry.index>=0){
      const node=Number.isInteger(entry.node)&&entry.node>=0?entry.node:defaultNode
      return {node,index:entry.index}
    }
  }
  return null
}

function buildExpressions(morphTargetIndexByName,headMeshNodeIndex=0){
  const morphMap=toEntryMap(morphTargetIndexByName)
  const defaultNode=Number.isInteger(headMeshNodeIndex)&&headMeshNodeIndex>=0?headMeshNodeIndex:0
  const preset={}
  for(const [exprName,spec] of Object.entries(VRM1_EXPRESSION_MAP)){
    const morphTargetBinds=[]
    const seen=new Set()
    for(const {names,weight} of spec.bindings){
      const target=resolveMorphBind(morphMap,names,defaultNode)
      if(!target)continue
      const dedupeKey=target.node+':'+target.index
      if(seen.has(dedupeKey))continue
      seen.add(dedupeKey)
      morphTargetBinds.push({node:target.node,index:target.index,weight:round4(clamp(weight,0,1))})
    }
    if(exprName==='neutral'||morphTargetBinds.length>0){
      preset[exprName]={
        morphTargetBinds,
        isBinary:spec.isBinary,
        overrideBlink:spec.overrideBlink,
        overrideLookAt:spec.overrideLookAt,
        overrideMouth:spec.overrideMouth
      }
    }
  }
  return {preset}
}

export function buildVrm1Extensions({
  nodeIndexByName={},
  morphTargetIndexByName={},
  headMeshNodeIndex=0,
  meta={},
  look={},
  breastPhysics,
  guomanStyle
}={}){
  const nodes=toEntryMap(nodeIndexByName)
  const humanBones={}

  // Primary pass: exact Epic MetaHuman -> VRM 1.0 humanoid bone mapping.
  for(const [epicName,vrmBone] of Object.entries(EPIC_TO_VRM1_HUMANOID)){
    const idx=nodeIndex(nodes,epicName)
    if(idx!==null)humanBones[vrmBone]={node:idx}
  }
  // Fallback pass for alternate spine/eye/jaw names when primary Epic joint is absent.
  for(const [vrmBone,aliases] of Object.entries(BONE_FALLBACK_ALIASES)){
    if(humanBones[vrmBone])continue
    const idx=firstNodeIndex(nodes,aliases)
    if(idx!==null)humanBones[vrmBone]={node:idx}
  }

  const missingRequiredBones=VRM1_REQUIRED_BONES.filter(bone=>!Object.hasOwn(humanBones,bone))
  const hasEyeBones=Boolean(humanBones.leftEye&&humanBones.rightEye)

  const resolvedStyle=guomanStyle??look?.guomanStyle??(look?.renderStyle==='anime'?'celLuminous':DEFAULT_GUOMAN_STYLE)
  const resolvedBreastPhysics=breastPhysics!==undefined?breastPhysics:look?.breastPhysics

  const expressions=buildExpressions(morphTargetIndexByName,headMeshNodeIndex)
  const springBone=buildVrm1SpringBones(nodes,{breastPhysics:resolvedBreastPhysics})
  const mtoon=buildVrm1MToonExtension(resolvedStyle)

  const vrm={
    specVersion:'1.0',
    meta:buildMeta(meta),
    humanoid:{humanBones},
    firstPerson:{meshAnnotations:[]},
    lookAt:buildLookAt(look,hasEyeBones),
    expressions
  }

  const extensionsUsed=['VRMC_vrm','VRMC_springBone','VRMC_materials_mtoon']

  return {
    extensionsUsed,
    extensions:{
      VRMC_vrm:vrm,
      VRMC_springBone:springBone
    },
    materialExtensions:{
      VRMC_materials_mtoon:mtoon
    },
    validation:{
      valid:missingRequiredBones.length===0,
      missingRequiredBones,
      mappedBoneCount:Object.keys(humanBones).length,
      springCount:springBone.springs.length,
      expressionCount:Object.keys(expressions.preset).length
    }
  }
}
