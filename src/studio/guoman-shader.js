// Chinese-aesthetic Guoman translucent shading presets, zero-sampler GLSL helper,
// and exact CPU mirror. Zero sampler2D declarations to stay inside Humanoit's
// 16-sampler WebGL budget.

const clamp=(v,lo,hi)=>{
  const n=Number(v)
  return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):lo
}
const clampOr=(v,lo,hi,fallback)=>{
  const n=Number(v)
  return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback
}
const round4=v=>Math.round(v*1e4)/1e4
const hexColor=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback
const smoothstep=(edge0,edge1,x)=>{
  const span=edge1-edge0
  if(!(Math.abs(span)>1e-7))return x>=edge1?1:0
  const t=clamp((x-edge0)/span,0,1)
  return t*t*(3-2*t)
}

export function hexToLinearRgb(hex,fallback=[1,1,1]){
  const valid=hexColor(hex,null)
  if(!valid)return [...fallback]
  const raw=valid.slice(1)
  return [0,2,4].map(i=>{
    const s=parseInt(raw.slice(i,i+2),16)/255
    return round4(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)
  })
}

function normRgb(input,fallback,maxVal=1.5){
  if(typeof input==='string')return hexToLinearRgb(input,fallback)
  if(Array.isArray(input)&&input.length>=3){
    return [
      round4(clampOr(input[0],0,maxVal,fallback[0])),
      round4(clampOr(input[1],0,maxVal,fallback[1])),
      round4(clampOr(input[2],0,maxVal,fallback[2]))
    ]
  }
  if(input&&typeof input==='object'&&'r' in input&&'g' in input&&'b' in input){
    return [
      round4(clampOr(input.r,0,maxVal,fallback[0])),
      round4(clampOr(input.g,0,maxVal,fallback[1])),
      round4(clampOr(input.b,0,maxVal,fallback[2]))
    ]
  }
  return [...fallback]
}

