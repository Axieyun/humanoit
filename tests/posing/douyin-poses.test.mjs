import {test} from 'node:test'
import assert from 'node:assert/strict'
import douyinPoses from '../../src/posing/douyin-poses.json' with {type:'json'}
import {templateRotations} from '../../src/posing/templates.js'
import {solveHeelFootPose} from '../../src/posing/heel-stance.js'
import {TERRAIN_PRESETS,solveTerrainContacts,applyDeepSquatGuard} from '../../src/posing/terrain-ik.js'
import {douyinHandPresets,douyinHandPresetById} from '../../src/content/douyin-hand-presets.js'
import {captureHands,validateHands,applyHands} from '../../src/extremities/hand-presets.js'
import {digitAngles} from '../../src/extremities/angles.js'
import {applyContactMorphs} from '../../src/epic/contact-morphs.js'

const EXPECTED_POSE_IDS=[
  'douyinCrossLeggedSit','douyinStairStaggerSit','douyinHotelRecline','douyinStoolStraddle',
  'douyinDeepSquatPeek','douyinWallLeanLegLift','douyinChairBackward','douyinSwayHipWave',
  'douyinHairFlipTurn','douyinOverShoulderGlance','douyinBunnyKneel','douyinNurseTilt',
  'douyinCafeLean','douyinBedPushPlayful','douyinStandingCrossAnkle','douyinTipToeStretch'
]

const EXPECTED_HAND_IDS=[
  'finger-heart','cheek-poke','peace-v','chin-rest',
  'glasses-pinch','wine-stem-hold','hair-strand-twirl','phone-selfie-grip'
]

const VALID_JOINTS=new Set([
  'pelvis','spine_01','spine_02','spine_03','spine_04','spine_05','neck_01','neck_02','head',
  ...['_l','_r'].flatMap(s=>[
    'clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball',
    'thumb_01','thumb_02','thumb_03',
    'index_01','index_02','index_03',
    'middle_01','middle_02','middle_03',
    'ring_01','ring_02','ring_03',
    'pinky_01','pinky_02','pinky_03'
  ].map(b=>b+s))
])

function jointBounds(name){
  if(name==='pelvis')return [[-45,45],[-22,22],[-35,35]]
  if(/^spine_0[1-5]$/.test(name))return [[-15,15],[-12,12],[-14,14]]
  if(/^neck_0[12]$/.test(name))return [[-22,22],[-16,16],[-16,20]]
  if(name==='head')return [[-35,35],[-22,22],[-22,24]]
  if(/^clavicle_[lr]$/.test(name))return [[-12,12],[-25,15],[-18,18]]
  if(/^upperarm_[lr]$/.test(name))return [[-75,75],[-75,45],[-85,45]]
  if(/^lowerarm_[lr]$/.test(name))return [[-25,25],[-8,8],[-130,35]]
  if(/^hand_[lr]$/.test(name))return [[-65,65],[-30,30],[-65,65]]
  if(/^thigh_[lr]$/.test(name))return [[-45,45],[-40,28],[-30,125]]
  if(/^calf_[lr]$/.test(name))return [[-18,18],[-10,10],[-142,4]]
  if(/^foot_[lr]$/.test(name))return [[-28,28],[-25,25],[-52,38]]
  if(/^ball_[lr]$/.test(name))return [[-10,10],[-10,10],[-25,48]]
  if(/_01_[lr]$/.test(name))return [[-35,35],[-35,35],[-25,85]]
  return [[-10,10],[-10,10],[-25,95]]
}

