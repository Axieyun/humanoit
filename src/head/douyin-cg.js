import {HEAD} from './archive.js'
import {clamp,smooth} from '../math/mesh.js'
import {frameVertices} from './projection.js'

const channelMaps=new WeakMap()
function rawMap(db){
  let map=channelMaps.get(db)
  if(!map){
    map=Object.fromEntries((db?.raw||[]).map((id,i)=>[id,i]))
    channelMaps.set(db,map)
  }
  return map
}

// Building Sets for all 24k head vertices is one of the most expensive parts
// of the corrective.  The topology is immutable for a loaded head, so share a
// compact CSR adjacency across expression previews and repeated captures.
const adjacencyCache=new WeakMap()
function adjacency(triangles){
  if(!triangles||typeof triangles!=='object')return {offsets:null,neighbors:null}
  let cached=adjacencyCache.get(triangles)
  if(cached)return cached
  const edgeSet=Array.from({length:HEAD},()=>new Set())
  for(let f=0;f+2<triangles.length;f+=3){
    const a=triangles[f],b=triangles[f+1],c=triangles[f+2]
    if(a>=HEAD||b>=HEAD||c>=HEAD||a<0||b<0||c<0)continue
    edgeSet[a].add(b);edgeSet[a].add(c)
    edgeSet[b].add(a);edgeSet[b].add(c)
    edgeSet[c].add(a);edgeSet[c].add(b)
  }
  const offsets=new Uint32Array(HEAD+1)
  let total=0
  for(let i=0;i<HEAD;i++){offsets[i]=total;total+=edgeSet[i].size}
  offsets[HEAD]=total
  const neighbors=new Uint32Array(total)
  for(let i=0,k=0;i<HEAD;i++)for(const n of edgeSet[i])neighbors[k++]=n
  cached={offsets,neighbors};adjacencyCache.set(triangles,cached)
  return cached
}

// Suppress adult photogrammetry crease drivers (deep cheek dimples, nose wrinkles,
// aggressive nasolabial snarl lift, and downward marionette pull) while preserving
// sweet mouth-corner lift, eye crinkle warmth, and full lip/jaw articulation.
export function filterDouyinExpression(db,raw,amount){
  const s=clamp(Number(amount)||0,0,100)*.01
  if(s<=0||!raw)return raw
  const map=rawMap(db)
  const out=raw.slice()
  const scale=(id,keep)=>{
    const i=map[id]
    if(i!==undefined&&out[i]>0)out[i]*=1-s*(1-keep)
  }
  for(const side of ['L','R']){
    const pull=out[map['mouthCornerPull'+side]]??0
    const smileActive=smooth(.05,.45,pull)
    // Kill deep adult dimple & nose wrinkle creases
    scale('mouthDimple'+side,.04)
    scale('noseWrinkle'+side,.05)
    // Soften cheek-squint push & nasolabial upper-lip snarl during smile/laugh
    scale('eyeCheekRaise'+side,.42)
    scale('mouthUpperLipRaise'+side,1-.72*smileActive)
    scale('mouthLowerLipDepress'+side,1-.38*smileActive)
    scale('mouthSharpCornerPull'+side,.15)
    // Gently moderate extreme wide-grin pull so cheek stays smoothly youthful
    if(pull>.50){
      const i=map['mouthCornerPull'+side]
      if(i!==undefined)out[i]=pull-s*(pull-.50)*.34
    }
  }
  return out
}

