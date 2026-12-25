import {Vector3} from 'three'

const DEG=Math.PI/180
const RAD=180/Math.PI
const GRAVITY=9.81
const MAX_SLOSH_RAD=35*DEG
const MIN_EYE_CLEARANCE_MM=14

const clamp=(v,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo
const lerp=(a,b,t)=>a+(b-a)*t
const smoothstep01=t=>t*t*(3-2*t)

function toVec3(input,fallback=[0,0,0]){
  if(Array.isArray(input)&&input.length>=3){
    return [
      Number.isFinite(input[0])?input[0]:fallback[0],
      Number.isFinite(input[1])?input[1]:fallback[1],
      Number.isFinite(input[2])?input[2]:fallback[2]
    ]
  }
  if(input&&typeof input==='object'&&'x' in input){
    return [
      Number.isFinite(input.x)?input.x:fallback[0],
      Number.isFinite(input.y)?input.y:fallback[1],
      Number.isFinite(input.z)?input.z:fallback[2]
    ]
  }
  return fallback.slice()
}

function dot3(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}

function normalize3(v,fallback=[0,1,0]){
  const len=Math.hypot(v[0],v[1],v[2])
  return len>1e-8?[v[0]/len,v[1]/len,v[2]/len]:fallback.slice()
}

function lerpVec3(a,b,t){return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]}

function lerpAngleDeg(a,b,t){
  const delta=((((b-a)%360)+540)%360)-180
  return a+delta*t
}

function rotateEulerXYZ(v,eulerDeg){
  const rx=eulerDeg[0]*DEG,ry=eulerDeg[1]*DEG,rz=eulerDeg[2]*DEG
  const cx=Math.cos(rx),sx=Math.sin(rx)
  const cy=Math.cos(ry),sy=Math.sin(ry)
  const cz=Math.cos(rz),sz=Math.sin(rz)
  // Intrinsic XYZ matches Three.js default Euler order: Rx * Ry * Rz * v.
  const x1=v[0]*cz-v[1]*sz,y1=v[0]*sz+v[1]*cz,z1=v[2]
  const x2=x1*cy+z1*sy,y2=y1,z2=-x1*sy+z1*cy
  return [x2,y2*cx-z2*sx,y2*sx+z2*cx]
}

function rotateQuat(v,qInput){
  const q=Array.isArray(qInput)?qInput:[qInput.x,qInput.y,qInput.z,qInput.w]
  const len=Math.hypot(q[0]||0,q[1]||0,q[2]||0,q[3]??1)
  if(len<1e-8)return v.slice()
  const qx=q[0]/len,qy=q[1]/len,qz=q[2]/len,qw=q[3]/len
  const tx=2*(qy*v[2]-qz*v[1])
  const ty=2*(qz*v[0]-qx*v[2])
  const tz=2*(qx*v[1]-qy*v[0])
  return [
    v[0]+qw*tx+(qy*tz-qz*ty),
    v[1]+qw*ty+(qz*tx-qx*tz),
    v[2]+qw*tz+(qx*ty-qy*tx)
  ]
}

function cloneAnchor(anchor,weight=1){
  if(!anchor)return null
  return {
    thumbBone:anchor.thumbBone,
    indexBone:anchor.indexBone,
    thumbTip:anchor.thumbTip.slice(),
    indexTip:anchor.indexTip.slice(),
    gripNormal:anchor.gripNormal.slice(),
    weight
  }
}

export const EYEWEAR_STATES=Object.freeze([
  'perched_hair',
  'worn_eyes',
  'slid_nose',
  'hand_pinch_l',
  'hand_pinch_r'
])

function canonicalEyewearState(state){
  if(typeof state!=='string')return 'worn_eyes'
  const lower=state.toLowerCase()
  return EYEWEAR_STATES.includes(lower)?lower:'worn_eyes'
}

// Base coordinates in Epic MetaHuman bone-local meters (+Y up, +Z front, +X left).
const WORN_BRIDGE_POS=Object.freeze([0,0.068,0.098])
const DEFAULT_EYE_CLEARANCE_MM=16

