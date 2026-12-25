import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDouyinProfile,
  douyinProfileControls,
  normalizeDouyinProfile,
  validateDouyinProfile
} from '../../src/head/douyin-profile.js'
import {
  EAST_ASIAN_ARCHETYPES,
  estimatePerspectiveCompensation,
  extractEastAsianMetrics,
  fitEastAsianHierarchy
} from '../../src/app/auto-align/east-asian-prior.js'

// Build a synthetic 478-point MediaPipe front landmark array (normalized y-down).
function makeFrontLandmarks(opts={}){
  const {
    aspect=1.28,
    thirds=[1,0.94,0.91],
    jawTaper=0.76,
    chinDropRatio=0.024,
    eyeWidthRatio=0.215,
    eyeTiltDeg=3.0,
    intercanthalMult=1.02,
    eyeOpenRatio=0.38,
    noseBridgeRatio=0.23,
    noseWidthRatio=0.228,
    philtrumRatio=0.195,
    lipWidthRatio=0.352,
    lipFullnessRatio=0.365,
    lipProtrusionZ=0,
    noseTipZ=-0.09,
    chinZ=-0.058,
    cheekZ=0.06,
    glabellaZ=-0.02,
    eyeZ=-0.025,
    yUp=false
  }=opts

  const pts=Array.from({length:478},()=>({x:0.5,y:0.5,z:0}))
  const H=0.50
  const W=H/aspect
  const tSum=thirds[0]+thirds[1]+thirds[2]
  const hUpper=H*(thirds[0]/tSum)
  const hMid=H*(thirds[1]/tSum)
  const hLower=H*(thirds[2]/tSum)

  const yTop=0.25
  const yBrow=yTop+hUpper
  const ySub=yBrow+hMid
  const yChin=ySub+hLower

  const set=(idx,x,y,z=0)=>{pts[idx]={x,y:yUp?1-y:y,z}}

  // Midline vertical anchors
  set(10,0.5,yTop,-0.01)
  set(151,0.5,yTop+hUpper*0.45,-0.015)
  set(9,0.5,yBrow,glabellaZ)
  set(8,0.5,yBrow+0.008,glabellaZ)
  set(168,0.5,yBrow+0.014,glabellaZ)
  set(6,0.5,yBrow+0.032,-0.035)
  const yNoseTip=yBrow+0.014+H*noseBridgeRatio
  set(1,0.5,yNoseTip,noseTipZ)
  set(4,0.5,yNoseTip-0.004,noseTipZ)
  set(2,0.5,ySub,-0.05)
  set(164,0.5,ySub+0.008,-0.052)

  // Lips & philtrum
  const yUpperLip=ySub+hLower*philtrumRatio
  const lipW=W*lipWidthRatio
  const lipH=lipW*lipFullnessRatio
  const lipZ=-0.062-lipProtrusionZ
  set(0,0.5,yUpperLip,lipZ)
  set(13,0.5,yUpperLip+lipH*0.42,lipZ)
  set(14,0.5,yUpperLip+lipH*0.50,lipZ)
  set(17,0.5,yUpperLip+lipH,lipZ)
  set(61,0.5-lipW/2,yUpperLip+lipH*0.44,-0.045-lipProtrusionZ*0.5)
  set(291,0.5+lipW/2,yUpperLip+lipH*0.44,-0.045-lipProtrusionZ*0.5)

  // Chin & jawline
  set(152,0.5,yChin,-0.045)
  set(175,0.5,yChin-0.025,chinZ)
  const chinFlankHalf=W*0.095
  const chinDrop=H*chinDropRatio
  set(148,0.5-chinFlankHalf,yChin-chinDrop,-0.035)
  set(377,0.5+chinFlankHalf,yChin-chinDrop,-0.035)

  // Bizygomatic cheeks & bigonial jaw corners
  set(234,0.5-W/2,yBrow+hMid*0.42,cheekZ)
  set(454,0.5+W/2,yBrow+hMid*0.42,cheekZ)
  const jawHalf=(W*jawTaper)/2
  set(172,0.5-jawHalf,ySub+hLower*0.35,0.035)
  set(397,0.5+jawHalf,ySub+hLower*0.35,0.035)
  set(136,0.5-jawHalf*0.92,ySub+hLower*0.55,0.025)
  set(365,0.5+jawHalf*0.92,ySub+hLower*0.55,0.025)

  // Alar wings
  const noseHalf=(W*noseWidthRatio)/2
  set(129,0.5-noseHalf,ySub-0.012,-0.055)
  set(358,0.5+noseHalf,ySub-0.012,-0.055)

  // Eyes & brows
  const eyeW=W*eyeWidthRatio
  const interHalf=(eyeW*intercanthalMult)/2
  const yEyeInner=yBrow+0.032
  const tiltDy=Math.tan((eyeTiltDeg*Math.PI)/180)*eyeW
  const yEyeOuter=yEyeInner-tiltDy
  set(133,0.5-interHalf,yEyeInner,eyeZ)
  set(362,0.5+interHalf,yEyeInner,eyeZ)
  set(33,0.5-interHalf-eyeW,yEyeOuter,eyeZ+0.01)
  set(263,0.5+interHalf+eyeW,yEyeOuter,eyeZ+0.01)

  const eyeOpen=eyeW*eyeOpenRatio
  const yEyeMid=0.5*(yEyeInner+yEyeOuter)
  set(159,0.5-interHalf-eyeW*0.5,yEyeMid-eyeOpen/2,eyeZ)
  set(145,0.5-interHalf-eyeW*0.5,yEyeMid+eyeOpen/2,eyeZ)
  set(386,0.5+interHalf+eyeW*0.5,yEyeMid-eyeOpen/2,eyeZ)
  set(374,0.5+interHalf+eyeW*0.5,yEyeMid+eyeOpen/2,eyeZ)

  set(107,0.5-interHalf*0.9,yBrow,-0.025)
  set(336,0.5+interHalf*0.9,yBrow,-0.025)
  set(105,0.5-interHalf-eyeW*0.5,yBrow-0.010,-0.02)
  set(334,0.5+interHalf+eyeW*0.5,yBrow-0.010,-0.02)
  set(70,0.5-interHalf-eyeW*1.02,yBrow-0.002,-0.005)
  set(300,0.5+interHalf+eyeW*1.02,yBrow-0.002,-0.005)

  return pts
}

