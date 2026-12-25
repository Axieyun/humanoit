// Browser + Node ESM automatic scale, pivot, and Epic MetaHuman bone-socket fitter
// for locally generated Hunyuan3D-2 props and accessories.

import {EYEWEAR_STATES,solveEyewearSocket,resolvePropSocket} from '../posing/prop-sockets.js'
import {localFetch} from '../platform/companion.js'

const DEFAULT_MIN_SCALE=0.01
const DEFAULT_MAX_SCALE=5.0

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const cleanZero=v=>(Object.is(v,-0)?0:v)

function readStrictVec3(input,label){
  let x,y,z
  if(Array.isArray(input)&&input.length>=3){
    [x,y,z]=input
  }else if(input&&typeof input==='object'&&'x' in input&&'y' in input&&'z' in input){
    ({x,y,z}=input)
  }else{
    throw new RangeError(`${label} must be a [x, y, z] array or {x, y, z} vector.`)
  }
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)){
    throw new RangeError(`${label} must contain only finite numbers.`)
  }
  return [x,y,z]
}

function normalizeBounds(bounds){
  if(!bounds||typeof bounds!=='object'){
    throw new RangeError('bounds must be an AABB object with { min, max }.')
  }
  const a=readStrictVec3(bounds.min,'bounds.min')
  const b=readStrictVec3(bounds.max,'bounds.max')
  const min=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2])]
  const max=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2])]
  const size=[max[0]-min[0],max[1]-min[1],max[2]-min[2]]
  const center=[(min[0]+max[0])*0.5,(min[1]+max[1])*0.5,(min[2]+max[2])*0.5]
  const maxAxisSpan=Math.max(size[0],size[1],size[2])
  if(!Number.isFinite(maxAxisSpan)||maxAxisSpan<=1e-6){
    throw new RangeError('bounds has zero or degenerate span; cannot fit prop.')
  }
  return {min,max,size,center,maxAxisSpan}
}

// Headwear anchors align with src/hair-studio/douyin-headwear.js head-local coordinates.
const HEADWEAR_SOCKETS=Object.freeze({
  band:Object.freeze({
    attachBone:'head',
    localPos:[0,0.150,0.025],
    localEulerDeg:[-12,0,0],
    defaultSpanM:0.20,
    pivotAnchor:'bottom',
    headwearMode:'band'
  }),
  clawClip:Object.freeze({
    attachBone:'head',
    localPos:[0,0.015,-0.095],
    localEulerDeg:[0,0,0],
    defaultSpanM:0.105,
    pivotAnchor:'front',
    headwearMode:'clawClip'
  }),
  cap:Object.freeze({
    attachBone:'head',
    localPos:[0,0.095,0.018],
    localEulerDeg:[-8,0,0],
    defaultSpanM:0.22,
    pivotAnchor:'bottom',
    headwearMode:'cap'
  })
})

// Shoe anchors align with src/content/douyin-shoes.js lasts and Epic foot bones.
const SHOE_SOCKETS=Object.freeze({
  stilettoPump:Object.freeze({
    attachBone:'foot_r',
    attachBones:['foot_l','foot_r'],
    localPos:[0,-0.012,0.015],
    localEulerDeg:[0,0,0],
    defaultSpanM:0.235,
    pivotAnchor:'heel',
    heelHeightMm:105
  }),
  ankleStrapStiletto:Object.freeze({
    attachBone:'foot_r',
    attachBones:['foot_l','foot_r'],
    localPos:[0,-0.012,0.015],
    localEulerDeg:[0,0,0],
    defaultSpanM:0.235,
    pivotAnchor:'heel',
    heelHeightMm:105
  }),
  heeledMule:Object.freeze({
    attachBone:'foot_r',
    attachBones:['foot_l','foot_r'],
    localPos:[0,-0.014,0.018],
    localEulerDeg:[0,0,0],
    defaultSpanM:0.235,
    pivotAnchor:'heel',
    heelHeightMm:72
  }),
  maryJaneBlock:Object.freeze({
    attachBone:'foot_r',
    attachBones:['foot_l','foot_r'],
    localPos:[0,-0.015,0.016],
    localEulerDeg:[0,0,0],
    defaultSpanM:0.235,
    pivotAnchor:'heel',
    heelHeightMm:55
  })
})

const SOCKET_DEFAULTS=Object.freeze({
  eyewear:Object.freeze({defaultSpanM:0.142,pivotAnchor:'front'}),
  choker_collar:Object.freeze({defaultSpanM:0.115,pivotAnchor:'center'}),
  wings_back:Object.freeze({defaultSpanM:0.58,pivotAnchor:'front'}),
  handbag:Object.freeze({defaultSpanM:0.21,pivotAnchor:'top'}),
  wine_glass:Object.freeze({defaultSpanM:0.22,pivotAnchor:'center'}),
  wrist_cuffs:Object.freeze({defaultSpanM:0.095,pivotAnchor:'center'}),
  earrings:Object.freeze({defaultSpanM:0.048,pivotAnchor:'top'}),
  smartphone:Object.freeze({defaultSpanM:0.15,pivotAnchor:'center'})
})

