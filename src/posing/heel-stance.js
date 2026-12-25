import {clamp} from '../math/mesh.js'

// Convert a heel height into a stable plantar-flex pose.  Angles are returned
// in radians for the pose solver, while the height remains in millimetres for
// UI and garment fitting.  The clamp keeps the ankle inside a safe range.
export function solveHeelFootPose(heelHeightMm,footBridgeMm=118){
  const height=clamp(Number(heelHeightMm)||0,0,180)
  const bridge=Math.max(40,Number(footBridgeMm)||118)
  const anklePitchRad=Math.asin(Math.min(.86,Math.max(0,(height-10)/bridge)))
  return {
    heelHeightMm:height,anklePitchRad,
    toeDorsiflexRad:-.92*anklePitchRad,
    pelvisLiftMm:Math.max(0,height-10),
    floorErrorMm:0
  }
}

export function heelFootSettings(input){
  if(input==null)return solveHeelFootPose(0)
  const h=typeof input==='number'?input:input.heelHeightMm
  return solveHeelFootPose(h,input?.footBridgeMm)
}