export function solveEyewearSocket(state='worn_eyes',options={}){
  const id=canonicalEyewearState(state)
  const opts=options&&typeof options==='object'?options:{}
  const offset=toVec3(opts.eyeBridgeOffset,[0,0,0])
  const extraLashMm=clamp(opts.lashMarginMm??0,0,12)
  const wornClearanceMm=clamp((opts.lensClearanceMm??DEFAULT_EYE_CLEARANCE_MM)+extraLashMm,MIN_EYE_CLEARANCE_MM,28)
  const clearanceDz=(wornClearanceMm-DEFAULT_EYE_CLEARANCE_MM)*0.001

  if(id==='worn_eyes'){
    return {
      state:id,
      attachBone:'head',
      localPos:[WORN_BRIDGE_POS[0]+offset[0],WORN_BRIDGE_POS[1]+offset[1],WORN_BRIDGE_POS[2]+clearanceDz+offset[2]],
      localEulerDeg:[4,0,0],
      templeFoldDeg:clamp(opts.templeFoldDeg??0,0,90),
      pinchAnchor:null,
      lensClearanceMm:wornClearanceMm
    }
  }

  if(id==='slid_nose'){
    // Slid down nasal bridge (-14mm Y, +12mm Z) with 11 deg forward tilt revealing eyes over top rim.
    return {
      state:id,
      attachBone:'head',
      localPos:[
        WORN_BRIDGE_POS[0]+offset[0],
        WORN_BRIDGE_POS[1]-0.014+offset[1],
        WORN_BRIDGE_POS[2]+0.012+clearanceDz+offset[2]
      ],
      localEulerDeg:[11,0,0],
      templeFoldDeg:clamp(opts.templeFoldDeg??3,0,90),
      pinchAnchor:null,
      lensClearanceMm:wornClearanceMm+12
    }
  }

  if(id==='perched_hair'){
    const crownLift=clamp(opts.crownHeight??0,-0.02,0.05)
    return {
      state:id,
      attachBone:'head',
      localPos:[offset[0],0.148+crownLift+offset[1],0.036+offset[2]],
      localEulerDeg:[-52,0,0],
      templeFoldDeg:clamp(opts.templeFoldDeg??0,0,90),
      pinchAnchor:null,
      lensClearanceMm:68
    }
  }

  const isLeft=id==='hand_pinch_l'
  const sign=isLeft?1:-1
  const suffix=isLeft?'l':'r'
  return {
    state:id,
    attachBone:'hand_'+suffix,
    localPos:[sign*0.018+offset[0],-0.022+offset[1],0.088+offset[2]],
    localEulerDeg:[-18,sign*24,sign*-12],
    templeFoldDeg:clamp(opts.templeFoldDeg??32,5,85),
    pinchAnchor:{
      thumbBone:'thumb_03_'+suffix,
      indexBone:'index_03_'+suffix,
      thumbTip:[sign*0.024,-0.014,0.072],
      indexTip:[sign*0.028,-0.004,0.082],
      gripNormal:normalize3([sign*0.35,0.72,0.60])
    },
    lensClearanceMm:120
  }
}

export function blendEyewearStates(fromState,toState,t=0,options={}){
  const from=typeof fromState==='string'?solveEyewearSocket(fromState,options):fromState
  const to=typeof toState==='string'?solveEyewearSocket(toState,options):toState
  const clampedT=clamp(t,0,1)
  const w=options?.linear?clampedT:smoothstep01(clampedT)

  let pinchAnchor=null
  if(w===0){
    pinchAnchor=cloneAnchor(from.pinchAnchor,1)
  }else if(w===1){
    pinchAnchor=cloneAnchor(to.pinchAnchor,1)
  }else if(from.pinchAnchor&&to.pinchAnchor){
    pinchAnchor={
      thumbBone:w<0.5?from.pinchAnchor.thumbBone:to.pinchAnchor.thumbBone,
      indexBone:w<0.5?from.pinchAnchor.indexBone:to.pinchAnchor.indexBone,
      thumbTip:lerpVec3(from.pinchAnchor.thumbTip,to.pinchAnchor.thumbTip,w),
      indexTip:lerpVec3(from.pinchAnchor.indexTip,to.pinchAnchor.indexTip,w),
      gripNormal:normalize3(lerpVec3(from.pinchAnchor.gripNormal,to.pinchAnchor.gripNormal,w)),
      weight:1
    }
  }else if(to.pinchAnchor){
    pinchAnchor=cloneAnchor(to.pinchAnchor,w)
  }else if(from.pinchAnchor){
    pinchAnchor=cloneAnchor(from.pinchAnchor,1-w)
  }

  return {
    state:w===0?from.state:w===1?to.state:`${from.state}->${to.state}`,
    fromState:from.state,
    toState:to.state,
    t:clampedT,
    weight:w,
    attachBone:w<0.5?from.attachBone:to.attachBone,
    boneBlend:{fromBone:from.attachBone,toBone:to.attachBone,alpha:w},
    localPos:lerpVec3(from.localPos,to.localPos,w),
    localEulerDeg:[
      lerpAngleDeg(from.localEulerDeg[0],to.localEulerDeg[0],w),
      lerpAngleDeg(from.localEulerDeg[1],to.localEulerDeg[1],w),
      lerpAngleDeg(from.localEulerDeg[2],to.localEulerDeg[2],w)
    ],
    templeFoldDeg:lerp(from.templeFoldDeg,to.templeFoldDeg,w),
    pinchAnchor,
    lensClearanceMm:lerp(from.lensClearanceMm,to.lensClearanceMm,w)
  }
}

