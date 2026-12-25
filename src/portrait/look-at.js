const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))

// Resolve a bounded gaze target in the canonical +Z face frame.  The caller
// supplies world-space vectors after applying the current head transform.
// Returning normalized controls keeps the existing expression rig untouched
// until the artist explicitly enables camera lock.
export function cameraGaze(eye,camera,{horizontal=.78,vertical=.64}={}){
  const ex=Number(eye?.x??eye?.[0]??0),ey=Number(eye?.y??eye?.[1]??0),ez=Number(eye?.z??eye?.[2]??0)
  const cx=Number(camera?.x??camera?.[0]??0),cy=Number(camera?.y??camera?.[1]??0),cz=Number(camera?.z??camera?.[2]??1)
  const depth=Math.max(.02,Math.abs(cz-ez))
  return {x:clamp((cx-ex)/depth,-horizontal,horizontal),y:clamp((cy-ey)/depth,-vertical,vertical)}
}

export function dualEyeCameraGaze(left,right,camera,limits){
  return {left:cameraGaze(left,camera,limits),right:cameraGaze(right,camera,limits)}
}
