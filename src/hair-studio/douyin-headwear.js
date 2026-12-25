const DEG=Math.PI/180

const clamp=(v,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo

function smoothstep(edge0,edge1,x){
  const t=clamp((x-edge0)/(edge1-edge0),0,1)
  return t*t*(3-2*t)
}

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

function normalize3(v,fallback=[0,0,1]){
  const len=Math.hypot(v[0],v[1],v[2])
  return len>1e-8?[v[0]/len,v[1]/len,v[2]/len]:fallback.slice()
}

export const HEADWEAR_MODES=Object.freeze(['none','cap','band','clawClip'])

const MODE_INDEX=Object.freeze({none:0,cap:1,band:2,clawClip:3})

// Default world/portrait head frame matches Humanoit scalpOrigin = [0, 1.61, 0.01]
// and headwear.js cap fit (head joint at [0, 1.55, 0]).
const DEFAULT_WORLD_HEAD_ORIGIN=Object.freeze([0,1.55,0])

export function fitDouyinHeadwear(mode='none',params={},headFit=null){
  const resolvedMode=typeof mode==='string'&&mode in MODE_INDEX?mode:'none'
  const modeIndex=MODE_INDEX[resolvedMode]
  const p=params&&typeof params==='object'?params:{}
  const hf=headFit&&typeof headFit==='object'?headFit:{}

  const headOrigin=hf.headOrigin
    ? toVec3(hf.headOrigin,DEFAULT_WORLD_HEAD_ORIGIN)
    : hf.space==='head'
      ? [0,0,0]
      : DEFAULT_WORLD_HEAD_ORIGIN.slice()

  const scale=clamp(hf.scale??1,0.7,1.4)
  const scalpOrigin=hf.scalpOrigin
    ? toVec3(hf.scalpOrigin,[headOrigin[0],headOrigin[1]+0.06*scale,headOrigin[2]+0.01*scale])
    : [headOrigin[0],headOrigin[1]+0.06*scale,headOrigin[2]+0.01*scale]

  // Headband plane passes over upper crown down behind the ears; normal points forward and slightly down.
  const bandTiltRad=clamp(p.bandTilt??p.tilt??0,-25,25)*DEG
  const baseBandAngle=21*DEG+bandTiltRad
  const defaultBandCenter=[
    headOrigin[0],
    headOrigin[1]+0.150*scale,
    headOrigin[2]+0.025*scale
  ]
  const bandCenter=p.bandCenter?toVec3(p.bandCenter,defaultBandCenter):defaultBandCenter
  const bandNormal=p.bandNormal
    ? normalize3(toVec3(p.bandNormal,[0,-Math.sin(baseBandAngle),Math.cos(baseBandAngle)]))
    : normalize3([0,-Math.sin(baseBandAngle),Math.cos(baseBandAngle)])
  const bandHalfWidth=clamp(p.bandHalfWidth??0.022,0.008,0.06)*scale

  const defaultPress=resolvedMode==='band'?0.014:resolvedMode==='cap'?0.018:0
  const pressDepth=resolvedMode==='none'?0:clamp(p.pressDepth??p.pressure??defaultPress,0,0.035)*scale

  // Occipital claw-clip jaw center: head-local (0, 0.015, -0.095) -> world (0, 1.565, -0.095).
  const defaultClipOrigin=[
    headOrigin[0],
    headOrigin[1]+0.015*scale,
    headOrigin[2]-0.095*scale
  ]
  const clipOrigin=p.clipOrigin?toVec3(p.clipOrigin,defaultClipOrigin):defaultClipOrigin
  const clipRadius=clamp(p.clipRadius??0.065,0.018,0.14)*scale
  const clipTightness=clamp(p.clipTightness??0.72,0,1)
  const fanSpread=clamp(p.fanSpread??0.024,0,0.08)*scale

  // Cap plane matches src/hair-studio/headwear.js fitHeadwear(target, fit) to the bit.
  const capTilt=clamp(p.capTilt??p.tilt??hf.tilt??0,-25,25)
  const capHeight=clamp(p.capHeight??p.height??hf.height??50,0,100)
  const capEase=Math.max(0,p.capEase??p.ease??hf.ease??0)
  const capAngle=(32.25+capTilt)*DEG
  const capUp=Math.cos(capAngle),capBack=Math.sin(capAngle)
  const capPlaneH=capUp*(headOrigin[1]+0.064*scale)-capBack*(headOrigin[2]+0.027*scale)+(capHeight-50)*0.00034
  const capPlane=[capUp,-capBack,capPlaneH,0.0015+capEase*0.0008]
  const capLift=clamp(p.capLift??0.010,0,0.04)*scale

  return {
    mode:resolvedMode,
    modeIndex,
    scalpOrigin,
    bandCenter,
    bandNormal,
    bandHalfWidth,
    pressDepth,
    clipOrigin,
    clipRadius,
    clipTightness,
    fanSpread,
    capPlane,
    capLift
  }
}

// Exact CPU mirror of douyinHeadwearGLSL applyDouyinHeadwear() for unit tests and GLB/Alembic hair export.
export function applyDouyinHeadwearCPU(position,rootPos,fit){
  const p=toVec3(position,[0,0,0])
  if(!fit||!fit.modeIndex)return p
  const r0=toVec3(rootPos,p)
  const o=fit.scalpOrigin||[0,1.61,0.01]
  const mode=fit.modeIndex

  if(mode===2){
    const rx=p[0]-o[0],ry=p[1]-o[1],rz=p[2]-o[2]
    const radLen=Math.hypot(rx,ry,rz)
    if(radLen<1e-6)return p
    const bc=fit.bandCenter,bn=fit.bandNormal
    const bandDist=Math.abs((p[0]-bc[0])*bn[0]+(p[1]-bc[1])*bn[1]+(p[2]-bc[2])*bn[2])
    const bandProfile=1-smoothstep(fit.bandHalfWidth*0.35,fit.bandHalfWidth*1.85,bandDist)
    const upperMask=smoothstep(-0.085,-0.015,ry)
    const compress=Math.min(fit.pressDepth*bandProfile*upperMask,Math.max(0,radLen-0.055))
    if(compress<=0)return p
    const inv=compress/radLen
    return [p[0]-rx*inv,p[1]-ry*inv,p[2]-rz*inv]
  }

  if(mode===3){
    const c=fit.clipOrigin
    const strandDist=Math.hypot(p[0]-r0[0],p[1]-r0[1],p[2]-r0[2])
    const rootWeight=smoothstep(0.005,0.045,strandDist)
    const backMask=1-smoothstep(-0.010,0.055,r0[2]-o[2])
    if(rootWeight<=0||backMask<=0)return p

    const dx=p[0]-c[0],dy=p[1]-c[1],dz=p[2]-c[2]
    const distToClip=Math.hypot(dx,dy,dz)
    const r=fit.clipRadius

    const gatherZone=1-smoothstep(r*0.25,r*1.9,distToClip)
    const gatherWeight=fit.clipTightness*gatherZone*rootWeight*backMask
    const gx=-dx*0.92*gatherWeight
    const gy=-dy*0.55*gatherWeight
    const gz=-dz*0.45*gatherWeight

    const tailZone=smoothstep(0.055,0.14,strandDist)
      *smoothstep(r*0.15,r*0.95,distToClip)
      *(1-smoothstep(r*1.6,r*3.0,distToClip))
    const fanScale=fit.fanSpread*tailZone*backMask
    const frx=dx,fry=0.18*dy,frz=Math.min(dz,0)-0.025
    const fanLen=Math.hypot(frx,fry,frz)
    const fx=fanLen>1e-5?frx/fanLen*fanScale:0
    const fy=fanLen>1e-5?fry/fanLen*fanScale:0
    const fz=fanLen>1e-5?frz/fanLen*fanScale:-fanScale

    return [p[0]+gx+fx,p[1]+gy+fy,p[2]+gz+fz]
  }

  if(mode===1){
    const rx=p[0]-o[0],ry=p[1]-o[1],rz=p[2]-o[2]
    const radLen=Math.hypot(rx,ry,rz)
    if(radLen<1e-6)return p
    const cp=fit.capPlane
    const h=p[1]*cp[0]+p[2]*cp[1]-cp[2]
    const capCover=smoothstep(-0.045,0.005,h)*smoothstep(-0.135,-0.095,ry)
    const fringe=fit.capLift*smoothstep(0.045,0.095,rz)*(1-smoothstep(0.004,0.042,h))
    const compress=Math.min(fit.pressDepth*capCover,Math.max(0,radLen-0.055))
    const delta=fringe-compress
    if(delta===0)return p
    const inv=delta/radLen
    return [p[0]+rx*inv,p[1]+ry*inv,p[2]+rz*inv]
  }

  return p
}

export function toDouyinHeadwearUniforms(fit){
  const f=fit||fitDouyinHeadwear('none')
  return {
    uDouyinHeadwearMode:f.modeIndex,
    uDouyinScalpOrigin:f.scalpOrigin.slice(),
    uDouyinBandCenter:f.bandCenter.slice(),
    uDouyinBandNormal:f.bandNormal.slice(),
    uDouyinBandHalfWidth:f.bandHalfWidth,
    uDouyinPressDepth:f.pressDepth,
    uDouyinClipOrigin:f.clipOrigin.slice(),
    uDouyinClipRadius:f.clipRadius,
    uDouyinClipTightness:f.clipTightness,
    uDouyinFanSpread:f.fanSpread,
    uDouyinCapPlane:f.capPlane.slice(),
    uDouyinCapLift:f.capLift
  }
}

// Drop-in analytical headwear hair deformer GLSL (exact parity with applyDouyinHeadwearCPU).
export const douyinHeadwearGLSL=/* glsl */`
uniform int uDouyinHeadwearMode;
uniform vec3 uDouyinScalpOrigin;
uniform vec3 uDouyinBandCenter;
uniform vec3 uDouyinBandNormal;
uniform float uDouyinBandHalfWidth;
uniform float uDouyinPressDepth;
uniform vec3 uDouyinClipOrigin;
uniform float uDouyinClipRadius;
uniform float uDouyinClipTightness;
uniform float uDouyinFanSpread;
uniform vec4 uDouyinCapPlane;
uniform float uDouyinCapLift;

vec3 applyDouyinHeadwear(
  vec3 pos,
  vec3 rootPos,
  int modeIndex,
  vec3 scalpOrigin,
  vec3 bandCenter,
  vec3 bandNormal,
  float bandHalfWidth,
  float pressDepth,
  vec3 clipOrigin,
  float clipRadius,
  float clipTightness,
  float fanSpread,
  vec4 capPlane,
  float capLift
) {
  if (modeIndex == 0) return pos;

  if (modeIndex == 2) {
    vec3 rad = pos - scalpOrigin;
    float radLen = length(rad);
    if (radLen < 1.e-6) return pos;
    float bandDist = abs(dot(pos - bandCenter, bandNormal));
    float bandProfile = 1.0 - smoothstep(bandHalfWidth * 0.35, bandHalfWidth * 1.85, bandDist);
    float upperMask = smoothstep(-0.085, -0.015, rad.y);
    float compress = min(pressDepth * bandProfile * upperMask, max(0.0, radLen - 0.055));
    return pos - rad * (compress / radLen);
  }

  if (modeIndex == 3) {
    float strandDist = length(pos - rootPos);
    float rootWeight = smoothstep(0.005, 0.045, strandDist);
    float backMask = 1.0 - smoothstep(-0.010, 0.055, rootPos.z - scalpOrigin.z);
    if (rootWeight <= 0.0 || backMask <= 0.0) return pos;

    vec3 d = pos - clipOrigin;
    float distToClip = length(d);
    float gatherZone = 1.0 - smoothstep(clipRadius * 0.25, clipRadius * 1.9, distToClip);
    float gatherWeight = clipTightness * gatherZone * rootWeight * backMask;
    vec3 gatherOffset = -vec3(d.x * 0.92, d.y * 0.55, d.z * 0.45) * gatherWeight;

    float tailZone = smoothstep(0.055, 0.14, strandDist)
      * smoothstep(clipRadius * 0.15, clipRadius * 0.95, distToClip)
      * (1.0 - smoothstep(clipRadius * 1.6, clipRadius * 3.0, distToClip));
    vec3 fanRaw = vec3(d.x, 0.18 * d.y, min(d.z, 0.0) - 0.025);
    float fanLen = length(fanRaw);
    vec3 fanDir = fanLen > 1.e-5 ? fanRaw / fanLen : vec3(0.0, 0.0, -1.0);
    vec3 fanOffset = fanDir * (fanSpread * tailZone * backMask);

    return pos + gatherOffset + fanOffset;
  }

  if (modeIndex == 1) {
    vec3 rad = pos - scalpOrigin;
    float radLen = length(rad);
    if (radLen < 1.e-6) return pos;
    float h = dot(vec2(pos.y, pos.z), capPlane.xy) - capPlane.z;
    float capCover = smoothstep(-0.045, 0.005, h) * smoothstep(-0.135, -0.095, rad.y);
    float fringe = capLift * smoothstep(0.045, 0.095, rad.z) * (1.0 - smoothstep(0.004, 0.042, h));
    float compress = min(pressDepth * capCover, max(0.0, radLen - 0.055));
    return pos + rad * ((fringe - compress) / radLen);
  }

  return pos;
}

vec3 applyDouyinHeadwearUniforms(vec3 pos, vec3 rootPos) {
  return applyDouyinHeadwear(
    pos,
    rootPos,
    uDouyinHeadwearMode,
    uDouyinScalpOrigin,
    uDouyinBandCenter,
    uDouyinBandNormal,
    uDouyinBandHalfWidth,
    uDouyinPressDepth,
    uDouyinClipOrigin,
    uDouyinClipRadius,
    uDouyinClipTightness,
    uDouyinFanSpread,
    uDouyinCapPlane,
    uDouyinCapLift
  );
}
`