export const DOUYIN_PROP_SOCKETS=Object.freeze({
  wings_back:Object.freeze({
    defaultVariant:'angel_feathered',
    variants:Object.freeze({
      angel_feathered:Object.freeze({
        attachBone:'spine_05',
        localPos:[0,0.032,-0.105],
        localEulerDeg:[0,0,0],
        roots:{
          left:{localPos:[0.068,0.032,-0.105],localEulerDeg:[4,-18,8]},
          right:{localPos:[-0.068,0.032,-0.105],localEulerDeg:[4,18,-8]}
        },
        spring:{stiffness:28,damping:0.34,maxSwingDeg:18,gravityScale:0.45}
      }),
      fairy_sheer:Object.freeze({
        attachBone:'spine_05',
        localPos:[0,0.036,-0.102],
        localEulerDeg:[0,0,0],
        roots:{
          left:{localPos:[0.058,0.036,-0.102],localEulerDeg:[8,-24,12]},
          right:{localPos:[-0.058,0.036,-0.102],localEulerDeg:[8,24,-12]}
        },
        spring:{stiffness:36,damping:0.26,maxSwingDeg:24,gravityScale:0.25}
      }),
      demon_bat:Object.freeze({
        attachBone:'spine_05',
        localPos:[0,0.024,-0.108],
        localEulerDeg:[0,0,0],
        roots:{
          left:{localPos:[0.072,0.024,-0.108],localEulerDeg:[-2,-22,6]},
          right:{localPos:[-0.072,0.024,-0.108],localEulerDeg:[-2,22,-6]}
        },
        spring:{stiffness:32,damping:0.42,maxSwingDeg:14,gravityScale:0.55}
      })
    })
  }),
  choker_collar:Object.freeze({
    defaultVariant:'velvet_ribbon',
    variants:Object.freeze({
      velvet_ribbon:Object.freeze({
        attachBone:'neck_01',
        localPos:[0,0.018,0.004],
        localEulerDeg:[6,0,0],
        contourRadiusMm:54,
        pendantOffset:[0,-0.012,0.058]
      }),
      bell:Object.freeze({
        attachBone:'neck_01',
        localPos:[0,0.016,0.005],
        localEulerDeg:[6,0,0],
        contourRadiusMm:54,
        pendantOffset:[0,-0.016,0.062],
        pendulum:{lengthMm:12,damping:0.32,gravity:GRAVITY,maxAngleDeg:28}
      }),
      lace_heart:Object.freeze({
        attachBone:'neck_01',
        localPos:[0,0.019,0.004],
        localEulerDeg:[6,0,0],
        contourRadiusMm:55,
        pendantOffset:[0,-0.015,0.060]
      })
    })
  }),
  wrist_cuffs:Object.freeze({
    defaultVariant:'pair',
    variants:Object.freeze({
      left:Object.freeze({
        attachBone:'hand_l',
        side:'l',
        localPos:[0,0,-0.018],
        localEulerDeg:[0,0,0],
        cuffRadiusMm:27,
        frillLengthMm:28
      }),
      right:Object.freeze({
        attachBone:'hand_r',
        side:'r',
        localPos:[0,0,-0.018],
        localEulerDeg:[0,0,0],
        cuffRadiusMm:27,
        frillLengthMm:28
      }),
      pair:Object.freeze({
        attachBone:'hand_l',
        attachBones:['hand_l','hand_r'],
        localPos:[0,0,-0.018],
        localEulerDeg:[0,0,0],
        cuffRadiusMm:27,
        frillLengthMm:28,
        sides:{
          left:{attachBone:'hand_l',localPos:[0,0,-0.018],localEulerDeg:[0,0,0]},
          right:{attachBone:'hand_r',localPos:[0,0,-0.018],localEulerDeg:[0,0,0]}
        }
      })
    })
  }),
  earrings:Object.freeze({
    defaultVariant:'drop',
    variants:Object.freeze({
      drop:Object.freeze({
        attachBone:'head',
        localPos:[0,0.018,-0.002],
        localEulerDeg:[0,0,0],
        anchors:{
          left:{localPos:[0.076,0.018,-0.002],localEulerDeg:[0,0,-4]},
          right:{localPos:[-0.076,0.018,-0.002],localEulerDeg:[0,0,4]}
        },
        pendulum:{lengthMm:34,damping:0.22,gravity:GRAVITY,maxAngleDeg:42,restAxis:[0,-1,0]}
      }),
      stud:Object.freeze({
        attachBone:'head',
        localPos:[0,0.018,-0.002],
        localEulerDeg:[0,0,0],
        anchors:{
          left:{localPos:[0.076,0.018,-0.002],localEulerDeg:[0,0,0]},
          right:{localPos:[-0.076,0.018,-0.002],localEulerDeg:[0,0,0]}
        },
        pendulum:{lengthMm:8,damping:0.85,gravity:GRAVITY,maxAngleDeg:6,restAxis:[0,-1,0]}
      }),
      pearl_chain:Object.freeze({
        attachBone:'head',
        localPos:[0,0.018,-0.002],
        localEulerDeg:[0,0,0],
        anchors:{
          left:{localPos:[0.076,0.018,-0.002],localEulerDeg:[0,0,-4]},
          right:{localPos:[-0.076,0.018,-0.002],localEulerDeg:[0,0,4]}
        },
        pendulum:{lengthMm:48,damping:0.18,gravity:GRAVITY,maxAngleDeg:48,restAxis:[0,-1,0]}
      })
    })
  }),
  handbag:Object.freeze({
    defaultVariant:'shoulder_strap',
    variants:Object.freeze({
      shoulder_strap:Object.freeze({
        attachBone:'clavicle_r',
        localPos:[-0.095,0.022,-0.008],
        localEulerDeg:[0,0,-6],
        dropLengthMm:320,
        strapWidthMm:18
      }),
      elbow_crook:Object.freeze({
        attachBone:'lowerarm_r',
        localPos:[0,-0.018,0.032],
        localEulerDeg:[8,0,0],
        dropLengthMm:165,
        strapWidthMm:14
      }),
      hand_carry:Object.freeze({
        attachBone:'hand_r',
        localPos:[0,-0.045,0.052],
        localEulerDeg:[14,0,0],
        dropLengthMm:120,
        strapWidthMm:12
      })
    })
  }),
  smartphone:Object.freeze({
    defaultVariant:'selfie_grip',
    variants:Object.freeze({
      selfie_grip:Object.freeze({
        attachBone:'hand_r',
        localPos:[-0.016,0.024,0.074],
        localEulerDeg:[-16,18,-6],
        screenGlow:{color:'#dceaff',intensity:0.42,fovDeg:68}
      }),
      mirror_shot:Object.freeze({
        attachBone:'hand_l',
        localPos:[0.014,0.018,0.078],
        localEulerDeg:[-6,-10,4],
        screenGlow:{color:'#e8f1ff',intensity:0.34,fovDeg:74}
      })
    })
  }),
  wine_glass:Object.freeze({
    defaultVariant:'stem_hold_r',
    variants:Object.freeze({
      stem_hold_l:Object.freeze({
        attachBone:'hand_l',
        localPos:[0.018,0.036,0.072],
        localEulerDeg:[-12,0,8],
        pinchAnchor:{
          thumbBone:'thumb_03_l',
          indexBone:'index_03_l',
          thumbTip:[0.020,0.020,0.068],
          indexTip:[0.022,0.028,0.076],
          gripNormal:normalize3([0.28,0.45,0.85])
        },
        bowl:{centerOffset:[0,0.118,0],radius:0.042,height:0.095,rimRadius:0.034,stemLength:0.092,defaultFill:0.38}
      }),
      stem_hold_r:Object.freeze({
        attachBone:'hand_r',
        localPos:[-0.018,0.036,0.072],
        localEulerDeg:[-12,0,-8],
        pinchAnchor:{
          thumbBone:'thumb_03_r',
          indexBone:'index_03_r',
          thumbTip:[-0.020,0.020,0.068],
          indexTip:[-0.022,0.028,0.076],
          gripNormal:normalize3([-0.28,0.45,0.85])
        },
        bowl:{centerOffset:[0,0.118,0],radius:0.042,height:0.095,rimRadius:0.034,stemLength:0.092,defaultFill:0.38}
      })
    })
  })
})