// Build a synthetic 478-point side profile landmark array (facing right, +x anterior, y-down).
function makeSideLandmarks(opts={}){
  const {
    facing=1,
    noseTipX=0.68,
    subnasaleX=0.61,
    sellionX=0.59,
    glabellaX=0.595,
    lipForwardOffsetMm=-2.0,
    chinX=0.615
  }=opts

  const pts=Array.from({length:478},()=>({x:0.5,y:0.5,z:0}))
  const H=0.50 // corresponds to 185mm => 370 mm/unit
  const mmPerUnit=185/H
  const fx=x=>0.5+facing*(x-0.5)
  const set=(idx,x,y)=>{pts[idx]={x:fx(x),y,z:0}}

  const yTop=0.25,yBrow=0.425,ySellion=0.440,yTip=0.555,ySub=0.590,yLip=0.648,yPog=0.725,yChin=0.750
  set(10,0.57,yTop)
  set(9,glabellaX,yBrow)
  set(168,sellionX,ySellion)
  set(1,noseTipX,yTip)
  set(2,subnasaleX,ySub)
  set(175,chinX,yPog)
  set(152,chinX-0.015,yChin)

  // Interpolate Ricketts E-line x at yLip, then shift lip by lipForwardOffsetMm.
  const t=(yLip-yPog)/(yTip-yPog)
  const eLineX=chinX+t*(noseTipX-chinX)
  const lipX=eLineX+lipForwardOffsetMm/mmPerUnit
  set(0,lipX-0.001,yLip-0.020)
  set(13,lipX,yLip-0.004)
  set(14,lipX,yLip+0.002)
  set(17,lipX,yLip+0.014)

  return pts
}

function assertAllFinite(obj,path='root'){
  if(obj===null||obj===undefined||typeof obj==='boolean'||typeof obj==='string')return
  if(typeof obj==='number'){
    assert(Number.isFinite(obj),`Expected finite number at ${path}, got ${obj}`)
    return
  }
  if(Array.isArray(obj)){
    obj.forEach((v,i)=>assertAllFinite(v,`${path}[${i}]`))
    return
  }
  if(typeof obj==='object'){
    for(const [k,v] of Object.entries(obj))assertAllFinite(v,`${path}.${k}`)
  }
}