test('all 16 Douyin poses load cleanly with required metadata and distinct templates',()=>{
  const ids=Object.keys(douyinPoses)
  assert.deepEqual(ids,EXPECTED_POSE_IDS)
  const signatures=new Set()
  for(const id of ids){
    const pose=douyinPoses[id]
    assert.equal(typeof pose.label,'string',id+' label')
    assert.ok(pose.label.length>0,id+' label non-empty')
    assert.equal(typeof pose.shortLabel,'string',id+' shortLabel')
    assert.ok(pose.shortLabel.length>0,id+' shortLabel non-empty')
    assert.equal(typeof pose.category,'string',id+' category')
    assert.equal(pose.base,'a',id+' base')
    assert.ok(Number.isFinite(pose.heelMm)&&pose.heelMm>=0&&pose.heelMm<=180,id+' heelMm')
    assert.equal(typeof pose.elevation,'object',id+' elevation')
    assert.ok(pose.elevation&&typeof pose.elevation.preset==='string',id+' elevation preset')
    signatures.add(JSON.stringify(templateRotations(pose)))
  }
  assert.equal(signatures.size,16,'all 16 Douyin poses must be distinct')
})

test('all 16 Douyin poses compile through templateRotations within anatomical bounds',()=>{
  for(const [id,pose] of Object.entries(douyinPoses)){
    const rotations=templateRotations(pose)
    const entries=Object.entries(rotations)
    assert.ok(entries.length>=20,id+' should define full-body channels')
    for(const [joint,xyz] of entries){
      assert.ok(VALID_JOINTS.has(joint),`${id}: invalid DNA joint ${joint}`)
      assert.ok(Array.isArray(xyz)&&xyz.length===3,`${id}.${joint}: expected [x,y,z]`)
      const bounds=jointBounds(joint)
      for(let axis=0;axis<3;axis++){
        const value=xyz[axis]
        assert.ok(Number.isFinite(value),`${id}.${joint}[${axis}] must be finite`)
        assert.ok(
          value>=bounds[axis][0]&&value<=bounds[axis][1],
          `${id}.${joint}[${axis}]=${value} outside [${bounds[axis][0]}, ${bounds[axis][1]}]`
        )
      }
      assert.ok(Math.abs(xyz[1])<85,`${id}.${joint}: gimbal risk on Y=${xyz[1]}`)
    }
  }
  const deepSquat=templateRotations(douyinPoses.douyinDeepSquatPeek)
  assert.ok(-deepSquat.calf_l[2]>115&&-deepSquat.calf_r[2]>115,'deep squat knee flexion > 115 deg')
  assert.equal(douyinPoses.douyinStairStaggerSit.elevation.leftFootY,-0.16)
  assert.equal(douyinPoses.douyinStairStaggerSit.elevation.rightFootY,0.16)
  assert.deepEqual(douyinPoses.douyinWallLeanLegLift.elevation.rightFootNormal,[0,0,1])
})