function computeAnchorPoint(aabb,pivotAnchor){
  const {min,max,size,center}=aabb
  switch(pivotAnchor){
    case 'center':return [center[0],center[1],center[2]]
    case 'bottom':return [center[0],min[1],center[2]]
    case 'top':return [center[0],max[1],center[2]]
    case 'front':return [center[0],center[1],max[2]]
    case 'back':return [center[0],center[1],min[2]]
    case 'heel':return [center[0],max[1]-0.25*size[1],min[2]+0.32*size[2]]
    default:throw new RangeError(`Unknown pivotAnchor: "${pivotAnchor}".`)
  }
}

function resolveTargetSocket(specString,options){
  const trimmed=specString.trim()
  const sep=trimmed.indexOf(':')
  const family=sep===-1?trimmed:trimmed.slice(0,sep)
  const rawVariant=sep===-1?undefined:trimmed.slice(sep+1)
  const socketOpts=options.socketOptions&&typeof options.socketOptions==='object'?options.socketOptions:{}
  const offset=options.offset?readStrictVec3(options.offset,'options.offset'):null

  if(family==='eyewear'){
    const variant=rawVariant||'worn_eyes'
    if(!EYEWEAR_STATES.includes(variant)){
      throw new RangeError(`Unknown eyewear socket state: "${variant}".`)
    }
    const socket=solveEyewearSocket(variant,socketOpts)
    const localPos=offset
      ? [socket.localPos[0]+offset[0],socket.localPos[1]+offset[1],socket.localPos[2]+offset[2]]
      : socket.localPos.slice()
    return {
      socketSpec:`eyewear:${variant}`,
      family:'eyewear',
      variant,
      attachBone:socket.attachBone,
      localPos,
      localEulerDeg:socket.localEulerDeg.slice(),
      defaultSpanM:SOCKET_DEFAULTS.eyewear.defaultSpanM,
      defaultPivotAnchor:variant.startsWith('hand_pinch_')?'center':'front',
      socket
    }
  }

  if(family==='headwear'){
    const variant=rawVariant||'band'
    const base=HEADWEAR_SOCKETS[variant]
    if(!base)throw new RangeError(`Unknown headwear socket variant: "${variant}".`)
    const socket=structuredClone(base)
    const localPos=offset
      ? [socket.localPos[0]+offset[0],socket.localPos[1]+offset[1],socket.localPos[2]+offset[2]]
      : socket.localPos.slice()
    socket.localPos=localPos
    return {
      socketSpec:`headwear:${variant}`,
      family:'headwear',
      variant,
      attachBone:socket.attachBone,
      localPos,
      localEulerDeg:socket.localEulerDeg.slice(),
      defaultSpanM:socket.defaultSpanM,
      defaultPivotAnchor:socket.pivotAnchor,
      socket
    }
  }

  if(family==='shoe'){
    const variant=rawVariant||'stilettoPump'
    const base=SHOE_SOCKETS[variant]
    if(!base)throw new RangeError(`Unknown shoe socket variant: "${variant}".`)
    const socket=structuredClone(base)
    if(options.side==='l'){
      socket.attachBone='foot_l'
      socket.localPos[0]=-socket.localPos[0]
      socket.localEulerDeg[1]=-socket.localEulerDeg[1]
      socket.localEulerDeg[2]=-socket.localEulerDeg[2]
    }
    if(offset){
      socket.localPos=[socket.localPos[0]+offset[0],socket.localPos[1]+offset[1],socket.localPos[2]+offset[2]]
    }
    return {
      socketSpec:`shoe:${variant}`,
      family:'shoe',
      variant,
      attachBone:socket.attachBone,
      localPos:socket.localPos.slice(),
      localEulerDeg:socket.localEulerDeg.slice(),
      defaultSpanM:socket.defaultSpanM,
      defaultPivotAnchor:socket.pivotAnchor,
      socket
    }
  }

  const socket=resolvePropSocket(family,rawVariant,{
    ...socketOpts,
    ...(options.side?{side:options.side}:{}),
    ...(offset?{offset}:{})
  })
  const defaults=SOCKET_DEFAULTS[family]??{defaultSpanM:0.20,pivotAnchor:'center'}
  return {
    socketSpec:`${socket.id}:${socket.variant}`,
    family:socket.id,
    variant:socket.variant,
    attachBone:socket.attachBone,
    localPos:socket.localPos.slice(),
    localEulerDeg:socket.localEulerDeg.slice(),
    defaultSpanM:defaults.defaultSpanM,
    defaultPivotAnchor:defaults.pivotAnchor,
    socket
  }
}

