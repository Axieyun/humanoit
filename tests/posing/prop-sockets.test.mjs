import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EYEWEAR_STATES,
  solveEyewearSocket,
  blendEyewearStates,
  DOUYIN_PROP_SOCKETS,
  resolvePropSocket,
  solveLiquidSurface,
  wineLiquidGLSL,
  eyewearStates,
  eyewearSocket,
  propSockets,
  wineGlassLiquid
} from '../../src/posing/prop-sockets.js'
import {
  HEADWEAR_MODES,
  fitDouyinHeadwear,
  applyDouyinHeadwearCPU,
  toDouyinHeadwearUniforms,
  douyinHeadwearGLSL
} from '../../src/hair-studio/douyin-headwear.js'
import {fitHeadwear} from '../../src/hair-studio/headwear.js'

const EPIC_BONES=new Set([
  'head','spine_04','spine_05','neck_01',
  'hand_l','hand_r','lowerarm_l','lowerarm_r',
  'clavicle_l','clavicle_r',
  'index_03_l','index_03_r','thumb_03_l','thumb_03_r'
])

const finiteVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`)

test('eyewear solves all 5 states with Epic MetaHuman bones, lash clearance, and finite pinch anchors',()=>{
  assert.deepEqual(EYEWEAR_STATES,['perched_hair','worn_eyes','slid_nose','hand_pinch_l','hand_pinch_r'])

  const worn=solveEyewearSocket('worn_eyes')
  assert.equal(worn.attachBone,'head')
  assert.ok(worn.lensClearanceMm>=14,`worn_eyes clearance ${worn.lensClearanceMm}mm < 14mm`)
  // Attempting to force unsafe < 14mm clearance clamps back to >= 14mm.
  assert.ok(solveEyewearSocket('worn_eyes',{lensClearanceMm:6}).lensClearanceMm>=14)
  assert.equal(worn.templeFoldDeg,0)
  assert.equal(worn.pinchAnchor,null)

  const slid=solveEyewearSocket('slid_nose')
  assert.equal(slid.attachBone,'head')
  near(slid.localPos[1]-worn.localPos[1],-0.014,1e-6)
  near(slid.localPos[2]-worn.localPos[2],0.012,1e-6)
  near(slid.localEulerDeg[0],11,1e-6)
  assert.ok(slid.lensClearanceMm>worn.lensClearanceMm)

  const perched=solveEyewearSocket('perched_hair')
  assert.equal(perched.attachBone,'head')
  assert.ok(perched.localPos[1]>worn.localPos[1]+0.06)
  assert.ok(perched.localEulerDeg[0]<-30)
  assert.equal(perched.templeFoldDeg,0)

  const left=solveEyewearSocket('hand_pinch_l')
  const right=solveEyewearSocket('hand_pinch_r')
  assert.equal(left.attachBone,'hand_l')
  assert.equal(right.attachBone,'hand_r')
  assert.ok(left.templeFoldDeg>0&&left.templeFoldDeg<90)
  assert.equal(left.templeFoldDeg,right.templeFoldDeg)
  for(const sock of [left,right]){
    assert.ok(sock.pinchAnchor)
    assert.ok(EPIC_BONES.has(sock.pinchAnchor.thumbBone))
    assert.ok(EPIC_BONES.has(sock.pinchAnchor.indexBone))
    assert.ok(finiteVec(sock.pinchAnchor.thumbTip))
    assert.ok(finiteVec(sock.pinchAnchor.indexTip))
    assert.ok(finiteVec(sock.pinchAnchor.gripNormal))
    near(Math.hypot(...sock.pinchAnchor.gripNormal),1,1e-5)
  }
  near(left.localPos[0],-right.localPos[0],1e-6)
  near(left.pinchAnchor.thumbTip[0],-right.pinchAnchor.thumbTip[0],1e-6)
})

test('blendEyewearStates smoothly interpolates endpoints, midpoints, and cross-bone hand pinch transitions',()=>{
  const a=solveEyewearSocket('worn_eyes')
  const b=solveEyewearSocket('slid_nose')
  const start=blendEyewearStates('worn_eyes','slid_nose',0)
  const mid=blendEyewearStates('worn_eyes','slid_nose',0.5)
  const end=blendEyewearStates('worn_eyes','slid_nose',1)

  assert.deepEqual(start.localPos,a.localPos)
  assert.deepEqual(end.localPos,b.localPos)
  near(mid.localPos[1],(a.localPos[1]+b.localPos[1])/2,1e-6)
  near(mid.localPos[2],(a.localPos[2]+b.localPos[2])/2,1e-6)
  near(mid.localEulerDeg[0],(a.localEulerDeg[0]+b.localEulerDeg[0])/2,1e-6)

  const toHand=blendEyewearStates('worn_eyes','hand_pinch_r',0.75)
  assert.equal(toHand.attachBone,'hand_r')
  assert.equal(toHand.boneBlend.fromBone,'head')
  assert.equal(toHand.boneBlend.toBone,'hand_r')
  assert.ok(toHand.pinchAnchor&&toHand.pinchAnchor.weight>0.5)
  assert.ok(finiteVec(toHand.localPos)&&finiteVec(toHand.localEulerDeg))
})

test('all 7 Douyin prop socket families and variants match Epic MetaHuman bones and physics metadata',()=>{
  const families=['wings_back','choker_collar','wrist_cuffs','earrings','handbag','smartphone','wine_glass']
  assert.deepEqual(Object.keys(DOUYIN_PROP_SOCKETS),families)

  const wings=resolvePropSocket('wings_back')
  assert.equal(wings.attachBone,'spine_05')
  assert.ok(wings.spring.damping>0&&wings.spring.stiffness>0)
  near(wings.roots.left.localPos[0],-wings.roots.right.localPos[0],1e-6)

  const choker=resolvePropSocket('choker_collar','bell')
  assert.equal(choker.attachBone,'neck_01')
  assert.ok(choker.contourRadiusMm>40&&choker.pendantOffset[2]>0.04)

  assert.equal(resolvePropSocket('wrist_cuffs','left').attachBone,'hand_l')
  assert.equal(resolvePropSocket('wrist_cuffs','right').attachBone,'hand_r')
  assert.deepEqual(resolvePropSocket('wrist_cuffs','pair').attachBones,['hand_l','hand_r'])

  const earrings=resolvePropSocket('earrings','drop')
  assert.equal(earrings.attachBone,'head')
  near(earrings.anchors.left.localPos[0],-earrings.anchors.right.localPos[0],1e-6)
  assert.ok(earrings.pendulum.damping>0&&earrings.pendulum.gravity>9)

  assert.equal(resolvePropSocket('handbag','shoulder_strap').attachBone,'clavicle_r')
  assert.equal(resolvePropSocket('handbag','elbow_crook').attachBone,'lowerarm_r')
  assert.equal(resolvePropSocket('handbag','hand_carry').attachBone,'hand_r')
  assert.equal(resolvePropSocket('handbag','shoulder_strap',{side:'l'}).attachBone,'clavicle_l')

  const selfie=resolvePropSocket('smartphone','selfie_grip')
  const mirror=resolvePropSocket('smartphone','mirror_shot')
  assert.equal(selfie.attachBone,'hand_r')
  assert.equal(mirror.attachBone,'hand_l')
  for(const phone of [selfie,mirror]){
    assert.equal(typeof phone.screenGlow.color,'string')
    assert.ok(phone.screenGlow.intensity>0)
    assert.ok(phone.screenGlow.fovDeg>=45&&phone.screenGlow.fovDeg<=110)
  }

  const glassL=resolvePropSocket('wine_glass','stem_hold_l')
  const glassR=resolvePropSocket('wine_glass','stem_hold_r')
  assert.equal(glassL.attachBone,'hand_l')
  assert.equal(glassR.attachBone,'hand_r')
  assert.ok(glassR.bowl.radius>0&&glassR.bowl.height>0)

  for(const [id,family] of Object.entries(DOUYIN_PROP_SOCKETS)){
    for(const variant of Object.keys(family.variants)){
      const s=resolvePropSocket(id,variant)
      assert.ok(EPIC_BONES.has(s.attachBone),`Non-Epic bone ${s.attachBone} on ${id}.${variant}`)
      assert.ok(finiteVec(s.localPos)&&finiteVec(s.localEulerDeg))
    }
  }
})

test('solveLiquidSurface stays strictly world-horizontal across 0/20/40 deg tilts and flags spillRisk past critical tilt',()=>{
  const basePose={bowlCenter:[0.12,1.18,0.28],bowlRadius:0.042,bowlHeight:0.095,rimRadius:0.034}

  for(const tiltDeg of [0,20,40]){
    const res=solveLiquidSurface({...basePose,eulerDeg:[tiltDeg,0,0]},0.38,[0,0,0])
    assert.deepEqual(res.surfaceNormal,[0,1,0])
    assert.equal(res.spillRisk,false,`unexpected spillRisk at ${tiltDeg} deg`)
    assert.ok(res.meniscusHeightMm>0)
    // Clip plane satisfies n . p + d = 0 on liquidOrigin and clips strictly above liquidY.
    const onPlane=res.clipPlane[0]*res.liquidOrigin[0]+res.clipPlane[1]*res.liquidOrigin[1]+res.clipPlane[2]*res.liquidOrigin[2]+res.clipPlane[3]
    near(onPlane,0,1e-6)
    near(res.clipPlane[3],-res.liquidY,1e-6)
  }

  // Critical tilt for fill=0.38, H=0.095, rimR=0.034 is ~60 deg; 70 deg must flag spillRisk.
  const spilled=solveLiquidSurface({...basePose,eulerDeg:[70,0,0]},0.38,[0,0,0])
  assert.deepEqual(spilled.surfaceNormal,[0,1,0])
  assert.equal(spilled.spillRisk,true)
  assert.ok(spilled.rimClearanceMm<=0)

  // Slosh acceleration tilts surfaceNormal physically and stays bounded under extreme input.
  const slosh=solveLiquidSurface({...basePose,eulerDeg:[0,0,0]},0.38,[4.0,0,0])
  assert.ok(slosh.surfaceNormal[0]>0&&slosh.surfaceNormal[1]>0.8)
  near(Math.hypot(...slosh.surfaceNormal),1,1e-5)

  const extreme=solveLiquidSurface({...basePose,eulerDeg:[0,0,0]},0.38,[999,-999,500])
  near(Math.hypot(...extreme.surfaceNormal),1,1e-5)
  assert.ok(extreme.surfaceNormal[1]>=Math.cos(35.1*Math.PI/180))
})

test('wineLiquidGLSL implements plane discard, Beer-Lambert absorption, meniscus, and zero sampler2D slots',()=>{
  assert.ok(wineLiquidGLSL.includes('discard'))
  assert.ok(wineLiquidGLSL.includes('dot(vWorldPos - uLiquidOrigin, uLiquidNormal)'))
  assert.ok(wineLiquidGLSL.includes('exp(-uAbsorption'))
  assert.ok(wineLiquidGLSL.includes('uMeniscusHeight'))
  assert.equal(/sampler2D/i.test(wineLiquidGLSL),false,'wineLiquidGLSL must declare zero sampler2D slots')
})

test('fitDouyinHeadwear and applyDouyinHeadwearCPU handle none, band, clawClip, and cap accurately',()=>{
  assert.deepEqual(HEADWEAR_MODES,['none','cap','band','clawClip'])

  // 1. none -> exact zero delta
  const noneFit=fitDouyinHeadwear('none')
  const samplePos=[0.04,1.69,0.03]
  const sampleRoot=[0.03,1.67,0.02]
  assert.deepEqual(applyDouyinHeadwearCPU(samplePos,sampleRoot,noneFit),samplePos)

  // 2. band -> compresses inside band plane, monotonic falloff, zero far outside, zero NaN at scalpOrigin
  const bandFit=fitDouyinHeadwear('band',{pressDepth:0.016,bandHalfWidth:0.020})
  const origin=bandFit.scalpOrigin
  // Crown hair sitting directly on the headband plane (radLen ~ 0.117m -> compresses by full 16mm)
  const insideBand=[0,1.725,0.0346]
  const insideOut=applyDouyinHeadwearCPU(insideBand,[0,1.71,0.03],bandFit)
  const rBefore=Math.hypot(insideBand[0]-origin[0],insideBand[1]-origin[1],insideBand[2]-origin[2])
  const rAfter=Math.hypot(insideOut[0]-origin[0],insideOut[1]-origin[1],insideOut[2]-origin[2])
  near(rBefore-rAfter,0.016,0.0005)

  // Point shifted 1 half-width off the band plane compresses smoothly less than band center.
  const bn=bandFit.bandNormal
  const edgeBand=[insideBand[0]+bn[0]*0.020,insideBand[1]+bn[1]*0.020,insideBand[2]+bn[2]*0.020]
  const edgeOut=applyDouyinHeadwearCPU(edgeBand,[0,1.71,0.03],bandFit)
  const edgeDelta=Math.hypot(edgeOut[0]-edgeBand[0],edgeOut[1]-edgeBand[1],edgeOut[2]-edgeBand[2])
  assert.ok(edgeDelta>0.002&&edgeDelta<0.015,`expected smooth Hermite mid-falloff, got ${edgeDelta}`)

  // Forehead fringe far in front of band plane must have exact zero displacement.
  const farFront=[0.01,1.64,0.11]
  assert.deepEqual(applyDouyinHeadwearCPU(farFront,[0.01,1.67,0.07],bandFit),farFront)
  // Rear occiput far behind band plane must also stay voluminous (zero displacement).
  const farBack=[0.02,1.65,-0.10]
  assert.deepEqual(applyDouyinHeadwearCPU(farBack,[0.02,1.66,-0.07],bandFit),farBack)
  // Singularity check at exact scalpOrigin produces zero NaN.
  const atOrigin=applyDouyinHeadwearCPU(origin,origin,bandFit)
  assert.ok(finiteVec(atOrigin))

  // 3. clawClip -> calibrated occipital world (0,1.565,-0.095) and head-local (0,0.015,-0.095)
  const clipWorld=fitDouyinHeadwear('clawClip',{clipTightness:0.75})
  near(clipWorld.clipOrigin[0],0,1e-6)
  near(clipWorld.clipOrigin[1],1.565,1e-6)
  near(clipWorld.clipOrigin[2],-0.095,1e-6)

  const clipLocal=fitDouyinHeadwear('clawClip',{},{space:'head'})
  near(clipLocal.clipOrigin[1],0.015,1e-6)
  near(clipLocal.clipOrigin[2],-0.095,1e-6)

  // Posterior strand near clip gathers inward toward clipOrigin.
  const backRoot=[0.055,1.62,-0.065]
  const backStrand=[0.048,1.575,-0.108]
  const gathered=applyDouyinHeadwearCPU(backStrand,backRoot,clipWorld)
  const distBefore=Math.hypot(backStrand[0]-clipWorld.clipOrigin[0],backStrand[1]-clipWorld.clipOrigin[1],backStrand[2]-clipWorld.clipOrigin[2])
  const distAfter=Math.hypot(gathered[0]-clipWorld.clipOrigin[0],gathered[1]-clipWorld.clipOrigin[1],gathered[2]-clipWorld.clipOrigin[2])
  assert.ok(distAfter<distBefore-0.012,`expected inward clawClip gathering, got ${distBefore} -> ${distAfter}`)
  assert.ok(Math.abs(gathered[0])<Math.abs(backStrand[0]))

  // Long tail emerging past the clip fans outward when fanSpread > 0.
  const clipNoFan=fitDouyinHeadwear('clawClip',{clipTightness:0.75,fanSpread:0})
  const tailTip=[0.055,1.49,-0.145]
  const fanned=applyDouyinHeadwearCPU(tailTip,backRoot,clipWorld)
  const unfanned=applyDouyinHeadwearCPU(tailTip,backRoot,clipNoFan)
  assert.ok(Math.abs(fanned[0])>Math.abs(unfanned[0])+0.005,'tail strands should fan outward past clip')
  assert.ok(fanned[2]<unfanned[2]-0.005,'tail strands should fan backward away from nape')

  // Front curtain bangs stay untouched by rear occipital claw clip.
  const frontBangRoot=[0.03,1.65,0.09]
  const frontBangTip=[0.035,1.56,0.105]
  assert.deepEqual(applyDouyinHeadwearCPU(frontBangTip,frontBangRoot,clipWorld),frontBangTip)

  // 4. cap -> matches headwear.js fitHeadwear plane and compresses crown without disturbing long nape ends
  const capFit=fitDouyinHeadwear('cap',{tilt:4,height:55,ease:1.5,pressDepth:0.018})
  const refPlane={x:0,y:0,z:0,w:0,set(x,y,z,w){this.x=x;this.y=y;this.z=z;this.w=w;return this}}
  fitHeadwear(refPlane,{tilt:4,height:55,ease:1.5})
  near(capFit.capPlane[0],refPlane.x,1e-6)
  near(capFit.capPlane[1],refPlane.y,1e-6)
  near(capFit.capPlane[2],refPlane.z,1e-6)
  near(capFit.capPlane[3],refPlane.w,1e-6)

  const crownPt=[0.02,1.72,-0.01]
  const crownOut=applyDouyinHeadwearCPU(crownPt,[0.02,1.70,-0.01],capFit)
  assert.ok(crownOut[1]<crownPt[1]-0.010,'cap should compress crown hair')

  const lowTail=[0.02,1.42,-0.08]
  assert.deepEqual(applyDouyinHeadwearCPU(lowTail,[0.02,1.56,-0.08],capFit),lowTail)

  const uniforms=toDouyinHeadwearUniforms(clipWorld)
  assert.equal(uniforms.uDouyinHeadwearMode,3)
  assert.ok(douyinHeadwearGLSL.includes('vec3 applyDouyinHeadwear('))
  assert.equal(/sampler2D/i.test(douyinHeadwearGLSL),false)
})

test('legacy prop-sockets exports remain backwards-compatible',()=>{
  assert.equal(eyewearStates.length,5)
  assert.equal(eyewearSocket('perched_hair').state,'perched_hair')
  assert.ok(propSockets.wings_back)
  assert.equal(wineGlassLiquid(1.0,1.2).visible,true)
  assert.equal(wineGlassLiquid(1.4,1.2).visible,false)
})
