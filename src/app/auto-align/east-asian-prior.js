// East Asian craniofacial photo-fitting prior (FaceVerse-inspired East Asian
// youthful 3DMM subspace + HRN-inspired 3-tier coarse -> mid -> fine solver).
// Pure ES module (browser + Node safe, zero node:* imports).

import {
  DOUYIN_PROFILE_VERSION,
  douyinProfileControls,
  normalizeDouyinProfile,
  validateDouyinProfile
} from '../../head/douyin-profile.js'

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const finite=(v,fallback)=>Number.isFinite(v)?v:fallback
const mix=(a,b,t)=>a+(b-a)*clamp(t,0,1)
const round=v=>Math.round(v*100)/100
const round4=v=>Math.round(v*10000)/10000

// Standard MediaPipe 478 FaceLandmarker indices aligned with Humanoit's
// src/app/auto-align/features.js and face-outline.js conventions.
const LM={
  trichion:[10,151],
  glabella:[9,8,168],
  sellion:[168,6],
  bridgeMid:[6,197,195],
  noseTip:[1,4],
  subnasale:[2,164],
  upperLipTop:[0],
  upperLipInner:[13],
  lowerLipInner:[14],
  lowerLipBottom:[17],
  pogonion:[175,199,152],
  menton:[152,175],
  // Bilateral pairs: [subjectRight, subjectLeft]
  bizygomatic:[[234,93,123],[454,323,352]],
  bigonial:[[172,136,58],[397,365,288]],
  chinFlank:[[148,176,149],[377,400,378]],
  eyeOuter:[[33],[263]],
  eyeInner:[[133],[362]],
  eyeUpper:[[159],[386]],
  eyeLower:[[145],[374]],
  browInner:[[107],[336]],
  browArch:[[105],[334]],
  browOuter:[[70],[300]],
  alarWing:[[129,49,98],[358,279,327]],
  mouthCorner:[[61],[291]]
}

function makeArchetype(spec){
  const normalized=normalizeDouyinProfile({preset:spec.preset,controls:spec.controls})
  validateDouyinProfile(normalized)
  return Object.freeze({
    id:spec.id,
    preset:normalized.preset,
    label:spec.label,
    zh:spec.zh,
    summary:spec.summary,
    targetRatios:Object.freeze({
      ...spec.targetRatios,
      facialThirds:Object.freeze({...spec.targetRatios.facialThirds})
    }),
    controls:Object.freeze({...normalized.controls}),
    anatomyBias:Object.freeze({...spec.anatomyBias}),
    douyinBeauty:Object.freeze({...spec.douyinBeauty})
  })
}

// Four calibrated East Asian / Chinese youthful beauty archetypes.
// All control values strictly satisfy src/head/douyin-profile.js bounds [0..100].
export const EAST_ASIAN_ARCHETYPES=Object.freeze({
  pureYouth:makeArchetype({
    id:'pureYouth',
    preset:'pure-youth',
    label:'Pure Youth',
    zh:'纯欲幼态短鹅蛋脸',
    summary:'Short youthful oval (1:0.94:0.91), plump apple cheeks, rounded soft U-chin, soft aegyo-sal, zero nasolabial depth.',
    targetRatios:{
      facialThirds:{upper:0.3509,mid:0.3298,lower:0.3193},
      faceAspectRatio:1.28,
      jawTaperRatio:0.76,
      chinRoundness:0.74,
      eyeToFaceWidthRatio:0.218,
      canthalTiltDeg:3.0,
      intercanthalRatio:1.03,
      noseBridgeRatio:0.228,
      noseWidthRatio:0.228,
      philtrumRatio:0.195,
      lipWidthRatio:0.352,
      lipFullnessRatio:0.368,
      eLineOffsetMm:-2.0
    },
    controls:{
      juvenile:88,vLine:72,cranialFullness:78,appleCheek:84,
      eyeOpenness:80,eyeSpacing:52,browStraight:78,
      noseBridge:62,noseTipLift:74,lipPlump:68,jawSoftness:86,
      shortPhiltrum:72,nasalBaseSupport:68,chinRoundness:78,chinPointedness:24,
      aegyoSal:74,doubleLid:64,outerCanthusSoft:62,eyeSphereScale:74
    },
    anatomyBias:{apple:10,chinPad:8,cornerRise:6,lipPeak:6,bow:4,tipLift:4},
    douyinBeauty:{douyinBeauty:0.9,douyinCG:94,creaseErase:96,aegyoSal:86,lipGlow:84}
  }),
  softV:makeArchetype({
    id:'softV',
    preset:'soft-v',
    label:'Soft V',
    zh:'温柔小V脸',
    summary:'Tapered gentle V-line without snake-chin, elevated nasal base, balanced Ricketts E-line.',
    targetRatios:{
      facialThirds:{upper:0.3425,mid:0.3356,lower:0.3219},
      faceAspectRatio:1.34,
      jawTaperRatio:0.71,
      chinRoundness:0.58,
      eyeToFaceWidthRatio:0.212,
      canthalTiltDeg:4.0,
      intercanthalRatio:1.0,
      noseBridgeRatio:0.242,
      noseWidthRatio:0.222,
      philtrumRatio:0.205,
      lipWidthRatio:0.358,
      lipFullnessRatio:0.34,
      eLineOffsetMm:-2.2
    },
    controls:{
      juvenile:76,vLine:84,cranialFullness:70,appleCheek:70,
      eyeOpenness:72,eyeSpacing:50,browStraight:66,
      noseBridge:70,noseTipLift:68,lipPlump:62,jawSoftness:76,
      shortPhiltrum:62,nasalBaseSupport:76,chinRoundness:60,chinPointedness:44,
      aegyoSal:62,doubleLid:66,outerCanthusSoft:46,eyeSphereScale:68
    },
    anatomyBias:{noseBase:8,paranasal:8,taper:8,chinPad:4,tipRound:4},
    douyinBeauty:{douyinBeauty:0.86,douyinCG:92,creaseErase:94,aegyoSal:78,lipGlow:78}
  }),
  guofengJade:makeArchetype({
    id:'guofengJade',
    preset:'k-beauty',
    label:'Guofeng Jade',
    zh:'国风温婉玉面',
    summary:'Classic smooth oval contour, refined straight nose bridge, delicate almond eyes, gentle M-lip.',
    targetRatios:{
      facialThirds:{upper:0.3378,mid:0.3378,lower:0.3244},
      faceAspectRatio:1.35,
      jawTaperRatio:0.75,
      chinRoundness:0.68,
      eyeToFaceWidthRatio:0.206,
      canthalTiltDeg:5.0,
      intercanthalRatio:1.0,
      noseBridgeRatio:0.248,
      noseWidthRatio:0.218,
      philtrumRatio:0.21,
      lipWidthRatio:0.348,
      lipFullnessRatio:0.332,
      eLineOffsetMm:-2.1
    },
    controls:{
      juvenile:74,vLine:68,cranialFullness:72,appleCheek:68,
      eyeOpenness:68,eyeSpacing:50,browStraight:62,
      noseBridge:74,noseTipLift:58,lipPlump:60,jawSoftness:84,
      shortPhiltrum:58,nasalBaseSupport:70,chinRoundness:72,chinPointedness:28,
      aegyoSal:54,doubleLid:60,outerCanthusSoft:38,eyeSphereScale:62
    },
    anatomyBias:{dorsum:8,bridgeSpan:-6,bow:8,lipPeak:8,chinPad:5,outerCanthus:3},
    douyinBeauty:{douyinBeauty:0.84,douyinCG:92,creaseErase:94,aegyoSal:68,lipGlow:72}
  }),
  coolIdol:makeArchetype({
    id:'coolIdol',
    preset:'soft-v',
    label:'Cool Idol',
    zh:'清冷甜酷网红',
    summary:'Slightly sharper idol contour, lifted outer eye tail, higher refined nose tip, fuller glossy lip with strict E-line guard.',
    targetRatios:{
      facialThirds:{upper:0.3448,mid:0.3345,lower:0.3207},
      faceAspectRatio:1.37,
      jawTaperRatio:0.70,
      chinRoundness:0.53,
      eyeToFaceWidthRatio:0.222,
      canthalTiltDeg:7.2,
      intercanthalRatio:0.97,
      noseBridgeRatio:0.246,
      noseWidthRatio:0.215,
      philtrumRatio:0.198,
      lipWidthRatio:0.366,
      lipFullnessRatio:0.388,
      eLineOffsetMm:-2.4
    },
    controls:{
      juvenile:70,vLine:86,cranialFullness:74,appleCheek:64,
      eyeOpenness:78,eyeSpacing:48,browStraight:72,
      noseBridge:80,noseTipLift:78,lipPlump:76,jawSoftness:68,
      shortPhiltrum:68,nasalBaseSupport:74,chinRoundness:52,chinPointedness:48,
      aegyoSal:66,doubleLid:74,outerCanthusSoft:24,eyeSphereScale:72
    },
    anatomyBias:{outerCanthus:8,tipRound:8,tipLift:6,dorsum:6,lipPeak:8,upperRoll:5},
    douyinBeauty:{douyinBeauty:0.88,douyinCG:91,creaseErase:93,aegyoSal:76,lipGlow:90}
  })
})

