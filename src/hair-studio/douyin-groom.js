import * as T from 'three'
import {normalizeDouyinHair} from '../portrait/douyin-hair.js'

export const douyinGroomControls=Object.freeze([
  {id:'crownLift',label:'Crown lift',min:0,max:100,default:62},
  {id:'airBangs',label:'Air bangs',min:0,max:100,default:72},
  {id:'curtain8Bangs',label:'Curtain 8 bangs',min:0,max:100,default:54},
  {id:'bluntWispy',label:'Blunt wispy balance',min:0,max:100,default:38},
  {id:'babyHairCount',label:'Baby hair count',min:0,max:1200,default:840},
  {id:'babyHairRadiusMm',label:'Baby hair radius',min:.035,max:.055,default:.045}
])

export function normalizeDouyinGroom(input){
  const h=normalizeDouyinHair(input),out={...h}
  for(const c of douyinGroomControls){
    const value=Number.isFinite(input?.[c.id])?input[c.id]:c.default
    out[c.id]=Math.max(c.min,Math.min(c.max,value))
  }
  out.babyHairCount=Math.round(out.babyHairCount)
  return out
}

// Generate lightweight quadratic guides along the forehead and temples. The
// strands are consumed by hair renderers as ordinary guide curves and can be
// exported without a texture atlas.
export function babyHairGuides(input,seed=7){
  const s=normalizeDouyinGroom(input),count=s.babyHairCount
  const guides=[],random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<count;i++){
    const side=i%2?-1:1,t=(i/Math.max(1,count-1)+.17*random())%1
    const x=side*(.036+.105*t),y=1.572-.017*t,z=.054-.025*t
    const bend=.004*(random()-.5),p0=new T.Vector3(x,y,z),p1=new T.Vector3(x+side*bend,y-.006,z+.008),p2=new T.Vector3(x+side*1.8*bend,y-.014,z+.012)
    guides.push({points:[p0,p1,p2],radius:s.babyHairRadiusMm*.001,opacity:s.vellusOpacity*.01})
  }
  return guides
}

export function applyDouyinGroom(look,input){
  const next=structuredClone(look||{}),profile=normalizeDouyinGroom(input)
  next.douyinGroom=profile
  next.groom??={}
  next.groom.volume=Math.max(-30,Math.min(100,(next.groom.volume??0)+.35*profile.crownLift-22))
  next.groom.part=Math.max(-100,Math.min(100,(next.groom.part??0)+.18*profile.curtain8Bangs-9))
  next.groom.babyHairGuides=babyHairGuides(profile)
  return next
}

// ---------------------------------------------------------------------------
// Module 5: Douyin High-Crown Framing, Parametric Bangs & 3D Vellus Baby-Hair
// Coordinate space: +Y up, +Z forward, metres (matches curves.js & scalp-field.js)
// ---------------------------------------------------------------------------

export const STRAND_STATIONS=24
export const STRAND_STRIDE=STRAND_STATIONS*3

export const DEFAULT_HEAD_FRAME=Object.freeze({
  center:Object.freeze([0,1.61,0.01]),
  radii:Object.freeze([0.084,0.111,0.105]),
  margin:0.0025
})

