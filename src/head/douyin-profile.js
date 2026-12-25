// A constrained, editable style layer for the youthful Douyin portrait.
// The profile is deliberately expressed in perceptual controls.  It is then
// projected to the existing face and anatomy controls so the mesh remains
// fully editable and all legacy face files keep their original shape data.

export const DOUYIN_PROFILE_VERSION=1

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const finite=(value,fallback)=>Number.isFinite(value)?value:fallback
const mix=(a,b,t)=>a+(b-a)*clamp(t,0,1)
const round=value=>Math.round(value*100)/100

export const douyinProfileControls=[
  {id:'juvenile',label:'Youthful softness',zh:'幼态柔和',group:'Face character',min:0,max:100,step:1,default:78},
  {id:'vLine',label:'V-line taper',zh:'V 型收窄',group:'Outline',min:0,max:100,step:1,default:74},
  {id:'cranialFullness',label:'Cranial fullness',zh:'头包脸颅顶饱满',group:'Outline',min:0,max:100,step:1,default:68},
  {id:'appleCheek',label:'Apple cheek volume',zh:'苹果肌饱满',group:'Cheeks',min:0,max:100,step:1,default:72},
  {id:'eyeOpenness',label:'Large eye openness',zh:'大眼开度',group:'Eyes',min:0,max:100,step:1,default:72},
  {id:'eyeSpacing',label:'Eye spacing',zh:'眼距',group:'Eyes',min:0,max:100,step:1,default:50},
  {id:'browStraight',label:'Straight brow',zh:'平粗直眉',group:'Brows',min:0,max:100,step:1,default:70},
  {id:'noseBridge',label:'Nose bridge',zh:'高鼻梁',group:'Nose',min:0,max:100,step:1,default:64},
  {id:'noseTipLift',label:'Upturned nose tip',zh:'小翘鼻',group:'Nose',min:0,max:100,step:1,default:68},
  {id:'lipPlump',label:'Plump lips',zh:'饱满唇形',group:'Lips',min:0,max:100,step:1,default:64},
  {id:'jawSoftness',label:'Soft jaw transition',zh:'柔和下颌过渡',group:'Jaw and chin',min:0,max:100,step:1,default:74},
  {id:'shortPhiltrum',label:'Short philtrum',zh:'缩人中',group:'Nose and lips',min:0,max:100,step:1,default:58},
  {id:'nasalBaseSupport',label:'Nasal base support',zh:'鼻基底垫高',group:'Nose and lips',min:0,max:100,step:1,default:62},
  {id:'chinRoundness',label:'Rounded chin',zh:'下巴圆润度',group:'Jaw and chin',min:0,max:100,step:1,default:66},
  {id:'chinPointedness',label:'Pointed chin',zh:'下巴尖俏度',group:'Jaw and chin',min:0,max:100,step:1,default:34},
  {id:'aegyoSal',label:'Geometric aegyo-sal',zh:'真三维卧蚕',group:'Eyes',min:0,max:100,step:1,default:64},
  {id:'doubleLid',label:'Parallel double eyelid',zh:'开扇双眼皮',group:'Eyes',min:0,max:100,step:1,default:64},
  {id:'outerCanthusSoft',label:'Soft outer canthus',zh:'外眼角柔和下至',group:'Eyes',min:0,max:100,step:1,default:42},
  {id:'eyeSphereScale',label:'Eye sphere scale',zh:'眼球放大',group:'Eyes',min:0,max:100,step:1,default:68}
]

const defaults=Object.fromEntries(douyinProfileControls.map(c=>[c.id,c.default]))
export const douyinProfileDefaults=Object.freeze({...defaults})

