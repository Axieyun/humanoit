import * as T from 'three'
import {sat} from './surface.js'

// Douyin 3D Structural Beauty & Makeup Engine (canonical template space p).
// Adapts live-beauty SDK passes (GPUPixel / ByteDance Effect: aegyo-sal
// highlight + shadow, inner-corner pearl shimmer, 3D nose-tip/bridge glow +
// alar-groove concealer, under-eye/nose-tip blush, crease/AO neutralization,
// and popsicle-stain jelly lip gloss) to true 3D skin with zero extra samplers.

export const douyinMakeupDefaults={
  aegyoSal:84,
  glitter:74,
  noseSculpt:86,
  midfaceBlush:72,
  creaseErase:92,
  lipGlow:78,
  faceContour:22
}

export const douyinMakeupPresets=[
  {
    id:'pure-desire',name:'Pure Desire',zh:'纯欲水光妆',
    settings:{beauty:88,aegyoSal:86,glitter:78,noseSculpt:88,midfaceBlush:74,creaseErase:94,lipGlow:84,faceContour:18}
  },{
    id:'sweet-douyin',name:'Sweet Douyin',zh:'抖音甜妹卧蚕妆',
    settings:{beauty:92,aegyoSal:94,glitter:90,noseSculpt:84,midfaceBlush:88,creaseErase:96,lipGlow:88,faceContour:20}
  },{
    id:'douyin-latina',name:'Douyin x Latina',zh:'混血轻欧美截断妆',
    settings:{beauty:78,aegyoSal:68,glitter:86,noseSculpt:96,midfaceBlush:66,creaseErase:86,lipGlow:80,faceContour:68}
  },{
    id:'clean-glow',name:'Clean Maiden',zh:'伪素颜清透少女',
    settings:{beauty:82,aegyoSal:62,glitter:42,noseSculpt:68,midfaceBlush:46,creaseErase:90,lipGlow:56,faceContour:10}
  }
]

export function douyinBeautyUniforms(){
  return {
    douyinMakeupA:{value:new T.Vector4(0,0,0,0)},
    douyinMakeupB:{value:new T.Vector4(0,0,0,0)}
  }
}

export function updateDouyinBeauty(uniforms,look){
  const p=look?.realisticShading
  const beauty=sat(p?.douyinBeauty??0)
  if(beauty<=0){
    uniforms.douyinMakeupA.value.set(0,0,0,0)
    uniforms.douyinMakeupB.value.set(0,0,0,0)
    return 0
  }
  const get=(k,fallback)=>sat((Number.isFinite(p?.[k])?p[k]:fallback)*.01)*beauty
  uniforms.douyinMakeupA.value.set(
    get('aegyoSal',douyinMakeupDefaults.aegyoSal),
    get('glitter',douyinMakeupDefaults.glitter),
    get('noseSculpt',douyinMakeupDefaults.noseSculpt),
    get('midfaceBlush',douyinMakeupDefaults.midfaceBlush)
  )
  uniforms.douyinMakeupB.value.set(
    get('creaseErase',douyinMakeupDefaults.creaseErase),
    get('lipGlow',douyinMakeupDefaults.lipGlow),
    get('faceContour',douyinMakeupDefaults.faceContour),
    beauty
  )
  return beauty
}