const SUBSPACE_BOUNDS={
  upperThird:[0.30,0.39],
  midThird:[0.29,0.37],
  lowerThird:[0.27,0.36],
  faceAspectRatio:[1.18,1.46],
  jawTaperRatio:[0.64,0.84],
  chinRoundness:[0.44,0.84],
  eyeToFaceWidthRatio:[0.175,0.255],
  canthalTiltDeg:[-2,12],
  intercanthalRatio:[0.85,1.22],
  noseBridgeRatio:[0.19,0.29],
  noseWidthRatio:[0.19,0.295],
  philtrumRatio:[0.16,0.28],
  lipWidthRatio:[0.30,0.43],
  lipFullnessRatio:[0.22,0.46],
  noseTipProjectionRatio:[0.10,0.21],
  orbitalRecessionRatio:[0.0,0.055]
}

function getPoint(landmarks,index){
  if(!Array.isArray(landmarks)||index<0||index>=landmarks.length)return null
  const p=landmarks[index]
  if(!p||typeof p!=='object')return null
  const x=Number(p.x),y=Number(p.y)
  if(!Number.isFinite(x)||!Number.isFinite(y))return null
  if(p.confidence!==undefined&&(!Number.isFinite(p.confidence)||p.confidence<=0))return null
  const hasZ=p.z!==undefined&&p.z!==null&&Number.isFinite(Number(p.z))
  return {x,y,z:hasZ?Number(p.z):0,hasZ}
}

function firstValid(landmarks,indices){
  for(const idx of indices){
    const p=getPoint(landmarks,idx)
    if(p)return p
  }
  return null
}

function pairValid(landmarks,[rightIds,leftIds]){
  const right=firstValid(landmarks,rightIds)
  const left=firstValid(landmarks,leftIds)
  return right&&left?{right,left}:null
}

function countValidLandmarks(landmarks){
  if(!Array.isArray(landmarks))return 0
  let count=0
  for(let i=0;i<landmarks.length;i++)if(getPoint(landmarks,i))count++
  return count
}

function estimateDepthReliefFactor(landmarks){
  const nose=firstValid(landmarks,LM.noseTip)
  const cheeks=pairValid(landmarks,LM.bizygomatic)
  if(!nose||!cheeks||!nose.hasZ||!cheeks.left.hasZ||!cheeks.right.hasZ)return 1
  const span=Math.hypot(cheeks.left.x-cheeks.right.x,cheeks.left.y-cheeks.right.y)
  if(span<1e-5)return 1
  const cheekZ=0.5*(cheeks.left.z+cheeks.right.z)
  const relief=Math.abs(nose.z-cheekZ)/span
  if(relief<1e-3)return 1
  // Calibrated nominal nose-to-zygoma relief ratio on East Asian faces (~0.34).
  return clamp(relief/0.34,0.85,1.22)
}

// Analytical pinhole smartphone wide-angle lens compensation.
// 24-35mm selfie lenses inflate foreground nose width/length/depth and narrow
// peripheral cheekbones/temples/ears compared to a 75-85mm studio portrait lens.
export function estimatePerspectiveCompensation(landmarks,focalMm=35){
  const f=clamp(finite(Number(focalMm),35),14,200)
  const referenceFocalMm=75
  const comp=clamp((referenceFocalMm-f)/50,0,1)
  const depthFactor=estimateDepthReliefFactor(landmarks)

  // Analytical pinhole magnification ratio between focalMm and 75mm reference at
  // constant head framing (working distance D ~= 13.5 * focalMm, nose relief dz ~= 36mm).
  const dz=36*depthFactor
  const dF=Math.max(dz+40,13.5*f)
  const dRef=13.5*referenceFocalMm
  const magF=dF/(dF-dz)
  const magRef=dRef/(dRef-dz)
  const rawPinhole=magRef/magF
  const pinholeRatio=comp===0?1:clamp(mix(1,rawPinhole,Math.min(1,comp*1.05)),0.76,1)

  const c=comp*depthFactor
  return {
    focalMm:round(f),
    referenceFocalMm,
    comp:round4(comp),
    depthFactor:round4(depthFactor),
    pinholeRatio:round4(pinholeRatio),
    noseWidthScale:round4(1/(1+0.16*c)),
    noseLengthScale:round4(1/(1+0.10*c)),
    noseDepthScale:round4(1/(1+0.18*c)),
    lipWidthScale:round4(1/(1+0.055*c)),
    cheekWidthScale:round4(1+0.07*c),
    templeWidthScale:round4(1+0.11*c),
    jawWidthScale:round4(1+0.06*c),
    eyeSpanScale:round4(1+0.025*c)
  }
}

