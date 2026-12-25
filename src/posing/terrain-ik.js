// Multi-elevation terrain contact IK and deep-squat popliteal clearance.
// Coordinates use Humanoit's right-handed Y-up metres (facing +Z); joint
// outputs use DNA local Euler XYZ degrees matching poses.js and legs.js.
import {clamp,smooth} from '../math/mesh.js'
import {solveHeelFootPose} from './heel-stance.js'

const DEG=180/Math.PI,RAD=Math.PI/180
const MAX_KNEE_FLEX=142

const DEFAULT_METRICS=Object.freeze({
  pelvisY:.954,hipOffsetY:-.045,hipHalfWidth:.092,
  thighLen:.425,calfLen:.41,ankleHeight:.075,footBridgeMm:118,
  shoulderOffsetY:.44,shoulderHalfWidth:.165,upperArmLen:.275,lowerArmLen:.25,
  seatHipOffsetY:.085
})

export const TERRAIN_PRESETS=Object.freeze({
  flatFloor:Object.freeze({
    leftFoot:Object.freeze({y:0,normal:Object.freeze([0,1,0]),heelMm:0}),
    rightFoot:Object.freeze({y:0,normal:Object.freeze([0,1,0]),heelMm:0}),
    seatY:null
  }),
  concreteStairs160mm:Object.freeze({
    leftFoot:Object.freeze({y:-.16,z:.34,normal:Object.freeze([0,1,0]),heelMm:55}),
    rightFoot:Object.freeze({y:.16,z:.34,normal:Object.freeze([0,1,0]),heelMm:55}),
    seatY:.48
  }),
  wallLeanBrace:Object.freeze({
    leftFoot:Object.freeze({y:0,z:.12,normal:Object.freeze([0,1,0]),heelMm:72}),
    rightFoot:Object.freeze({y:.34,z:-.28,normal:Object.freeze([0,0,1]),heelMm:72}),
    leftHand:Object.freeze({pos:Object.freeze([.24,1.08,-.22]),normal:Object.freeze([0,0,1])}),
    seatY:null
  }),
  lowStool450mm:Object.freeze({
    leftFoot:Object.freeze({y:0,z:.3,normal:Object.freeze([0,1,0]),heelMm:72}),
    rightFoot:Object.freeze({y:0,z:.3,normal:Object.freeze([0,1,0]),heelMm:72}),
    seatY:.45
  }),
  deepSquatFloor:Object.freeze({
    leftFoot:Object.freeze({y:0,z:.06,normal:Object.freeze([0,1,0]),heelMm:0}),
    rightFoot:Object.freeze({y:0,z:.06,normal:Object.freeze([0,1,0]),heelMm:0}),
    seatY:null,targetPelvisY:.42
  })
})

function unitNormal(raw){
  if(!Array.isArray(raw)||raw.length<3)return [0,1,0]
  const x=Number(raw[0])||0,y=Number(raw[1])||0,z=Number(raw[2])||0
  const len=Math.hypot(x,y,z)
  return len>1e-6?[x/len,y/len,z/len]:[0,1,0]
}

function num(value,fallback){
  const n=Number(value)
  return Number.isFinite(n)?n:fallback
}

function solveTwoBone(dx,dy,dz,l1,l2,maxBendDeg){
  const dist=Math.hypot(dx,dy,dz)
  const minReach=Math.sqrt(Math.max(1e-6,l1*l1+l2*l2+2*l1*l2*Math.cos(maxBendDeg*RAD)))
  const maxReach=l1+l2
  const clampedDist=clamp(dist,minReach,maxReach)
  const clamped=dist<minReach-1e-6||dist>maxReach+1e-6
  const cosKnee=clamp((l1*l1+l2*l2-clampedDist*clampedDist)/(2*l1*l2),-1,1)
  const flexDeg=(Math.PI-Math.acos(cosKnee))*DEG
  const cosAlpha=clamp((l1*l1+clampedDist*clampedDist-l2*l2)/(2*l1*clampedDist),-1,1)
  const alphaDeg=Math.acos(cosAlpha)*DEG
  return {dist,clampedDist,clamped,residualMm:Math.abs(dist-clampedDist)*1000,flexDeg,alphaDeg}
}

