import {setSlot,slotUniforms} from '../studio/material-slots.js'
import {eyeLook} from './eye-settings.js'
import {creatorEyesOn} from './creator-eyes.js'
import * as T from 'three'
import {defaults} from './complexion.js'
import {diameter,irisCentre,irisEditor} from './iris.js'
import {douyinEyeStrength} from './douyin-iris.js'
import {lashTop,lashBottom} from './pigment.js'
import {lerp,sat} from './surface.js'

// Opposite-side partners of the welded lash lines, in nasal to temporal
// order. Look direction rotates the globe independently of these samples.
const lids=[
  [[938,13803,961,13766,962,14673,959,13762,958,15104,917,13691,916,13801,982,14730,843,13585,842,13581,841],
   [938,882,13635,881,13640,883,15095,865,13614,864,14737,862,13608,858,13607,828,13564,829,14726,824,13555]],
  [[4009,...lashTop],[4009,...lashBottom]]
]
// The inner lip sits behind the lower lashes. Following its own edge
// prevents the waterline sliding down the iris on narrower identities.
const rim=[
  [938,924,19215,13702,18762,902,13673,901,13670,900,14739,871,18735,13623,18733,13562,830,14741,13557,18712],
  [4009,3995,22228,7722,21775,3973,7692,3972,7689,3971,8760,3942,21748,7642,21746,7586,3901,8762,7577,21725]
]
function sample(a,row,x,out){
  let k=1
  while(k<row.length-1&&Math.abs(a[3*row[k]])<x)k++
  const i=3*row[k-1],j=3*row[k],start=Math.abs(a[i])
  const t=sat((x-start)/Math.max(.00001,Math.abs(a[j])-start))
  if(out)out.set(lerp(a[i],a[j],t),lerp(a[i+1],a[j+1],t),lerp(a[i+2],a[j+2],t))
  return 1000*lerp(a[i+1],a[j+1],t)-1600
}

// Card roots can sit above or below the edited lid by over a millimetre.
// Follow the actual rim, preserving the card's local curl and direction.
export function lashRoot(a,top,root){
  const row=lids[root.x<0?0:1][top?0:1]
  sample(a,row,Math.abs(root.x),root)
  root.y+=top ? .00008 : -.00009
  root.z-=top ? .000026 : .000095
}

// The articulated meshes carry positions in head space. Recover the eye
// frame from diametrically opposite rest vertices, even after a gaze edit.
function orientation(rest){
  const poles=[]
  for(const axis of [0,1])for(const sign of [-1,1]){
    let best=0
    for(let i=3;i<rest.length;i+=3)if(sign*rest[i+axis]>sign*rest[best+axis])best=i
    poles.push(best)
  }
  const v=new T.Vector3(),x=v.clone(),y=v.clone(),z=v.clone()
  function frame(p,out){
    x.fromArray(p,poles[1]).sub(v.fromArray(p,poles[0])).normalize()
    y.fromArray(p,poles[3]).sub(v.fromArray(p,poles[2]))
    z.crossVectors(x,y).normalize()
    y.crossVectors(z,x)
    return out.set(x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z)
  }
  const inv=frame(rest,new T.Matrix3()).transpose()
  return (p,out)=>frame(p,out).multiply(inv)
}