// Branchless canonical-space GLSL evaluated after lowerMargin/lidBand in dermisGLSL.
export const douyinBeautyGLSL=`
uniform vec4 douyinMakeupA,douyinMakeupB;
float dySpot(float x,float y,float cx,float cy,float rx,float ry){
  vec2 q=vec2((x-cx)/rx,(y-cy)/ry);
  return exp(-dot(q,q));
}
void liftDouyinAO(vec3 p,inout float shade,inout float cavity,float enabled){
  float erase=douyinMakeupB.x*enabled;
  float x=abs(p.x)*1000.,y=p.y*1000.-1600.,z=p.z*1000.;
  float front=smoothstep(86.,108.,z)*smoothstep(-105.,-80.,y)*(1.-smoothstep(32.,52.,y))*(1.-smoothstep(62.,78.,x));
  // Alar nose-wing groove, tear-trough eye-bag, nasolabial triangle, mouth corners, and below-lip groove.
  float alar=dySpot(x,y,15.5,-34.8,7.8,9.6)*smoothstep(104.,116.,z)*(1.-vFeatures.y);
  float trough=dySpot(x,y,29.5,-5.8,10.5,5.2)*smoothstep(94.,106.,z);
  float naso=dySpot(x,y,24.8,-54.5,11.0,15.5)*smoothstep(98.,110.,z)*(1.-vFeatures.x);
  float underLip=dySpot(x,y,0.,-79.5,14.5,5.2)*smoothstep(102.,114.,z)*(1.-vFeatures.x);
  float lift=clamp(max(max(alar*.96,trough*.84),max(naso*.88,underLip*.76))*front*erase,0.,1.);
  shade=mix(shade,1.,lift);
  cavity=mix(cavity,1.,lift);
}
void applyDouyinMakeup(vec3 p,float grain,inout vec3 albedo,inout float rough,inout float oil,float enabled){
  float mAegyo=douyinMakeupA.x*enabled;
  float mGlit=douyinMakeupA.y*enabled;
  float mNose=douyinMakeupA.z*enabled;
  float mBlush=douyinMakeupA.w*enabled;
  float mErase=douyinMakeupB.x*enabled;
  float mLip=douyinMakeupB.y*enabled;
  float mCont=douyinMakeupB.z*enabled;
  float x=abs(p.x)*1000.,y=p.y*1000.-1600.,z=p.z*1000.;
  float faceZone=smoothstep(74.,96.,z)*smoothstep(-112.,-92.,y)*(1.-smoothstep(48.,72.,y))*(1.-smoothstep(72.,88.,x));
  float nonLip=1.-vFeatures.x;
  float nonNostril=1.-vFeatures.y;

  // 1. Aegyo-sal (warm coral lash-root wash + plump champagne cushion at 2.7mm + soft rose-terracotta crease at 5.2mm).
  float lm=lowerMargin(x);
  float dLow=lm-y;
  float eyeSpan=smoothstep(20.5,25.5,x)*(1.-smoothstep(40.5,45.5,x))*smoothstep(86.,98.,z);
  float lashWash=lidBand(dLow-.75,1.05)*smoothstep(22.,27.,x)*(1.-smoothstep(43.,48.,x))*smoothstep(86.,98.,z)*mAegyo;
  float aegyoHi=lidBand(dLow-2.70,1.48)*smoothstep(21.5,26.5,x)*(1.-smoothstep(38.5,43.5,x))*smoothstep(88.,98.,z)*mAegyo;
  float aegyoLine=lidBand(dLow-5.25,1.25)*smoothstep(23.0,27.5,x)*(1.-smoothstep(38.5,43.5,x))*smoothstep(88.,98.,z)*mAegyo;
  float bagLift=lidBand(dLow-8.8,3.2)*smoothstep(20.,26.,x)*(1.-smoothstep(37.,44.,x))*smoothstep(90.,102.,z)*mAegyo;
  albedo*=exp(-vec3(.04,.18,.17)*lashWash*.65);
  albedo=mix(albedo,albedo*vec3(1.12,1.09,1.06)+vec3(.078,.068,.062),clamp(aegyoHi*.92,0.,1.));
  albedo*=exp(-vec3(.165,.395,.375)*aegyoLine);
  albedo=mix(albedo,albedo*vec3(1.045,1.04,1.035)+vec3(.026,.024,.024),clamp(bagLift*.58,0.,1.));
  rough=mix(rough,.22,clamp(aegyoHi*.78,0.,1.));
  oil=max(oil,aegyoHi*.42);

  // 2. Inner-corner tear-duct pearl shimmer & center aegyo-sal satin highlight (眼头亮片 / 细闪).
  float duct=dySpot(x,y,19.4,5.4,2.5,1.85)*smoothstep(96.,104.,z);
  float aegyoSpark=dySpot(x,dLow,31.2,2.65,4.4,1.15)*eyeSpan;
  float sparkle=.74+.52*smoothstep(.58,.96,grain);
  float glitMask=clamp(max(duct*.95,aegyoSpark*.72)*mGlit,0.,1.);
  albedo+=vec3(.155,.138,.130)*glitMask*sparkle;
  rough=mix(rough,.16,glitMask*.85);
  oil=max(oil,glitMask*.60);

  // 3. 3D Structural Nose Sculpting: luminous button nose-tip dot + sleek bridge highlight + soft side shadow + alar concealer.
  float tipDot=dySpot(x,y,0.,-27.5,3.5,2.75)*smoothstep(130.,139.,z)*nonNostril;
  float bridgeLine=dySpot(x,y,0.,-12.5,2.35,9.5)*smoothstep(120.,130.,z);
  float noseSide=dySpot(x,y,7.2,-14.5,2.8,8.5)*smoothstep(114.,124.,z)*nonNostril*mNose;
  float alarLift=dySpot(x,y,15.5,-34.8,7.6,9.2)*smoothstep(104.,116.,z)*nonNostril*max(mNose,mErase);
  float tipMask=clamp(tipDot*mNose,0.,1.);
  float bridgeMask=clamp(bridgeLine*.76*mNose,0.,1.);
  albedo+=vec3(.26,.225,.218)*tipMask+vec3(.115,.102,.098)*bridgeMask;
  rough=mix(rough,.14,clamp(max(tipMask*.88,bridgeMask*.62),0.,1.));
  oil=max(oil,max(tipMask*.76,bridgeMask*.42));
  albedo*=exp(-vec3(.052,.118,.128)*noseSide*.68);
  albedo=mix(albedo,albedo*vec3(1.10,1.085,1.075)+vec3(.068,.062,.058),clamp(alarLift*.88,0.,1.));

  // 4. Douyin Lower-Outer "下至" Blush + Midface Under-Eye Blush + Nose-Tip & Chin Blush.
  float underOut=dySpot(x,dLow,39.8,2.2,7.6,3.5)*smoothstep(84.,96.,z);
  float midCheek=dySpot(x,y,35.5,-13.5,16.5,10.5)*smoothstep(88.,104.,z);
  float noseKiss=dySpot(x,y,0.,-25.5,7.2,4.4)*smoothstep(124.,134.,z)*nonNostril;
  float chinKiss=dySpot(x,y,0.,-89.5,9.5,5.0)*smoothstep(102.,114.,z);
  float blushEye=clamp(underOut*.52*mBlush,0.,1.);
  float blushFace=clamp(max(midCheek*.24,max(noseKiss*.22,chinKiss*.15))*mBlush*faceZone*nonLip,0.,1.);
  albedo=mix(albedo,albedo*vec3(1.03,.70,.72),blushEye);
  albedo=mix(albedo,albedo*vec3(1.045,.80,.82),blushFace);

  // 5. Optical Nasolabial & Mouth-Corner Concealing (结构遮瑕提亮去痕).
  float cornerLift=dySpot(x,y,24.8,-58.5,8.8,11.5)*smoothstep(98.,110.,z)*nonLip*mErase;
  albedo=mix(albedo,albedo*vec3(1.035,1.03,1.028)+vec3(.022,.020,.020),clamp(cornerLift*.68,0.,1.));

  // 6. Subtle Lateral Contour (小颜微修容, kept cleanly at outer face border).
  float sideCont=smoothstep(52.,68.,x)*smoothstep(-85.,-35.,y)*(1.-smoothstep(15.,40.,y))*smoothstep(55.,85.,z)*mCont;
  albedo*=exp(-vec3(.04,.085,.095)*sideCont*.48);

  // 7. Plump Popsicle-Stain Jelly Lip Gloss Pillow (嘟嘟水光唇中心与唇峰高光).
  float lowPillow=dySpot(x,y,0.,-68.2,9.2,3.1)*smoothstep(.25,.85,vFeatures.x);
  float bowGloss=dySpot(x,y,3.5,-57.2,4.0,1.5)*smoothstep(.15,.75,vFeatures.x);
  float lipSpec=clamp(max(lowPillow*.90,bowGloss*.68)*mLip,0.,1.);
  rough=mix(rough,.14,lipSpec*.85);
  oil=max(oil,lipSpec*.64);
  albedo+=vec3(.048,.026,.032)*lipSpec;
}
`