function footTarget(spec,sideSign,m,seated){
  const normal=unitNormal(spec?.normal)
  const heel=solveHeelFootPose(spec?.heelMm??0,m.footBridgeMm)
  const heelLift=heel.pelvisLiftMm*.001
  const ankleOffset=m.ankleHeight+heelLift
  const loadBearing=normal[1]>=.5
  const defaultZ=loadBearing?(seated?.32:0):-Math.sign(normal[2]||1)*.26
  const x=num(spec?.x,sideSign*m.hipHalfWidth)+normal[0]*ankleOffset
  const y=num(spec?.y,0)+normal[1]*ankleOffset
  const z=num(spec?.z,defaultZ)+normal[2]*ankleOffset
  return {
    x,y,z,normal,loadBearing,heelMm:heel.heelHeightMm,heelLift,
    heelPitchDeg:heel.anklePitchRad*DEG,
    ballPitchDeg:clamp(-heel.toeDorsiflexRad*DEG,0,45),
    surfacePitchDeg:Math.atan2(normal[2],normal[1])*DEG,
    surfaceRollDeg:-Math.atan2(normal[0],Math.hypot(normal[1],normal[2]))*DEG
  }
}

function solveHandContact(spec,sideSign,pelvisY,m){
  if(!spec||!Array.isArray(spec.pos)||spec.pos.length<3)return null
  const normal=unitNormal(spec.normal)
  const sx=sideSign*m.shoulderHalfWidth,sy=pelvisY+m.shoulderOffsetY,sz=0
  const tx=num(spec.pos[0],sx),ty=num(spec.pos[1],sy-.35),tz=num(spec.pos[2],.15)
  const dx=tx-sx,dy=ty-sy,dz=tz-sz
  const ik=solveTwoBone(dx,dy,dz,m.upperArmLen,m.lowerArmLen,135)
  // Upper arm forward flexion (negative Z in DNA) and abduction (negative Y).
  const basePitch=Math.atan2(dz,-dy)*DEG
  const upperPitch=clamp(-(basePitch-ik.alphaDeg*.5),-85,45)
  const upperAbduct=clamp(-Math.atan2(sideSign*dx,Math.max(.05,Math.hypot(dy,dz)))*DEG,-75,45)
  const wristPitch=clamp(-Math.atan2(normal[2],normal[1])*DEG*.6,-65,65)
  const wristRoll=clamp(sideSign*Math.atan2(normal[0],Math.hypot(normal[1],normal[2]))*DEG,-65,65)
  return {
    active:true,
    elbowFlexDeg:ik.flexDeg,
    upperPitchDeg:upperPitch,
    upperAbductDeg:upperAbduct,
    wristPitchDeg:wristPitch,
    wristRollDeg:wristRoll,
    surfaceNormal:normal,
    joints:{
      upperarm:[0,upperAbduct,upperPitch],
      lowerarm:[0,0,-ik.flexDeg],
      hand:[wristRoll,0,wristPitch]
    },
    residualMm:ik.residualMm,
    clamped:ik.clamped
  }
}