export function cornea(data,side,origin){
  const pigment=irisEditor(side)
  const material=new T.MeshStandardMaterial({map:pigment.map,roughness:.23})
  material.name='Cornea and iris'
  material.userData.douyinOptics={version:1,ior:1.336,catchlightModel:'dual-window',waterline:true}
  const upper=lids[side<0?0:1][0],lower=rim[side<0?0:1]
  const key=side<0?'eyeRight':'eyeLeft'
  const keySlot=side===1?'EyeLeft':'EyeRight'
  const uniforms={
    ...slotUniforms('EyeShell','LacrimalFluid',keySlot),
    eyeAxis:{value:new T.Matrix3()},eyeOffset:{value:origin.clone()},
    eyeCentre:{value:new T.Vector2(...irisCentre(side))},
    eyeLids:{value:new Float32Array(66)},eyeSpan:{value:new T.Vector2()},
    creatorEye:{value:0},irisNormalField:{value:pigment.map},
    eyeRadius:{value:6},eyeWet:{value:1},eyeDepth:{value:1},eyePulse:{value:0},
    douyinEye:{value:0},douyinCatch:{value:.86},douyinGlow:{value:.76},
    douyinGlowTint:{value:new T.Color('#ecc6be')},eyeGaze:{value:new T.Vector2()}
  }
  uniforms.tintGlobe=uniforms['tint'+keySlot]
  uniforms.finishGlobe=uniforms['finish'+keySlot]
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=vertexHeader+shader.vertexShader.replace('#include <begin_vertex>',vertex)
    shader.fragmentShader=fragmentHeader+shader.fragmentShader
      .replace('#include <map_fragment>',optics)
      .replace('#include <normal_fragment_maps>',diffuseNormal)
      .replace('#include <opaque_fragment>',reflection)
  }
  material.customProgramCacheKey=()=>'forma-eye-3'
  material.addEventListener('dispose',()=>pigment.normal?.dispose())
  let last,orient
  function update(options,head,pupil=0){
    options=eyeLook(options,side===1?'left':'right')
    for(const key of [keySlot,'EyeShell','LacrimalFluid'])setSlot(uniforms,key,options)
    uniforms.eyePulse.value=pupil
    uniforms.eyeRadius.value=pigment.update(options)
    uniforms.creatorEye.value=+(creatorEyesOn(options)&&!!pigment.normal)
    uniforms.irisNormalField.value=pigment.normal||pigment.map
    uniforms.eyeWet.value=sat((options.eyeWetness??defaults.eyeWetness)*.01)
    uniforms.eyeDepth.value=sat((options.eyeIrisDepth??defaults.eyeIrisDepth)*.01)
    uniforms.douyinEye.value=douyinEyeStrength(options)
    uniforms.douyinCatch.value=sat((options.eyeCatchlight??86)*.01)
    uniforms.douyinGlow.value=sat((options.eyeCrescent??76)*.01)
    uniforms.douyinGlowTint.value.set(options.eyeGlowColor??'#ecc6be')
    material.userData.douyinOptics.enabled=uniforms.douyinEye.value>0
    material.userData.douyinOptics.catchlight=uniforms.douyinCatch.value
    material.userData.douyinOptics.crescent=uniforms.douyinGlow.value
    const a=head?.anchor??data.anchor
    if(a===last)return
    last=a
    if(head){
      orient??=orientation(head.layout[key+'Base'])
      orient(head[key],uniforms.eyeAxis.value)
      uniforms.eyeOffset.value.set(0,0,0)
    }else{
      uniforms.eyeAxis.value.identity()
      uniforms.eyeOffset.value.copy(origin)
    }
    const start=Math.abs(a[upper[0]*3]),end=Math.abs(a[lower.at(-1)*3])
    uniforms.eyeSpan.value.set(start*1000,Math.max(1,(end-start)*1000))
    const line=uniforms.eyeLids.value
    for(let i=0;i<=32;i++){
      const x=lerp(start,end,i/32)
      line[2*i]=sample(a,upper,x)-.31
      line[2*i+1]=sample(a,lower,x)-.07
    }
  }
  return {material,update,gaze:value=>uniforms.eyeGaze.value.set(value?.x??0,value?.y??0)}
}