export const GUOMAN_STYLE_PRESETS=Object.freeze({
  douyinPorcelain:Object.freeze({
    id:'douyinPorcelain',
    label:'Douyin Porcelain',
    zhLabel:'抖音冷白水光肌',
    description:'Crisp cold-milk-pink base, chromatic peach-rose terminator tint, subtle nasal-shadow suppression, gentle cheek floor lift, zero outline.',
    baseTint:Object.freeze([1.01,.986,.996]),
    shadowTint:Object.freeze([.94,.71,.77]),
    terminatorTint:Object.freeze([1,.74,.73]),
    shadowThreshold:.14,
    shadowSoftness:.42,
    celBlend:.22,
    shadowFloor:.24,
    terminatorStrength:.28,
    noseShadowSoften:.45,
    rimColor:Object.freeze([1,.92,.95]),
    rimPower:3.4,
    rimStrength:.24,
    backlitStrength:.18,
    eyeSparkleBoost:.2,
    outline:Object.freeze({enabled:false,widthMm:0,colorHex:'#4a2b35',depthBias:0}),
    bloom:Object.freeze({threshold:.92,strength:.18,tintHex:'#ffeef4'})
  }),
  guomanSilk:Object.freeze({
    id:'guomanSilk',
    label:'Guoman Silk Jade',
    zhLabel:'国漫半写实丝绒玉肌',
    description:'Translucent jade-peach SSS terminator ramp, soft silk hair halo rim, poreless smooth skin roll-off, subtle backlit ear/cheek glow.',
    baseTint:Object.freeze([1.015,.99,.975]),
    shadowTint:Object.freeze([.9,.63,.61]),
    terminatorTint:Object.freeze([1,.62,.54]),
    shadowThreshold:.1,
    shadowSoftness:.52,
    celBlend:.18,
    shadowFloor:.2,
    terminatorStrength:.42,
    noseShadowSoften:.38,
    rimColor:Object.freeze([1,.9,.86]),
    rimPower:2.8,
    rimStrength:.34,
    backlitStrength:.34,
    eyeSparkleBoost:.16,
    outline:Object.freeze({enabled:false,widthMm:0,colorHex:'#3d2220',depthBias:0}),
    bloom:Object.freeze({threshold:.88,strength:.24,tintHex:'#ffece2'})
  }),
  gothicDoll:Object.freeze({
    id:'gothicDoll',
    label:'Gothic Porcelain Doll',
    zhLabel:'暗黑哥特瓷娃娃',
    description:'Pale ivory porcelain skin, cool plum-crimson shadow shift, high-contrast porcelain eye sparkle, crisp rim edge.',
    baseTint:Object.freeze([1,.99,1]),
    shadowTint:Object.freeze([.78,.54,.7]),
    terminatorTint:Object.freeze([.92,.54,.68]),
    shadowThreshold:.18,
    shadowSoftness:.28,
    celBlend:.45,
    shadowFloor:.16,
    terminatorStrength:.3,
    noseShadowSoften:.34,
    rimColor:Object.freeze([.95,.86,1]),
    rimPower:4.2,
    rimStrength:.42,
    backlitStrength:.14,
    eyeSparkleBoost:.38,
    outline:Object.freeze({enabled:false,widthMm:0,colorHex:'#2c1424',depthBias:0}),
    bloom:Object.freeze({threshold:.9,strength:.2,tintHex:'#f3e2ff'})
  }),
  celLuminous:Object.freeze({
    id:'celLuminous',
    label:'Luminous Chinese Cel',
    zhLabel:'国人通透二次元',
    description:'PaperZhu-inspired luminous cel ramp with chromatic sakura-pink shadow shift, face floor recovery, Fresnel rim, inverted-hull outline and bloom hints.',
    baseTint:Object.freeze([1.02,.99,1]),
    shadowTint:Object.freeze([.92,.67,.79]),
    terminatorTint:Object.freeze([1,.66,.72]),
    shadowThreshold:.22,
    shadowSoftness:.09,
    celBlend:.85,
    shadowFloor:.32,
    terminatorStrength:.38,
    noseShadowSoften:.62,
    rimColor:Object.freeze([1,.93,.98]),
    rimPower:3,
    rimStrength:.38,
    backlitStrength:.24,
    eyeSparkleBoost:.3,
    outline:Object.freeze({enabled:true,widthMm:1.15,colorHex:'#522938',depthBias:.0015}),
    bloom:Object.freeze({threshold:.82,strength:.34,tintHex:'#ffeaf5'})
  })
})

export const DEFAULT_GUOMAN_STYLE='douyinPorcelain'

export function normalizeGuomanStyle(input){
  const isObj=input&&typeof input==='object'
  const rawId=typeof input==='string'?input:(isObj?(input.preset??input.id):DEFAULT_GUOMAN_STYLE)
  const id=Object.hasOwn(GUOMAN_STYLE_PRESETS,rawId)?rawId:DEFAULT_GUOMAN_STYLE
  const base=GUOMAN_STYLE_PRESETS[id]
  const src=isObj?input:{}
  const outlineIn=src.outline&&typeof src.outline==='object'?src.outline:{}
  const bloomIn=src.bloom&&typeof src.bloom==='object'?src.bloom:{}
  const outlineEnabled=outlineIn.enabled!==undefined?Boolean(outlineIn.enabled):base.outline.enabled
  return {
    id,
    label:base.label,
    zhLabel:base.zhLabel,
    description:base.description,
    baseTint:normRgb(src.baseTint,base.baseTint,1.25),
    shadowTint:normRgb(src.shadowTint,base.shadowTint,1.25),
    terminatorTint:normRgb(src.terminatorTint,base.terminatorTint,1.25),
    shadowThreshold:round4(clampOr(src.shadowThreshold,-.5,.8,base.shadowThreshold)),
    shadowSoftness:round4(clampOr(src.shadowSoftness,.005,1,base.shadowSoftness)),
    celBlend:round4(clampOr(src.celBlend,0,1,base.celBlend)),
    shadowFloor:round4(clampOr(src.shadowFloor,0,.75,base.shadowFloor)),
    terminatorStrength:round4(clampOr(src.terminatorStrength,0,1,base.terminatorStrength)),
    noseShadowSoften:round4(clampOr(src.noseShadowSoften,0,1,base.noseShadowSoften)),
    rimColor:normRgb(src.rimColor,base.rimColor,1.5),
    rimPower:round4(clampOr(src.rimPower,.5,12,base.rimPower)),
    rimStrength:round4(clampOr(src.rimStrength,0,1.5,base.rimStrength)),
    backlitStrength:round4(clampOr(src.backlitStrength,0,1,base.backlitStrength)),
    eyeSparkleBoost:round4(clampOr(src.eyeSparkleBoost,0,1,base.eyeSparkleBoost)),
    outline:{
      enabled:outlineEnabled,
      widthMm:outlineEnabled?round4(clampOr(outlineIn.widthMm,0,8,base.outline.widthMm||1)):0,
      colorHex:hexColor(outlineIn.colorHex,base.outline.colorHex),
      depthBias:outlineEnabled?round4(clampOr(outlineIn.depthBias,0,.05,base.outline.depthBias)):0
    },
    bloom:{
      threshold:round4(clampOr(bloomIn.threshold,.2,2,base.bloom.threshold)),
      strength:round4(clampOr(bloomIn.strength,0,1.5,base.bloom.strength)),
      tintHex:hexColor(bloomIn.tintHex,base.bloom.tintHex)
    }
  }
}