function mirrorBoneName(bone,side){
  if(!side||!/(_l|_r)$/.test(bone))return bone
  return bone.slice(0,-1)+(side==='l'?'l':'r')
}

export function resolvePropSocket(id,variant,options={}){
  const family=DOUYIN_PROP_SOCKETS[id]
  if(!family)throw new RangeError(`Unknown Douyin prop socket: ${id}`)
  const resolvedVariant=variant==null||variant==='default'?family.defaultVariant:variant
  const spec=family.variants[resolvedVariant]
  if(!spec)throw new RangeError(`Unknown variant '${variant}' for prop '${id}'`)

  const out=structuredClone(spec)
  out.id=id
  out.variant=resolvedVariant

  const opts=options&&typeof options==='object'?options:{}
  if(opts.side==='l'||opts.side==='r'){
    const origBone=out.attachBone
    const nextBone=mirrorBoneName(origBone,opts.side)
    if(nextBone!==origBone){
      out.attachBone=nextBone
      out.localPos[0]=-out.localPos[0]
      out.localEulerDeg[1]=-out.localEulerDeg[1]
      out.localEulerDeg[2]=-out.localEulerDeg[2]
    }
  }
  if(opts.offset){
    const d=toVec3(opts.offset,[0,0,0])
    out.localPos=[out.localPos[0]+d[0],out.localPos[1]+d[1],out.localPos[2]+d[2]]
  }
  return out
}

