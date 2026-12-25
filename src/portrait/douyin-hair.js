// Hair finish controls for the youthful portrait profile.  Humanoit already
// owns the strand solver and attachment system, so this layer only supplies
// bounded look-dev values for crown lift, face framing and fine vellus hairs.

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const finite=(v,f)=>Number.isFinite(v)?v:f

export const douyinHairControls=[
  {id:'crownLift',label:'Crown lift',zh:'颅顶蓬松',min:0,max:100,step:1,default:62},
  {id:'faceFrame',label:'Face-framing softness',zh:'脸侧修饰柔和度',min:0,max:100,step:1,default:74},
  {id:'vellusDensity',label:'Baby-hair density',zh:'胎毛密度',min:0,max:100,step:1,default:68},
  {id:'vellusOpacity',label:'Baby-hair opacity',zh:'胎毛透明度',min:0,max:100,step:1,default:54},
  {id:'silk',label:'Silky strand finish',zh:'发丝丝滑度',min:0,max:100,step:1,default:72},
  {id:'motion',label:'Light motion',zh:'轻盈动态',min:0,max:100,step:1,default:42}
]
const defaults=Object.fromEntries(douyinHairControls.map(c=>[c.id,c.default]))
export const douyinHairDefaults=Object.freeze({...defaults})
export const douyinHairPresets=[
  {id:'curtain-wisp',label:'Curtain Wisps',zh:'八字碎发',settings:{...defaults,crownLift:70,faceFrame:84,vellusDensity:74,vellusOpacity:58,silk:76,motion:48}},
  {id:'soft-crown',label:'Soft Crown',zh:'蓬松高颅顶',settings:{...defaults,crownLift:88,faceFrame:66,vellusDensity:62,vellusOpacity:48,silk:80,motion:40}},
  {id:'clean-maiden',label:'Clean Maiden',zh:'清透伪素颜',settings:{...defaults,crownLift:54,faceFrame:72,vellusDensity:52,vellusOpacity:40,silk:68,motion:30}}
]
export const douyinHairColors=[
  {id:'cool-brown',label:'冷棕',value:'#4a3437'},
  {id:'milk-tea-blonde',label:'奶茶金',value:'#c6a58f'},
  {id:'platinum-rose',label:'白金玫瑰香槟',value:'#dfc3c7'},
  {id:'soft-black',label:'柔雾黑',value:'#211c25'}
]
export function normalizeDouyinHair(input){
  const preset=typeof input==='string'?douyinHairPresets.find(p=>p.id===input):input?.preset?douyinHairPresets.find(p=>p.id===input.preset):undefined
  const source=typeof input==='string'?preset?.settings:input
  const values=source&&typeof source==='object'?source:{}
  return {preset:preset?.id??'curtain-wisp',...Object.fromEntries(douyinHairControls.map(c=>[c.id,Math.round(clamp(finite(Number(values[c.id]),c.default),c.min,c.max))]))}
}
export function validateDouyinHair(input){
  if(input?.preset&&!douyinHairPresets.some(p=>p.id===input.preset))throw Error('Unsupported Douyin hair preset')
  const normalized=normalizeDouyinHair(input)
  if(!douyinHairPresets.some(p=>p.id===normalized.preset))throw Error('Unsupported Douyin hair preset')
  for(const c of douyinHairControls){
    const value=normalized[c.id]
    if(!Number.isFinite(value)||value<c.min||value>c.max)throw Error('Invalid Douyin hair control: '+c.id)
  }
  return normalized
}
export function applyDouyinHairProfile(look,input='curtain-wisp'){
  const profile=normalizeDouyinHair(input)
  const out=structuredClone(look||{})
  out.douyinHair=profile
  if(out.groom&&typeof out.groom==='object'){
    const g=out.groom
    // Only explicit profile application changes the groom.  Keep the edits,
    // cut and collision settings authored by the hair artist intact.
    g.width=clamp(Math.round((g.width??62)+(.5*profile.crownLift-31)+(.18*profile.faceFrame-13)),30,210)
    g.volume=clamp(Math.round((g.volume??0)+(.34*profile.crownLift-21)), -30,100)
    g.part=clamp(Math.round((g.part??0)+(.24*profile.faceFrame-18)), -100,100)
    g.rootFade=clamp(Math.round((g.rootFade??8)+(.12*(100-profile.vellusDensity)-4)),0,24)
    g.frizz=clamp(Math.round((g.frizz??6)*(1.12-.006*profile.silk)),0,100)
    g.gloss=clamp(Math.round((g.gloss??40)+(.35*profile.silk-25)),0,100)
    g.vellusDensity=profile.vellusDensity
    g.vellusOpacity=profile.vellusOpacity
    g.dynamics=profile.motion
  }
  return out
}
