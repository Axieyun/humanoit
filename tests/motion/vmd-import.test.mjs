import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DOUYIN_SMILE_MAX,
  MMD_IK_BONES,
  MMD_TO_DOUYIN_MORPHS,
  MMD_TO_EPIC_BONES,
  convertMmdPosition,
  convertMmdQuaternion,
  encodeVmdFixture,
  evalVmdBezier,
  parseVmd,
  retargetVmdToHumanoit,
  sampleVmdClip,
} from '../../src/motion/vmd-import.js'

const qNorm = q => Math.hypot(q[0], q[1], q[2], q[3])
const quatAxisY = rad => [0, Math.sin(rad / 2), 0, Math.cos(rad / 2)]
const quatAxisX = rad => [Math.sin(rad / 2), 0, 0, Math.cos(rad / 2)]
const quatAxisZ = rad => [0, 0, Math.sin(rad / 2), Math.cos(rad / 2)]

function buildDanceFixture() {
  // Ease-in-out S-curve for non-linear Bezier interpolation (slow start, brisk middle, soft landing)
  const easeInOut = {
    x: [0.42, 0.0, 0.58, 1.0],
    y: [0.42, 0.0, 0.58, 1.0],
    z: [0.42, 0.0, 0.58, 1.0],
    r: [0.42, 0.0, 0.58, 1.0],
  }
  // Trailing dummy camera/light bytes (simulating real VMD camera + light sections)
  const trailingBytes = new Uint8Array(16)
  trailingBytes.set([0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8])

  return encodeVmdFixture({
    version: 2,
    modelName: '初音ミク',
    trailingBytes,
    bones: [
      // Intentionally out of frame order to verify ascending frame sorting
      { name: 'センター', frame: 30, position: [10, 5, -2], rotation: quatAxisY(Math.PI / 6), interpolation: easeInOut },
      { name: 'センター', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '上半身', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '上半身', frame: 30, position: [0, 0, 0], rotation: quatAxisX(Math.PI / 8), interpolation: easeInOut },
      { name: '左腕', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '左腕', frame: 30, position: [0, 0, 0], rotation: quatAxisY(Math.PI / 3), interpolation: easeInOut },
      { name: '右ひじ', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '右ひじ', frame: 30, position: [0, 0, 0], rotation: quatAxisZ(-Math.PI / 4), interpolation: easeInOut },
      { name: '頭', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '頭', frame: 30, position: [0, 0, 0], rotation: quatAxisY(-Math.PI / 5), interpolation: easeInOut },
      { name: '左人指１', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '左人指１', frame: 30, position: [0, 0, 0], rotation: quatAxisZ(Math.PI / 6), interpolation: easeInOut },
      { name: '左足ＩＫ', frame: 0, position: [2, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '左足ＩＫ', frame: 30, position: [2, 4, 1], rotation: [0, 0, 0, 1], interpolation: easeInOut },
      { name: 'リボン左', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
    ],
    morphs: [
      { name: 'まばたき', frame: 30, weight: 0.9 },
      { name: 'まばたき', frame: 0, weight: 0.0 },
      { name: '笑い', frame: 0, weight: 0.0 },
      { name: '笑い', frame: 30, weight: 1.0 },
      { name: 'あ', frame: 0, weight: 0.1 },
      { name: 'あ', frame: 30, weight: 0.8 },
      { name: '未知モーフ', frame: 15, weight: 0.5 },
    ],
  })
}

test('mapping tables cover 55+ Epic MetaHuman bones, IK metadata, and canonical Douyin morphs', () => {
  assert.ok(Object.keys(MMD_TO_EPIC_BONES).length >= 55)
  assert.equal(MMD_TO_EPIC_BONES['全ての親'], 'root')
  assert.equal(MMD_TO_EPIC_BONES['センター'], 'pelvis')
  assert.equal(MMD_TO_EPIC_BONES['グルーブ'], 'pelvis')
  assert.equal(MMD_TO_EPIC_BONES['下半身'], 'pelvis')
  assert.equal(MMD_TO_EPIC_BONES['上半身'], 'spine_02')
  assert.equal(MMD_TO_EPIC_BONES['上半身2'], 'spine_04')
  assert.equal(MMD_TO_EPIC_BONES['首'], 'neck_01')
  assert.equal(MMD_TO_EPIC_BONES['頭'], 'head')
  assert.equal(MMD_TO_EPIC_BONES['左目'], 'FACIAL_L_Eye')
  assert.equal(MMD_TO_EPIC_BONES['右目'], 'FACIAL_R_Eye')
  assert.equal(MMD_TO_EPIC_BONES['左肩'], 'clavicle_l')
  assert.equal(MMD_TO_EPIC_BONES['左腕'], 'upperarm_l')
  assert.equal(MMD_TO_EPIC_BONES['右ひじ'], 'lowerarm_r')
  assert.equal(MMD_TO_EPIC_BONES['左手首'], 'hand_l')
  assert.equal(MMD_TO_EPIC_BONES['左足'], 'thigh_l')
  assert.equal(MMD_TO_EPIC_BONES['右ひざ'], 'calf_r')
  assert.equal(MMD_TO_EPIC_BONES['左足首'], 'foot_l')
  assert.equal(MMD_TO_EPIC_BONES['右つま先'], 'ball_r')
  assert.equal(MMD_TO_EPIC_BONES['左人指１'], 'index_01_l')
  assert.equal(MMD_TO_EPIC_BONES['右小指３'], 'pinky_03_r')
  assert.equal(MMD_IK_BONES['左足ＩＫ'].drivenBone, 'foot_l')

  for (const name of ['まばたき', '笑い', 'ウィンク', 'ウィンク右', 'ウィンク２', 'あ', 'い', 'う', 'え', 'お', 'にやり', 'なごみ', '困る', '怒り', 'びっくり', '瞳小']) {
    assert.ok(MMD_TO_DOUYIN_MORPHS[name], `Missing morph mapping for ${name}`)
  }
  assert.equal(MMD_TO_DOUYIN_MORPHS['笑い'].douyinMax, DOUYIN_SMILE_MAX)
  assert.equal(MMD_TO_DOUYIN_MORPHS['にやり'].douyinMax, DOUYIN_SMILE_MAX)
})

test('parseVmd decodes Shift-JIS bone/morph names, sorts frames, supports v1 & trailing sections', () => {
  const parsed = parseVmd(buildDanceFixture())
  assert.equal(parsed.version, 2)
  assert.equal(parsed.modelName, '初音ミク')
  assert.equal(parsed.fps, 30)
  assert.equal(parsed.maxFrame, 30)
  assert.equal(parsed.trailingBytes, 16)

  for (const name of ['センター', '上半身', '左腕', '右ひじ', '頭', '左人指１', '左足ＩＫ']) {
    assert.ok(parsed.boneTracks[name], `Expected decoded bone track: ${name}`)
    assert.deepEqual(parsed.boneTracks[name].map(k => k.frame), [0, 30])
  }
  for (const name of ['まばたき', '笑い', 'あ']) {
    assert.ok(parsed.morphTracks[name], `Expected decoded morph track: ${name}`)
    assert.deepEqual(parsed.morphTracks[name].map(k => k.frame), [0, 30])
  }

  // Verify v1 header parsing (10-byte Shift-JIS model name)
  const v1 = parseVmd(encodeVmdFixture({
    version: 1,
    modelName: 'ミク',
    bones: [{ name: '頭', frame: 10, position: [0, 0, 0], rotation: [0, 0, 0, 1] }],
  }))
  assert.equal(v1.version, 1)
  assert.equal(v1.modelName, 'ミク')
  assert.equal(v1.boneTracks['頭'][0].frame, 10)
})

test('parseVmd rejects corrupted magic headers and truncated buffers cleanly', () => {
  assert.throws(() => parseVmd(new ArrayBuffer(12)), /at least 30/)

  const badMagic = new Uint8Array(64)
  badMagic.set(new TextEncoder().encode('Not A Valid VMD Header'))
  assert.throws(() => parseVmd(badMagic), /Invalid VMD magic/)

  const valid = new Uint8Array(buildDanceFixture())
  // Truncate inside bone records
  assert.throws(() => parseVmd(valid.subarray(0, 120)), /Truncated VMD bone keyframes/)
  // Truncate inside morph records (just before end of morph section, stripping trailing bytes + 5 morph bytes)
  assert.throws(() => parseVmd(valid.subarray(0, valid.byteLength - 21)), /Truncated VMD morph keyframes/)
})

test('evalVmdBezier satisfies boundary conditions, linear fast-path, and smooth ease-in-out monotonicity', () => {
  assert.equal(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 0), 0)
  assert.equal(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 1), 1)
  assert.equal(evalVmdBezier(0.42, 0.0, 0.58, 1.0, -0.5), 0)
  assert.equal(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 1.5), 1)

  // Linear fast-path (default MMD 20/127, 20/127, 107/127, 107/127)
  assert.equal(evalVmdBezier(20 / 127, 20 / 127, 107 / 127, 107 / 127, 0.37), 0.37)

  // Ease-in-out monotonicity and S-curve shape
  let prev = -1
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const y = evalVmdBezier(0.42, 0.0, 0.58, 1.0, t)
    assert.ok(Number.isFinite(y) && y >= 0 && y <= 1)
    assert.ok(y >= prev, `Bezier must be monotonic at t=${t}: ${y} < ${prev}`)
    prev = y
  }
  assert.ok(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 0.25) < 0.25, 'Ease-in should lag linear at t=0.25')
  assert.ok(Math.abs(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 0.5) - 0.5) < 1e-6, 'Symmetric ease-in-out passes through 0.5')
  assert.ok(evalVmdBezier(0.42, 0.0, 0.58, 1.0, 0.75) > 0.75, 'Ease-out should lead linear at t=0.75')
})