const presetInputs={
  'pure-youth':{label:'Pure Youth',zh:'纯真幼态',controls:{juvenile:86,vLine:78,cranialFullness:74,appleCheek:82,eyeOpenness:78,eyeSpacing:48,browStraight:78,noseBridge:66,noseTipLift:72,lipPlump:68,jawSoftness:82}},
  'soft-v':{label:'Soft V',zh:'柔和小 V',controls:{juvenile:76,vLine:86,cranialFullness:66,appleCheek:68,eyeOpenness:70,eyeSpacing:50,browStraight:66,noseBridge:72,noseTipLift:70,lipPlump:62,jawSoftness:70}},
  'k-beauty':{label:'K-Beauty Glass',zh:'中韩水光感',controls:{juvenile:80,vLine:72,cranialFullness:70,appleCheek:70,eyeOpenness:74,eyeSpacing:52,browStraight:60,noseBridge:78,noseTipLift:60,lipPlump:70,jawSoftness:76}}
  ,'mature-yujie':{label:'Mature Yujie',zh:'轻熟御姐',controls:{juvenile:30,vLine:72,cranialFullness:67,appleCheek:50,eyeOpenness:47,eyeSpacing:48,browStraight:54,noseBridge:52,noseTipLift:36,lipPlump:48,jawSoftness:78,chinRoundness:70,chinPointedness:26,eyeSphereScale:42}}
}

export const douyinProfilePresets=Object.entries(presetInputs).map(([id,value])=>({
  id,label:value.label,zh:value.zh,controls:Object.freeze({...defaults,...value.controls})
}))

function findPreset(id){return douyinProfilePresets.find(p=>p.id===id)||douyinProfilePresets[0]}

export function normalizeDouyinProfile(input){
  const source=typeof input==='string'?findPreset(input):input&&typeof input==='object'?input:{}
  const preset=findPreset(source.preset||source.id||'pure-youth')
  const values=source.controls&&typeof source.controls==='object'?source.controls:source
  const controls=Object.fromEntries(douyinProfileControls.map(c=>[
    c.id,round(clamp(finite(Number(values?.[c.id]),preset.controls[c.id]),c.min,c.max))
  ]))
  return {version:DOUYIN_PROFILE_VERSION,preset:preset.id,controls}
}

export function validateDouyinProfile(input){
  const normalized=normalizeDouyinProfile(input)
  if(normalized.version!==DOUYIN_PROFILE_VERSION)throw Error('Unsupported Douyin profile version')
  for(const c of douyinProfileControls){
    const value=normalized.controls[c.id]
    if(!Number.isFinite(value)||value<c.min||value>c.max)throw Error('Invalid Douyin profile control: '+c.id)
  }
  return normalized
}