function buildFaceFrame(landmarks){
  const innerEyes=pairValid(landmarks,LM.eyeInner)
  const outerEyes=pairValid(landmarks,LM.eyeOuter)
  const cheeks=pairValid(landmarks,LM.bizygomatic)
  const horizPair=innerEyes||outerEyes||cheeks
  const top=firstValid(landmarks,LM.trichion)||firstValid(landmarks,LM.glabella)||firstValid(landmarks,LM.sellion)
  const bottom=firstValid(landmarks,LM.menton)
  if(!horizPair||!top||!bottom)return null

  const dx=horizPair.left.x-horizPair.right.x
  const dy=horizPair.left.y-horizPair.right.y
  const hLen=Math.hypot(dx,dy)
  if(hLen<1e-6)return null
  const rx=dx/hLen,ry=dy/hLen

  let ux=-ry,uy=rx
  const vx=top.x-bottom.x,vy=top.y-bottom.y
  if(ux*vx+uy*vy<0){ux=-ux;uy=-uy}
  const vLen=Math.hypot(vx,vy)
  if(vLen<1e-6)return null

  const ox=0.5*(horizPair.left.x+horizPair.right.x)
  const oy=0.5*(horizPair.left.y+horizPair.right.y)
  return {
    projX:p=>(p.x-ox)*rx+(p.y-oy)*ry,
    projY:p=>(p.x-ox)*ux+(p.y-oy)*uy
  }
}

// Signed perpendicular distance (mm) from anterior lip surface to Ricketts E-line
// (Pronasale -> soft-tissue Pogonion). Negative = behind E-line (refined); Positive = protruding.
function computeELineMm(nose,chin,lips,getFwd,getUp,mmPerUnit){
  if(!nose||!chin||!lips.length||!Number.isFinite(mmPerUnit)||mmPerUnit<=0)return null
  const nFwd=getFwd(nose)*mmPerUnit,nUp=getUp(nose)*mmPerUnit
  const pFwd=getFwd(chin)*mmPerUnit,pUp=getUp(chin)*mmPerUnit
  const nx=nUp-pUp,ny=-(nFwd-pFwd)
  const len=Math.hypot(nx,ny)
  if(len<1e-3||nx<=0)return null
  let worst=-Infinity
  for(const lip of lips){
    const lFwd=getFwd(lip)*mmPerUnit,lUp=getUp(lip)*mmPerUnit
    const signed=((lFwd-pFwd)*nx+(lUp-pUp)*ny)/len
    if(signed>worst)worst=signed
  }
  return Number.isFinite(worst)?round(clamp(worst,-18,18)):null
}

function extractSideProfileMetrics(sideLandmarks,options={}){
  const warnings=[]
  if(!Array.isArray(sideLandmarks)||sideLandmarks.length===0){
    return {valid:false,warnings:['Empty side landmarks']}
  }
  const nose=firstValid(sideLandmarks,LM.noseTip)
  const subnasale=firstValid(sideLandmarks,LM.subnasale)
  const sellion=firstValid(sideLandmarks,LM.sellion)||firstValid(sideLandmarks,LM.glabella)
  const glabella=firstValid(sideLandmarks,LM.glabella)||sellion
  const trichion=firstValid(sideLandmarks,LM.trichion)
  const menton=firstValid(sideLandmarks,LM.menton)
  const pogonion=firstValid(sideLandmarks,LM.pogonion)||menton
  const lips=[
    firstValid(sideLandmarks,LM.upperLipTop),
    firstValid(sideLandmarks,LM.lowerLipBottom),
    firstValid(sideLandmarks,LM.upperLipInner),
    firstValid(sideLandmarks,LM.lowerLipInner)
  ].filter(Boolean)

  if(!nose||!sellion||!menton){
    return {valid:false,warnings:['Side profile missing nose/sellion/chin anchor landmarks']}
  }

  const faceHeightMm=finite(Number(options.faceHeightMm),185)
  const upSign=sellion.y>menton.y?1:-1
  const fullHeight=trichion?Math.abs(trichion.y-menton.y):0
  const lowerTwoThirds=Math.abs(sellion.y-menton.y)
  const heightSpan=fullHeight>1e-5?fullHeight:lowerTwoThirds
  if(heightSpan<1e-5){
    return {valid:false,warnings:['Degenerate vertical scale in side profile']}
  }
  const mmPerUnit=fullHeight>1e-5?faceHeightMm/fullHeight:(faceHeightMm*0.64)/lowerTwoThirds

  // Nose tip is always anatomically anterior to sellion/ear in a valid profile.
  const fwdRef=sellion
  const dxNose=nose.x-fwdRef.x
  if(Math.abs(dxNose)<heightSpan*0.015){
    warnings.push('Side profile nose projection is nearly frontal; yaw angle may be too small')
  }
  const fwdSign=dxNose>=0?1:-1
  const getFwd=p=>p.x*fwdSign
  const getUp=p=>p.y*upSign

  const eLineOffsetMm=computeELineMm(nose,pogonion,lips,getFwd,getUp,mmPerUnit)

  const refHeight=fullHeight>1e-5?fullHeight:lowerTwoThirds/0.64
  const noseTipProjectionRatio=subnasale
    ?round4(clamp((getFwd(nose)-getFwd(subnasale))/refHeight,0,0.35))
    :round4(clamp((getFwd(nose)-getFwd(sellion))/refHeight,0,0.35))

  // Positive nasalBaseDepthRatio means subnasale sits forward of glabella; negative means recessed midface.
  const nasalBaseDepthRatio=subnasale&&glabella
    ?round4(clamp((getFwd(subnasale)-getFwd(glabella))/refHeight,-0.15,0.18))
    :null

  // Chin projection relative to subnasale (negative = retrusive chin).
  const chinProjectionRatio=subnasale&&pogonion
    ?round4(clamp((getFwd(pogonion)-getFwd(subnasale))/refHeight,-0.20,0.12))
    :null

  // Nasolabial angle: angle between (subnasale -> noseTip) and (subnasale -> upperLipTop).
  let nasolabialAngleDeg=null
  const upperLip=firstValid(sideLandmarks,LM.upperLipTop)
  if(subnasale&&upperLip){
    const ax=getFwd(nose)-getFwd(subnasale),ay=getUp(nose)-getUp(subnasale)
    const bx=getFwd(upperLip)-getFwd(subnasale),by=getUp(upperLip)-getUp(subnasale)
    const na=Math.hypot(ax,ay),nb=Math.hypot(bx,by)
    if(na>1e-6&&nb>1e-6){
      const cos=clamp((ax*bx+ay*by)/(na*nb),-1,1)
      nasolabialAngleDeg=round(Math.acos(cos)*180/Math.PI)
    }
  }

  return {
    valid:true,
    warnings,
    eLineOffsetMm,
    noseTipProjectionRatio,
    nasalBaseDepthRatio,
    chinProjectionRatio,
    nasolabialAngleDeg
  }
}