export function guomanUniforms(input=DEFAULT_GUOMAN_STYLE){
  const s=normalizeGuomanStyle(input)
  return {
    uGuomanBaseTint:{value:[...s.baseTint]},
    uGuomanShadowTint:{value:[...s.shadowTint]},
    uGuomanTerminatorTint:{value:[...s.terminatorTint]},
    uGuomanRimColor:{value:[...s.rimColor]},
    uGuomanThreshold:{value:s.shadowThreshold},
    uGuomanSoftness:{value:s.shadowSoftness},
    uGuomanCelBlend:{value:s.celBlend},
    uGuomanShadowFloor:{value:s.shadowFloor},
    uGuomanTerminatorStrength:{value:s.terminatorStrength},
    uGuomanNoseShadowSoften:{value:s.noseShadowSoften},
    uGuomanRimPower:{value:s.rimPower},
    uGuomanRimStrength:{value:s.rimStrength},
    uGuomanBacklitStrength:{value:s.backlitStrength}
  }
}

export function updateGuomanUniforms(uniforms,input){
  if(!uniforms)return
  const s=normalizeGuomanStyle(input)
  const setVec=(u,rgb)=>{
    if(!u)return
    if(u.value?.set)u.value.set(rgb[0],rgb[1],rgb[2])
    else u.value=[...rgb]
  }
  setVec(uniforms.uGuomanBaseTint,s.baseTint)
  setVec(uniforms.uGuomanShadowTint,s.shadowTint)
  setVec(uniforms.uGuomanTerminatorTint,s.terminatorTint)
  setVec(uniforms.uGuomanRimColor,s.rimColor)
  if(uniforms.uGuomanThreshold)uniforms.uGuomanThreshold.value=s.shadowThreshold
  if(uniforms.uGuomanSoftness)uniforms.uGuomanSoftness.value=s.shadowSoftness
  if(uniforms.uGuomanCelBlend)uniforms.uGuomanCelBlend.value=s.celBlend
  if(uniforms.uGuomanShadowFloor)uniforms.uGuomanShadowFloor.value=s.shadowFloor
  if(uniforms.uGuomanTerminatorStrength)uniforms.uGuomanTerminatorStrength.value=s.terminatorStrength
  if(uniforms.uGuomanNoseShadowSoften)uniforms.uGuomanNoseShadowSoften.value=s.noseShadowSoften
  if(uniforms.uGuomanRimPower)uniforms.uGuomanRimPower.value=s.rimPower
  if(uniforms.uGuomanRimStrength)uniforms.uGuomanRimStrength.value=s.rimStrength
  if(uniforms.uGuomanBacklitStrength)uniforms.uGuomanBacklitStrength.value=s.backlitStrength
}