// Convert perceptual sliders into existing editable face controls.  Limits are
// intentionally conservative so a user cannot obtain a paper-thin side view,
// a pinched alar base, or a chin that separates from the neck.
export function deriveDouyinHead(input){
  const controls=validateDouyinProfile(input).controls
  // Profile UI values are expressed as 0..100.  Keep the public controls in
  // that range while feeding normalized weights to the interpolation helper.
  // Passing the raw slider value made every value above 1 clamp to the upper
  // endpoint, so a half-strength profile looked identical to a full-strength
  // profile.
  const p=Object.fromEntries(Object.entries(controls).map(([key,value])=>[key,value*0.01]))
  const v={
    faceWidth:round(mix(-3,-18,p.vLine)),forehead:round(mix(0,8,p.cranialFullness)),
    temples:round(mix(0,8,p.cranialFullness)),eyeSize:round(mix(0,23,p.eyeOpenness)),
    eyeSpace:round(mix(-2,9,p.eyeSpacing)),eyeOpen:round(mix(0,17,p.eyeOpenness)),
    eyeTilt:round(mix(0,11,p.eyeOpenness)),browHeight:round(mix(0,11,p.browStraight)),
    browArch:round(mix(5,-10,p.browStraight)),bridge:round(mix(0,22,p.noseBridge)),
    noseWidth:round(mix(0,-18,p.noseBridge)),noseLength:round(mix(0,-13,p.noseTipLift)),
    noseDepth:round(mix(0,11,p.noseBridge)),tipAngle:round(mix(0,16,p.noseTipLift)),
    cheekbone:round(mix(0,10,p.appleCheek)),cheekHeight:round(mix(0,13,p.appleCheek)),
    cheekVolume:round(mix(0,25,p.appleCheek)),mouthWidth:round(mix(0,8,p.lipPlump)),
    mouthHeight:round(mix(0,4,p.lipPlump)),upperLip:round(mix(0,23,p.lipPlump)),
    lowerLip:round(mix(0,25,p.lipPlump)),cornerLift:round(mix(0,12,p.juvenile)),
    jawWidth:round(mix(0,-31,p.vLine)),jawHeight:round(mix(0,11,p.jawSoftness)),
    chinLength:round(mix(0,-19,p.vLine)),chinWidth:round(mix(0,-22,p.vLine)),
    chinDepth:round(mix(0,8,p.vLine)),philtrumLength:round(mix(0,-12,p.shortPhiltrum))
  }
  const a={
    foreheadRound:round(mix(0,17,p.cranialFullness)),templeCurve:round(mix(0,14,p.cranialFullness)),
    upperWidth:round(mix(0,-12,p.vLine)),taper:round(mix(0,28,p.vLine)),
    jawFlare:round(mix(0,-27,p.vLine)),jawSlope:round(mix(0,10,p.jawSoftness)),
    underJaw:round(mix(0,17,p.jawSoftness)),cheekPeak:round(mix(0,19,p.appleCheek)),
    cheekLift:round(mix(0,22,p.appleCheek)),apple:round(mix(0,26,p.appleCheek)),
    hollow:round(mix(0,-17,p.appleCheek)),lowerPad:round(mix(0,13,p.appleCheek)),
    chinPad:round(mix(0,11,p.juvenile)+mix(0,18,p.chinRoundness)),
    chinPoint:round(mix(0,15,p.vLine)+mix(0,14,p.chinPointedness)),
    bridgeSpan:round(mix(0,-11,p.noseBridge)),dorsum:round(mix(0,11,p.noseBridge)),
    tipLift:round(mix(0,15,p.noseTipLift)),rimCover:round(mix(0,13,p.noseTipLift)),
    noseBase:round(mix(0,18,p.nasalBaseSupport)),paranasal:round(mix(0,15,p.nasalBaseSupport)),
    philtrum:round(mix(0,-18,p.shortPhiltrum)),philtrumSlope:round(mix(0,-26,p.shortPhiltrum)),
    upperEdge:round(mix(0,8,p.lipPlump)),lowerPadLip:round(mix(0,12,p.lipPlump)),
    cornerRise:round(mix(0,12,p.juvenile)),cornerInset:round(mix(0,-7,p.juvenile)),
    chinSquare:round(mix(0,-12,p.chinPointedness)),
    aegyoSalVolume:round(controls.aegyoSal),doubleLidFold:round(controls.doubleLid),
    outerCanthusSoft:round(controls.outerCanthusSoft),eyeSphereScale:round(mix(2,8,p.eyeSphereScale)),
    globeOut:round(mix(0,3,p.eyeSpacing)),
    lidUpper:round(mix(0,12,p.eyeOpenness)),lidFoldHeight:round(mix(0,8,p.doubleLid)),
    canthalSpan:round(mix(0,7,p.eyeOpenness)),
    hairStart:round(mix(0,-8,p.browStraight)),hairDip:round(mix(0,-8,p.browStraight)),
    hairPeak:round(mix(0,6,p.browStraight))
  }
  return {values:v,anatomy:{left:a,right:{...a}}}
}

export function applyDouyinProfile(head,input,{replace=false}={}){
  const profile=validateDouyinProfile(input)
  const derived=deriveDouyinHead(profile)
  const out=structuredClone(head||{})
  out.douyinProfile=profile
  out.values={...(replace?{}:out.values),...derived.values}
  const anatomy=replace?{}:out.anatomy||{}
  out.anatomy={left:{...(anatomy.left||{}),...derived.anatomy.left},right:{...(anatomy.right||{}),...derived.anatomy.right}}
  out.douyinCG=Math.max(Number.isFinite(out.douyinCG)?out.douyinCG:0,Math.round(84+.12*profile.controls.juvenile))
  out.smileCompression=Math.max(Number.isFinite(out.smileCompression)?out.smileCompression:0,Math.round(58+.28*profile.controls.juvenile))
  return out
}

export function setDouyinProfileControl(head,id,value){
  const current=normalizeDouyinProfile(head?.douyinProfile||'pure-youth')
  const control=douyinProfileControls.find(c=>c.id===id)
  if(!control)throw Error('Unknown Douyin profile control: '+id)
  current.controls[id]=round(clamp(Number(value),control.min,control.max))
  const next=applyDouyinProfile(head,current)
  Object.assign(head,next)
  return current.controls[id]
}