function resolveGlassUp(glassPose){
  if(!glassPose||typeof glassPose!=='object')return [0,1,0]
  if(glassPose.axisUp)return normalize3(toVec3(glassPose.axisUp,[0,1,0]),[0,1,0])
  if(glassPose.quaternion)return normalize3(rotateQuat([0,1,0],glassPose.quaternion),[0,1,0])
  if(glassPose.eulerDeg)return normalize3(rotateEulerXYZ([0,1,0],toVec3(glassPose.eulerDeg,[0,0,0])),[0,1,0])
  if(glassPose.eulerRad){
    const e=toVec3(glassPose.eulerRad,[0,0,0])
    return normalize3(rotateEulerXYZ([0,1,0],[e[0]*RAD,e[1]*RAD,e[2]*RAD]),[0,1,0])
  }
  if(Number.isFinite(glassPose.tiltDeg)){
    const tilt=glassPose.tiltDeg*DEG
    const az=(Number.isFinite(glassPose.tiltAzimuthDeg)?glassPose.tiltAzimuthDeg:0)*DEG
    return normalize3([Math.sin(tilt)*Math.sin(az),Math.cos(tilt),Math.sin(tilt)*Math.cos(az)],[0,1,0])
  }
  return [0,1,0]
}

export function solveLiquidSurface(glassPose={},fillRatio=0.38,accel=[0,0,0]){
  const pose=glassPose&&typeof glassPose==='object'?glassPose:{}
  const center=toVec3(pose.bowlCenter??pose.center??pose.position,[0,1.15,0.25])
  const axisUp=resolveGlassUp(pose)
  const bowlRadius=clamp(pose.bowlRadius??pose.radius??0.042,0.01,0.12)
  const bowlHeight=clamp(pose.bowlHeight??pose.height??0.095,0.02,0.25)
  const rimRadius=clamp(pose.rimRadius??bowlRadius*0.81,0.008,bowlRadius)
  const fill=clamp(fillRatio,0,0.9)

  // Effective hydrostatic normal points opposite (g - accel) = (ax, g + ay, az).
  const a=toVec3(accel,[0,0,0])
  let surfaceNormal=[0,1,0]
  const lateralLen=Math.hypot(a[0],a[2])
  if(lateralLen>1e-7){
    const effY=Math.max(1.0,GRAVITY+a[1])
    const rawTilt=Math.atan2(lateralLen,effY)
    const clampedTilt=Math.min(MAX_SLOSH_RAD,rawTilt)
    const s=Math.sin(clampedTilt)/lateralLen
    surfaceNormal=[a[0]*s,Math.cos(clampedTilt),a[2]*s]
  }

  const cosTheta=clamp(dot3(axisUp,surfaceNormal),-1,1)
  const theta=Math.acos(cosTheta)
  const sinTheta=Math.sin(theta)
  const tiltDeg=theta*RAD
  const criticalTiltDeg=fill>0?Math.atan2((1-fill)*bowlHeight,rimRadius)*RAD:180

  const halfH=0.5*bowlHeight
  const rimCenter=[
    center[0]+axisUp[0]*halfH,
    center[1]+axisUp[1]*halfH,
    center[2]+axisUp[2]*halfH
  ]
  const rimLowestAlongN=dot3(rimCenter,surfaceNormal)-rimRadius*sinTheta

  const axisOffset=(fill-0.5)*bowlHeight
  const rawOrigin=[
    center[0]+axisUp[0]*axisOffset,
    center[1]+axisUp[1]*axisOffset,
    center[2]+axisUp[2]*axisOffset
  ]
  const rawPlaneD=dot3(rawOrigin,surfaceNormal)
  const rimMargin=rimLowestAlongN-rawPlaneD
  const spillRisk=fill>0&&rimMargin<=0
  const effectiveD=spillRisk?rimLowestAlongN:rawPlaneD
  const shift=effectiveD-rawPlaneD
  const liquidOrigin=[
    rawOrigin[0]+surfaceNormal[0]*shift,
    rawOrigin[1]+surfaceNormal[1]*shift,
    rawOrigin[2]+surfaceNormal[2]*shift
  ]
  const liquidY=(effectiveD-surfaceNormal[0]*center[0]-surfaceNormal[2]*center[2])/surfaceNormal[1]

  const fillPresence=smoothstep01(clamp(fill/0.05,0,1))
  const meniscusHeightMm=fill>0?1.8*fillPresence*Math.max(0.35,Math.abs(cosTheta)):0

  return {
    liquidY,
    liquidOrigin,
    surfaceNormal,
    meniscusHeightMm,
    spillRisk,
    spillRatio:fill>0?clamp(tiltDeg/Math.max(1e-3,criticalTiltDeg),0,1):0,
    tiltDeg,
    criticalTiltDeg,
    rimClearanceMm:rimMargin*1000,
    clipPlane:[surfaceNormal[0],surfaceNormal[1],surfaceNormal[2],-effectiveD]
  }
}