// Compute normalized East Asian craniofacial ratios from MediaPipe 478 landmarks.
export function extractEastAsianMetrics(landmarks,options={}){
  const warnings=[]
  const landmarkCount=countValidLandmarks(landmarks)
  const focalMm=finite(Number(options.focalMm),35)
  const compensate=options.compensatePerspective!==false
  const perspectiveScale=compensate
    ?estimatePerspectiveCompensation(landmarks,focalMm)
    :estimatePerspectiveCompensation(landmarks,75)

  const invalidResult=(error)=>({
    valid:false,
    error,
    warnings:[...warnings,error],
    landmarkCount,
    coverage:0,
    perspectiveScale,
    facialThirds:null,
    faceAspectRatio:null,
    jawTaperRatio:null,
    chinRoundness:null,
    eyeToFaceWidthRatio:null,
    canthalTiltDeg:null,
    intercanthalRatio:null,
    noseBridgeRatio:null,
    noseWidthRatio:null,
    philtrumRatio:null,
    lipWidthRatio:null,
    lipFullnessRatio:null,
    eLineOffsetMm:null
  })

  if(!Array.isArray(landmarks)||landmarkCount<6){
    return invalidResult('Insufficient valid MediaPipe landmarks (need at least core face anchors)')
  }

  const frame=buildFaceFrame(landmarks)
  if(!frame){
    return invalidResult('Missing required face orientation anchors (eyes/cheeks or forehead/chin)')
  }
  const {projX,projY}=frame

  const trichion=firstValid(landmarks,LM.trichion)
  const glabella=firstValid(landmarks,LM.glabella)
  const sellion=firstValid(landmarks,LM.sellion)||glabella
  const noseTip=firstValid(landmarks,LM.noseTip)
  const subnasale=firstValid(landmarks,LM.subnasale)
  const menton=firstValid(landmarks,LM.menton)
  const pogonion=firstValid(landmarks,LM.pogonion)||menton

  const cheeks=pairValid(landmarks,LM.bizygomatic)
  const jaw=pairValid(landmarks,LM.bigonial)
  const chinFlank=pairValid(landmarks,LM.chinFlank)
  const eyeOuter=pairValid(landmarks,LM.eyeOuter)
  const eyeInner=pairValid(landmarks,LM.eyeInner)
  const eyeUpper=pairValid(landmarks,LM.eyeUpper)
  const eyeLower=pairValid(landmarks,LM.eyeLower)
  const browInner=pairValid(landmarks,LM.browInner)
  const browArch=pairValid(landmarks,LM.browArch)
  const browOuter=pairValid(landmarks,LM.browOuter)
  const alar=pairValid(landmarks,LM.alarWing)
  const mouthCorners=pairValid(landmarks,LM.mouthCorner)
  const upperLipTop=firstValid(landmarks,LM.upperLipTop)
  const lowerLipBottom=firstValid(landmarks,LM.lowerLipBottom)

  const topAnchor=trichion||glabella
  if(!topAnchor||!menton||!cheeks){
    return invalidResult('Missing bizygomatic width or vertical face height anchors')
  }

  const rawBizygomatic=Math.abs(projX(cheeks.left)-projX(cheeks.right))
  const bizygomatic=rawBizygomatic*perspectiveScale.cheekWidthScale
  const rawFaceHeight=projY(topAnchor)-projY(menton)
  if(bizygomatic<1e-5||rawFaceHeight<1e-5){
    return invalidResult('Degenerate face bounding dimensions')
  }

  // Track landmark group coverage for confidence estimation.
  let presentGroups=0
  const totalGroups=9
  const mark=ok=>{if(ok)presentGroups++}
  mark(Boolean(trichion&&glabella&&subnasale&&menton))
  mark(Boolean(cheeks))
  mark(Boolean(jaw))
  mark(Boolean(chinFlank))
  mark(Boolean(eyeOuter&&eyeInner))
  mark(Boolean(eyeUpper&&eyeLower))
  mark(Boolean(sellion&&noseTip&&alar))
  mark(Boolean(mouthCorners&&upperLipTop&&lowerLipBottom))
  mark(Boolean(browInner&&browArch&&browOuter))

  // 1. Facial thirds (upper : mid : lower normalized to sum 1.0)
  let facialThirds=null
  let faceHeight=rawFaceHeight
  if(trichion&&glabella&&subnasale&&menton){
    const upperRaw=Math.max(1e-5,projY(trichion)-projY(glabella))
    const midRaw=Math.max(1e-5,(projY(glabella)-projY(subnasale))*perspectiveScale.noseLengthScale)
    const lowerRaw=Math.max(1e-5,projY(subnasale)-projY(menton))
    const sum=upperRaw+midRaw+lowerRaw
    faceHeight=sum
    const upper=round4(upperRaw/sum)
    const mid=round4(midRaw/sum)
    const lower=round4(1-upper-mid)
    facialThirds={upper,mid,lower}
  }else{
    warnings.push('Partial facial-third anchors; facialThirds unavailable')
  }

  // 2. Face aspect ratio (height / bizygomatic width)
  const faceAspectRatio=round4(faceHeight/bizygomatic)

  // 3. Jaw taper ratio (bigonial / bizygomatic)
  let jawTaperRatio=null
  if(jaw){
    const bigonial=Math.abs(projX(jaw.left)-projX(jaw.right))*perspectiveScale.jawWidthScale
    jawTaperRatio=round4(bigonial/bizygomatic)
  }else{
    warnings.push('Missing bigonial jaw landmarks')
  }

  // 4. Chin roundness (curvature / width ratio in [0, 1])
  let chinRoundness=null
  if(chinFlank&&menton){
    const chinW=Math.abs(projX(chinFlank.left)-projX(chinFlank.right))*perspectiveScale.jawWidthScale
    const flankY=0.5*(projY(chinFlank.left)+projY(chinFlank.right))
    const chinDrop=Math.max(1e-5,flankY-projY(menton))
    const ratio=chinW/chinDrop
    chinRoundness=round4(clamp(ratio/(ratio+2.5),0,1))
  }else{
    warnings.push('Missing chin flank landmarks')
  }

  // 5-7. Eye metrics (eyeToFaceWidthRatio, canthalTiltDeg, intercanthalRatio, openness)
  let eyeToFaceWidthRatio=null,canthalTiltDeg=null,intercanthalRatio=null,eyeOpennessRatio=null
  if(eyeOuter&&eyeInner){
    const wR=Math.abs(projX(eyeInner.right)-projX(eyeOuter.right))
    const wL=Math.abs(projX(eyeOuter.left)-projX(eyeInner.left))
    const eyeW=0.5*(wR+wL)*perspectiveScale.eyeSpanScale
    if(eyeW>1e-5){
      eyeToFaceWidthRatio=round4(eyeW/bizygomatic)
      const intercanthal=Math.abs(projX(eyeInner.left)-projX(eyeInner.right))
      intercanthalRatio=round4(intercanthal/eyeW)

      const dxR=Math.max(1e-5,projX(eyeInner.right)-projX(eyeOuter.right))
      const dyR=projY(eyeOuter.right)-projY(eyeInner.right)
      const dxL=Math.max(1e-5,projX(eyeOuter.left)-projX(eyeInner.left))
      const dyL=projY(eyeOuter.left)-projY(eyeInner.left)
      const tilt=0.5*(Math.atan2(dyR,dxR)+Math.atan2(dyL,dxL))*180/Math.PI
      canthalTiltDeg=round(clamp(tilt,-25,25))

      if(eyeUpper&&eyeLower){
        const hR=Math.max(0,projY(eyeUpper.right)-projY(eyeLower.right))
        const hL=Math.max(0,projY(eyeUpper.left)-projY(eyeLower.left))
        eyeOpennessRatio=round4(0.5*(hR+hL)/eyeW)
      }
    }
  }else{
    warnings.push('Missing eye canthus landmarks')
  }

  // Auxiliary brow arch ratio (arch elevation above inner-outer chord / eye span)
  let browArchRatio=null
  if(browInner&&browArch&&browOuter){
    const archSide=(inn,arch,out)=>{
      const span=Math.max(1e-5,Math.abs(projX(out)-projX(inn)))
      const chordY=0.5*(projY(inn)+projY(out))
      return (projY(arch)-chordY)/span
    }
    browArchRatio=round4(0.5*(
      archSide(browInner.right,browArch.right,browOuter.right)+
      archSide(browInner.left,browArch.left,browOuter.left)
    ))
  }

  // 8-10. Nose & philtrum metrics
  let noseBridgeRatio=null,noseWidthRatio=null,philtrumRatio=null
  if(sellion&&noseTip){
    const bridgeLen=Math.max(0,(projY(sellion)-projY(noseTip))*perspectiveScale.noseLengthScale)
    noseBridgeRatio=round4(bridgeLen/faceHeight)
  }else{
    warnings.push('Missing nasal bridge landmarks')
  }

  if(alar){
    const noseW=Math.abs(projX(alar.left)-projX(alar.right))*perspectiveScale.noseWidthScale
    noseWidthRatio=round4(noseW/bizygomatic)
  }else{
    warnings.push('Missing alar wing landmarks')
  }

  if(subnasale&&upperLipTop&&menton){
    const lowerLen=Math.max(1e-5,projY(subnasale)-projY(menton))
    const philLen=Math.max(0,projY(subnasale)-projY(upperLipTop))
    philtrumRatio=round4(philLen/lowerLen)
  }else{
    warnings.push('Missing philtrum landmarks')
  }

  // 11-12. Lip metrics
  let lipWidthRatio=null,lipFullnessRatio=null
  if(mouthCorners){
    const lipW=Math.abs(projX(mouthCorners.left)-projX(mouthCorners.right))*perspectiveScale.lipWidthScale
    lipWidthRatio=round4(lipW/bizygomatic)
    if(upperLipTop&&lowerLipBottom&&lipW>1e-5){
      const lipH=Math.max(0,projY(upperLipTop)-projY(lowerLipBottom))
      lipFullnessRatio=round4(lipH/lipW)
    }
  }else{
    warnings.push('Missing mouth landmarks')
  }

  // 13. Ricketts E-line offset (mm) + 3D depth cues from side view (priority) or 3D z.
  let eLineOffsetMm=null
  let noseTipProjectionRatio=null
  let orbitalRecessionRatio=null
  const faceHeightMm=finite(Number(options.faceHeightMm),185)

  if(Array.isArray(options.sideLandmarks)&&options.sideLandmarks.length>0){
    const side=extractSideProfileMetrics(options.sideLandmarks,options)
    if(side.valid){
      eLineOffsetMm=side.eLineOffsetMm
      noseTipProjectionRatio=side.noseTipProjectionRatio
    }
  }

  if(noseTip&&noseTip.hasZ&&cheeks.left.hasZ&&cheeks.right.hasZ){
    const cheekZ=0.5*(cheeks.left.z+cheeks.right.z)
    const zSpan=Math.abs(noseTip.z-cheekZ)
    if(zSpan>rawFaceHeight*0.02){
      const fwdSign=noseTip.z>=cheekZ?1:-1
      const mmPerUnit=faceHeightMm/faceHeight
      const fwdAt=(p,isNoseTip=false)=>{
        const rel=(p.z-cheekZ)*fwdSign
        return isNoseTip?rel*perspectiveScale.noseDepthScale:rel
      }
      if(eLineOffsetMm===null&&pogonion?.hasZ){
        const lips=[upperLipTop,lowerLipBottom,firstValid(landmarks,LM.upperLipInner),firstValid(landmarks,LM.lowerLipInner)]
          .filter(p=>p&&p.hasZ)
        eLineOffsetMm=computeELineMm(
          noseTip,pogonion,lips,
          p=>fwdAt(p,p===noseTip),
          projY,mmPerUnit
        )
      }
      if(noseTipProjectionRatio===null&&subnasale?.hasZ){
        noseTipProjectionRatio=round4(clamp((fwdAt(noseTip,true)-fwdAt(subnasale))/faceHeight,0,0.35))
      }
      if(glabella?.hasZ&&eyeInner&&eyeInner.left.hasZ&&eyeInner.right.hasZ){
        const eyeZ=0.5*(eyeInner.left.z+eyeInner.right.z)
        const recess=((glabella.z-eyeZ)*fwdSign)/faceHeight
        orbitalRecessionRatio=round4(clamp(recess,0,0.2))
      }
    }
  }

  return {
    valid:true,
    warnings,
    landmarkCount,
    coverage:round4(presentGroups/totalGroups),
    perspectiveScale,
    facialThirds,
    faceAspectRatio,
    jawTaperRatio,
    chinRoundness,
    eyeToFaceWidthRatio,
    canthalTiltDeg,
    intercanthalRatio,
    noseBridgeRatio,
    noseWidthRatio,
    philtrumRatio,
    lipWidthRatio,
    lipFullnessRatio,
    eLineOffsetMm,
    eyeOpennessRatio,
    browArchRatio,
    noseTipProjectionRatio,
    orbitalRecessionRatio
  }
}