export function solveTerrainContacts(contacts={},rigMetrics={}){
  const m={...DEFAULT_METRICS,...rigMetrics}
  const seated=contacts?.seatY!=null&&Number.isFinite(Number(contacts.seatY))
  const left=footTarget(contacts?.leftFoot,1,m,seated)
  const right=footTarget(contacts?.rightFoot,-1,m,seated)
  const maxReach=(m.thighLen+m.calfLen)*.999

  // Tilt the pelvis slightly toward the lower load-bearing support.
  const dySupport=left.loadBearing&&right.loadBearing?(right.y-left.y):0
  const pelvisTiltDeg=clamp(Math.atan2(dySupport,2*m.hipHalfWidth)*DEG*.35,-14,14)
  const tiltRad=pelvisTiltDeg*RAD

  const maxPelvisFor=(target,sideSign)=>{
    const dx=target.x-sideSign*m.hipHalfWidth,dz=target.z
    const spanSq=Math.max(0,maxReach*maxReach-dx*dx-dz*dz)
    const hipShift=-sideSign*m.hipHalfWidth*Math.sin(tiltRad)
    return target.y+Math.sqrt(spanSq)-m.hipOffsetY-hipShift
  }

  let pelvisY
  if(seated){
    pelvisY=Number(contacts.seatY)+m.seatHipOffsetY
  }else if(contacts?.targetPelvisY!=null&&Number.isFinite(Number(contacts.targetPelvisY))){
    pelvisY=Number(contacts.targetPelvisY)
  }else{
    const loadLegs=[left,right].filter(f=>f.loadBearing)
    const avgHeel=loadLegs.length?loadLegs.reduce((s,f)=>s+f.heelLift,0)/loadLegs.length:0
    pelvisY=m.pelvisY+avgHeel
    if(left.loadBearing)pelvisY=Math.min(pelvisY,maxPelvisFor(left,1))
    if(right.loadBearing)pelvisY=Math.min(pelvisY,maxPelvisFor(right,-1))
  }

  // Keep a seated or deep-squat pelvis within maximum reach of grounded feet.
  if(!seated&&contacts?.targetPelvisY!=null){
    if(left.loadBearing)pelvisY=Math.min(pelvisY,maxPelvisFor(left,1))
    if(right.loadBearing)pelvisY=Math.min(pelvisY,maxPelvisFor(right,-1))
  }

  const solveLeg=(target,sideSign)=>{
    const hx=sideSign*m.hipHalfWidth
    const hy=pelvisY+m.hipOffsetY-sideSign*m.hipHalfWidth*Math.sin(tiltRad)
    const dx=target.x-hx,dy=target.y-hy,dz=target.z
    const ik=solveTwoBone(dx,dy,dz,m.thighLen,m.calfLen,MAX_KNEE_FLEX)
    const basePitchDeg=Math.atan2(dz,-dy)*DEG
    const hipFlexDeg=clamp(basePitchDeg+ik.alphaDeg,-35,130)
    const hipAbductDeg=clamp(Math.atan2(sideSign*dx,Math.max(.05,Math.hypot(dy,dz)))*DEG,-35,45)
    // Shank pitch from straight down (-Y toward +Z); sole aligns with surface normal.
    const shankPitchDeg=hipFlexDeg-ik.flexDeg
    const rawAnklePitch=-shankPitchDeg-target.surfacePitchDeg-target.heelPitchDeg
    const anklePitchDeg=clamp(rawAnklePitch,-62,38)
    const ankleRollDeg=clamp(sideSign*target.surfaceRollDeg,-25,25)
    return {
      hipFlexDeg,
      hipAbductDeg,
      kneeFlexDeg:ik.flexDeg,
      anklePitchDeg,
      ankleRollDeg,
      ballPitchDeg:target.ballPitchDeg,
      heelMm:target.heelMm,
      surfaceNormal:target.normal,
      surfacePitchDeg:target.surfacePitchDeg,
      joints:{
        thigh:[0,-hipAbductDeg,hipFlexDeg],
        calf:[0,0,-ik.flexDeg],
        foot:[0,ankleRollDeg,anklePitchDeg],
        ball:[0,0,target.ballPitchDeg]
      },
      residualMm:ik.residualMm,
      clamped:ik.clamped
    }
  }

  const legL=solveLeg(left,1),legR=solveLeg(right,-1)
  const handL=solveHandContact(contacts?.leftHand,1,pelvisY,m)
  const handR=solveHandContact(contacts?.rightHand,-1,pelvisY,m)
  const rL=legL.residualMm,rR=legR.residualMm
  const hL=handL?.residualMm??0,hR=handR?.residualMm??0

  return {
    pelvisOffset:{x:0,y:pelvisY-m.pelvisY,z:0,pelvisY,pelvisTiltDeg},
    pelvisY,
    pelvisTiltDeg,
    legs:{l:legL,r:legR},
    hands:{l:handL,r:handR},
    residualsMm:{l:rL,r:rR,leftFoot:rL,rightFoot:rR,leftHand:hL,rightHand:hR,max:Math.max(rL,rR,hL,hR)},
    clamped:Boolean(legL.clamped||legR.clamped||handL?.clamped||handR?.clamped)
  }
}

