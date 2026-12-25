import test from 'node:test'
import assert from 'node:assert/strict'

import {
  GUOMAN_STYLE_PRESETS,
  guomanShadingGLSL,
  guomanUniforms,
  updateGuomanUniforms,
  normalizeGuomanStyle,
  evalGuomanShadeCPU
} from '../../src/studio/guoman-shader.js'

import {
  EPIC_TO_VRM1_HUMANOID,
  VRM1_REQUIRED_BONES,
  VRM1_EXPRESSION_MAP,
  buildVrm1SpringBones,
  buildVrm1MToonExtension,
  buildVrm1Extensions
} from '../../src/studio/vrm-export.js'

const FULL_ARKIT_MORPHS=[
  'browDownLeft','browDownRight','browInnerUp','browOuterUpLeft','browOuterUpRight',
  'cheekPuff','cheekSquintLeft','cheekSquintRight',
  'eyeBlinkLeft','eyeBlinkRight','eyeLookDownLeft','eyeLookDownRight',
  'eyeLookInLeft','eyeLookInRight','eyeLookOutLeft','eyeLookOutRight',
  'eyeLookUpLeft','eyeLookUpRight','eyeSquintLeft','eyeSquintRight',
  'eyeWideLeft','eyeWideRight','jawForward','jawLeft','jawOpen','jawRight',
  'mouthDimpleLeft','mouthDimpleRight','mouthFrownLeft','mouthFrownRight',
  'mouthFunnel','mouthLeft','mouthLowerDownLeft','mouthLowerDownRight',
  'mouthPressLeft','mouthPressRight','mouthPucker','mouthRight',
  'mouthRollLower','mouthRollUpper','mouthShrugLower','mouthShrugUpper',
  'mouthSmileLeft','mouthSmileRight','mouthStretchLeft','mouthStretchRight',
  'mouthUpperUpLeft','mouthUpperUpRight','noseSneerLeft','noseSneerRight','tongueOut'
]

function fullEpicSkeletonNodes(){
  const names=[
    ...Object.keys(EPIC_TO_VRM1_HUMANOID),
    'spine_02','spine_04','neck_02',
    'breast_l','breast_r',
    'hair_front_01','hair_front_02','hair_front_03',
    'earring_l_01','earring_r_01',
    'ribbon_back_01','ribbon_back_02',
    'skirt_l_01','skirt_l_02'
  ]
  return Object.fromEntries(names.map((name,i)=>[name,i]))
}

function balancedDelimiters(src){
  let braces=0,parens=0
  for(const ch of src){
    if(ch==='{')braces++
    else if(ch==='}')braces--
    else if(ch==='(')parens++
    else if(ch===')')parens--
    if(braces<0||parens<0)return false
  }
  return braces===0&&parens===0
}