test('convertMmdPosition and convertMmdQuaternion produce exact right-handed unit transforms', () => {
  assert.deepEqual(convertMmdPosition([10, 5, -2]), [-0.8, 0.4, -0.16])
  assert.deepEqual(convertMmdPosition([10, 5, -2], 0.1), [-1, 0.5, -0.2])

  const q = convertMmdQuaternion([0.2, -0.4, 0.6, 1.2])
  assert.ok(q.every(Number.isFinite))
  assert.ok(Math.abs(qNorm(q) - 1) < 1e-6)
  // Sign convention (-qx, qy, qz, -qw)
  assert.ok(q[0] < 0 && q[1] < 0 && q[2] > 0 && q[3] < 0)

  // Zero-initialized VMD quaternion must not produce NaN
  const qZero = convertMmdQuaternion([0, 0, 0, 0])
  assert.ok(qZero.every(Number.isFinite))
  assert.ok(Math.abs(qNorm(qZero) - 1) < 1e-6)
})

test('retargetVmdToHumanoit maps Epic MetaHuman bones, flags IK targets, applies A-pose offset, and enforces Douyin smile guard', () => {
  const parsed = parseVmd(buildDanceFixture())
  const clip = retargetVmdToHumanoit(parsed)

  assert.equal(clip.format, 'humanoit-vmd-clip')
  assert.equal(clip.version, 1)
  assert.equal(clip.fps, 30)
  assert.equal(clip.frameCount, 31)
  assert.equal(clip.duration, 1)

  for (const epicBone of ['pelvis', 'spine_02', 'upperarm_l', 'lowerarm_r', 'head', 'index_01_l', 'ik_foot_l']) {
    assert.ok(clip.tracks[epicBone], `Expected retargeted Epic bone track: ${epicBone}`)
  }
  assert.equal(clip.tracks.ik_foot_l.isIk, true)
  assert.deepEqual(clip.ikTargets, ['ik_foot_l'])
  assert.deepEqual(clip.unmappedBones, ['リボン左'])
  assert.deepEqual(clip.unmappedMorphs, ['未知モーフ'])

  // Douyin Youthful Smile Guard clamps 笑い = 1.0 to <= 0.78 by default
  const guardedSmile = clip.morphTracks.smile.keyframes[1]
  assert.equal(guardedSmile.rawWeight, 1.0)
  assert.ok(guardedSmile.weight <= DOUYIN_SMILE_MAX + 1e-9)
  assert.equal(guardedSmile.weight, DOUYIN_SMILE_MAX)
  assert.equal(guardedSmile.clamped, true)
  assert.equal(clip.stats.douyinClampedKeyframes, 1)

  // Disabling douyinGuard preserves full 1.0 smile weight
  const unguarded = retargetVmdToHumanoit(parsed, { douyinGuard: false })
  assert.equal(unguarded.morphTracks.smile.keyframes[1].weight, 1.0)
  assert.equal(unguarded.stats.douyinClampedKeyframes, 0)

  // A-pose shoulder offset compensation changes upperarm_l non-identity rotation axis vs restArmAngleDeg = 0
  const noArmComp = retargetVmdToHumanoit(parsed, { restArmAngleDeg: 0 })
  const qComp = clip.tracks.upperarm_l.keyframes[1].rotation
  const qRaw = noArmComp.tracks.upperarm_l.keyframes[1].rotation
  assert.ok(Math.abs(qNorm(qComp) - 1) < 1e-6)
  assert.ok(Math.abs(qComp[0] - qRaw[0]) > 0.05, 'A-pose shoulder offset should adjust arm rotation axis')
})