// Pure WebGL2 / Three.js GLSL helper. Strictly zero texture samplers.
export const guomanShadingGLSL=/* glsl */`
uniform vec3 uGuomanBaseTint;
uniform vec3 uGuomanShadowTint;
uniform vec3 uGuomanTerminatorTint;
uniform vec3 uGuomanRimColor;
uniform float uGuomanThreshold;
uniform float uGuomanSoftness;
uniform float uGuomanCelBlend;
uniform float uGuomanShadowFloor;
uniform float uGuomanTerminatorStrength;
uniform float uGuomanNoseShadowSoften;
uniform float uGuomanRimPower;
uniform float uGuomanRimStrength;
uniform float uGuomanBacklitStrength;
uniform float uGuomanEnabled;
uniform float uGuomanBlend;

vec3 applyGuomanShading(
  vec3 baseColor,
  vec3 N,
  vec3 V,
  vec3 L,
  float ndl,
  float noseMask,
  float uThreshold,
  float uSoftness,
  float celBlend,
  float uShadowFloor,
  vec3 shadowTint,
  vec3 terminatorTint,
  float terminatorStrength,
  float noseShadowSoften,
  vec3 uRimColor,
  float uRimPower,
  float rimStrength,
  float backlitStrength
){
  vec3 base=max(baseColor,vec3(0.0));
  vec3 nN=normalize(N+vec3(0.0,0.0,1e-6));
  vec3 nV=normalize(V+vec3(0.0,0.0,1e-6));
  float safeNdl=clamp(ndl,-1.0,1.0);
  float ndv=clamp(dot(nN,nV),0.0,1.0);
  float mask=clamp(noseMask,0.0,1.0);

  // Soften harsh dark shadows across the nose bridge under butterfly or side lighting.
  float noseLift=mask*clamp(noseShadowSoften,0.0,1.0);
  float effectiveNdl=mix(safeNdl,max(safeNdl,uThreshold+0.32),noseLift);

  // Blend smooth velvety half-Lambert with adjustable PaperZhu-style cel transition.
  float safeSoft=max(uSoftness,0.005);
  float celLit=smoothstep(uThreshold-safeSoft,uThreshold+safeSoft,effectiveNdl);
  float wrapLit=clamp(effectiveNdl*0.5+0.5,0.0,1.0);
  float softLit=wrapLit*wrapLit*(3.0-2.0*wrapLit);
  float effectiveCelBlend=clamp(celBlend,0.0,1.0)*(1.0-0.55*noseLift);
  float litFactor=mix(softLit,celLit,effectiveCelBlend);

  // Chromatic peach/rose/plum shadow ramp + translucent SSS terminator band (never muddy gray).
  float termDist=(effectiveNdl-uThreshold)/max(0.18,safeSoft+0.22);
  float termBand=exp(-termDist*termDist);
  vec3 ramp=mix(shadowTint*0.30,vec3(1.0),litFactor);
  ramp+=max(terminatorTint-vec3(0.55),vec3(-0.08))*(termBand*clamp(terminatorStrength,0.0,1.0)*0.34);
  ramp=max(ramp,vec3(0.0));
  vec3 shaded=base*ramp;

  // Luminance floor recovery keeps skin clear while preserving deep blacks (pupils, dark hair).
  float baseLum=dot(base,vec3(0.2126,0.7152,0.0722));
  float floorGain=clamp(baseLum*1.6,0.0,1.0);
  float tintLum=max(dot(shadowTint,vec3(0.2126,0.7152,0.0722)),0.001);
  vec3 floorTint=shadowTint/tintLum;
  vec3 lit=max(shaded,floorTint*(clamp(uShadowFloor,0.0,0.75)*floorGain));

  // View-dependent porcelain Fresnel rim halo + subtle backlit ear/cheek glow.
  float fresnel=pow(1.0-ndv,max(0.5,uRimPower));
  float rimGate=mix(0.35,1.0,smoothstep(-0.35,0.55,effectiveNdl));
  vec3 rim=uRimColor*(fresnel*max(rimStrength,0.0)*rimGate);
  float hasLight=step(1e-6,dot(L,L));
  vec3 nL=L*inversesqrt(max(dot(L,L),1e-6));
  float backAlign=mix(0.5,pow(clamp(dot(nV,-nL),0.0,1.0),2.0),hasLight);
  float backFacing=clamp(-safeNdl,0.0,1.0);
  vec3 backlit=terminatorTint*(backFacing*(0.45+0.55*backAlign)*fresnel*clamp(backlitStrength,0.0,1.0));

  return max(lit+rim+backlit,vec3(0.0));
}

vec3 applyGuomanShading(vec3 baseColor,vec3 N,vec3 V,vec3 L,float ndl,float noseMask){
  return applyGuomanShading(
    baseColor*uGuomanBaseTint,N,V,L,ndl,noseMask,
    uGuomanThreshold,uGuomanSoftness,uGuomanCelBlend,uGuomanShadowFloor,
    uGuomanShadowTint,uGuomanTerminatorTint,uGuomanTerminatorStrength,
    uGuomanNoseShadowSoften,uGuomanRimColor,uGuomanRimPower,
    uGuomanRimStrength,uGuomanBacklitStrength
  );
}
`