test('GUOMAN_STYLE_PRESETS defines all 4 Chinese-aesthetic profiles and normalizeGuomanStyle clamps safely',()=>{
  const keys=Object.keys(GUOMAN_STYLE_PRESETS)
  assert.deepEqual(keys,['douyinPorcelain','guomanSilk','gothicDoll','celLuminous'])

  assert.equal(GUOMAN_STYLE_PRESETS.douyinPorcelain.noseShadowSoften,0.45)
  assert.equal(GUOMAN_STYLE_PRESETS.douyinPorcelain.shadowFloor,0.24)
  assert.equal(GUOMAN_STYLE_PRESETS.douyinPorcelain.outline.enabled,false)

  assert.equal(GUOMAN_STYLE_PRESETS.celLuminous.outline.enabled,true)
  assert.ok(GUOMAN_STYLE_PRESETS.celLuminous.outline.widthMm>0)
  assert.match(GUOMAN_STYLE_PRESETS.celLuminous.outline.colorHex,/^#[0-9a-f]{6}$/)
  assert.ok(GUOMAN_STYLE_PRESETS.celLuminous.outline.depthBias>0)
  assert.ok(GUOMAN_STYLE_PRESETS.celLuminous.bloom.strength>0)

  // Unknown preset falls back to douyinPorcelain
  const fallback=normalizeGuomanStyle('unknownPreset')
  assert.equal(fallback.id,'douyinPorcelain')

  // Clamping out-of-range and NaN overrides
  const clamped=normalizeGuomanStyle({
    preset:'celLuminous',
    shadowThreshold:5,
    shadowSoftness:-2,
    celBlend:3,
    shadowFloor:9,
    noseShadowSoften:-1,
    rimPower:999,
    rimStrength:-5,
    outline:{enabled:true,widthMm:99,colorHex:'not-hex',depthBias:2}
  })
  assert.equal(clamped.id,'celLuminous')
  assert.equal(clamped.shadowThreshold,0.8)
  assert.equal(clamped.shadowSoftness,0.005)
  assert.equal(clamped.celBlend,1)
  assert.equal(clamped.shadowFloor,0.75)
  assert.equal(clamped.noseShadowSoften,0)
  assert.equal(clamped.rimPower,12)
  assert.equal(clamped.rimStrength,0)
  assert.equal(clamped.outline.widthMm,8)
  assert.equal(clamped.outline.colorHex,GUOMAN_STYLE_PRESETS.celLuminous.outline.colorHex)
  assert.equal(clamped.outline.depthBias,0.05)

  const u=guomanUniforms('guomanSilk')
  assert.equal(u.uGuomanShadowFloor.value,GUOMAN_STYLE_PRESETS.guomanSilk.shadowFloor)
  updateGuomanUniforms(u,'gothicDoll')
  assert.equal(u.uGuomanRimPower.value,GUOMAN_STYLE_PRESETS.gothicDoll.rimPower)
})

test('guomanShadingGLSL declares zero sampler2D uniforms and has balanced braces',()=>{
  assert.equal(/\bsampler2D\b/.test(guomanShadingGLSL),false)
  assert.equal(/\bsamplerCube\b/.test(guomanShadingGLSL),false)
  assert.ok(guomanShadingGLSL.includes('vec3 applyGuomanShading('))
  assert.ok(guomanShadingGLSL.includes('smoothstep(uThreshold-safeSoft,uThreshold+safeSoft,effectiveNdl)'))
  assert.ok(guomanShadingGLSL.includes('pow(1.0-ndv,max(0.5,uRimPower))'))
  assert.equal(balancedDelimiters(guomanShadingGLSL),true)
})

test('evalGuomanShadeCPU lifts shadow floor, keeps chromatic warmth/pink in shadow, softens nose shadow, and avoids NaN',()=>{
  const skinBase=[0.90,0.78,0.76]
  const baseRG=skinBase[0]/skinBase[1]

  for(const id of Object.keys(GUOMAN_STYLE_PRESETS)){
    // Deep shadow at ndl = -0.5, facing camera (ndv = 0.9)
    const shaded=evalGuomanShadeCPU(skinBase,-0.5,0.9,id,0)
    assert.equal(shaded.length,3)
    for(const c of shaded)assert.ok(Number.isFinite(c)&&c>=0)

    // Chromaticity in shadow stays warmer/pinker than naive neutral-gray dimming (where R/G === baseRG)
    const shadowRG=shaded[0]/shaded[1]
    assert.ok(shadowRG>baseRG*1.08,`${id}: expected chromatic warm/pink R/G (${shadowRG}) > base (${baseRG})`)

    // Shadow luminance never drops below the preset's shadowFloor on skin
    const lum=0.2126*shaded[0]+0.7152*shaded[1]+0.0722*shaded[2]
    assert.ok(lum>=GUOMAN_STYLE_PRESETS[id].shadowFloor-1e-4,`${id}: expected shadow floor lift >= ${GUOMAN_STYLE_PRESETS[id].shadowFloor}, got lum=${lum}`)

    // Nose shadow softening lifts luminance on the nose bridge at ndl = -0.5
    const noseSoft=evalGuomanShadeCPU(skinBase,-0.5,0.9,id,1.0)
    const noseLum=0.2126*noseSoft[0]+0.7152*noseSoft[1]+0.0722*noseSoft[2]
    assert.ok(noseLum>lum,`${id}: expected noseMask=1.0 (${noseLum}) > noseMask=0.0 (${lum})`)

    // Grazing Fresnel rim increases edge brightness vs front-facing
    const rimEdge=evalGuomanShadeCPU(skinBase,0.1,0.1,id,0)
    const frontFace=evalGuomanShadeCPU(skinBase,0.1,0.95,id,0)
    assert.ok(rimEdge[0]+rimEdge[1]+rimEdge[2]>frontFace[0]+frontFace[1]+frontFace[2])
  }

  // Raising shadowFloor lifts deep shadow explicitly
  const lowFloor=evalGuomanShadeCPU(skinBase,-0.9,0.9,{preset:'celLuminous',shadowFloor:0.05},0)
  const highFloor=evalGuomanShadeCPU(skinBase,-0.9,0.9,{preset:'celLuminous',shadowFloor:0.55},0)
  assert.ok(highFloor[0]>lowFloor[0]&&highFloor[1]>lowFloor[1]&&highFloor[2]>lowFloor[2])

  // Extreme / malformed inputs never produce NaN or negative RGB
  const extreme=evalGuomanShadeCPU([-5,Number.NaN,Infinity],Number.NaN,-10,'douyinPorcelain',Number.NaN)
  for(const c of extreme)assert.ok(Number.isFinite(c)&&c>=0)
})

test('buildVrm1Extensions maps all 17 mandatory and 55 Epic bones, expressions, springs, colliders, and MToon',()=>{
  assert.equal(Object.keys(EPIC_TO_VRM1_HUMANOID).length,55)
  assert.equal(VRM1_REQUIRED_BONES.length,17)
  assert.equal(Object.keys(VRM1_EXPRESSION_MAP).length,18)

  const nodeIndexByName=fullEpicSkeletonNodes()
  const morphTargetIndexByName=Object.fromEntries(FULL_ARKIT_MORPHS.map((n,i)=>[n,i]))

  const res=buildVrm1Extensions({
    nodeIndexByName,
    morphTargetIndexByName,
    headMeshNodeIndex:2,
    meta:{name:'Fei Anlan',authors:['Humanoit Studio']},
    look:{renderStyle:'douyin',gazeLimits:{horizontal:0.78,vertical:0.64}},
    breastPhysics:{stiffness:0.64,damping:0.32,waterBalloonCoupling:0.46},
    guomanStyle:'celLuminous'
  })

  // Deterministic JSON payload
  assert.deepEqual(JSON.parse(JSON.stringify(res)),res)

  // Validation & full 55-bone coverage
  assert.equal(res.validation.valid,true)
  assert.deepEqual(res.validation.missingRequiredBones,[])
  assert.equal(res.validation.mappedBoneCount,55)
  assert.equal(res.validation.expressionCount,18)
  assert.deepEqual(res.extensionsUsed,['VRMC_vrm','VRMC_springBone','VRMC_materials_mtoon'])

  // VRMC_vrm 1.0 structure & conservative non-inverting eye lookAt
  const vrm=res.extensions.VRMC_vrm
  assert.equal(vrm.specVersion,'1.0')
  assert.equal(vrm.meta.name,'Fei Anlan')
  assert.deepEqual(vrm.meta.authors,['Humanoit Studio'])
  assert.equal(vrm.humanoid.humanBones.hips.node,nodeIndexByName.pelvis)
  assert.equal(vrm.humanoid.humanBones.leftEye.node,nodeIndexByName.FACIAL_L_Eye)
  assert.equal(vrm.humanoid.humanBones.rightLittleDistal.node,nodeIndexByName.pinky_03_r)
  assert.equal(vrm.lookAt.type,'bone')
  assert.ok(vrm.lookAt.rangeMapHorizontalOuter.outputScale<=15)
  assert.ok(vrm.lookAt.rangeMapHorizontalInner.outputScale<=12)
  assert.ok(vrm.lookAt.rangeMapVerticalUp.outputScale<=12)
  assert.ok(vrm.lookAt.rangeMapVerticalDown.outputScale<=10)

  // Expressions include all 18 standard VRM 1.0 presets with proper overrides
  assert.equal(vrm.expressions.preset.happy.isBinary,false)
  assert.ok(vrm.expressions.preset.happy.morphTargetBinds.length>=2)
  assert.equal(vrm.expressions.preset.happy.morphTargetBinds[0].node,2)
  assert.equal(vrm.expressions.preset.relaxed.overrideBlink,'block')
  assert.equal(vrm.expressions.preset.surprised.overrideMouth,'block')
  assert.deepEqual(vrm.expressions.preset.neutral.morphTargetBinds,[])

  // VRMC_springBone 1.0: breast_l/r + auto-discovered secondary chains + body colliders
  const sb=res.extensions.VRMC_springBone
  assert.equal(sb.specVersion,'1.0')
  const springNames=sb.springs.map(s=>s.name)
  assert.ok(springNames.includes('Breast_L'))
  assert.ok(springNames.includes('Breast_R'))
  assert.ok(springNames.includes('hair_front'))
  assert.ok(springNames.includes('earring_l'))
  assert.ok(springNames.includes('ribbon_back'))
  assert.ok(springNames.includes('skirt_l'))
  assert.equal(res.validation.springCount,sb.springs.length)

  const hairSpring=sb.springs.find(s=>s.name==='hair_front')
  assert.equal(hairSpring.joints.length,3)
  assert.deepEqual(sb.colliderGroups.map(g=>g.name),['Head','Chest','Hips'])
  assert.equal(sb.colliders.length,3)
  for(const col of sb.colliders)assert.ok(col.shape.sphere.radius>0)

  // VRMC_materials_mtoon 1.0 reflects guomanStyle ('celLuminous' vs 'douyinPorcelain')
  const mtoonCel=res.materialExtensions.VRMC_materials_mtoon
  assert.equal(mtoonCel.specVersion,'1.0')
  assert.equal(mtoonCel.outlineWidthMode,'worldCoordinates')
  assert.ok(mtoonCel.outlineWidthFactor>0)
  assert.ok(mtoonCel.shadingToonyFactor>0.6)
  assert.ok(mtoonCel.shadeColorFactor[0]>mtoonCel.shadeColorFactor[1])

  const mtoonDouyin=buildVrm1MToonExtension('douyinPorcelain')
  assert.equal(mtoonDouyin.specVersion,'1.0')
  assert.equal(mtoonDouyin.outlineWidthMode,'none')
  assert.equal(mtoonDouyin.outlineWidthFactor,0)
  assert.ok(mtoonDouyin.shadingToonyFactor<0.3)

  // Disabling breastPhysics omits breast springs while keeping hair/colliders
  const noBreast=buildVrm1SpringBones(nodeIndexByName,{breastPhysics:false})
  assert.equal(noBreast.springs.some(s=>s.name==='Breast_L'||s.name==='Breast_R'),false)
  assert.ok(noBreast.springs.some(s=>s.name==='hair_front'))
})

test('buildVrm1Extensions flags missing mandatory bones cleanly on an incomplete skeleton',()=>{
  const incomplete={pelvis:0,spine_01:1,head:2}
  const res=buildVrm1Extensions({nodeIndexByName:incomplete})
  assert.equal(res.validation.valid,false)
  assert.equal(res.validation.mappedBoneCount,3)
  assert.equal(res.validation.missingRequiredBones.length,14)
  assert.ok(res.validation.missingRequiredBones.includes('chest'))
  assert.ok(res.validation.missingRequiredBones.includes('leftUpperArm'))
  assert.ok(res.validation.missingRequiredBones.includes('rightFoot'))
  assert.equal(res.extensions.VRMC_vrm.lookAt.type,'expression')
})