function projectToEastAsianSubspace(raw,warnings){
  const clamped=[]
  const bound=(key,value,range)=>{
    if(!Number.isFinite(value))return null
    const next=clamp(value,range[0],range[1])
    if(Math.abs(next-value)>1e-4)clamped.push(key)
    return next
  }

  let facialThirds=null
  if(raw.facialThirds){
    const u=bound('facialThirds.upper',raw.facialThirds.upper,SUBSPACE_BOUNDS.upperThird)
    const m=bound('facialThirds.mid',raw.facialThirds.mid,SUBSPACE_BOUNDS.midThird)
    const l=bound('facialThirds.lower',raw.facialThirds.lower,SUBSPACE_BOUNDS.lowerThird)
    const s=u+m+l
    const upper=round4(u/s),mid=round4(m/s)
    facialThirds={upper,mid,lower:round4(1-upper-mid)}
  }

  const out={
    facialThirds,
    faceAspectRatio:bound('faceAspectRatio',raw.faceAspectRatio,SUBSPACE_BOUNDS.faceAspectRatio),
    jawTaperRatio:bound('jawTaperRatio',raw.jawTaperRatio,SUBSPACE_BOUNDS.jawTaperRatio),
    chinRoundness:bound('chinRoundness',raw.chinRoundness,SUBSPACE_BOUNDS.chinRoundness),
    eyeToFaceWidthRatio:bound('eyeToFaceWidthRatio',raw.eyeToFaceWidthRatio,SUBSPACE_BOUNDS.eyeToFaceWidthRatio),
    canthalTiltDeg:bound('canthalTiltDeg',raw.canthalTiltDeg,SUBSPACE_BOUNDS.canthalTiltDeg),
    intercanthalRatio:bound('intercanthalRatio',raw.intercanthalRatio,SUBSPACE_BOUNDS.intercanthalRatio),
    noseBridgeRatio:bound('noseBridgeRatio',raw.noseBridgeRatio,SUBSPACE_BOUNDS.noseBridgeRatio),
    noseWidthRatio:bound('noseWidthRatio',raw.noseWidthRatio,SUBSPACE_BOUNDS.noseWidthRatio),
    philtrumRatio:bound('philtrumRatio',raw.philtrumRatio,SUBSPACE_BOUNDS.philtrumRatio),
    lipWidthRatio:bound('lipWidthRatio',raw.lipWidthRatio,SUBSPACE_BOUNDS.lipWidthRatio),
    lipFullnessRatio:bound('lipFullnessRatio',raw.lipFullnessRatio,SUBSPACE_BOUNDS.lipFullnessRatio),
    noseTipProjectionRatio:bound('noseTipProjectionRatio',raw.noseTipProjectionRatio,SUBSPACE_BOUNDS.noseTipProjectionRatio),
    orbitalRecessionRatio:bound('orbitalRecessionRatio',raw.orbitalRecessionRatio,SUBSPACE_BOUNDS.orbitalRecessionRatio),
    eyeOpennessRatio:Number.isFinite(raw.eyeOpennessRatio)?clamp(raw.eyeOpennessRatio,0.24,0.52):null,
    browArchRatio:Number.isFinite(raw.browArchRatio)?clamp(raw.browArchRatio,-0.08,0.28):null,
    eLineOffsetMm:Number.isFinite(raw.eLineOffsetMm)?raw.eLineOffsetMm:null
  }

  if(clamped.length){
    warnings.push(`Tier 1 subspace clamped outliers: ${clamped.join(', ')}`)
  }
  return {projected:out,clamped}
}