// Exact algebraic CPU mirror of applyGuomanShading for deterministic unit tests and calibration.
export function evalGuomanShadeCPU(baseRgb,ndl,ndv,preset=DEFAULT_GUOMAN_STYLE,noseMask=0,options={}){
  const s=normalizeGuomanStyle(preset)
  const rawBase=normRgb(baseRgb,[0,0,0],10)
  const base=[
    Math.max(0,rawBase[0]*s.baseTint[0]),
    Math.max(0,rawBase[1]*s.baseTint[1]),
    Math.max(0,rawBase[2]*s.baseTint[2])
  ]
  const safeNdl=clampOr(ndl,-1,1,0)
  const safeNdv=clampOr(ndv,0,1,0)
  const mask=clampOr(noseMask,0,1,0)

  const noseLift=mask*s.noseShadowSoften
  const effectiveNdl=safeNdl+(Math.max(safeNdl,s.shadowThreshold+.32)-safeNdl)*noseLift

  const safeSoft=Math.max(s.shadowSoftness,.005)
  const celLit=smoothstep(s.shadowThreshold-safeSoft,s.shadowThreshold+safeSoft,effectiveNdl)
  const wrapLit=clamp(effectiveNdl*.5+.5,0,1)
  const softLit=wrapLit*wrapLit*(3-2*wrapLit)
  const effectiveCelBlend=s.celBlend*(1-.55*noseLift)
  const litFactor=softLit+(celLit-softLit)*effectiveCelBlend

  const termDist=(effectiveNdl-s.shadowThreshold)/Math.max(.18,safeSoft+.22)
  const termBand=Math.exp(-termDist*termDist)
  const termScale=termBand*s.terminatorStrength*.34

  const baseLum=.2126*base[0]+.7152*base[1]+.0722*base[2]
  const floorGain=clamp(baseLum*1.6,0,1)
  const tintLum=Math.max(.2126*s.shadowTint[0]+.7152*s.shadowTint[1]+.0722*s.shadowTint[2],.001)
  const floorLevel=s.shadowFloor*floorGain

  const fresnel=Math.pow(1-safeNdv,Math.max(.5,s.rimPower))
  const rimGate=.35+.65*smoothstep(-.35,.55,effectiveNdl)
  const backAlign=clampOr(options.backAlign,0,1,.5)
  const backFacing=clamp(-safeNdl,0,1)
  const backFactor=backFacing*(.45+.55*backAlign)*fresnel*s.backlitStrength

  const out=[0,0,0]
  for(let i=0;i<3;i++){
    const shadowBase=s.shadowTint[i]*.3
    const termDelta=Math.max(s.terminatorTint[i]-.55,-.08)*termScale
    const ramp=Math.max(0,shadowBase+(1-shadowBase)*litFactor+termDelta)
    const shaded=base[i]*ramp
    const lit=Math.max(shaded,(s.shadowTint[i]/tintLum)*floorLevel)
    const rim=s.rimColor[i]*(fresnel*s.rimStrength*rimGate)
    const backlit=s.terminatorTint[i]*backFactor
    const val=lit+rim+backlit
    out[i]=Number.isFinite(val)&&val>0?val:0
  }
  return out
}