test('solveTerrainContacts accurately solves flat, staggered 160mm stairs, wall-lean and stool presets',()=>{
  const flat=solveTerrainContacts(TERRAIN_PRESETS.flatFloor)
  assert.equal(flat.clamped,false)
  assert.ok(flat.residualsMm.max<1.0,'flat floor residual < 1mm')
  assert.ok(Math.abs(flat.pelvisTiltDeg)<1e-6)

  // Seated staggered stairs (-160mm left, +160mm right)
  const stairs=solveTerrainContacts(TERRAIN_PRESETS.concreteStairs160mm)
  assert.equal(stairs.clamped,false)
  assert.ok(stairs.residualsMm.leftFoot<1.0&&stairs.residualsMm.rightFoot<1.0,'stair residuals < 1mm')
  assert.ok(stairs.legs.r.kneeFlexDeg>stairs.legs.l.kneeFlexDeg+20,'upper step leg bends more')
  assert.ok(stairs.legs.r.hipFlexDeg>stairs.legs.l.hipFlexDeg+20,'upper step hip flexes more')
  assert.ok(stairs.pelvisTiltDeg>0,'pelvis tilts toward lower left step')

  // Standing staggered stairs (-160mm / +160mm, no seatY)
  const standingStairs=solveTerrainContacts({
    leftFoot:{y:-.16,normal:[0,1,0],heelMm:0},
    rightFoot:{y:.16,normal:[0,1,0],heelMm:0}
  })
  assert.equal(standingStairs.clamped,false)
  assert.ok(standingStairs.residualsMm.max<1.0,'standing stair residuals < 1mm')
  assert.ok(standingStairs.pelvisOffset.y<-.12,'pelvis drops to reach lower step')
  assert.ok(standingStairs.legs.r.kneeFlexDeg>stairs.legs.l.kneeFlexDeg,'raised leg flexes')

  // Wall-lean brace with vertical wall normal [0, 0, 1] and hand contact
  const wall=solveTerrainContacts(TERRAIN_PRESETS.wallLeanBrace)
  assert.equal(wall.clamped,false)
  assert.ok(wall.residualsMm.leftFoot<1.0,'wall support foot residual < 1mm')
  assert.ok(wall.residualsMm.rightFoot<1.0,'wall braced foot residual < 1mm')
  assert.ok(wall.residualsMm.leftHand<1.0,'wall braced hand residual < 1mm')
  assert.ok(Math.abs(wall.legs.r.surfacePitchDeg-90)<1e-3,'wall foot aligns to [0,0,1] normal')
  assert.ok(wall.hands.l?.active&&wall.hands.r===null)

  for(const key of ['lowStool450mm','deepSquatFloor']){
    const solved=solveTerrainContacts(TERRAIN_PRESETS[key])
    assert.equal(solved.clamped,false,key+' should not clamp')
    assert.ok(solved.residualsMm.max<1.0,`${key} residual ${solved.residualsMm.max} >= 1mm`)
  }
})

test('solveTerrainContacts aligns ankle to sloped normals, heels, and flags unreachable targets',()=>{
  const slopeRad=20*Math.PI/180
  const uphill=solveTerrainContacts({
    leftFoot:{y:0,normal:[0,Math.cos(slopeRad),-Math.sin(slopeRad)],heelMm:0},
    rightFoot:{y:0,normal:[0,Math.cos(slopeRad),Math.sin(slopeRad)],heelMm:0}
  })
  assert.ok(uphill.legs.l.anklePitchDeg>uphill.legs.r.anklePitchDeg+25,'uphill dorsiflexes more than downhill')

  const heel=solveHeelFootPose(105)
  const stiletto=solveTerrainContacts({
    leftFoot:{y:0,normal:[0,1,0],heelMm:105},
    rightFoot:{y:0,normal:[0,1,0],heelMm:105}
  })
  assert.ok(Math.abs(stiletto.legs.l.anklePitchDeg+heel.anklePitchRad*180/Math.PI)<3.0)
  assert.ok(stiletto.legs.l.anklePitchDeg<-50,'105mm stiletto plantarflexes ankle past -50 deg')
  assert.ok(stiletto.pelvisOffset.y>.08,'105mm heel lifts pelvis')

  const unreachable=solveTerrainContacts({
    leftFoot:{y:-1.5,normal:[0,1,0],heelMm:0},
    rightFoot:{y:.5,normal:[0,1,0],heelMm:0},
    seatY:.5
  })
  assert.equal(unreachable.clamped,true)
  assert.ok(Number.isFinite(unreachable.residualsMm.leftFoot)&&unreachable.residualsMm.leftFoot>100)
})