export const DOUYIN_GROOM_PRESETS=Object.freeze({
  highCrownAirBangs:Object.freeze({
    id:'highCrownAirBangs',
    label:'High-Crown Air Bangs Waves',
    zh:'高颅顶法式空气刘海微卷长发',
    baseCut:'waves',
    paletteId:'milkTeaBlonde',
    douyinProfile:'soft-crown',
    crown:Object.freeze({crownLiftMm:20,sideFullnessMm:12,faceFraming:0.68}),
    bangs:Object.freeze({type:'airBangs',count:140,lengthMm:92,centerGap:0.34,curl:0.45,partOffset:0}),
    vellus:Object.freeze({count:900,opacity:0.56,sideburnLengthMm:16})
  }),
  curtain8Waves:Object.freeze({
    id:'curtain8Waves',
    label:'Curtain-8 Big Waves Silhouette',
    zh:'八字刘海大波浪“头包脸”',
    baseCut:'waves',
    paletteId:'coolBrown',
    douyinProfile:'curtain-wisp',
    crown:Object.freeze({crownLiftMm:22,sideFullnessMm:16,faceFraming:0.88}),
    bangs:Object.freeze({type:'curtain8Bangs',count:160,lengthMm:138,centerGap:0.22,curl:0.62,partOffset:0.04}),
    vellus:Object.freeze({count:860,opacity:0.54,sideburnLengthMm:17})
  }),
  bluntWispyHime:Object.freeze({
    id:'bluntWispyHime',
    label:'Blunt Wispy Fringe + Hime Framing',
    zh:'轻薄齐刘海+公主切修饰颧骨',
    baseCut:'silk',
    paletteId:'softBlack',
    douyinProfile:'clean-maiden',
    crown:Object.freeze({crownLiftMm:15,sideFullnessMm:10,faceFraming:0.92}),
    bangs:Object.freeze({type:'bluntWispy',count:175,lengthMm:88,centerGap:0.14,curl:0.36,partOffset:0}),
    vellus:Object.freeze({count:780,opacity:0.48,sideburnLengthMm:15})
  }),
  clawClipUpdo:Object.freeze({
    id:'clawClipUpdo',
    label:'Lazy Claw-Clip Updo + Tendril Wisps',
    zh:'鲨鱼夹慵懒盘发+鬓角龙须碎发',
    baseCut:'tail',
    paletteId:'ashLinen',
    douyinProfile:'curtain-wisp',
    crown:Object.freeze({crownLiftMm:19,sideFullnessMm:11,faceFraming:0.78}),
    bangs:Object.freeze({type:'curtain8Bangs',count:110,lengthMm:145,centerGap:0.42,curl:0.55,partOffset:0.06}),
    vellus:Object.freeze({count:1080,opacity:0.62,sideburnLengthMm:18})
  }),
  twinPigtailsRibbons:Object.freeze({
    id:'twinPigtailsRibbons',
    label:'Sweet High Twin Pigtails / Half-Up',
    zh:'甜妹高双马尾/半扎公主头',
    baseCut:'tail',
    paletteId:'roseChampagne',
    douyinProfile:'soft-crown',
    crown:Object.freeze({crownLiftMm:21,sideFullnessMm:13,faceFraming:0.74}),
    bangs:Object.freeze({type:'airBangs',count:150,lengthMm:90,centerGap:0.28,curl:0.52,partOffset:0}),
    vellus:Object.freeze({count:960,opacity:0.58,sideburnLengthMm:16})
  }),
  sleekSidePartSilk:Object.freeze({
    id:'sleekSidePartSilk',
    label:'Sleek 3/7 Side-Part Black Silk',
    zh:'御姐三七偏分柔顺黑长直',
    baseCut:'silk',
    paletteId:'softBlack',
    douyinProfile:'clean-maiden',
    crown:Object.freeze({crownLiftMm:14,sideFullnessMm:8,faceFraming:0.62}),
    bangs:Object.freeze({type:'curtain8Bangs',count:120,lengthMm:152,centerGap:0.18,curl:0.22,partOffset:0.38}),
    vellus:Object.freeze({count:720,opacity:0.44,sideburnLengthMm:13})
  })
})

const {PI,sin,cos,abs,max,min,hypot}=Math
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const finite=(v,fallback)=>Number.isFinite(v)?v:fallback
const smoothstep=(edge0,edge1,x)=>{
  const t=clamp((x-edge0)/(edge1-edge0),0,1)
  return t*t*(3-2*t)
}