export function fitGeneratedPropToSocket(bounds,targetSpec,options={}){
  const aabb=normalizeBounds(bounds)
  const opts=options&&typeof options==='object'?options:{}

  let specString=targetSpec
  let recipeSpanM
  let recipePivot
  if(targetSpec&&typeof targetSpec==='object'&&typeof targetSpec.targetSocket==='string'){
    specString=targetSpec.targetSocket
    recipeSpanM=targetSpec.targetSpanM
    recipePivot=targetSpec.pivotAnchor
  }
  if(typeof specString!=='string'||!specString.trim()){
    throw new RangeError('targetSpec must be a non-empty socket string or recipe object.')
  }

  const resolved=resolveTargetSocket(specString,opts)
  const targetSpanM=opts.targetSpanM??recipeSpanM??resolved.defaultSpanM
  if(!Number.isFinite(targetSpanM)||targetSpanM<=0){
    throw new RangeError(`targetSpanM must be a positive finite number (got ${targetSpanM}).`)
  }

  const minScale=Array.isArray(opts.scaleRange)&&Number.isFinite(opts.scaleRange[0])&&opts.scaleRange[0]>0
    ? opts.scaleRange[0]
    : DEFAULT_MIN_SCALE
  const maxScale=Array.isArray(opts.scaleRange)&&Number.isFinite(opts.scaleRange[1])&&opts.scaleRange[1]>=minScale
    ? opts.scaleRange[1]
    : DEFAULT_MAX_SCALE

  const rawScale=targetSpanM/aabb.maxAxisSpan
  const scale=clamp(rawScale,minScale,maxScale)
  const clamped=scale!==rawScale

  const pivotAnchor=opts.pivotAnchor??recipePivot??resolved.defaultPivotAnchor
  const anchorPoint=computeAnchorPoint(aabb,pivotAnchor)
  // Applied after uniform scaling so (anchorPoint * scale + pivotOffset) === [0, 0, 0] at the socket origin.
  const pivotOffset=[
    cleanZero(-anchorPoint[0]*scale),
    cleanZero(-anchorPoint[1]*scale),
    cleanZero(-anchorPoint[2]*scale)
  ]
  const fittedSize=[
    aabb.size[0]*scale,
    aabb.size[1]*scale,
    aabb.size[2]*scale
  ]
  const fittedSpanM=aabb.maxAxisSpan*scale

  return {
    socketSpec:resolved.socketSpec,
    family:resolved.family,
    variant:resolved.variant,
    attachBone:resolved.attachBone,
    localPos:resolved.localPos.map(cleanZero),
    localEulerDeg:resolved.localEulerDeg.map(cleanZero),
    scale,
    clamped,
    targetSpanM,
    rawSpanM:aabb.maxAxisSpan,
    fittedSpanM,
    fittedSize,
    pivotAnchor,
    pivotOffset,
    socket:resolved.socket,
    userData:{
      jewelryJoint:resolved.attachBone,
      propSocket:resolved.socketSpec,
      hunyuanFitted:true,
      pivotAnchor,
      targetSpanM,
      scale
    }
  }
}

// Request a local Hunyuan3D-2 prop through Companion, then optionally solve
// its AABB against the same prop socket used by the live stage.  The GLB bytes
// remain in memory so callers can decide whether to attach, review or discard
// the generated accessory.
export async function requestHunyuan3DProp({bounds,targetSpec,signal,...request}={}){
  const response=await localFetch('wizard','/api/humanoit/wizard/hunyuan3d',{
    method:'POST',signal,redirect:'error',cache:'no-store',
    headers:{'Content-Type':'application/json','X-Humanoit':'wizard'},
    body:JSON.stringify(request)
  },{interactive:false})
  if(!response.ok)throw Error((await response.text().catch(()=>''))||'Hunyuan3D prop generation failed.')
  const bytes=new Uint8Array(await response.arrayBuffer())
  let metadata={}
  try{metadata=JSON.parse(response.headers.get('X-Humanoit-Hunyuan-Meta')||'{}')}catch{}
  const recipe=metadata.recipe??(metadata.targetSocket?{
    id:metadata.recipeId,targetSocket:metadata.targetSocket,targetSpanM:metadata.targetSpanM
  }:null)
  const fit=bounds&&((targetSpec??recipe))
    ?fitGeneratedPropToSocket(bounds,targetSpec??recipe):null
  return {bytes,recipe,metadata,fit}
}