test('all 4 EAST_ASIAN_ARCHETYPES pass douyin-profile.js normalization and bounds',()=>{
  const expectedIds=['pureYouth','softV','guofengJade','coolIdol']
  assert.deepEqual(Object.keys(EAST_ASIAN_ARCHETYPES),expectedIds)

  for(const id of expectedIds){
    const arch=EAST_ASIAN_ARCHETYPES[id]
    const normalized=normalizeDouyinProfile(arch)
    const validated=validateDouyinProfile(normalized)
    for(const ctrl of douyinProfileControls){
      const v=validated.controls[ctrl.id]
      assert(Number.isFinite(v),`${id}.${ctrl.id} must be finite`)
      assert(v>=ctrl.min&&v<=ctrl.max,`${id}.${ctrl.id}=${v} out of [${ctrl.min},${ctrl.max}]`)
      assert.equal(v,arch.controls[ctrl.id],`${id}.${ctrl.id} should match normalized value`)
    }
    const thirds=arch.targetRatios.facialThirds
    assert(Math.abs(thirds.upper+thirds.mid+thirds.lower-1)<1e-3,`${id} facial thirds must sum to 1`)
    assert(arch.targetRatios.eLineOffsetMm<=0,`${id} target E-line must be <= 0mm`)
  }

  // Verify pureYouth matches ~ 1 : 0.94 : 0.91 ratio
  const py=EAST_ASIAN_ARCHETYPES.pureYouth.targetRatios.facialThirds
  assert(Math.abs(py.mid/py.upper-0.94)<0.01)
  assert(Math.abs(py.lower/py.upper-0.91)<0.01)
})

test('wide-angle 26mm selfie compensation visibly reduces nose-width overestimation vs 85mm',()=>{
  // Simulate a 26mm selfie where wide-angle lens inflated apparent nose width to 0.305.
  const selfieLandmarks=makeFrontLandmarks({noseWidthRatio:0.305,jawTaper:0.74})

  const comp26=estimatePerspectiveCompensation(selfieLandmarks,26)
  const comp85=estimatePerspectiveCompensation(selfieLandmarks,85)

  assert.equal(comp85.comp,0)
  assert.equal(comp85.noseWidthScale,1)
  assert.equal(comp85.cheekWidthScale,1)
  assert(comp26.comp>0.95&&comp26.comp<=1)
  assert(comp26.noseWidthScale<0.92,'26mm should shrink apparent nose width')
  assert(comp26.cheekWidthScale>1.04,'26mm should restore apparent cheekbone width')
  assert(comp26.templeWidthScale>1.07,'26mm should restore apparent temple width')

  const m26=extractEastAsianMetrics(selfieLandmarks,{focalMm:26})
  const m85=extractEastAsianMetrics(selfieLandmarks,{focalMm:85})
  assert.equal(m26.valid,true)
  assert.equal(m85.valid,true)
  assert(m26.noseWidthRatio<m85.noseWidthRatio*0.86,
    `Expected 26mm compensated noseWidthRatio (${m26.noseWidthRatio}) to be visibly smaller than 85mm (${m85.noseWidthRatio})`)

  // Verify orientation invariance: y-up coordinates produce identical ratios to y-down.
  const yUpLandmarks=makeFrontLandmarks({noseWidthRatio:0.305,jawTaper:0.74,yUp:true})
  const m26Up=extractEastAsianMetrics(yUpLandmarks,{focalMm:26})
  assert(Math.abs(m26Up.noseWidthRatio-m26.noseWidthRatio)<1e-3)
  assert(Math.abs(m26Up.canthalTiltDeg-m26.canthalTiltDeg)<0.1)
  assert(Math.abs(m26Up.facialThirds.upper-m26.facialThirds.upper)<1e-3)
})