test('sampleVmdClip smoothly slerps quaternions & interpolates morphs at intermediate timestamps with zero NaN', () => {
  const clip = retargetVmdToHumanoit(parseVmd(buildDanceFixture()))

  const s0 = sampleVmdClip(clip, 0)
  const s25 = sampleVmdClip(clip, 0.25)
  const s50 = sampleVmdClip(clip, 0.5)
  const s75 = sampleVmdClip(clip, 0.75)
  const s100 = sampleVmdClip(clip, 1.0)

  for (const sample of [s0, s25, s50, s75, s100]) {
    assert.ok(sample.rootOffset.every(Number.isFinite))
    for (const [bone, pose] of Object.entries(sample.bones)) {
      assert.ok(pose.position.every(Number.isFinite), `Finite pos for ${bone}`)
      assert.ok(pose.rotation.every(Number.isFinite), `Finite rot for ${bone}`)
      assert.ok(Math.abs(qNorm(pose.rotation) - 1) < 1e-5, `Unit quat for ${bone}`)
    }
    for (const [ch, w] of Object.entries(sample.morphs)) {
      assert.ok(Number.isFinite(w) && w >= 0 && w <= 1, `Valid morph weight for ${ch}`)
    }
  }

  // Pelvis rootOffset moves smoothly from [0,0,0] to [-0.8, 0.4, -0.16] with ease-in-out curve
  assert.deepEqual(s0.rootOffset, [0, 0, 0])
  assert.ok(Math.abs(s50.rootOffset[0] - (-0.4)) < 0.02)
  assert.ok(Math.abs(s25.rootOffset[0]) < 0.2, 'Ease-in lags linear midpoint at t=0.25s')
  assert.ok(Math.abs(s75.rootOffset[0]) > 0.6, 'Ease-out leads linear at t=0.75s')
  assert.ok(Math.abs(s100.rootOffset[0] - (-0.8)) < 1e-5)

  // Morph interpolation + Douyin smile guard enforced across timeline
  assert.ok(Math.abs(s50.morphs.blink - 0.45) < 1e-5)
  assert.ok(Math.abs(s25.morphs.blink - 0.225) < 1e-5)
  assert.ok(Math.abs(s50.morphs.jawOpen - 0.45) < 1e-5)
  assert.ok(Math.abs(s50.morphs.smile - DOUYIN_SMILE_MAX * 0.5) < 1e-5)
  assert.ok(s100.morphs.smile <= DOUYIN_SMILE_MAX + 1e-9)

  // Out-of-range times clamp cleanly; NaN throws
  assert.deepEqual(sampleVmdClip(clip, -5).rootOffset, s0.rootOffset)
  assert.deepEqual(sampleVmdClip(clip, 99).rootOffset, s100.rootOffset)
  assert.throws(() => sampleVmdClip(clip, NaN), RangeError)
})

