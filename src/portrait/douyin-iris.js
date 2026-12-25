import {Color} from 'three'
import {bell,lerp,sat,smooth,TAU} from './surface.js'

// Douyin top-beauty influencer contact-lens & optical glass eye engine.
// Renders clean pearl sclera, silky glass-bead stroma, rotatable translucent
// crescent refraction, velvet upper-iris depth, melted limbal ring, and twin
// studio catchlights (coupled with cornea.js). Inert when eyeDouyin === 0.

export const douyinEyeControls=[
  ['eyeDouyin','Douyin iris',0],
  ['eyeGlowColor','Crescent color','#ecc6be'],
  ['eyeRimColor','Melted rim color','#2d1a1f'],
  ['eyeCrescent','Crescent glow',76],
  ['eyeCrescentAngle','Crescent angle',270,360],
  ['eyeCatchlight','Water catchlights',86],
  ['eyeSparkle','Crystal sparkle',56]
]

export const douyinEyeIds=new Set(douyinEyeControls.map(c=>c[0]))

// Curated viral Douyin influencer contact-lens library.
export const douyinIrisPresets=[
  {
    id:'rose-crystal',name:'Rose Crystal',zh:'玫瑰琉璃月牙',
    look:{
      eyeDouyin:100,eyeColor:'#724c50',eyeInnerColor:'#b88986',eyeInnerMix:36,
      eyeGlowColor:'#d6a7a2',eyeRimColor:'#1c1014',eyeIris:88,eyePupil:52,eyeRing:76,
      eyeCrescent:76,eyeCrescentAngle:270,eyeCatchlight:94,eyeSparkle:54,
      eyeVeins:0,eyeIrisDepth:84,eyeWetness:100,eyeFibres:42,eyeFractal:24,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  },{
    id:'milk-tea',name:'Milk Tea Crescent',zh:'纯欲奶茶月牙',
    look:{
      eyeDouyin:100,eyeColor:'#6f4e3c',eyeInnerColor:'#b3825c',eyeInnerMix:40,
      eyeGlowColor:'#d6a678',eyeRimColor:'#1d120e',eyeIris:88,eyePupil:52,eyeRing:74,
      eyeCrescent:84,eyeCrescentAngle:256,eyeCatchlight:94,eyeSparkle:50,
      eyeVeins:0,eyeIrisDepth:84,eyeWetness:100,eyeFibres:44,eyeFractal:24,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  },{
    id:'black-tea',name:'Black Tea Glass',zh:'极光黑茶玻璃珠',
    look:{
      eyeDouyin:100,eyeColor:'#442c2a',eyeInnerColor:'#805850',eyeInnerMix:32,
      eyeGlowColor:'#bb8b7c',eyeRimColor:'#140b0e',eyeIris:90,eyePupil:54,eyeRing:76,
      eyeCrescent:74,eyeCrescentAngle:270,eyeCatchlight:96,eyeSparkle:48,
      eyeVeins:0,eyeIrisDepth:84,eyeWetness:100,eyeFibres:38,eyeFractal:20,eyeCrypts:8,eyeFurrows:10,eyeRelief:14
    }
  },{
    id:'peach-blossom',name:'Peach Blossom',zh:'水光蜜桃粉棕',
    look:{
      eyeDouyin:100,eyeColor:'#8c5860',eyeInnerColor:'#cc9499',eyeInnerMix:40,
      eyeGlowColor:'#e6b3b8',eyeRimColor:'#26131a',eyeIris:88,eyePupil:50,eyeRing:70,
      eyeCrescent:78,eyeCrescentAngle:270,eyeCatchlight:92,eyeSparkle:62,
      eyeVeins:0,eyeIrisDepth:82,eyeWetness:100,eyeFibres:40,eyeFractal:22,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  },{
    id:'amber-siren',name:'Amber Siren',zh:'微醺琥珀猫眼',
    look:{
      eyeDouyin:100,eyeColor:'#86582e',eyeInnerColor:'#c48f4e',eyeInnerMix:44,
      eyeGlowColor:'#dfa960',eyeRimColor:'#1b100a',eyeIris:86,eyePupil:48,eyeRing:74,
      eyeCrescent:82,eyeCrescentAngle:262,eyeCatchlight:94,eyeSparkle:56,
      eyeVeins:0,eyeIrisDepth:84,eyeWetness:100,eyeFibres:46,eyeFractal:24,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  },{
    id:'misty-grey',name:'Misty Grey-Blue',zh:'混血雾灰蓝月牙',
    look:{
      eyeDouyin:100,eyeColor:'#5b6d80',eyeInnerColor:'#95a7b8',eyeInnerMix:38,
      eyeGlowColor:'#b8cde0',eyeRimColor:'#181e29',eyeIris:86,eyePupil:48,eyeRing:72,
      eyeCrescent:80,eyeCrescentAngle:265,eyeCatchlight:92,eyeSparkle:58,
      eyeVeins:0,eyeIrisDepth:82,eyeWetness:100,eyeFibres:46,eyeFractal:26,eyeCrypts:12,eyeFurrows:12,eyeRelief:18
    }
  },{
    id:'starlight-lilac',name:'Starlight Lilac',zh:'星光紫罗兰',
    look:{
      eyeDouyin:100,eyeColor:'#6f597d',eyeInnerColor:'#b195c2',eyeInnerMix:40,
      eyeGlowColor:'#d1b4e2',eyeRimColor:'#1f1426',eyeIris:88,eyePupil:50,eyeRing:70,
      eyeCrescent:76,eyeCrescentAngle:270,eyeCatchlight:94,eyeSparkle:80,
      eyeVeins:0,eyeIrisDepth:82,eyeWetness:100,eyeFibres:44,eyeFractal:24,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  },{
    id:'matcha-glass',name:'Matcha Glass',zh:'清透抹茶琉璃',
    look:{
      eyeDouyin:100,eyeColor:'#5d6e4e',eyeInnerColor:'#9cb07e',eyeInnerMix:38,
      eyeGlowColor:'#c4ce94',eyeRimColor:'#1a2014',eyeIris:86,eyePupil:49,eyeRing:72,
      eyeCrescent:76,eyeCrescentAngle:264,eyeCatchlight:92,eyeSparkle:54,
      eyeVeins:0,eyeIrisDepth:82,eyeWetness:100,eyeFibres:44,eyeFractal:24,eyeCrypts:10,eyeFurrows:12,eyeRelief:16
    }
  }
]

export function douyinEyeStrength(look){
  const v=look?.eyeDouyin
  if(Number.isFinite(v))return sat(v*.01)
  return 0
}

const byte=x=>Math.round(Math.min(255,Math.max(0,x)))
const rgbOf=hex=>{
  const c=new Color(hex).getHex()
  return [(c>>16)&255,(c>>8)&255,c&255]
}

let trigCols=0,cosTab,sinTab
function trig(columns){
  if(trigCols===columns)return [cosTab,sinTab]
  trigCols=columns
  cosTab=new Float32Array(columns)
  sinTab=new Float32Array(columns)
  for(let i=0;i<columns;i++){
    const a=i/columns*TAU
    cosTab[i]=Math.cos(a)
    sinTab[i]=Math.sin(a)
  }
  return [cosTab,sinTab]
}

/**
 * Paint luminous Douyin influencer contact-lens iris & pearl-ivory sclera
 * directly into irisEditor's sRGB DataTexture (inherited by both viewport and GLB).
 */
export function paintDouyinEye({
  data,samples,pattern,columns,rows,turn,radius,pupil,ring,look,side,size,pixels,diameter,cx,cy
}){
  const strength=douyinEyeStrength(look)
  if(strength<=0)return
  const [R,G,B]=rgbOf(look.eyeColor??'#a47779')
  const [iR,iG,iB]=rgbOf(look.eyeInnerColor??'#ddb2aa')
  const [gR,gG,gB]=rgbOf(look.eyeGlowColor??'#ecc6be')
  const [rR,rG,rB]=rgbOf(look.eyeRimColor??'#2d1a1f')
  const innerMix=sat((look.eyeInnerMix??38)*.01)
  const crescent=sat((look.eyeCrescent??76)*.01)
  const sparkle=sat((look.eyeSparkle??56)*.01)
  const fibres=sat((look.eyeFibres??42)*.01)
  const angleRad=((look.eyeCrescentAngle??270)%360)*Math.PI/180
  // Mirror crescent horizontally across left/right eyes while preserving vertical orientation.
  const cxDir=Math.cos(angleRad)*(side<0?-1:1)
  const cyDir=Math.sin(angleRad)

  // 1. Clean milky-pearl sclera with delicate warm-rose outer periphery (no muddy grey).
  const half=diameter*.5,invPx=1/pixels
  for(let y=0,k=0;y<size;y++){
    const v=(y+.5)*invPx-half-cy
    const v2=v*v
    for(let x=0;x<size;x++,k+=4){
      const u=(x+.5)*invPx-half-cx
      const d=Math.sqrt(u*u+v2)
      const edge=smooth(6.3,13.2,d)
      const pR=244-11*edge
      const pG=240-26*edge
      const pB=241-22*edge
      data[k]=byte(lerp(data[k],pR,strength))
      data[k+1]=byte(lerp(data[k+1],pG,strength))
      data[k+2]=byte(lerp(data[k+2],pB,strength))
    }
  }

  // 2. Layered Douyin crystal-glass iris: silky radial stroma, lower translucent
  //    crescent, micro-starlight ring, velvety upper-lid depth gradient, melted
  //    limbal ring, and deep feathered obsidian pupil.
  const [cosT,sinT]=trig(columns)
  for(let j=0;j<samples.length;j+=3){
    const i=samples[j]
    const dn=samples[j+1]/radius
    if(dn>1.095)continue
    const col=samples[j+2]
    const nx=cosT[col],ny=sinT[col]
    const r=sat((dn-pupil)/(1-pupil))
    const y=r*(rows-1),row=Math.floor(y),t=y-row
    const a=(((col+turn)%columns+columns)%columns+row*columns)*9
    const b=r<1?a+columns*9:a

    const bundles=lerp(pattern[a+3],pattern[b+3],t)
    const threads=lerp(pattern[a+4],pattern[b+4],t)
    const fine=lerp(pattern[a+5],pattern[b+5],t)

    // Smooth silky radial crystal filaments (no gritty dark crypt holes).
    const silk=.96+(.12*threads+.08*bundles)*(.45+.85*fibres)+.04*fine
    const rayWave=.5+.5*Math.sin(col/columns*TAU*34+2.1*threads)
    const rays=rayWave*rayWave*rayWave

    // Inner collarette glow around the pupil.
    const collar=innerMix*smooth(.58,.06,r-.14*bundles)
    const collarSheen=bell((r-.24)/.13)*(.10+.12*sparkle)
    let cR=lerp(R,iR,collar)*silk+gR*collarSheen
    let cG=lerp(G,iG,collar)*silk+gG*collarSheen
    let cB=lerp(B,iB,collar)*silk+gB*collarSheen

    // Translucent glass-bead crescent arc (viral Douyin 月牙水光).
    const dir=nx*cxDir+ny*cyDir
    const cresBand=smooth(.07,.35,r)*(1-smooth(.72,.93,r))
    const cresArc=Math.pow(sat((dir+.32)/1.32),1.5)
    const cresW=sat(crescent*cresBand*cresArc*(.88+.22*threads))
    const glowGain=1.06+.14*rays
    cR=lerp(cR,gR*glowGain,cresW*.90)
    cG=lerp(cG,gG*glowGain,cresW*.90)
    cB=lerp(cB,gB*glowGain,cresW*.90)

    // Delicate crystal-dust micro-starlight flecks concentrated in the lower glass arc.
    const glints=smooth(.62,.94,.5+.5*fine)*smooth(.40,.86,.5+.5*threads)*cresBand*(.30+.70*cresArc)
    const dust=sparkle*glints*56
    cR+=dust*(.65+.35*gR/255)
    cG+=dust*(.65+.35*gG/255)
    cB+=dust*(.68+.32*gB/255)

    // Deep velvety upper-iris depth shading (creates soulful contrast against lower crescent).
    const topDepth=smooth(-.12,.74,ny)
    const topMix=.62*topDepth
    cR=lerp(cR,cR*.34+rR*.24,topMix)
    cG=lerp(cG,cG*.32+rG*.24,topMix)
    cB=lerp(cB,cB*.36+rB*.26,topMix)

    // Soft-feathered melted outer limbal ring (自然融瞳锁边).
    const rimBand=smooth(.68-.18*ring,.92,dn)
    const rimAmt=sat(rimBand*(.62+.38*ring))
    cR=lerp(cR,rR,rimAmt)
    cG=lerp(cG,rG,rimAmt)
    cB=lerp(cB,rB,rimAmt)

    // Subtle dark velvet halo right outside the pupil edge for hypnotic depth.
    const pHalo=1-.28*bell((dn-pupil-.036)/.058)
    cR*=pHalo;cG*=pHalo;cB*=pHalo

    // Deep feathered velvet obsidian pupil & melted sclera border.
    const inner=smooth(pupil-.024,pupil+.044,dn)
    const outer=1-smooth(.92,1.078,dn)
    const outR=lerp(data[i],lerp(6,cR,inner),outer)
    const outG=lerp(data[i+1],lerp(4,cG,inner),outer)
    const outB=lerp(data[i+2],lerp(7,cB,inner),outer)

    data[i]=byte(lerp(data[i],outR,strength))
    data[i+1]=byte(lerp(data[i+1],outG,strength))
    data[i+2]=byte(lerp(data[i+2],outB,strength))
    // Keep glass iris relief silky-smooth to prevent gritty dark specular noise.
    data[i+3]=byte(lerp(data[i+3],128+34*threads*inner*outer,strength))
  }

  // Bake the same twin-window catchlights used by cornea.js into the iris
  // atlas. Exported GLB materials therefore retain the eye expression when
  // the live WebGL reflection pass is unavailable in Blender or Unity.
  const catchlight=sat((look.eyeCatchlight??86)*.01)*strength
  for(let y=0,k=0;y<size;y++){
    const v=(y+.5)*invPx-half-cy
    for(let x=0;x<size;x++,k+=4){
      const u=(x+.5)*invPx-half-cx
      const a=Math.hypot((u+.29)/.172,(v-.17)/.118)
      const b=Math.hypot((u-.32)/.064,(v+.23)/.058)
      const c=Math.hypot((u+.08)/.058,(v-.28)/.044)
      const glint=Math.min(1,catchlight*(
        (1-smooth(.68,1.02,a))*1.18+(.48*(1-smooth(.48,1.02,b)))+
        (.62*(1-smooth(.48,1.02,c)))*sparkle))
      if(glint<=0)continue
      data[k]=byte(lerp(data[k],255,glint))
      data[k+1]=byte(lerp(data[k+1],252,glint))
      data[k+2]=byte(lerp(data[k+2],250,glint))
    }
  }
}
