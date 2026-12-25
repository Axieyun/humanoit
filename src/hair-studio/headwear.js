// The knit cuff in clothing/night/beanie.js, expressed in the fitted
// portrait's local frame. The head joint frame tilts another 3.25 degrees.
export function fitHeadwear(target,fit){
  if(!fit)return target.set(0,0,0,0)
  const angle=(32.25+fit.tilt)*Math.PI/180
  const up=Math.cos(angle),back=Math.sin(angle)
  const height=up*1.614-back*.027+(fit.height-50)*.00034
  return target.set(up,-back,height,.0015+Math.max(0,fit.ease)*.0008)
}

export const headwearModes=Object.freeze({
  band:{id:'band',label:'Band / bunny ears / nurse cap',pressure:.012},
  clawClip:{id:'clawClip',label:'Claw clip updo',pressure:.018},
  cap:{id:'cap',label:'Soft cap',pressure:.02}
})

export function normalizeHeadwear(input){
  const value=typeof input==='string'?{mode:input}:input||{}
  const mode=headwearModes[value.mode]?value.mode:'band'
  return {mode,tilt:Number.isFinite(value.tilt)?Math.max(-25,Math.min(25,value.tilt)):0,
    pressure:Number.isFinite(value.pressure)?Math.max(0,Math.min(.03,value.pressure)):headwearModes[mode].pressure,
    crownLift:Number.isFinite(value.crownLift)?Math.max(0,Math.min(1,value.crownLift)):0.62}
}

// Analytic offsets for the three Douyin headwear families. The caller applies
// these in head-local space to the authored cap or clip control points.
export function headwearShape(point,input){
  const s=normalizeHeadwear(input),p={x:point?.x||0,y:point?.y||0,z:point?.z||0}
  if(s.mode==='clawClip'){
    const dx=p.x,dy=p.y-1.565,dz=p.z+.095
    const bind=Math.exp(-((dx/.12)**2+(dy/.09)**2+(dz/.08)**2))
    p.y+=.018*bind*s.crownLift;p.z-=.012*bind
  }else if(s.mode==='cap'){
    p.y+=.008*s.crownLift*Math.exp(-((p.x/.18)**2+((p.y-1.60)/.16)**2))
  }else{
    p.y-=s.pressure*Math.exp(-((p.x/.18)**2+((p.y-1.60)/.10)**2))
  }
  return p
}

// Limit lift over the scalp in the last few centimetres below the cuff.
// Use the existing skin query after motion, leaving all groom data untouched.
export const headwearGLSL=`
#ifndef GAME_POSE
uniform vec4 hairCover;
#endif
vec3 fitToScalp(vec3 p,vec3 r,float len,float radius){
  float shift=max(0.,radius/len-1.);
  #ifndef GAME_POSE
  if(hairCover.w>0.&&radius>.02){
    vec3 limit=skinOrigin+r*((radius+hairCover.w)/len);
    // Measure the fall down the nape at the actual strand height. Using
    // the projected height would pull the free ends up into the cuff.
    float h=dot(vec2(p.y,limit.z),hairCover.xy)-hairCover.z;
    // The rolled opening dips at the back. Follow it until the yarn
    // has turned inward so long locks clear the underside as they fall.
    h+=.021*smoothstep(.024,.090,-r.z);
    float cover=smoothstep(-.045,-.004,h)*smoothstep(-.135,-.10,r.y);
    // The thick turned rib has room to keep the fringe full over
    // the forehead as it emerges from under the opening.
    float fringe=.013*smoothstep(.061,.105,r.z)*(1.-smoothstep(.004,.040,h));
    shift+=min(0.,(radius+hairCover.w+fringe)/len-1.)*cover;
    // A long lock can bridge the concave nape between scalp samples.
    // Guide it through the back opening horizontally, keeping its length.
    if(r.z<-.025){
      vec3 q=p+r*shift;
      float edge=dot(vec2(q.y,-.070),hairCover.xy)-hairCover.z;
      vec2 radial=q.xz-skinOrigin.xz;
      float tuck=smoothstep(-.068,-.019,edge)*smoothstep(.025,.061,-r.z);
      q.xz+=radial*min(0.,(.0685+hairCover.w)/length(radial)-1.)*tuck;
      return q;
    }
  }
  #endif
  return p+r*shift;
}
`