test('multi-view front + side fusion engages E-line guard and nasal-base lift on protruding mouth',()=>{
  const front=makeFrontLandmarks({aspect:1.33,jawTaper:0.73})
  const balancedSide=makeSideLandmarks({lipForwardOffsetMm:-2.2,subnasaleX:0.615,chinX:0.62})
  const protrudingSide=makeSideLandmarks({lipForwardOffsetMm:+4.2,subnasaleX:0.59,chinX:0.585})

  const fitBalanced=fitEastAsianHierarchy({
    frontLandmarks:front,
    sideLandmarks:balancedSide,
    focalMm:50,
    archetype:'softV'
  })
  const fitProtruding=fitEastAsianHierarchy({
    frontLandmarks:front,
    sideLandmarks:protrudingSide,
    focalMm:50,
    archetype:'softV'
  })

  assert.deepEqual(fitProtruding.quality.viewsUsed,['front','side'])
  assert(fitProtruding.quality.confidence>0.85)
  assert(fitBalanced.metrics.eLineOffsetMm<0,'balanced profile should measure negative E-line')
  assert(fitProtruding.metrics.eLineOffsetMm>3.0,'protruding profile should measure positive E-line')

  // E-line guard & nasal-base lift must activate strongly on protruding mouth.
  assert.equal(fitBalanced.douyinBeauty.eLineGuardActive,false)
  assert.equal(fitProtruding.douyinBeauty.eLineGuardActive,true)
  assert(fitProtruding.douyinProfile.controls.nasalBaseSupport>fitBalanced.douyinProfile.controls.nasalBaseSupport+8,
    'protruding mouth + recessed nasal base must lift nasalBaseSupport')
  assert(fitProtruding.anatomyDeltas.values.mouthDepth<fitBalanced.anatomyDeltas.values.mouthDepth-10,
    'E-line guard must retract mouthDepth')
  assert(fitProtruding.anatomyDeltas.left.noseBase>fitBalanced.anatomyDeltas.left.noseBase+8,
    'E-line guard must lift noseBase')
  assert(fitProtruding.anatomyDeltas.values.chinDepth>fitBalanced.anatomyDeltas.values.chinDepth+5,
    'E-line guard + retrusive chin must project chinDepth')

  // Tier 3 invariant: post-fit predicted E-line protrusion is strictly <= 0.
  assert(fitProtruding.douyinBeauty.eLineProtrusion<=0)
  assert.equal(fitProtruding.douyinBeauty.nasolabialDepth,0)
  assert.equal(fitProtruding.douyinBeauty.marionetteDepth,0)
  validateDouyinProfile(fitProtruding.douyinProfile)
  assertAllFinite(fitProtruding)
})

test('Tier 3 regularizer clamps Western outliers and guarantees zero nasolabial/marionette crease bias',()=>{
  // Extreme Western-biased / distorted input: square jaw, wide nose, deep orbital recession, pointy chin.
  const outlierFront=makeFrontLandmarks({
    aspect:1.58,
    jawTaper:0.93,
    chinDropRatio:0.085,
    noseWidthRatio:0.36,
    philtrumRatio:0.33,
    glabellaZ:-0.08,
    eyeZ:0.01,
    lipProtrusionZ:0.025
  })
  const threeQuarter=makeSideLandmarks({facing:-1,lipForwardOffsetMm:+3.0})

  const fit=fitEastAsianHierarchy({
    frontLandmarks:outlierFront,
    threeQuarterLandmarks:threeQuarter,
    focalMm:28
  })

  assert.equal(fit.valid,true)
  assert.deepEqual(fit.quality.viewsUsed,['front','threeQuarter'])
  assert(fit.quality.warnings.some(w=>w.includes('Tier 1 subspace clamped outliers')))

  // Zero crease / aging depth guarantees
  assert.equal(fit.douyinBeauty.nasolabialDepth,0)
  assert.equal(fit.douyinBeauty.marionetteDepth,0)
  assert.equal(fit.anatomyDeltas.left.smileLine,0)
  assert.equal(fit.anatomyDeltas.right.smileLine,0)
  assert.equal(fit.anatomyDeltas.left.dimple,0)
  assert.equal(fit.anatomyDeltas.right.dimple,0)
  assert.equal(fit.anatomyDeltas.left.chinGroove,0)
  assert.equal(fit.anatomyDeltas.left.chinCleft,0)

  // Anti-Western brow-ridge / deep-socket guards
  assert(fit.anatomyDeltas.values.browDepth<=0)
  assert(fit.anatomyDeltas.values.eyeDepth>=0)
  assert(fit.anatomyDeltas.left.rimDepth<=0)
  assert(fit.anatomyDeltas.left.hollow<=0)

  // Smooth chin & E-line guards
  assert(fit.douyinBeauty.eLineProtrusion<=0)
  assert(fit.douyinBeauty.smoothChinTransition===true)
  assert(fit.douyinProfile.controls.chinRoundness>=46)
  assert(fit.douyinProfile.controls.chinPointedness<=54)

  validateDouyinProfile(fit.douyinProfile)
  assertAllFinite(fit)
})