const varying=`
varying vec2 vLidPoint;
varying mat3 vEyeFrame;
`
const vertexHeader=varying+`
uniform mat3 eyeAxis;
uniform vec3 eyeOffset;
`
const vertex=`
#include <begin_vertex>
vLidPoint=(position.xy+eyeOffset.xy-vec2(0.,1.6))*1000.;
vEyeFrame=mat3(normalize(normalMatrix*eyeAxis[0]),normalize(normalMatrix*eyeAxis[1]),normalize(normalMatrix*eyeAxis[2]));
`
const fragmentHeader=varying+`
uniform vec4 tintGlobe,finishGlobe,tintEyeShell,tintLacrimalFluid;
uniform vec2 eyeCentre,eyeSpan,eyeLids[33];
uniform float eyeRadius,eyeWet,eyeDepth,eyePulse,creatorEye,douyinEye,douyinCatch,douyinGlow;
uniform vec3 douyinGlowTint;
uniform vec2 eyeGaze;
uniform sampler2D irisNormalField;
float gaussian(float x){return exp(-x*x);}
`
const optics=`
vec2 q=(vMapUv-.5)*${diameter}-eyeCentre;
q-=eyeGaze*eyeRadius*.24;
float r=length(q)/eyeRadius;
float corneal=1.-smoothstep(.78,1.12,r);
vec3 V=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
vec3 localView=V*vEyeFrame;
vec2 dome=q/(eyeRadius*1.39);
vec3 cap=normalize(vec3(dome,sqrt(max(.01,1.-dot(dome,dome)))));
// One effective refracting interface. Subtract the frontal ray so that the
// editor's size controls describe apparent radii in the reference view.
float irisIOR=mix(1.336,1.41,creatorEye);
vec3 ray=refract(-localView,cap,1./irisIOR);
vec3 axial=refract(vec3(0.,0.,-1.),cap,1./irisIOR);
float chamber=(1.05+3.1*eyeDepth)*max(0.,1.-r*r);
vec2 travel=(ray.xy/max(.32,-ray.z)-axial.xy/max(.32,-axial.z))*chamber;
// Keep the outer iris and the vessels fixed. The pulse changes the
// pupil opening without repainting or reuploading the fibre atlas.
vec2 inner=q+travel;
vec2 pulse=inner*eyePulse*(1.-smoothstep(.33,.94,length(inner)/eyeRadius));
vec2 through=vMapUv+(travel-pulse)/${diameter};
vec4 stroma=texture2D(map,through);
vec2 layer=travel*.105/${diameter};
vec4 fibre=texture2D(map,through-layer);
vec3 tissue=mix(stroma.rgb,fibre.rgb,.33*fibre.a);
float structure=stroma.a-.5;
tissue*=1.+mix(.39,.08,creatorEye)*structure;
diffuseColor.rgb*=mix(tissue,vec3(dot(tissue,vec3(.28,.59,.13))),.14*corneal*(1.-douyinEye));
if(tintGlobe.a>0.&&tintGlobe.x>=0.){
  vec3 color=tintGlobe.rgb*mix(vec3(1.),diffuseColor.rgb,finishGlobe.w);
  diffuseColor.rgb=mix(diffuseColor.rgb,color,tintGlobe.a);
}
float across=clamp((abs(vLidPoint.x)-eyeSpan.x)/eyeSpan.y,.0,.99999);
float slot=across*32.;
int indexLid=int(slot);
vec2 lid=mix(eyeLids[indexLid],eyeLids[indexLid+1],fract(slot));
float above=lid.x-vLidPoint.y;
float below=vLidPoint.y-lid.y;
float openEye=smoothstep(.12,2.8,lid.x-lid.y);
float corners=smoothstep(.02,.31,across)*(1.-smoothstep(.76,1.,across));
float topMin=mix(.16,.54,douyinEye),topSpan=mix(4.8,2.15,douyinEye);
float botMin=mix(.33,.74,douyinEye),cornerMin=mix(.47,.84,douyinEye);
float contact=(topMin+(1.-topMin)*smoothstep(-.6,topSpan,above))*(botMin+(1.-botMin)*smoothstep(-.13,1.87,below));
contact*=mix(cornerMin,1.,corners);
vec3 cornerTint=mix(vec3(1.23,.77,.74),vec3(1.05,.94,.95),douyinEye);
diffuseColor.rgb*=contact*mix(cornerTint,vec3(1.),corners);
if(tintEyeShell.a>0.&&tintEyeShell.x>=0.)
  diffuseColor.rgb=mix(diffuseColor.rgb,tintEyeShell.rgb,(1.-contact)*tintEyeShell.a);
`
const diffuseNormal=`
// Diffuse light reaches a recessed, slightly concave iris. The surface
// reflection uses the convex optical normal instead of this normal.
vec3 wetN=normalize(mix(normal,vEyeFrame*cap,corneal));
vec2 tangent=creatorEye>.5?(texture2D(irisNormalField,through).xy*2.-1.):vec2(0.);
vec3 irisN=normalize(vEyeFrame*vec3(-q*.049+tangent,1.));
normal=normalize(mix(normal,irisN,corneal));
`
const reflection=`
vec3 R=reflect(-V,wetN);
float fresnel=.022+.978*pow(1.-saturate(dot(wetN,V)),5.);
vec3 up=viewMatrix[1].xyz;
vec3 shine=vec3(0.);
vec3 film=vec3(0.);
vec3 focused=vec3(0.);
vec2 irisPoint=(q+travel)/eyeRadius;
float lower=below-.25-.035*sin(41.*across);
float aa=max(.04,.55*fwidth(below));
float meniscus=gaussian(lower/(.065+aa))*.11/(.065+aa)
  +.14*gaussian((lower-.12)/(.24+aa));
float visibility=smoothstep(-.27,.66,above)*smoothstep(-.19,.67,below)*openEye;
float glintAA=clamp(.45*length(fwidth(R)),.008,.23);
#if NUM_DIR_LIGHTS > 0
  for(int i=0;i<NUM_DIR_LIGHTS;i++){
    vec3 L=directionalLights[i].direction;
    vec3 power=directionalLights[i].color;
    vec3 right=normalize(cross(up,L)+vec3(.00001));
    vec2 panel=vec2(dot(R,right),dot(R,cross(L,right)));
    float facing=smoothstep(.5,.95,dot(R,L));
    // A broad diffuser and its narrower side strip, in the light's
    // own frame. Both follow rotation, exposure and the active mood.
    panel.y+=.061;
    vec2 edge=abs(panel)-vec2(.092,.053);
    float distanceToLight=length(max(edge,0.))-.051;
    float box=1.-smoothstep(-glintAA,glintAA+.011,distanceToLight);
    box*=.68+.32*smoothstep(-.08,.08,panel.y);
    box*=1.-.45*gaussian((panel.x-.066)/(.007+.28*glintAA));
    float strip=gaussian((panel.x+.201)/(.016+glintAA))*gaussian(panel.y/.088);
    float skirt=exp(-11.*dot(panel,panel));
    shine+=power*facing*(box*25.+strip*9.+skirt*1.92);
    // Concentrate incident light in a soft crescent opposite the lamp.
    vec3 source=L*vEyeFrame;
    float arc=smoothstep(.08,.48,-dot(irisPoint,source.xy));
    focused+=power*arc*max(0.,source.z)*gaussian((length(irisPoint)-.68)/.21);
    float align=dot(L,up);
    float sparkle=gaussian((dot(R-L,right))/.28);
    film+=power*max(0.,align)*(.044+.33*sparkle);
  }
#endif
float sky=smoothstep(-.18,.55,dot(up,R));
vec3 reflected=shine+vec3(.68,.97,1.38)*sky*(.31+.69*corneal);
float gloss=mix(.09,1.55,eyeWet);
if(tintGlobe.a>0.&&finishGlobe.x>=0.)gloss=mix(gloss,1.55*(1.-finishGlobe.x),tintGlobe.a);
if(tintLacrimalFluid.a>0.&&tintLacrimalFluid.x>=0.)
  film=mix(film,tintLacrimalFluid.rgb*(film+.3),tintLacrimalFluid.a);
outgoingLight=totalDiffuse*mix(1.,mix(.78,1.02,douyinEye),corneal)+totalEmissiveRadiance;
outgoingLight+=diffuseColor.rgb*focused*corneal*mix(.34,.52,douyinEye);
float lowerGlass=smoothstep(.12,-.64,irisPoint.y)*gaussian((length(irisPoint)-.58)/.22);
float catchVis=smoothstep(-.12,.42,above)*smoothstep(-.10,.40,below)*openEye*corneal;
outgoingLight+=(diffuseColor.rgb*.62+douyinGlowTint*.38)*lowerGlass*catchVis*douyinEye*douyinGlow*.20;
vec2 specUV=q/eyeRadius-localView.xy*.20;
vec2 d1=specUV-vec2(-.29,.17);
vec2 r1=vec2(d1.x*.927-d1.y*.375,d1.x*.375+d1.y*.927)/vec2(.172,.118);
float l1=length(r1);
float mainDot=1.-smoothstep(.68,1.02,l1);
float mainHalo=exp(-3.6*l1*l1)*.28;
float l2=length((specUV-vec2(.32,-.23))/vec2(.064,.058));
float secDot=1.-smoothstep(.48,1.02,l2);
float secHalo=exp(-4.0*l2*l2)*.22;
float l3=length((specUV-vec2(-.08,.28))/vec2(.058,.044));
float microDot=(1.-smoothstep(.48,1.02,l3))*.78;
float rimArc=smoothstep(.66,.94,length(specUV))*(1.-smoothstep(.96,1.08,length(specUV)))*smoothstep(-.15,.55,-specUV.y)*.14;
vec3 douyinSpec=vec3(1.96,1.91,1.90)*(mainDot*1.42+mainHalo+secDot*1.08+secHalo*.48+microDot*.95)+douyinGlowTint*rimArc*1.05;
outgoingLight+=douyinSpec*catchVis*douyinEye*douyinCatch;
outgoingLight+=gloss*visibility*mix(.18,1.,corneal)*min(.22,fresnel)*reflected;
outgoingLight+=gloss*openEye*meniscus*(film+vec3(.42,.38,.40)*douyinEye*douyinCatch)*corners*mix(1.,1.85,douyinEye*douyinCatch)*(.68+.19*sin(127.*across)+.13*cos(69.*across));
#include <opaque_fragment>
`