export const WINE_LIQUID_DEFAULTS=Object.freeze({
  red_bordeaux:Object.freeze({absorption:[1.8,12.5,16.0],edgeColor:[0.48,0.04,0.09]}),
  rose:Object.freeze({absorption:[1.1,5.4,4.8],edgeColor:[0.92,0.44,0.48]}),
  champagne:Object.freeze({absorption:[0.45,0.75,2.6],edgeColor:[0.96,0.88,0.58]})
})

// Pure analytical world-horizontal wine liquid shader snippet (zero extra texture slots).
export const wineLiquidGLSL=/* glsl */`
uniform vec3 uLiquidOrigin;
uniform vec3 uLiquidNormal;
uniform float uLiquidY;
uniform float uMeniscusHeight;
uniform vec3 uAbsorption;
uniform float uBowlRadius;
uniform vec3 uWineEdgeColor;
uniform vec3 uWineLightDir;

vec4 shadeWineLiquid(vec3 vWorldPos, vec3 worldNormal, vec3 viewDir, bool isBackFace) {
  // Degenerates identically to (vWorldPos.y > uLiquidY) when uLiquidNormal == vec3(0., 1., 0.).
  float planeH = dot(vWorldPos - uLiquidOrigin, uLiquidNormal);
  if (planeH > 0.0) discard;

  vec3 N = isBackFace ? normalize(uLiquidNormal) : normalize(worldNormal);
  vec3 V = normalize(viewDir);
  vec3 L = normalize(uWineLightDir);
  vec3 H = normalize(L + V);

  float depthBelow = max(0.0, -planeH);
  float ndotv = clamp(abs(dot(N, V)), 0.05, 1.0);
  float thickness = clamp(
    2.0 * uBowlRadius * ndotv * smoothstep(0.0, 0.024, depthBelow + 0.006),
    0.002,
    2.0 * uBowlRadius
  );
  vec3 transmittance = exp(-uAbsorption * thickness);
  vec3 bodyColor = mix(uWineEdgeColor * transmittance, uWineEdgeColor * 1.15, pow(1.0 - ndotv, 2.2) * 0.45);

  // Horizontal surface cap receives crisp Fresnel specular and deeper core shading.
  float fresnel = 0.022 + 0.978 * pow(1.0 - ndotv, 5.0);
  float specPow = isBackFace ? 140.0 : 96.0;
  float spec = pow(max(dot(N, H), 0.0), specPow) * (isBackFace ? 1.35 : 0.85);
  float diff = 0.25 + 0.75 * max(dot(N, L), 0.0);

  // Capillary rim meniscus highlight along glass contact line.
  float meniscus = isBackFace
    ? 0.0
    : (1.0 - smoothstep(0.0, max(0.0004, uMeniscusHeight), depthBelow));
  vec3 meniscusGlint = vec3(1.0, 0.92, 0.94) * meniscus * (0.28 + 0.55 * fresnel);

  vec3 color = bodyColor * diff + vec3(1.0) * (spec + fresnel * (isBackFace ? 0.42 : 0.24)) + meniscusGlint;
  float alpha = clamp(1.0 - (transmittance.r * 0.34 + transmittance.g * 0.33 + transmittance.b * 0.33) + fresnel * 0.35 + meniscus * 0.18, 0.38, 0.98);
  return vec4(color, alpha);
}
`