function makeRng(seed){
  let s=(seed>>>0)||1
  return ()=>{
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

function vec3Tuple(v,fallback){
  if(Array.isArray(v)||ArrayBuffer.isView(v)){
    if(v.length>=3)return [finite(Number(v[0]),fallback[0]),finite(Number(v[1]),fallback[1]),finite(Number(v[2]),fallback[2])]
  }
  if(v&&typeof v==='object'){
    return [finite(Number(v.x),fallback[0]),finite(Number(v.y),fallback[1]),finite(Number(v.z),fallback[2])]
  }
  return fallback
}

function resolveHeadFrame(headFrame){
  const src=headFrame&&typeof headFrame==='object'?headFrame:DEFAULT_HEAD_FRAME
  const center=vec3Tuple(src.center??src.headCenter,DEFAULT_HEAD_FRAME.center)
  const rawRadii=vec3Tuple(src.radii,DEFAULT_HEAD_FRAME.radii)
  const radii=[max(0.02,rawRadii[0]),max(0.02,rawRadii[1]),max(0.02,rawRadii[2])]
  const margin=clamp(finite(Number(src.margin),DEFAULT_HEAD_FRAME.margin),0,0.02)
  return {center,radii,margin}
}

function projectOutsideEllipsoid(x,y,z,frame,extraMargin=0){
  const [cx,cy,cz]=frame.center
  const [rx,ry,rz]=frame.radii
  const m=max(0.0005,frame.margin+extraMargin)
  const ex=rx+m,ey=ry+m,ez=rz+m
  const dx=x-cx,dy=y-cy,dz=z-cz
  const u=hypot(dx/ex,dy/ey,dz/ez)
  if(u>=1)return [x,y,z]
  if(u<1e-6)return [cx,cy,cz+ez]
  const inv=1/u
  return [cx+dx*inv,cy+dy*inv,cz+dz*inv]
}

// Hairline elevation (radians) matching src/portrait/scalp.js profile.
const HAIRLINE_KNOTS=[
  [0,0.485],[18,0.508],[33,0.445],[47,0.298],[61,0.165],
  [68,0.044],[73,-0.18],[81,0.063],[96,0.098],[107,-0.163],
  [118,-0.531],[135,-0.735],[163,-0.883],[180,-0.891]
]

function hairlineElevation(azimuthRad){
  const deg=abs(azimuthRad)*180/PI
  let i=0
  while(i<HAIRLINE_KNOTS.length-2&&HAIRLINE_KNOTS[i+1][0]<deg)i++
  const [d0,e0]=HAIRLINE_KNOTS[i],[d1,e1]=HAIRLINE_KNOTS[i+1]
  const t=clamp((deg-d0)/max(1e-6,d1-d0),0,1)
  const ease=t*0.73+0.27*t*t*(3-2*t)
  return e0+(e1-e0)*ease
}

function ellipsoidSurfacePoint(azimuth,lat,frame,offset=0.001){
  const [cx,cy,cz]=frame.center
  const [rx,ry,rz]=frame.radii
  const c=cos(lat)
  const nx=c*sin(azimuth),ny=sin(lat),nz=c*cos(azimuth)
  const px=cx+(rx+offset)*nx
  const py=cy+(ry+offset)*ny
  const pz=cz+(rz+offset)*nz
  return [px,py,pz,nx,ny,nz]
}

export function applyCrownLiftAndFraming(positions,params={},headFrame=DEFAULT_HEAD_FRAME){
  if(!positions||typeof positions.length!=='number')throw new TypeError('positions must be a Float32Array or numeric array')
  if(positions.length%STRAND_STRIDE!==0)throw new RangeError(`positions length (${positions.length}) must be a multiple of ${STRAND_STRIDE}`)
  const crownLiftMm=clamp(finite(Number(params?.crownLiftMm),0),0,26)
  const sideFullnessMm=clamp(finite(Number(params?.sideFullnessMm),0),0,18)
  const faceFraming=clamp(finite(Number(params?.faceFraming),0),0,1)
  const out=new Float32Array(positions)
  if(crownLiftMm===0&&sideFullnessMm===0&&faceFraming===0)return out

  const frame=resolveHeadFrame(headFrame)
  const [cx,cy,cz]=frame.center
  const liftM=crownLiftMm*0.001
  const sideM=sideFullnessMm*0.001
  const strandCount=positions.length/STRAND_STRIDE

  for(let s=0;s<strandCount;s++){
    const base=s*STRAND_STRIDE
    // Station 0 remains strictly pinned to the scalp root.
    for(let j=1;j<STRAND_STATIONS;j++){
      const t=j/(STRAND_STATIONS-1)
      const k=base+j*3
      let x=positions[k],y=positions[k+1],z=positions[k+2]
      const dx=x-cx,dy=y-cy,dz=z-cz
      const horiz=hypot(dx,dz)
      const sideSign=dx>=0?1:-1

      if(liftM>0&&dy>0.04){
        const crownMask=smoothstep(0.04,0.095,dy)
        const crownEnv=smoothstep(0,0.28,t)*(1-0.52*smoothstep(0.42,1,t))
        const cLift=liftM*crownMask*crownEnv
        y+=cLift
        if(horiz>1e-4){
          x+=(dx/horiz)*cLift*0.22
          z+=(dz/horiz)*cLift*0.18
        }
      }

      if(sideM>0){
        const latMask=smoothstep(0.015,0.062,abs(dx))
        const parietalBand=smoothstep(-0.055,0.008,dy)*(1-0.6*smoothstep(0.08,0.118,dy))
        const sideEnv=smoothstep(0,0.24,t)*(1-0.45*smoothstep(0.55,1,t))
        const sPush=sideM*latMask*parietalBand*sideEnv
        x+=sideSign*sPush
        y+=sPush*0.18
        if(horiz>1e-4)z+=(dz/horiz)*sPush*0.16
      }

      if(faceFraming>0){
        const frontMask=smoothstep(-0.012,0.045,dz)
        const frameSide=smoothstep(0.025,0.072,abs(dx))
        const cheekBand=smoothstep(0.06,-0.008,dy)*(1-smoothstep(-0.145,-0.20,dy))
        const frameEnv=smoothstep(0.06,0.34,t)*(0.65+0.35*smoothstep(0.42,0.92,t))
        const fPull=faceFraming*frontMask*frameSide*cheekBand*frameEnv
        x-=sideSign*0.016*fPull
        z+=0.008*fPull
      }

      const safe=projectOutsideEllipsoid(x,y,z,frame,0)
      out[k]=safe[0]
      out[k+1]=safe[1]
      out[k+2]=safe[2]
    }
  }
  return out
}

const BANG_CONFIGS={
  airBangs:{seed:5101,count:140,lengthMm:92,arc:0.62,centerGap:0.34,curl:0.45,partOffset:0},
  curtain8Bangs:{seed:5209,count:160,lengthMm:138,arc:0.86,centerGap:0.22,curl:0.62,partOffset:0.04},
  bluntWispy:{seed:5317,count:175,lengthMm:88,arc:0.72,centerGap:0.14,curl:0.36,partOffset:0}
}

export function generateParametricBangs(type,params={},headFrame=DEFAULT_HEAD_FRAME){
  const cfg=BANG_CONFIGS[type]
  if(!cfg)throw new RangeError(`Unsupported bangs type: ${type}. Expected 'airBangs', 'curtain8Bangs', or 'bluntWispy'`)
  const frame=resolveHeadFrame(headFrame)
  const count=Math.round(clamp(finite(Number(params?.count),cfg.count),24,480))
  const lengthM=clamp(finite(Number(params?.lengthMm),cfg.lengthMm),50,210)*0.001
  const centerGap=clamp(finite(Number(params?.centerGap),cfg.centerGap),0,0.85)
  const curl=clamp(finite(Number(params?.curl),cfg.curl),0,1)
  const partOffset=clamp(finite(Number(params?.partOffset),cfg.partOffset),-0.45,0.45)
  const rng=makeRng(Math.trunc(finite(Number(params?.seed),cfg.seed)))

  const positions=new Float32Array(count*STRAND_STRIDE)
  const radii=new Float32Array(count)
  const clusters=type==='airBangs'?7:type==='curtain8Bangs'?6:9

  for(let i=0;i<count;i++){
    const uBase=(i+0.5)/count
    let sNorm=uBase*2-1 // -1..+1 across anterior hairline arc

    if(type==='airBangs'){
      // Group into sparse brow-peeking wisps with translucent gaps near center.
      const cid=Math.floor(uBase*clusters)
      const cCenter=((cid+0.5)/clusters)*2-1
      const inCluster=(uBase*clusters-cid-0.5)*2
      const gather=0.42+0.36*centerGap
      sNorm=cCenter+inCluster*(1-gather)*(1/clusters)*2+(rng()-0.5)*0.03
      if(abs(sNorm)<0.14*centerGap)sNorm+=(sNorm>=0?1:-1)*0.12*centerGap
    }else if(type==='curtain8Bangs'){
      // Clean parting split around partOffset.
      const side=sNorm>=partOffset?1:-1
      const dist=abs(sNorm-partOffset)
      sNorm=partOffset+side*(0.06+0.12*centerGap+dist*(0.92-0.08*centerGap))+(rng()-0.5)*0.025
    }else{
      // Blunt wispy fringe: evenly distributed with subtle feathered jitter.
      sNorm+=(rng()-0.5)*(0.035+0.03*centerGap)
    }

    sNorm=clamp(sNorm,-1,1)
    const azimuth=sNorm*cfg.arc
    const latJitter=(rng()-0.5)*0.045
    const lat=hairlineElevation(azimuth)+0.03+latJitter
    const [rx0,ry0,rz0,nx0,ny0,nz0]=ellipsoidSurfacePoint(azimuth,lat,frame,0.0018)

    const edgeFactor=abs(sNorm)
    const tipJitter=(rng()-0.5)*2
    let strandLen=lengthM
    if(type==='airBangs'){
      strandLen=lengthM*(0.88+0.26*edgeFactor*edgeFactor+0.08*tipJitter)
    }else if(type==='curtain8Bangs'){
      const fromPart=clamp(abs(sNorm-partOffset)/(1+abs(partOffset)),0,1)
      strandLen=lengthM*(0.76+0.42*fromPart+0.06*tipJitter)
    }else{
      // Even brow-skimming hemline with light feathered tips.
      strandLen=lengthM*(0.97+0.04*edgeFactor+0.035*tipJitter)
    }

    radii[i]=type==='airBangs'
      ? 0.000044+0.000014*rng()
      : type==='curtain8Bangs'
        ? 0.000048+0.000016*rng()
        : 0.000046+0.000015*rng()

    const partSide=sNorm>=partOffset?1:-1
    const wavePhase=rng()*PI*2
    const base=i*STRAND_STRIDE
    positions[base]=rx0
    positions[base+1]=ry0
    positions[base+2]=rz0

    for(let j=1;j<STRAND_STATIONS;j++){
      const t=j/(STRAND_STATIONS-1)
      const drop=strandLen*t
      let x=rx0,y=ry0,z=rz0

      if(type==='airBangs'){
        const arch=0.009*(1+0.45*curl)*sin(PI*t)
        const cCurl=-0.0075*curl*smoothstep(0.55,1,t)
        const wispGather=sin(azimuth*clusters*1.5)*0.0028*smoothstep(0.35,0.95,t)
        const sideSweep=sNorm*0.011*smoothstep(0.25,1,t)
        x=rx0+sideSweep-wispGather+0.0012*sin(wavePhase+t*4)*t
        y=ry0+0.005*sin(PI*min(1,t*1.6))-drop*0.92
        z=rz0+arch+cCurl+0.003*nz0*(1-t)
      }else if(type==='curtain8Bangs'){
        // S-curve sweep: lift at parting -> flare outward over temples -> tuck along cheek.
        const lift=0.011*sin(PI*min(1,t*1.55))*(1-0.35*edgeFactor)
        const flare=partSide*(0.028+0.018*curl)*smoothstep(0.08,0.68,t)
        const cheekTuck=-partSide*(0.012+0.01*curl)*smoothstep(0.64,1,t)
        const zCurve=0.012*sin(PI*t)-0.022*smoothstep(0.45,1,t)*(0.5+0.5*edgeFactor)
        x=rx0+flare+cheekTuck+0.0015*sin(wavePhase+t*5)*t
        y=ry0+lift-drop*0.88
        z=rz0+zCurve+0.004*nz0*(1-t)
      }else{
        // Blunt wispy: even straight drop with soft forehead arch and gentle inward tip C-curl.
        const arch=0.0075*sin(PI*t)
        const tipCurl=-0.0055*curl*smoothstep(0.62,1,t)
        const spread=sNorm*0.006*smoothstep(0.2,1,t)
        x=rx0+spread+0.0009*sin(wavePhase+t*3)*t
        y=ry0+0.0035*sin(PI*min(1,t*1.8))-drop*0.95
        z=rz0+arch+tipCurl+0.0025*nz0*(1-t)
      }

      const safe=projectOutsideEllipsoid(x,y,z,frame,0.0012)
      const k=base+j*3
      positions[k]=safe[0]
      positions[k+1]=safe[1]
      positions[k+2]=safe[2]
    }
  }

  return {
    type,
    layer:'bangs',
    count,
    stations:STRAND_STATIONS,
    stride:STRAND_STRIDE,
    positions,
    radii
  }
}

export const VELLUS_ZONES=Object.freeze(['hairline','temples','sideburns','nape'])

export function generateVellusBabyHair(params={},headFrame=DEFAULT_HEAD_FRAME){
  const frame=resolveHeadFrame(headFrame)
  const count=Math.round(clamp(finite(Number(params?.count),840),600,1200))
  const stations=Math.round(clamp(finite(Number(params?.stations),8),4,STRAND_STATIONS))
  const stride=stations*3
  const opacity=clamp(finite(Number(params?.opacity),0.54),0.05,1)
  const sideburnMaxM=clamp(finite(Number(params?.sideburnLengthMm),17.5),13,18)*0.001
  const rng=makeRng(Math.trunc(finite(Number(params?.seed),8407)))

  const positions=new Float32Array(count*stride)
  const radii=new Float32Array(count)
  const lengths=new Float32Array(count)
  const zoneIds=new Uint8Array(count)

  const nHairline=Math.round(count*0.38)
  const nTemples=Math.round(count*0.24)
  const nSideburns=Math.round(count*0.20)
  const c1=nHairline,c2=c1+nTemples,c3=c2+nSideburns

  for(let i=0;i<count;i++){
    const side=i%2===0?1:-1
    let zoneId,azDeg,lenM,curlAmp

    if(i<c1){
      zoneId=0 // anterior hairline
      const u=(i+rng())/max(1,nHairline)
      azDeg=u*44
      lenM=0.008+0.0045*rng() // 8..12.5 mm
      curlAmp=0.0018
    }else if(i<c2){
      zoneId=1 // temples
      const u=(i-c1+rng())/max(1,nTemples)
      azDeg=44+u*24
      lenM=0.010+0.0045*rng() // 10..14.5 mm
      curlAmp=0.0026
    }else if(i<c3){
      zoneId=2 // sideburns: longer whisper curls
      const u=(i-c2+rng())/max(1,nSideburns)
      azDeg=68+u*16
      lenM=0.013+(sideburnMaxM-0.013)*rng() // 13..18 mm
      curlAmp=0.0042
    }else{
      zoneId=3 // nape (skips ear helix 84..108 deg)
      const nNape=max(1,count-c3)
      const u=(i-c3+rng())/nNape
      azDeg=110+u*69
      lenM=0.009+0.005*rng() // 9..14 mm
      curlAmp=0.0024
    }

    lenM=clamp(lenM,0.008,0.018)
    // Stay strictly inside [0.000035, 0.000055] even after Float32 rounding.
    const radiusM=clamp(0.000035002+0.000019996*rng(),0.000035002,0.000055)
    zoneIds[i]=zoneId
    radii[i]=radiusM
    lengths[i]=lenM

    const azimuth=side*(azDeg*PI/180)
    const lat=hairlineElevation(azimuth)+(rng()-0.5)*0.032
    const [rx0,ry0,rz0,nx0,ny0,nz0]=ellipsoidSurfacePoint(azimuth,lat,frame,0.001)

    // Local tangent basis: tx sweeps laterally away from midline, ty points downward.
    const tx=cos(azimuth)*side
    const tz=-sin(azimuth)*side
    const sweepBias=zoneId===2?0.42:zoneId===1?0.58:zoneId===0?0.34:0.22
    const phase=rng()*PI*2
    const base=i*stride
    positions[base]=rx0
    positions[base+1]=ry0
    positions[base+2]=rz0

    for(let j=1;j<stations;j++){
      const t=j/(stations-1)
      const s=lenM*t
      const whisper=curlAmp*sin(t*PI*1.35+phase*0.25)*smoothstep(0.15,1,t)
      const liftOut=0.0014*sin(PI*t)+0.0007*t
      const x=rx0+tx*(s*sweepBias+whisper)+nx0*liftOut
      const y=ry0-s*(1-0.25*sweepBias)+ny0*liftOut*0.5
      const z=rz0+tz*(s*sweepBias+whisper*0.6)+nz0*liftOut+(zoneId===2?0.0022*t:0)

      const safe=projectOutsideEllipsoid(x,y,z,frame,-0.0015)
      const k=base+j*3
      positions[k]=safe[0]
      positions[k+1]=safe[1]
      positions[k+2]=safe[2]
    }
  }

  return {
    layer:'vellus',
    independentMaterial:true,
    opacity,
    count,
    stations,
    stride,
    positions,
    radii,
    lengths,
    zoneIds,
    zones:VELLUS_ZONES
  }
}