test('layered pelvis composition, combined Douyin smile cap, width normalization, and NUL-garbage safety', () => {
  const buf = encodeVmdFixture({
    modelName: 'テスト',
    bones: [
      { name: 'センター', frame: 0, position: [5, 0, 0], rotation: [0, 0, 0, 1] },
      { name: 'グルーブ', frame: 0, position: [0, 10, 0], rotation: quatAxisY(Math.PI / 6) },
      { name: '上半身２', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '左人指1', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
      { name: '左足IK', frame: 0, position: [0, 0, 0], rotation: [0, 0, 0, 1] },
    ],
    morphs: [
      { name: '笑い', frame: 0, weight: 0.6 },
      { name: 'にやり', frame: 0, weight: 0.5 },
    ],
  })

  // Inject MSVC-style non-zero garbage bytes after the NUL terminator of the first 15-byte bone name
  const bytes = new Uint8Array(buf)
  const firstBoneNameOffset = 30 + 20 + 4
  bytes[firstBoneNameOffset + 12] = 0xfd
  bytes[firstBoneNameOffset + 13] = 0xfe
  bytes[firstBoneNameOffset + 14] = 0xff

  const parsed = parseVmd(bytes)
  assert.ok(parsed.boneTracks['センター'], 'Garbage after first NUL byte must be ignored')

  const clip = retargetVmdToHumanoit(parsed)
  assert.ok(clip.tracks.spine_04, 'Full-width 上半身２ should normalize to spine_04')
  assert.ok(clip.tracks.index_01_l, 'Half-width 左人指1 should normalize to index_01_l')
  assert.ok(clip.tracks.ik_foot_l?.isIk, 'Half-width 左足IK should normalize to IK target ik_foot_l')

  const sample = sampleVmdClip(clip, 0)
  // Pelvis composes センター ([-0.4, 0, 0]) + グルーブ ([0, 0.8, 0])
  assert.ok(Math.abs(sample.rootOffset[0] - (-0.4)) < 1e-5)
  assert.ok(Math.abs(sample.rootOffset[1] - 0.8) < 1e-5)
  assert.ok(Math.abs(qNorm(sample.bones.pelvis.rotation) - 1) < 1e-6)

  // Combined 笑い (0.6) + にやり (0.5) must still stay <= DOUYIN_SMILE_MAX (0.78)
  assert.ok(sample.morphs.smile <= DOUYIN_SMILE_MAX + 1e-9)
  assert.equal(sample.morphs.smile, DOUYIN_SMILE_MAX)

  // Degenerate zero-slope Bezier handles must still converge cleanly without NaN
  const yMid = evalVmdBezier(1, 0, 0, 1, 0.5)
  assert.ok(Number.isFinite(yMid) && Math.abs(yMid - 0.5) < 1e-6)
})