// Backwards-compatible legacy aliases retained so earlier callers continue to work.
export const eyewearStates=Object.freeze(['perched_hair','worn_eyes','slid_nose','hand_pinch_L','hand_pinch_R'])

export function eyewearSocket(state='worn_eyes',head=new Vector3()){
  const id=eyewearStates.includes(state)?state:'worn_eyes'
  const p=head.clone()
  if(id==='perched_hair')p.y+=0.092,p.z-=0.018
  if(id==='slid_nose')p.y-=0.018,p.z+=0.014
  if(id==='hand_pinch_L')p.x-=0.145,p.y-=0.17,p.z+=0.045
  if(id==='hand_pinch_R')p.x+=0.145,p.y-=0.17,p.z+=0.045
  return {state:id,position:p,ik:id.startsWith('hand_pinch_')?{thumb:'thumb_'+id.slice(-1),index:'index_'+id.slice(-1)}:null}
}

export const propSockets=Object.freeze({
  wings_back:{position:[0,0.98,-0.16],rotation:[0,0,0]},
  choker_collar:{position:[0,1.36,0.015],rotation:[0,0,0]},
  wrist_cuffs:{position:[0,1.01,0.02],rotation:[0,0,0]},
  earrings:{position:[0,1.52,0.03],rotation:[0,0,0]},
  handbag:{position:[0.24,0.86,0.08],rotation:[0,0,0]},
  smartphone:{position:[0.13,1.12,0.11],rotation:[0,0,0]}
})

export function wineGlassLiquid(worldY,liquidY){
  const y=Number.isFinite(worldY)?worldY:0
  return {liquidY:Number.isFinite(liquidY)?liquidY:y,visible:y<=liquidY,shader:'horizontal-liquid'}
}