test('invalid, empty, and NaN landmarks fail cleanly with structured warnings and zero NaN',()=>{
  const badInputs=[null,undefined,[],[{x:NaN,y:NaN,z:NaN}],Array.from({length:10},()=>({x:0,y:0}))]

  for(const bad of badInputs){
    const m=extractEastAsianMetrics(bad)
    assert.equal(m.valid,false)
    assert.equal(typeof m.error,'string')
    assert(m.warnings.length>0)
    assertAllFinite(m)

    const fit=fitEastAsianHierarchy({frontLandmarks:bad,focalMm:NaN,priorWeight:NaN})
    assert.equal(fit.valid,false)
    assert.deepEqual(fit.quality.viewsUsed,[])
    assert.equal(fit.quality.confidence,0)
    assert(fit.quality.warnings.length>0)
    assert.equal(fit.douyinBeauty.nasolabialDepth,0)
    assert.equal(fit.douyinBeauty.marionetteDepth,0)
    assert(fit.douyinBeauty.eLineProtrusion<=0)
    validateDouyinProfile(fit.douyinProfile)
    assertAllFinite(fit)
  }
})

test('roll/mirror invariance, partial landmarks, auto-archetype selection, and applyDouyinProfile interop',()=>{
  const base=makeFrontLandmarks({aspect:1.28,jawTaper:0.76,chinDropRatio:0.022,eyeTiltDeg:2.8})
  // Rotate +12 deg around (0.5, 0.5) and mirror horizontally
  const rad=12*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
  const rotated=base.map(({x,y,z})=>{
    const dx=x-0.5,dy=y-0.5
    return {x:0.5+c*dx-s*dy,y:0.5+s*dx+c*dy,z}
  })
  const mirrored=base.map(({x,y,z})=>({x:1-x,y,z}))

  const mBase=extractEastAsianMetrics(base,{focalMm:50})
  const mRot=extractEastAsianMetrics(rotated,{focalMm:50})
  const mMir=extractEastAsianMetrics(mirrored,{focalMm:50})
  assert(Math.abs(mRot.canthalTiltDeg-mBase.canthalTiltDeg)<0.15)
  assert(Math.abs(mMir.canthalTiltDeg-mBase.canthalTiltDeg)<0.15)
  assert(Math.abs(mRot.jawTaperRatio-mBase.jawTaperRatio)<1e-3)
  assert(Math.abs(mMir.noseWidthRatio-mBase.noseWidthRatio)<1e-3)

  // Partial landmark array (missing bigonial 172/397 so it must fall back to 136/365, and missing brows)
  const partial=base.map(p=>({...p}))
  partial[172]=undefined;partial[397]=undefined
  partial[105]=undefined;partial[334]=undefined
  const mPartial=extractEastAsianMetrics(partial,{focalMm:50})
  assert.equal(mPartial.valid,true)
  assert(Number.isFinite(mPartial.jawTaperRatio))
  assertAllFinite(mPartial)

  // Auto-select pureYouth vs coolIdol + applyDouyinProfile interop
  const fitYouth=fitEastAsianHierarchy({frontLandmarks:base,focalMm:50})
  assert.equal(fitYouth.archetype,'pureYouth')

  const idolFace=makeFrontLandmarks({
    aspect:1.38,jawTaper:0.69,chinDropRatio:0.044,eyeTiltDeg:7.5,lipFullnessRatio:0.395
  })
  const fitIdol=fitEastAsianHierarchy({frontLandmarks:idolFace,focalMm:50})
  assert.equal(fitIdol.archetype,'coolIdol')

  const head=applyDouyinProfile({},fitIdol.douyinProfile)
  assert.deepEqual(head.douyinProfile,fitIdol.douyinProfile)
  assertAllFinite(head)
})