function readKneeFlex(source,side){
  if(!source||typeof source!=='object')return 0
  const suffix='_'+side
  if(source[side]&&typeof source[side]==='object'){
    if(Number.isFinite(source[side].kneeFlexDeg))return Math.max(0,source[side].kneeFlexDeg)
    if(Array.isArray(source[side].calf))return Math.max(0,-Number(source[side].calf[2])||0)
    if(Array.isArray(source[side].joints?.calf))return Math.max(0,-Number(source[side].joints.calf[2])||0)
  }
  if(Array.isArray(source['calf'+suffix]))return Math.max(0,-Number(source['calf'+suffix][2])||0)
  if(Number.isFinite(source.kneeFlexDeg))return Math.max(0,source.kneeFlexDeg)
  if(Array.isArray(source.calf))return Math.max(0,-Number(source.calf[2])||0)
  return 0
}

export function applyDeepSquatGuard(legAngles={},options={}){
  const thresholdDeg=num(options.thresholdDeg,115)
  const maxFlexDeg=Math.max(thresholdDeg+5,num(options.maxFlexDeg,145))
  const minAbduct=num(options.minAbductDeg,4),maxAbduct=num(options.maxAbductDeg,12)
  const angles=structuredClone(legAngles)
  const sides={}
  let maxKneeFlexDeg=0,maxCompression=0,pelvisFloorMarginMm=0

  for(const side of ['l','r']){
    const flex=readKneeFlex(legAngles,side)
    maxKneeFlexDeg=Math.max(maxKneeFlexDeg,flex)
    if(flex<=thresholdDeg){
      sides[side]={active:false,kneeFlexDeg:flex,hipAbductDeltaDeg:0,tibialRotDeltaDeg:0,compression:0}
      continue
    }
    // Smooth onset past 115 deg into the 4-12 deg hip abduction clearance band.
    const ramp=smooth(thresholdDeg,thresholdDeg+4,flex)
    const t=smooth(thresholdDeg,maxFlexDeg,flex)
    const hipAbductDeltaDeg=ramp*(minAbduct+(maxAbduct-minAbduct)*t)
    const tibialRotDeltaDeg=ramp*(2+6*t)
    const compression=clamp(t,0,1)
    maxCompression=Math.max(maxCompression,compression)
    pelvisFloorMarginMm=Math.max(pelvisFloorMarginMm,ramp*(8+22*t))
    sides[side]={active:true,kneeFlexDeg:flex,hipAbductDeltaDeg,tibialRotDeltaDeg,compression}

    const suffix='_'+side
    if(Array.isArray(angles['thigh'+suffix]))angles['thigh'+suffix][1]-=hipAbductDeltaDeg
    if(Array.isArray(angles['calf'+suffix]))angles['calf'+suffix][0]+=tibialRotDeltaDeg
    if(angles[side]&&typeof angles[side]==='object'){
      if(Number.isFinite(angles[side].hipAbductDeg))angles[side].hipAbductDeg+=hipAbductDeltaDeg
      if(Array.isArray(angles[side].joints?.thigh))angles[side].joints.thigh[1]-=hipAbductDeltaDeg
      if(Array.isArray(angles[side].joints?.calf))angles[side].joints.calf[0]+=tibialRotDeltaDeg
    }
  }

  // Handle single-leg flat objects ({ kneeFlexDeg, thigh, calf }) cleanly.
  if(Array.isArray(angles.thigh)&&sides.l.active)angles.thigh[1]-=sides.l.hipAbductDeltaDeg
  if(Array.isArray(angles.calf)&&sides.l.active)angles.calf[0]+=sides.l.tibialRotDeltaDeg
  if(Number.isFinite(angles.hipAbductDeg)&&sides.l.active)angles.hipAbductDeg+=sides.l.hipAbductDeltaDeg

  const active=maxKneeFlexDeg>thresholdDeg
  return {
    active,
    maxKneeFlexDeg,
    pelvisFloorMarginMm,
    pelvisFloorMarginM:pelvisFloorMarginMm*.001,
    gluteHeelCompression:maxCompression,
    contactMorphs:{
      enabled:active,
      compression:Math.round(maxCompression*100),
      kneeFlex:maxKneeFlexDeg
    },
    sides,
    angles
  }
}