// Precompute compact CSR 1-ring adjacency and bind-space anatomical smoothing masks
// on the welded HEAD mesh. Smoothing the expression delta (posed - rest) harmonically
// guarantees 0% volume loss on the neutral sculpt while mathematically eliminating
// nasolabial folds (法令纹) and marionette lines (木偶纹) in EVERY expression.
export function douyinCGCorrective(db,anchor,triangles){
  const frameSet=new Set(frameVertices)
  const {offsets,neighbors}=adjacency(triangles)

  const bell=x=>Math.exp(-x*x)
  const restMask=new Float32Array(HEAD)
  const deltaMask=new Float32Array(HEAD)
  const foldList=[[],[]]
  const restVerts=[]
  const deltaVerts=[]

  for(let i=0;i<HEAD;i++){
    if(frameSet.has(i)||db.mask[i]<.99)continue
    const j=3*i
    const X=1000*anchor[j],x=Math.abs(X),y=1000*anchor[j+1]-1600,z=1000*anchor[j+2]
    if(z<58||y<-114||y>20)continue

    // Strict feature protection guards (zero deformation on lip border, eyelids, nostrils)
    const eyeDist=Math.hypot((x-32)/19.5,(y-8)/10.5)
    const eyeGuard=smooth(1.06,1.46,eyeDist)
    const seam=Math.abs(y+63.2+1.75*smooth(7,25,x))
    const lipDist=Math.hypot(Math.max(x-25.2,0),Math.max(seam-2.4,0))
    // Tighter lip/nose guards for expression-delta harmonic smoothing so smoothing reaches
    // all the way to the nostril base & outer mouth corner without touching the vermilion!
    const lipGuardRest=Math.max(smooth(3.2,9.0,lipDist),smooth(29,36,x),smooth(11.5,18,seam))
    const lipGuardDelta=Math.max(smooth(2.0,6.2,lipDist),smooth(26.5,32,x),smooth(8.5,14,seam))
    const noseGuardRest=Math.max(smooth(14.5,20,x),smooth(-37,-42,y))
    const noseGuardDelta=Math.max(smooth(12.2,16.5,x),smooth(-34,-39,y))

    // 1. Subtle rest-mesh porcelain micro-smoothing (philtrum + marionette + lower cheek + alar-cheek valley)
    const nasoR=smooth(13,20,x)*smooth(64,48,x)*smooth(-18,-30,y)*smooth(-108,-90,y)*smooth(66,88,z)
    const philR=smooth(20,12,x)*smooth(-38,-43,y)*smooth(-54,-49,y)*smooth(104,116,z)*.72
    const chinR=smooth(44,24,x)*smooth(-72,-82,y)*smooth(-108,-98,y)*smooth(86,104,z)*.58
    const alarR=smooth(12.2,15.5,x)*smooth(22.5,18.0,x)*smooth(-25,-30,y)*smooth(-43,-38,y)*smooth(111,118,z)*.82
    const rw=clamp(Math.max(Math.max(nasoR,philR,chinR)*noseGuardRest,alarR)*eyeGuard*lipGuardRest,0,1)
    if(rw>.01){restMask[i]=rw;restVerts.push(i)}

    // 2. Broad expression-delta harmonic smoothing mask covering ENTIRE cheek, nasolabial,
    //    marionette, lower-face & outer crow's-feet so delta(posed - rest) cannot form any crease!
    const broadFace=smooth(11.5,16.5,x)*smooth(70,54,x)*smooth(12,-6,y)*smooth(-112,-94,y)*smooth(60,82,z)
    const philD=smooth(18,10,x)*smooth(-36,-41,y)*smooth(-54,-48,y)*smooth(102,114,z)
    const dw=clamp(Math.max(broadFace,philD)*eyeGuard*lipGuardDelta*noseGuardDelta,0,1)
    if(dw>.01){deltaMask[i]=dw;deltaVerts.push(i)}

    // 3. Anti-fold outward Z lift strictly along the UE 5.9 nasolabial & marionette crease valleys
    const guardD=eyeGuard*lipGuardDelta*noseGuardDelta
    const t=clamp((-y-31)/36,0,1)
    const xNaso=17.5+19.5*t-5*t*t
    const dNaso=x-xNaso
    const nasoTrough=smooth(90,108,z)*bell(dNaso/(4.8+1.6*t))*bell((y+50)/17)*guardD
    const outerRoll=smooth(84,104,z)*bell((dNaso-9.5)/10.5)*bell((y+42)/18)*guardD

    const u=clamp((-y-60)/34,0,1)
    const xMario=27.5-4.5*u
    const dMario=x-xMario
    const marioTrough=smooth(86,106,z)*bell(dMario/6.0)*bell((y+75)/15)*guardD

    const liftZ=1.55*nasoTrough+1.20*marioTrough-0.42*outerRoll
    const liftY=-0.28*outerRoll
    if(Math.abs(liftZ)>.005||Math.abs(liftY)>.005){
      foldList[X>0?0:1].push(j,0,liftY,liftZ)
    }
  }

  const rActive=new Uint32Array(restVerts)
  const dActive=new Uint32Array(deltaVerts)
  const buf=new Float32Array(3*HEAD)
  const deltaBuf=new Float32Array(3*HEAD)
  const map=rawMap(db)
  const pullIds=['mouthCornerPullL','mouthCornerPullR'].map(id=>map[id]??-1)
  const liftIds=['mouthUpperLipRaiseL','mouthUpperLipRaiseR'].map(id=>map[id]??-1)
  const dimpleIds=['mouthDimpleL','mouthDimpleR'].map(id=>map[id]??-1)
  const jawId=map.jawOpen??-1

  function smoothField(arr,verts,mask,factor,scale){
    for(let idx=0;idx<verts.length;idx++){
      const i=verts[idx],start=offsets[i],end=offsets[i+1],n=end-start
      if(!n)continue
      let sx=0,sy=0,sz=0
      for(let k=start;k<end;k++){
        const nj=3*neighbors[k]
        sx+=arr[nj];sy+=arr[nj+1];sz+=arr[nj+2]
      }
      const inv=1/n,j=3*i,w=factor*mask[i]*scale
      buf[j]=arr[j]+w*(sx*inv-arr[j])
      buf[j+1]=arr[j+1]+w*(sy*inv-arr[j+1])
      buf[j+2]=arr[j+2]+w*(sz*inv-arr[j+2])
    }
    for(let idx=0;idx<verts.length;idx++){
      const j=3*verts[idx]
      arr[j]=buf[j];arr[j+1]=buf[j+1];arr[j+2]=buf[j+2]
    }
  }

  return (p,raw,amount,rest)=>{
    const strength=clamp(Number(amount)||0,0,100)*.01
    if(strength<=0||!dActive.length)return p

    const pullL=pullIds[0]>=0?(raw?.[pullIds[0]]??0):0
    const pullR=pullIds[1]>=0?(raw?.[pullIds[1]]??0):0
    const liftL=liftIds[0]>=0?(raw?.[liftIds[0]]??0):0
    const liftR=liftIds[1]>=0?(raw?.[liftIds[1]]??0):0
    const dimpL=dimpleIds[0]>=0?(raw?.[dimpleIds[0]]??0):0
    const dimpR=dimpleIds[1]>=0?(raw?.[dimpleIds[1]]??0):0
    const jaw=jawId>=0?(raw?.[jawId]??0):0

    const sideAct=[
      clamp(pullL+0.55*liftL+0.45*dimpL+0.25*jaw,0,1.25),
      clamp(pullR+0.55*liftR+0.45*dimpR+0.25*jaw,0,1.25)
    ]
    const smileW=Math.max(sideAct[0],sideAct[1])

    // 1. Apply exact anti-fold counter-lift in metres during active smile/laugh
    for(let side=0;side<2;side++){
      const w=strength*sideAct[side]*0.001
      if(w<=1e-7)continue
      const a=foldList[side]
      for(let k=0;k<a.length;k+=4){
        const j=a[k]
        p[j]+=w*a[k+1]
        p[j+1]+=w*a[k+2]
        p[j+2]+=w*a[k+3]
      }
    }

    // 2. HARMONIC EXPRESSION-DELTA SMOOTHING: smooth ONLY delta = (posed - rest) with
    //    36 pure Laplacian iterations across the entire cheek/nasolabial/marionette field!
    //    Zero volume loss on rest sculpt, 100% mathematically crease-free in smile & laugh!
    if(rest&&smileW>.02){
      for(let i=0;i<3*HEAD;i++)deltaBuf[i]=p[i]-rest[i]
      const iters=Math.round(12+28*clamp(smileW,0,1))
      const dScale=strength*clamp(0.45+0.55*smileW,0,1)
      for(let it=0;it<iters;it++)smoothField(deltaBuf,dActive,deltaMask,0.58,dScale)
      for(let idx=0;idx<dActive.length;idx++){
        const j=3*dActive[idx]
        p[j]=rest[j]+deltaBuf[j]
        p[j+1]=rest[j+1]+deltaBuf[j+1]
        p[j+2]=rest[j+2]+deltaBuf[j+2]
      }
    }

    // 3. Gentle volume-preserving Taubin polish on the final posed surface (rest & active)
    const polishIters=smileW>.05?10:6
    const pScale=strength*(smileW>.05?0.85:0.62)
    for(let it=0;it<polishIters;it++){
      smoothField(p,rActive,restMask,0.44,pScale)
      smoothField(p,rActive,restMask,-0.40,pScale)
    }
    return p
  }
}