test('applyDeepSquatGuard is a strict no-op below 110 deg and activates cleanly above 115 deg',()=>{
  for(const deg of [0,45,90,109.9,115]){
    const input={thigh_l:[0,4,85],calf_l:[0,-2,-deg],thigh_r:[0,4,85],calf_r:[0,-2,-deg]}
    const before=structuredClone(input)
    const guard=applyDeepSquatGuard(input)
    assert.equal(guard.active,false,`knee ${deg} deg should be inactive`)
    assert.equal(guard.gluteHeelCompression,0)
    assert.equal(guard.pelvisFloorMarginMm,0)
    assert.equal(guard.sides.l.hipAbductDeltaDeg,0)
    assert.equal(guard.sides.r.tibialRotDeltaDeg,0)
    assert.deepEqual(guard.angles,before)
    assert.deepEqual(input,before,'input must not be mutated')
  }

  const deepPose=templateRotations(douyinPoses.douyinDeepSquatPeek)
  const g124=applyDeepSquatGuard(deepPose)
  assert.equal(g124.active,true)
  assert.ok(g124.sides.l.hipAbductDeltaDeg>=4&&g124.sides.l.hipAbductDeltaDeg<=12)
  assert.ok(g124.sides.l.tibialRotDeltaDeg>0)
  assert.ok(g124.pelvisFloorMarginMm>0)
  assert.ok(g124.gluteHeelCompression>0&&g124.gluteHeelCompression<=1)
  assert.ok(g124.angles.thigh_l[1]<deepPose.thigh_l[1],'abduction subtracts local thigh Y')
  assert.ok(g124.angles.calf_l[0]>deepPose.calf_l[0],'external tibial micro-rotation adds calf X')

  const g135=applyDeepSquatGuard({thigh_l:[0,2,115],calf_l:[0,0,-135],thigh_r:[0,2,115],calf_r:[0,0,-135]})
  const g145=applyDeepSquatGuard({thigh_l:[0,2,120],calf_l:[0,0,-145],thigh_r:[0,2,120],calf_r:[0,0,-145]})
  assert.ok(g135.gluteHeelCompression>g124.gluteHeelCompression)
  assert.ok(g145.gluteHeelCompression>=g135.gluteHeelCompression&&g145.gluteHeelCompression<=1)
  assert.ok(Math.abs(g145.sides.l.hipAbductDeltaDeg-12)<1e-6)

  // Verify direct compatibility with src/epic/contact-morphs.js
  const dummyMesh={positions:new Float32Array([0.05,0.48,0.01,-0.05,0.48,0.01]),stature:1.62}
  const morphed=applyContactMorphs(dummyMesh,{...g135.contactMorphs,seatPlaneY:.55},{seated:true})
  assert.ok(Array.from(morphed.positions).every(Number.isFinite))
  assert.ok(morphed.positions[2]>dummyMesh.positions[2],'kneeFlex > 115 activates glute-heel morph')
})

test('all 8 Douyin hand presets pass captureHands, validateHands, applyHands, and digitAngles cleanly',()=>{
  assert.equal(douyinHandPresets.length,8)
  assert.deepEqual(douyinHandPresets.map(p=>p.id),EXPECTED_HAND_IDS)
  assert.equal(douyinHandPresetById('non-existent'),null)

  const signatures=new Set()
  for(const preset of douyinHandPresets){
    assert.equal(douyinHandPresetById(preset.id),preset)
    assert.equal(typeof preset.name,'string')
    assert.equal(typeof preset.labelZh,'string')
    assert.equal(typeof preset.description,'string')

    const validated=validateHands(preset.identity)
    assert.deepEqual(validated,preset.identity,preset.id+' should not clamp or drift on validateHands')

    for(const side of ['left','right']){
      const values=Object.values(preset.identity[side].digits)
      assert.ok(values.length>=15,`${preset.id}.${side} should populate digit controls`)
      for(const v of values)assert.ok(Number.isFinite(v),`${preset.id}.${side} contains NaN/non-finite`)
    }

    const state={digits:{left:{},right:{}},look:{}}
    applyHands(state,preset.identity,'both',{pose:true})
    assert.deepEqual(captureHands(state),preset.identity,preset.id+' round-trips through captureHands')

    const boneRotations=digitAngles(state.digits,{},'a',1)
    const keys=Object.keys(boneRotations)
    assert.ok(keys.length>=20,preset.id+' should drive finger bone rotations')
    for(const [bone,xyz] of Object.entries(boneRotations)){
      assert.ok(xyz.every(Number.isFinite),`${preset.id} bone ${bone} has NaN`)
    }
    signatures.add(JSON.stringify(boneRotations))
  }
  assert.equal(signatures.size,8,'all 8 Douyin hand presets must produce distinct gestures')
})