function selectClosestArchetype(projected){
  let bestId='pureYouth',bestDist=Infinity
  for(const [id,arch] of Object.entries(EAST_ASIAN_ARCHETYPES)){
    const t=arch.targetRatios
    let dist=0
    const add=(v,target,scale)=>{
      if(Number.isFinite(v))dist+=((v-target)/scale)**2
    }
    add(projected.faceAspectRatio,t.faceAspectRatio,0.06)
    add(projected.jawTaperRatio,t.jawTaperRatio,0.04)
    add(projected.chinRoundness,t.chinRoundness,0.12)
    add(projected.canthalTiltDeg,t.canthalTiltDeg,3.0)
    add(projected.lipFullnessRatio,t.lipFullnessRatio,0.045)
    add(projected.facialThirds?.lower,t.facialThirds.lower,0.025)
    add(projected.noseBridgeRatio,t.noseBridgeRatio,0.025)
    if(dist<bestDist){bestDist=dist;bestId=id}
  }
  return bestId
}

function sanitizeControlMap(obj){
  const out={}
  for(const [k,v] of Object.entries(obj)){
    out[k]=round(clamp(finite(Number(v),0),-100,100))
  }
  return out
}

// HRN-inspired 3-tier hierarchical East Asian craniofacial solver:
// Tier 1 (Coarse FaceVerse Prior) -> Tier 2 (Mid Feature Solve + Multi-View Fusion)
// -> Tier 3 (Fine Youthful Aesthetic Regularizer).
export function fitEastAsianHierarchy(input={},options={}){
  const cfg=input&&typeof input==='object'?input:{}
  const frontLandmarks=cfg.frontLandmarks??options.frontLandmarks??null
  const sideLandmarks=cfg.sideLandmarks??options.sideLandmarks??null
  const threeQuarterLandmarks=cfg.threeQuarterLandmarks??options.threeQuarterLandmarks??null
  const focalMm=clamp(finite(Number(cfg.focalMm??options.focalMm),35),14,200)
  const priorWeight=clamp(finite(Number(cfg.priorWeight??options.priorWeight),0.38),0,1)
  const requestedArchetype=cfg.archetype??options.archetype??null

  const warnings=[]
  const viewsUsed=[]

  const perspectiveScale=estimatePerspectiveCompensation(frontLandmarks,focalMm)
  const frontMetrics=frontLandmarks
    ?extractEastAsianMetrics(frontLandmarks,{focalMm,compensatePerspective:true})
    :extractEastAsianMetrics(null,{focalMm})

  const sideMetrics=sideLandmarks?extractSideProfileMetrics(sideLandmarks,options):null
  const threeQuarterMetrics=threeQuarterLandmarks
    ?extractSideProfileMetrics(threeQuarterLandmarks,options)
    :null

  if(frontMetrics.valid)viewsUsed.push('front')
  else if(frontLandmarks)warnings.push(...frontMetrics.warnings)
  else warnings.push('Missing frontLandmarks; falling back to archetype prior')

  if(threeQuarterMetrics?.valid)viewsUsed.push('threeQuarter')
  else if(threeQuarterLandmarks)warnings.push('threeQuarterLandmarks invalid or incomplete; ignored')

  if(sideMetrics?.valid)viewsUsed.push('side')
  else if(sideLandmarks)warnings.push('sideLandmarks invalid or incomplete; ignored')

  // Resolve archetype (explicit or auto-matched after Tier 1 projection).
  let archetypeId='pureYouth'
  if(requestedArchetype&&requestedArchetype!=='auto'){
    if(EAST_ASIAN_ARCHETYPES[requestedArchetype]){
      archetypeId=requestedArchetype
    }else{
      warnings.push(`Unknown archetype "${requestedArchetype}"; falling back to "pureYouth"`)
    }
  }

  // Fallback path when no view provides valid landmarks (zero NaN, structured warnings).
  if(viewsUsed.length===0){
    const arch=EAST_ASIAN_ARCHETYPES[archetypeId]
    const douyinProfile=validateDouyinProfile({preset:arch.preset,controls:arch.controls})
    const left=sanitizeControlMap({
      ...arch.anatomyBias,
      smileLine:0,dimple:0,chinGroove:0,chinCleft:0,chinSquare:0,rimDepth:0,glabellaDepth:0,hollow:0,canineHollow:0
    })
    const anatomyDeltas={
      left,
      right:{...left},
      values:sanitizeControlMap({browDepth:0,eyeDepth:0})
    }
    const douyinBeauty={
      enabled:true,
      douyinBeauty:arch.douyinBeauty.douyinBeauty,
      douyinCG:arch.douyinBeauty.douyinCG,
      creaseErase:arch.douyinBeauty.creaseErase,
      nasolabialSuppression:1,
      marionetteSuppression:1,
      nasolabialDepth:0,
      marionetteDepth:0,
      eLineProtrusion:round(Math.min(0,arch.targetRatios.eLineOffsetMm)),
      eLineGuardActive:false,
      smoothChinTransition:true
    }
    return {
      valid:false,
      archetype:archetypeId,
      metrics:null,
      perspectiveScale,
      douyinProfile,
      anatomyDeltas,
      douyinBeauty,
      quality:{viewsUsed,confidence:0,warnings}
    }
  }

  // ---- Tier 1: Coarse FaceVerse East Asian Subspace Projection ----
  const rawCombined=frontMetrics.valid?{...frontMetrics}:{
    facialThirds:null,faceAspectRatio:null,jawTaperRatio:null,chinRoundness:null,
    eyeToFaceWidthRatio:null,canthalTiltDeg:null,intercanthalRatio:null,
    noseBridgeRatio:null,noseWidthRatio:null,philtrumRatio:null,
    lipWidthRatio:null,lipFullnessRatio:null,eLineOffsetMm:null,
    eyeOpennessRatio:null,browArchRatio:null,noseTipProjectionRatio:null,orbitalRecessionRatio:null
  }

  // Fuse multi-view profile depth metrics (side > threeQuarter > front 3D z).
  const fuseProfile=(field)=>{
    let sum=0,wSum=0
    if(sideMetrics?.valid&&Number.isFinite(sideMetrics[field])){sum+=sideMetrics[field]*1.0;wSum+=1.0}
    if(threeQuarterMetrics?.valid&&Number.isFinite(threeQuarterMetrics[field])){sum+=threeQuarterMetrics[field]*0.55;wSum+=0.55}
    if(frontMetrics.valid&&Number.isFinite(frontMetrics[field])){sum+=frontMetrics[field]*0.30;wSum+=0.30}
    return wSum>0?sum/wSum:null
  }

  const fusedELineMm=fuseProfile('eLineOffsetMm')
  const fusedNoseTipProj=fuseProfile('noseTipProjectionRatio')
  const fusedNasalBase=fuseProfile('nasalBaseDepthRatio')
  const fusedChinProj=fuseProfile('chinProjectionRatio')
  const fusedNasolabialAngle=fuseProfile('nasolabialAngleDeg')

  if(fusedELineMm!==null)rawCombined.eLineOffsetMm=round(fusedELineMm)
  if(fusedNoseTipProj!==null)rawCombined.noseTipProjectionRatio=round4(fusedNoseTipProj)

  const {projected}=projectToEastAsianSubspace(rawCombined,warnings)
  if(!requestedArchetype||requestedArchetype==='auto'){
    archetypeId=selectClosestArchetype(projected)
  }
  const arch=EAST_ASIAN_ARCHETYPES[archetypeId]
  const target=arch.targetRatios
  const dataWeight=1-priorWeight

  const blendMetric=(key)=>Number.isFinite(projected[key])
    ?mix(projected[key],target[key],priorWeight)
    :target[key]

  const fusedMetrics={
    ...rawCombined,
    facialThirds:projected.facialThirds?(()=>{
      const u=mix(projected.facialThirds.upper,target.facialThirds.upper,priorWeight)
      const m=mix(projected.facialThirds.mid,target.facialThirds.mid,priorWeight)
      const l=mix(projected.facialThirds.lower,target.facialThirds.lower,priorWeight)
      const s=u+m+l
      const upper=round4(u/s),mid=round4(m/s)
      return {upper,mid,lower:round4(1-upper-mid)}
    })():{...target.facialThirds},
    faceAspectRatio:round4(blendMetric('faceAspectRatio')),
    jawTaperRatio:round4(blendMetric('jawTaperRatio')),
    chinRoundness:round4(blendMetric('chinRoundness')),
    eyeToFaceWidthRatio:round4(blendMetric('eyeToFaceWidthRatio')),
    canthalTiltDeg:round(blendMetric('canthalTiltDeg')),
    intercanthalRatio:round4(blendMetric('intercanthalRatio')),
    noseBridgeRatio:round4(blendMetric('noseBridgeRatio')),
    noseWidthRatio:round4(blendMetric('noseWidthRatio')),
    philtrumRatio:round4(blendMetric('philtrumRatio')),
    lipWidthRatio:round4(blendMetric('lipWidthRatio')),
    lipFullnessRatio:round4(blendMetric('lipFullnessRatio')),
    eLineOffsetMm:Number.isFinite(rawCombined.eLineOffsetMm)?round(rawCombined.eLineOffsetMm):null,
    noseTipProjectionRatio:Number.isFinite(fusedNoseTipProj)?round4(fusedNoseTipProj):null,
    nasalBaseDepthRatio:Number.isFinite(fusedNasalBase)?round4(fusedNasalBase):null,
    chinProjectionRatio:Number.isFinite(fusedChinProj)?round4(fusedChinProj):null,
    nasolabialAngleDeg:Number.isFinite(fusedNasolabialAngle)?round(fusedNasolabialAngle):null
  }

  // ---- Tier 2: Mid-Frequency Feature Solve + Multi-View Fusion ----
  const c={...arch.controls}
  const delta=(key,fallback=0)=>Number.isFinite(projected[key])?(projected[key]-target[key])*dataWeight:fallback

  // Contour, cranial fullness & jaw softness
  const jawExcess=delta('jawTaperRatio')
  const aspectDelta=delta('faceAspectRatio')
  const upperDelta=projected.facialThirds?(projected.facialThirds.upper-target.facialThirds.upper)*dataWeight:0
  c.vLine=clamp(c.vLine+jawExcess*190-aspectDelta*45,52,92)
  c.jawSoftness=clamp(c.jawSoftness+Math.max(0,jawExcess)*140,62,95)
  c.cranialFullness=clamp(c.cranialFullness-upperDelta*210-aspectDelta*35,55,92)
  c.juvenile=clamp(c.juvenile-Math.max(0,aspectDelta)*55+Math.max(0,delta('chinRoundness'))*22,60,96)

  // Cheeks & midface
  const midDelta=projected.facialThirds?(projected.facialThirds.mid-target.facialThirds.mid)*dataWeight:0
  c.appleCheek=clamp(c.appleCheek-midDelta*110+Math.max(0,-aspectDelta)*35,54,94)

  // Eyes & brows
  const eyeWDelta=delta('eyeToFaceWidthRatio')
  const eyeOpenDelta=Number.isFinite(projected.eyeOpennessRatio)?(projected.eyeOpennessRatio-0.37)*dataWeight:0
  const interDelta=delta('intercanthalRatio')
  const tiltDelta=delta('canthalTiltDeg')
  c.eyeOpenness=clamp(c.eyeOpenness+eyeWDelta*240+eyeOpenDelta*85,54,92)
  c.eyeSpacing=clamp(c.eyeSpacing-interDelta*55,36,64)
  c.eyeSphereScale=clamp(c.eyeSphereScale+eyeWDelta*140,52,86)
  c.outerCanthusSoft=clamp(c.outerCanthusSoft-tiltDelta*3.2,18,74)
  c.aegyoSal=clamp(c.aegyoSal+eyeOpenDelta*45,46,88)
  c.doubleLid=clamp(c.doubleLid+eyeOpenDelta*35,50,84)
  if(Number.isFinite(projected.browArchRatio)){
    c.browStraight=clamp(c.browStraight+(projected.browArchRatio-0.11)*140*dataWeight,48,88)
  }

  // Nose, philtrum & nasal base
  const bridgeDelta=delta('noseBridgeRatio')
  const noseWDelta=delta('noseWidthRatio')
  const philtrumDelta=delta('philtrumRatio')
  c.noseBridge=clamp(c.noseBridge-bridgeDelta*120+noseWDelta*160,48,86)
  c.noseTipLift=clamp(c.noseTipLift+bridgeDelta*110,48,88)
  c.shortPhiltrum=clamp(c.shortPhiltrum+philtrumDelta*280,44,88)

  // Profile-driven nasal base, tip projection, nasolabial angle, and E-line guard
  const rawELine=Number.isFinite(fusedMetrics.eLineOffsetMm)
    ?fusedMetrics.eLineOffsetMm
    :target.eLineOffsetMm
  const eLineExcess=Math.max(0,rawELine)
  const nasalBaseDeficit=Number.isFinite(fusedNasalBase)?Math.max(0,0.025-fusedNasalBase):0
  const chinRetrusion=Number.isFinite(fusedChinProj)?Math.max(0,-0.045-fusedChinProj):0
  const tipProjDeficit=Number.isFinite(fusedNoseTipProj)?Math.max(0,0.135-fusedNoseTipProj):0
  const acuteNasolabial=Number.isFinite(fusedNasolabialAngle)?Math.max(0,96-fusedNasolabialAngle):0

  c.nasalBaseSupport=clamp(
    c.nasalBaseSupport+eLineExcess*4.8+nasalBaseDeficit*220+acuteNasolabial*0.45,
    52,96
  )
  c.noseTipLift=clamp(c.noseTipLift+acuteNasolabial*0.65+tipProjDeficit*120,48,90)

  // Lips (moderated if E-line protrudes so lips stay refined rather than bulky)
  const lipFullDelta=delta('lipFullnessRatio')
  c.lipPlump=clamp(c.lipPlump+lipFullDelta*120-eLineExcess*2.8,44,86)

  // Chin roundness & pointedness
  const chinRoundDelta=delta('chinRoundness')
  c.chinRoundness=clamp(c.chinRoundness+chinRoundDelta*75,46,86)
  c.chinPointedness=clamp(c.chinPointedness-chinRoundDelta*55-jawExcess*20,16,54)

  // Build bilateral anatomy deltas matching src/head/anatomy.js & src/head/catalog.js
  const left={
    ...arch.anatomyBias,
    noseBase:finite(arch.anatomyBias.noseBase,0)+eLineExcess*4.6+nasalBaseDeficit*180,
    paranasal:finite(arch.anatomyBias.paranasal,0)+eLineExcess*4.2+nasalBaseDeficit*160,
    alveolarCurve:-eLineExcess*4.8,
    philtrumSlope:-Math.max(0,philtrumDelta)*110-eLineExcess*3.2,
    tipRound:finite(arch.anatomyBias.tipRound,0)+eLineExcess*2.6+tipProjDeficit*110,
    tipLift:finite(arch.anatomyBias.tipLift,0)+acuteNasolabial*0.55,
    bridgeSpan:finite(arch.anatomyBias.bridgeSpan,0)-Math.max(0,noseWDelta)*120,
    chinPad:finite(arch.anatomyBias.chinPad,0)+eLineExcess*2.8+chinRetrusion*140,
    outerCanthus:finite(arch.anatomyBias.outerCanthus,0)+clamp(tiltDelta*1.1,-6,8),
    apple:finite(arch.anatomyBias.apple,0)+Math.max(0,-midDelta)*60,
    // Anti-Western structural clamps: never deepen orbital sockets or protrude brow ridge.
    rimDepth:Math.min(0,-(projected.orbitalRecessionRatio??0)*140),
    glabellaDepth:Math.min(0,-(projected.orbitalRecessionRatio??0)*120),
    hollow:Math.min(0,-Math.max(0,aspectDelta)*45),
    canineHollow:0
  }

  const values={
    mouthDepth:-eLineExcess*5.4,
    chinDepth:eLineExcess*3.4+chinRetrusion*145,
    noseWidth:-Math.max(0,noseWDelta)*140,
    noseDepth:clamp(tipProjDeficit*95-Math.max(0,(rawCombined.noseTipProjectionRatio??0.14)-0.20)*120,-14,16),
    eyeTilt:clamp(tiltDelta*1.2,-8,10),
    // Explicitly prevent Western brow-ridge protrusion & deep orbital socket recession.
    browDepth:Math.min(0,-(projected.orbitalRecessionRatio??0)*150),
    eyeDepth:Math.max(0,(projected.orbitalRecessionRatio??0)*110)
  }

  // ---- Tier 3: Fine Youthful Aesthetic Regularizer ----
  // 1. Guarantee zero nasolabial & marionette crease depth in geometry and beauty layers.
  left.smileLine=0
  left.dimple=0
  left.canineHollow=Math.min(0,finite(left.canineHollow,0))
  left.hollow=Math.min(0,finite(left.hollow,0))

  // 2. Guarantee smooth chin transition (no groove, cleft, squareness, or snake-chin).
  left.chinGroove=0
  left.chinCleft=0
  left.chinSquare=Math.min(0,finite(left.chinSquare,0))
  c.chinRoundness=clamp(c.chinRoundness,46,88)
  c.chinPointedness=clamp(c.chinPointedness,16,54)
  c.jawSoftness=clamp(c.jawSoftness,62,96)
  if(c.chinRoundness+(100-c.chinPointedness)<96){
    c.chinPointedness=clamp(100-(96-c.chinRoundness),16,54)
  }

  // 3. Strict E-line protrusion guard: guarantee predicted post-fit eLineProtrusion <= 0.
  const eLineGuardActive=rawELine>0
  // Estimate mm of E-line relief from lip setback + chin/tip projection support.
  const reliefMm=(
    Math.abs(Math.min(0,values.mouthDepth))*0.14+
    Math.abs(Math.min(0,left.alveolarCurve))*0.10+
    Math.max(0,values.chinDepth)*0.11+
    Math.max(0,left.tipRound)*0.07
  )
  let predictedELine=rawELine-reliefMm
  if(predictedELine>0){
    // Escalate setback & chin/nasal-base compensation cleanly until strictly <= 0.
    const extra=predictedELine+0.6
    values.mouthDepth=clamp(values.mouthDepth-extra*3.8,-36,0)
    left.alveolarCurve=clamp(left.alveolarCurve-extra*3.0,-30,0)
    values.chinDepth=clamp(values.chinDepth+extra*2.2,0,26)
    left.noseBase=clamp(left.noseBase+extra*2.8,0,34)
    left.paranasal=clamp(left.paranasal+extra*2.5,0,32)
    c.nasalBaseSupport=clamp(c.nasalBaseSupport+extra*3.5,52,98)
    predictedELine=-0.6
  }
  const eLineProtrusion=round(Math.min(0,predictedELine))

  // 4. Validate douyinProfile via Codex's exact douyin-profile.js validator & sanitize deltas.
  const douyinProfile=validateDouyinProfile({
    version:DOUYIN_PROFILE_VERSION,
    preset:arch.preset,
    controls:Object.fromEntries(douyinProfileControls.map(ctrl=>[
      ctrl.id,
      round(clamp(finite(Number(c[ctrl.id]),ctrl.default),ctrl.min,ctrl.max))
    ]))
  })

  const safeLeft=sanitizeControlMap(left)
  const safeValues=sanitizeControlMap(values)
  const anatomyDeltas={
    left:safeLeft,
    right:{...safeLeft},
    values:safeValues
  }

  const douyinBeauty={
    enabled:true,
    douyinBeauty:arch.douyinBeauty.douyinBeauty,
    douyinCG:Math.max(88,arch.douyinBeauty.douyinCG),
    creaseErase:Math.max(92,arch.douyinBeauty.creaseErase),
    nasolabialSuppression:1,
    marionetteSuppression:1,
    nasolabialDepth:0,
    marionetteDepth:0,
    eLineProtrusion,
    eLineGuardActive,
    smoothChinTransition:true
  }

  // Confidence from view count + landmark coverage.
  const baseCoverage=frontMetrics.valid?frontMetrics.coverage:0.42
  const viewBonus=(viewsUsed.includes('side')?0.16:0)+(viewsUsed.includes('threeQuarter')?0.07:0)
  const confidence=round4(clamp(0.74*baseCoverage+viewBonus,0.1,0.99))

  return {
    valid:true,
    archetype:archetypeId,
    metrics:fusedMetrics,
    perspectiveScale,
    douyinProfile,
    anatomyDeltas,
    douyinBeauty,
    quality:{
      viewsUsed,
      confidence,
      warnings
    }
  }
}
