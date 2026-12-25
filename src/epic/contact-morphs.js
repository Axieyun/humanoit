import {clamp,smooth} from '../math/mesh.js'

// Procedural contact accents used by the Douyin wardrobe.  The pass operates
// in the same metre-space as the Epic body and never allocates texture slots.
// Every coefficient is bounded and the default object is a strict no-op.
const gaussian=(x,w)=>Math.exp(-((x/w)**2))

export const contactMorphDefaults=Object.freeze({
  enabled:false,navel:0,compression:0,seatPlaneY:0.55,
  stockingBands:[],garterBands:[],kneeFlex:0
})

export function normalizeContactMorphs(input){
  const s={...contactMorphDefaults,...(input&&typeof input==='object'?input:{})}
  s.enabled=s.enabled===true
  s.navel=clamp(Number(s.navel)||0,0,100)
  s.compression=clamp(Number(s.compression)||0,0,100)
  s.seatPlaneY=clamp(Number(s.seatPlaneY)||.55,.25,1.15)
  s.kneeFlex=clamp(Number(s.kneeFlex)||0,0,180)
  const bands=[...(Array.isArray(s.stockingBands)?s.stockingBands:[]),...(Array.isArray(s.garterBands)?s.garterBands:[])]
  s.stockingBands=bands.filter(v=>Number.isFinite(v)).map(v=>clamp(v,.15,1.15)).slice(0,8)
  s.garterBands=[]
  return s
}

function navel(positions,stature,amount){
  if(!amount)return
  const y0=.605*stature
  const k=amount*.01
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2]
    if(Math.abs(x)>.11||y<y0-.035||y>y0+.045)continue
    const g=gaussian(x,.0056)*gaussian(y-y0,.0098)*smooth(.05,.16,Math.abs(z)+.02)
    positions[i+2]-=.0046*k*g
    positions[i+1]+=.0009*k*gaussian(x,.009)*smooth(0,.012,y-y0)
  }
}

function rings(positions,bands,amount){
  if(!amount||!bands.length)return
  const k=amount*.01
  for(let i=0;i<positions.length;i+=3){
    const y=positions[i+1],x=positions[i],r=Math.hypot(x,positions[i+2])
    if(r<.045||r>.19)continue
    let weight=0
    for(const band of bands)weight=Math.max(weight,gaussian(y-band,.008))
    if(!weight)continue
    const inward=.0034*k*weight
    const shoulder=.0015*k*(gaussian(y-(bands[0]+.014),.011)+.65*gaussian(y-(bands[0]-.014),.011))
    const scale=Math.max(.2,1-inward/Math.max(r,.001))
    positions[i]*=scale;positions[i+2]*=scale
    positions[i+1]+=shoulder
  }
}

function seatCompress(positions,plane,amount,kneeFlex){
  if(!amount)return
  const k=amount*.01
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2]
    if(y>=plane||Math.abs(x)>.25||z>.13)continue
    const p=smooth(plane,plane-.095,y)*smooth(.18,.02,Math.abs(x))
    if(!p)continue
    const penetration=(plane-y)*p
    positions[i+1]-=.45*penetration*k
    const side=Math.sign(x)||1
    positions[i]+=side*.35*penetration*k
    if(kneeFlex>115&&z<.04)positions[i+2]+=.002*Math.min(1,(kneeFlex-115)/45)*p*k
  }
}

export function applyContactMorphs(rest,input={},context={}){
  const s=normalizeContactMorphs(input)
  if(!s.enabled||(!s.navel&&!s.compression&&!s.stockingBands.length))return rest
  const positions=rest.positions.slice()
  const stature=Number(rest.stature)||Number(context.stature)||1.6
  navel(positions,stature,s.navel)
  rings(positions,s.stockingBands,s.compression)
  const seated=context.pose==='sitting'||s.compression>0&&context.seated===true
  if(seated)seatCompress(positions,s.seatPlaneY,s.compression,s.kneeFlex)
  return {...rest,positions}
}

