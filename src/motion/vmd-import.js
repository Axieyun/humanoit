// MMD (.vmd) dance & facial motion binary importer + Epic MetaHuman retargeter
// Inspired by blender_mmd_tools; pure browser + Node ES module (zero deps).

const VMD_MAGIC_V1 = 'Vocaloid Motion Data file'
const VMD_MAGIC_V2 = 'Vocaloid Motion Data 0002'
const MAGIC_BYTES = 30
const MODEL_NAME_BYTES_V1 = 10
const MODEL_NAME_BYTES_V2 = 20
const BONE_RECORD_BYTES = 111
const MORPH_RECORD_BYTES = 23
const DEFAULT_FPS = 30
const DEFAULT_SCALE = 0.08
const DEFAULT_ARM_ANGLE_DEG = 35
export const DOUYIN_SMILE_MAX = 0.78

const asciiDecoder = new TextDecoder('ascii')
const shiftJisDecoder = new TextDecoder('shift-jis')

// Canonical Japanese MMD bone names (65 entries) -> Epic MetaHuman bone names.
// IK effectors map to dedicated ik_* targets so they never overwrite FK foot/ball tracks.
export const MMD_TO_EPIC_BONES = Object.freeze({
  // Body / Torso / Head
  '全ての親': 'root',
  'センター': 'pelvis',
  'グルーブ': 'pelvis',
  '下半身': 'pelvis',
  '腰': 'pelvis',
  '上半身': 'spine_02',
  '上半身2': 'spine_04',
  '首': 'neck_01',
  '頭': 'head',
  '左目': 'FACIAL_L_Eye',
  '右目': 'FACIAL_R_Eye',

  // Arms (L / R) + optional MMD arm twist bones
  '左肩': 'clavicle_l',
  '右肩': 'clavicle_r',
  '左腕': 'upperarm_l',
  '右腕': 'upperarm_r',
  '左腕捩': 'upperarm_twist_01_l',
  '右腕捩': 'upperarm_twist_01_r',
  '左ひじ': 'lowerarm_l',
  '右ひじ': 'lowerarm_r',
  '左手捩': 'lowerarm_twist_01_l',
  '右手捩': 'lowerarm_twist_01_r',
  '左手首': 'hand_l',
  '右手首': 'hand_r',

  // Legs (L / R)
  '左足': 'thigh_l',
  '右足': 'thigh_r',
  '左ひざ': 'calf_l',
  '右ひざ': 'calf_r',
  '左足首': 'foot_l',
  '右足首': 'foot_r',
  '左つま先': 'ball_l',
  '右つま先': 'ball_r',

  // Foot & Toe IK targets (flagged via MMD_IK_BONES metadata)
  '左足ＩＫ': 'ik_foot_l',
  '右足ＩＫ': 'ik_foot_r',
  '左つま先ＩＫ': 'ik_ball_l',
  '右つま先ＩＫ': 'ik_ball_r',

  // Fingers — Left (15)
  '左親指０': 'thumb_01_l',
  '左親指１': 'thumb_02_l',
  '左親指２': 'thumb_03_l',
  '左人指１': 'index_01_l',
  '左人指２': 'index_02_l',
  '左人指３': 'index_03_l',
  '左中指１': 'middle_01_l',
  '左中指２': 'middle_02_l',
  '左中指３': 'middle_03_l',
  '左薬指１': 'ring_01_l',
  '左薬指２': 'ring_02_l',
  '左薬指３': 'ring_03_l',
  '左小指１': 'pinky_01_l',
  '左小指２': 'pinky_02_l',
  '左小指３': 'pinky_03_l',

  // Fingers — Right (15)
  '右親指０': 'thumb_01_r',
  '右親指１': 'thumb_02_r',
  '右親指２': 'thumb_03_r',
  '右人指１': 'index_01_r',
  '右人指２': 'index_02_r',
  '右人指３': 'index_03_r',
  '右中指１': 'middle_01_r',
  '右中指２': 'middle_02_r',
  '右中指３': 'middle_03_r',
  '右薬指１': 'ring_01_r',
  '右薬指２': 'ring_02_r',
  '右薬指３': 'ring_03_r',
  '右小指１': 'pinky_01_r',
  '右小指２': 'pinky_02_r',
  '右小指３': 'pinky_03_r',
})

export const MMD_IK_BONES = Object.freeze({
  '左足ＩＫ': Object.freeze({ epicBone: 'ik_foot_l', drivenBone: 'foot_l', side: 'l', kind: 'foot' }),
  '右足ＩＫ': Object.freeze({ epicBone: 'ik_foot_r', drivenBone: 'foot_r', side: 'r', kind: 'foot' }),
  '左つま先ＩＫ': Object.freeze({ epicBone: 'ik_ball_l', drivenBone: 'ball_l', side: 'l', kind: 'toe' }),
  '右つま先ＩＫ': Object.freeze({ epicBone: 'ik_ball_r', drivenBone: 'ball_r', side: 'r', kind: 'toe' }),
})

// Canonical Japanese MMD facial morphs -> Humanoit / ARKit expression channels
// with Douyin Youthful Smile Guard ceilings to prevent harsh nasolabial folds.
export const MMD_TO_DOUYIN_MORPHS = Object.freeze({
  'まばたき': Object.freeze({
    channel: 'blink',
    arkit: Object.freeze(['eyeBlinkLeft', 'eyeBlinkRight']),
    raw: Object.freeze({ eyeBlinkL: 1, eyeBlinkR: 1 }),
    maxWeight: 1,
  }),
  '笑い': Object.freeze({
    channel: 'smile',
    arkit: Object.freeze(['mouthSmileLeft', 'mouthSmileRight', 'eyeSquintLeft', 'eyeSquintRight']),
    raw: Object.freeze({
      mouthCornerPullL: 1,
      mouthCornerPullR: 1,
      eyeCheekRaiseL: 0.35,
      eyeCheekRaiseR: 0.35,
      eyeSquintInnerL: 0.45,
      eyeSquintInnerR: 0.45,
    }),
    maxWeight: 1,
    douyinMax: DOUYIN_SMILE_MAX,
    guardGroup: 'smile',
  }),
  'ウィンク': Object.freeze({
    channel: 'blinkL',
    arkit: Object.freeze(['eyeBlinkLeft']),
    raw: Object.freeze({ eyeBlinkL: 1 }),
    maxWeight: 1,
  }),
  'ウィンク右': Object.freeze({
    channel: 'blinkR',
    arkit: Object.freeze(['eyeBlinkRight']),
    raw: Object.freeze({ eyeBlinkR: 1 }),
    maxWeight: 1,
  }),
  'ウィンク２': Object.freeze({
    channel: 'blinkL',
    arkit: Object.freeze(['eyeBlinkLeft', 'eyeSquintLeft']),
    raw: Object.freeze({ eyeBlinkL: 0.92, eyeCheekRaiseL: 0.25 }),
    maxWeight: 1,
  }),
  'ウィンク２右': Object.freeze({
    channel: 'blinkR',
    arkit: Object.freeze(['eyeBlinkRight', 'eyeSquintRight']),
    raw: Object.freeze({ eyeBlinkR: 0.92, eyeCheekRaiseR: 0.25 }),
    maxWeight: 1,
  }),
  'あ': Object.freeze({
    channel: 'jawOpen',
    arkit: Object.freeze(['jawOpen']),
    raw: Object.freeze({ jawOpen: 0.78, mouthLowerLipDepressL: 0.18, mouthLowerLipDepressR: 0.18 }),
    maxWeight: 1,
  }),
  'い': Object.freeze({
    channel: 'stretch',
    arkit: Object.freeze(['mouthStretchLeft', 'mouthStretchRight']),
    raw: Object.freeze({ mouthStretchL: 0.75, mouthStretchR: 0.75, mouthCornerPullL: 0.25, mouthCornerPullR: 0.25, jawOpen: 0.12 }),
    maxWeight: 1,
  }),
  'う': Object.freeze({
    channel: 'purse',
    arkit: Object.freeze(['mouthPucker']),
    raw: Object.freeze({ mouthLipsPurseU: 0.85, mouthLipsPurseD: 0.85, jawOpen: 0.14 }),
    maxWeight: 1,
  }),
  'え': Object.freeze({
    channel: 'mouthE',
    arkit: Object.freeze(['jawOpen', 'mouthStretchLeft', 'mouthStretchRight']),
    raw: Object.freeze({ jawOpen: 0.42, mouthStretchL: 0.48, mouthStretchR: 0.48, mouthUpperLipRaiseL: 0.12, mouthUpperLipRaiseR: 0.12 }),
    maxWeight: 1,
  }),
  'お': Object.freeze({
    channel: 'funnel',
    arkit: Object.freeze(['mouthFunnel', 'jawOpen']),
    raw: Object.freeze({ mouthFunnelU: 0.82, mouthFunnelD: 0.82, jawOpen: 0.48 }),
    maxWeight: 1,
  }),
  'にやり': Object.freeze({
    channel: 'smile',
    arkit: Object.freeze(['mouthSmileLeft', 'mouthSmileRight']),
    raw: Object.freeze({ mouthCornerPullL: 0.9, mouthCornerPullR: 0.9, mouthUpperLipRaiseL: 0.12, mouthUpperLipRaiseR: 0.12 }),
    maxWeight: 1,
    douyinMax: DOUYIN_SMILE_MAX,
    guardGroup: 'smile',
  }),
  'なごみ': Object.freeze({
    channel: 'squint',
    arkit: Object.freeze(['eyeSquintLeft', 'eyeSquintRight', 'mouthSmileLeft', 'mouthSmileRight']),
    raw: Object.freeze({
      eyeSquintInnerL: 0.6,
      eyeSquintInnerR: 0.6,
      eyeCheekRaiseL: 0.3,
      eyeCheekRaiseR: 0.3,
      mouthCornerPullL: 0.32,
      mouthCornerPullR: 0.32,
    }),
    maxWeight: 1,
    douyinMax: DOUYIN_SMILE_MAX,
    guardGroup: 'smile',
  }),
  '困る': Object.freeze({
    channel: 'browInner',
    arkit: Object.freeze(['browInnerUp', 'mouthFrownLeft', 'mouthFrownRight']),
    raw: Object.freeze({ browRaiseInL: 0.75, browRaiseInR: 0.75, browDownL: 0.28, browDownR: 0.28, mouthCornerDepressL: 0.35, mouthCornerDepressR: 0.35 }),
    maxWeight: 1,
  }),
  '怒り': Object.freeze({
    channel: 'browDown',
    arkit: Object.freeze(['browDownLeft', 'browDownRight']),
    raw: Object.freeze({ browDownL: 0.85, browDownR: 0.85, noseWrinkleL: 0.3, noseWrinkleR: 0.3, mouthCornerDepressL: 0.25, mouthCornerDepressR: 0.25 }),
    maxWeight: 1,
    douyinMax: 0.72,
    guardGroup: 'crease',
  }),
  'びっくり': Object.freeze({
    channel: 'widen',
    arkit: Object.freeze(['eyeWideLeft', 'eyeWideRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']),
    raw: Object.freeze({
      eyeWidenL: 0.85,
      eyeWidenR: 0.85,
      browRaiseInL: 0.72,
      browRaiseInR: 0.72,
      browRaiseOuterL: 0.68,
      browRaiseOuterR: 0.68,
      jawOpen: 0.32,
    }),
    maxWeight: 1,
  }),
  '瞳小': Object.freeze({
    channel: 'pupilShrink',
    arkit: Object.freeze(['eyePupilShrink']),
    raw: Object.freeze({ pupil: -0.45 }),
    maxWeight: 1,
  }),
})

// Normalize full-width/half-width ASCII digits & uppercase letters so minor VMD naming variants still match.
function normalizeWidth(name) {
  return name.replace(/[０-９Ａ-Ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
}

const normalizedBoneLookup = new Map(
  Object.entries(MMD_TO_EPIC_BONES).map(([k, v]) => [normalizeWidth(k), { mmdKey: k, epicBone: v }])
)
const normalizedMorphLookup = new Map(
  Object.entries(MMD_TO_DOUYIN_MORPHS).map(([k, v]) => [normalizeWidth(k), { mmdKey: k, spec: v }])
)

function resolveBone(name) {
  if (Object.hasOwn(MMD_TO_EPIC_BONES, name)) {
    return { mmdKey: name, epicBone: MMD_TO_EPIC_BONES[name], ikMeta: MMD_IK_BONES[name] ?? null }
  }
  const hit = normalizedBoneLookup.get(normalizeWidth(name))
  if (!hit) return null
  return { mmdKey: hit.mmdKey, epicBone: hit.epicBone, ikMeta: MMD_IK_BONES[hit.mmdKey] ?? null }
}

function resolveMorph(name) {
  if (Object.hasOwn(MMD_TO_DOUYIN_MORPHS, name)) {
    return { mmdKey: name, spec: MMD_TO_DOUYIN_MORPHS[name] }
  }
  return normalizedMorphLookup.get(normalizeWidth(name)) ?? null
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const cleanZero = v => (v === 0 ? 0 : v)
const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback)

/**
 * Evaluate MMD cubic Bezier interpolation curve P0=(0,0), P1=(x1,y1), P2=(x2,y2), P3=(1,1).
 * Solves B_x(u) = t via bracketed Newton-Raphson with bisection fallback and returns B_y(u) in [0, 1].
 */
export function evalVmdBezier(x1, y1, x2, y2, t) {
  if (!Number.isFinite(t) || t <= 0) return 0
  if (t >= 1) return 1
  const cx1 = clamp(finite(x1, 0), 0, 1)
  const cy1 = clamp(finite(y1, 0), 0, 1)
  const cx2 = clamp(finite(x2, 1), 0, 1)
  const cy2 = clamp(finite(y2, 1), 0, 1)

  if (Math.abs(cx1 - cy1) < 1e-7 && Math.abs(cx2 - cy2) < 1e-7) return t

  const ax = 3 * cx1 - 3 * cx2 + 1
  const bx = -6 * cx1 + 3 * cx2
  const cx = 3 * cx1

  let lo = 0
  let hi = 1
  let u = t
  for (let iter = 0; iter < 24; iter++) {
    const x = ((ax * u + bx) * u + cx) * u
    const err = x - t
    if (Math.abs(err) < 1e-9) break
    if (err < 0) lo = u
    else hi = u
    const dx = (3 * ax * u + 2 * bx) * u + cx
    const next = Math.abs(dx) > 1e-9 ? u - err / dx : NaN
    u = next > lo && next < hi ? next : 0.5 * (lo + hi)
  }

  const ay = 3 * cy1 - 3 * cy2 + 1
  const by = -6 * cy1 + 3 * cy2
  const cy = 3 * cy1
  return clamp(((ay * u + by) * u + cy) * u, 0, 1)
}

function toBytes(buffer) {
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer)
  if (ArrayBuffer.isView(buffer)) return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  throw new TypeError('VMD input must be an ArrayBuffer or ArrayBufferView')
}

function decodeFixedString(bytes, offset, length, decoder) {
  let end = offset
  const limit = offset + length
  while (end < limit && bytes[end] !== 0) end++
  return decoder.decode(bytes.subarray(offset, end))
}

/**
 * Parse a binary MMD .vmd v1 or v2 buffer into sorted bone and morph tracks.
 */
export function parseVmd(buffer) {
  const bytes = toBytes(buffer)
  const total = bytes.byteLength
  if (total < MAGIC_BYTES) {
    throw new Error(`Invalid VMD buffer: expected at least ${MAGIC_BYTES} header bytes, got ${total}`)
  }

  const magic = decodeFixedString(bytes, 0, MAGIC_BYTES, asciiDecoder)
  let version
  let modelNameBytes
  if (magic === VMD_MAGIC_V2) {
    version = 2
    modelNameBytes = MODEL_NAME_BYTES_V2
  } else if (magic === VMD_MAGIC_V1) {
    version = 1
    modelNameBytes = MODEL_NAME_BYTES_V1
  } else {
    throw new Error(`Invalid VMD magic header: "${magic}"`)
  }

  const headerEnd = MAGIC_BYTES + modelNameBytes
  if (total < headerEnd + 4) {
    throw new Error(`Truncated VMD header: expected at least ${headerEnd + 4} bytes, got ${total}`)
  }

  const modelName = decodeFixedString(bytes, MAGIC_BYTES, modelNameBytes, shiftJisDecoder)
  const view = new DataView(bytes.buffer, bytes.byteOffset, total)
  let offset = headerEnd

  const boneFrameCount = view.getUint32(offset, true)
  offset += 4
  const boneSectionEnd = offset + boneFrameCount * BONE_RECORD_BYTES
  if (boneSectionEnd > total) {
    throw new Error(
      `Truncated VMD bone keyframes: declared ${boneFrameCount} frames requiring ${boneSectionEnd} bytes, buffer has ${total}`
    )
  }

  const boneTracks = Object.create(null)
  let maxFrame = 0

  for (let i = 0; i < boneFrameCount; i++) {
    const name = decodeFixedString(bytes, offset, 15, shiftJisDecoder)
    const frame = view.getUint32(offset + 15, true)
    const px = view.getFloat32(offset + 19, true)
    const py = view.getFloat32(offset + 23, true)
    const pz = view.getFloat32(offset + 27, true)
    const qx = view.getFloat32(offset + 31, true)
    const qy = view.getFloat32(offset + 35, true)
    const qz = view.getFloat32(offset + 39, true)
    const qw = view.getFloat32(offset + 43, true)

    // MMD 64-byte interpolation table: first 16 bytes carry [X, Y, Z, R] x (x1, y1, x2, y2) in 0..127.
    const ib = offset + 47
    const norm = idx => clamp(bytes[ib + idx], 0, 127) / 127
    const interpolation = {
      x: [norm(0), norm(4), norm(8), norm(12)],
      y: [norm(1), norm(5), norm(9), norm(13)],
      z: [norm(2), norm(6), norm(10), norm(14)],
      r: [norm(3), norm(7), norm(11), norm(15)],
    }

    offset += BONE_RECORD_BYTES
    if (frame > maxFrame) maxFrame = frame
    ;(boneTracks[name] ??= []).push({
      frame,
      position: [px, py, pz],
      rotation: [qx, qy, qz, qw],
      interpolation,
    })
  }

  if (offset + 4 > total) {
    throw new Error(`Truncated VMD morph section header at byte ${offset} of ${total}`)
  }

  const morphFrameCount = view.getUint32(offset, true)
  offset += 4
  const morphSectionEnd = offset + morphFrameCount * MORPH_RECORD_BYTES
  if (morphSectionEnd > total) {
    throw new Error(
      `Truncated VMD morph keyframes: declared ${morphFrameCount} frames requiring ${morphSectionEnd} bytes, buffer has ${total}`
    )
  }

  const morphTracks = Object.create(null)
  for (let i = 0; i < morphFrameCount; i++) {
    const name = decodeFixedString(bytes, offset, 15, shiftJisDecoder)
    const frame = view.getUint32(offset + 15, true)
    const weight = view.getFloat32(offset + 19, true)
    offset += MORPH_RECORD_BYTES
    if (frame > maxFrame) maxFrame = frame
    ;(morphTracks[name] ??= []).push({ frame, weight })
  }

  for (const name of Object.keys(boneTracks)) boneTracks[name].sort((a, b) => a.frame - b.frame)
  for (const name of Object.keys(morphTracks)) morphTracks[name].sort((a, b) => a.frame - b.frame)

  return {
    version,
    magic,
    modelName,
    fps: DEFAULT_FPS,
    maxFrame,
    boneFrameCount,
    morphFrameCount,
    boneTracks,
    morphTracks,
    trailingBytes: total - offset,
  }
}

/**
 * Convert MMD left-handed Y-up position (1 unit ≈ 8 cm) to Humanoit right-handed Y-up metres.
 */
export function convertMmdPosition(pos, scale = DEFAULT_SCALE) {
  const s = finite(scale, DEFAULT_SCALE)
  const x = Array.isArray(pos) ? pos[0] : pos?.x
  const y = Array.isArray(pos) ? pos[1] : pos?.y
  const z = Array.isArray(pos) ? pos[2] : pos?.z
  return [
    cleanZero(-finite(x, 0) * s),
    cleanZero(finite(y, 0) * s),
    cleanZero(finite(z, 0) * s),
  ]
}

/**
 * Convert MMD left-handed Y-up quaternion to unit-normalized right-handed (-qx, qy, qz, -qw).
 * Treats VMD's zero-initialized (0, 0, 0, 0) quaternion as identity without producing NaN.
 */
export function convertMmdQuaternion(quat) {
  let qx = Array.isArray(quat) ? quat[0] : quat?.x
  let qy = Array.isArray(quat) ? quat[1] : quat?.y
  let qz = Array.isArray(quat) ? quat[2] : quat?.z
  let qw = Array.isArray(quat) ? quat[3] : quat?.w

  if (!Number.isFinite(qx) || !Number.isFinite(qy) || !Number.isFinite(qz) || !Number.isFinite(qw)) {
    qx = 0; qy = 0; qz = 0; qw = 1
  }
  const lenSq = qx * qx + qy * qy + qz * qz + qw * qw
  if (lenSq < 1e-12) {
    qx = 0; qy = 0; qz = 0; qw = 1
  } else {
    const inv = 1 / Math.sqrt(lenSq)
    qx *= inv; qy *= inv; qz *= inv; qw *= inv
  }
  return [cleanZero(-qx), cleanZero(qy), cleanZero(qz), cleanZero(-qw)]
}

function normalizeQuat(q) {
  const lenSq = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]
  if (!(lenSq > 1e-12) || !Number.isFinite(lenSq)) return [0, 0, 0, 1]
  const inv = 1 / Math.sqrt(lenSq)
  return [cleanZero(q[0] * inv), cleanZero(q[1] * inv), cleanZero(q[2] * inv), cleanZero(q[3] * inv)]
}

function mulQuat(a, b) {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

function quatAxisZ(rad) {
  const h = rad * 0.5
  return [0, 0, Math.sin(h), Math.cos(h)]
}

function slerpQuat(a, b, t) {
  if (t <= 0) return normalizeQuat(a)
  if (t >= 1) return normalizeQuat(b)
  let bx = b[0], by = b[1], bz = b[2], bw = b[3]
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw
  if (dot < 0) {
    dot = -dot
    bx = -bx; by = -by; bz = -bz; bw = -bw
  }
  if (dot > 0.999995) {
    return normalizeQuat([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ])
  }
  const theta = Math.acos(clamp(dot, -1, 1))
  const sinT = Math.sin(theta)
  const w0 = Math.sin((1 - t) * theta) / sinT
  const w1 = Math.sin(t * theta) / sinT
  return normalizeQuat([
    w0 * a[0] + w1 * bx,
    w0 * a[1] + w1 * by,
    w0 * a[2] + w1 * bz,
    w0 * a[3] + w1 * bw,
  ])
}

// Change-of-basis conjugation aligns MMD world-aligned arm bone axes to MetaHuman's tilted A-pose arm shaft,
// eliminating shoulder/elbow twist while keeping neutral identity frames strictly invariant.
function compensateArmRotation(epicBone, q, armAngleRad) {
  if (!armAngleRad) return q
  let sign = 0
  if (epicBone === 'upperarm_l' || epicBone === 'lowerarm_l') sign = -1
  else if (epicBone === 'upperarm_r' || epicBone === 'lowerarm_r') sign = 1
  else return q
  const qRest = quatAxisZ(sign * armAngleRad)
  const qRestInv = [0, 0, -qRest[2], qRest[3]]
  return normalizeQuat(mulQuat(mulQuat(qRestInv, q), qRest))
}

const PELVIS_PRIORITY = { 'センター': 0, 'グルーブ': 1, '下半身': 2, '腰': 3 }

/**
 * Retarget a parsed VMD object (or raw VMD buffer) into a Humanoit-compatible animation clip.
 */
export function retargetVmdToHumanoit(parsedVmd, options = {}) {
  const parsed = parsedVmd && parsedVmd.boneTracks ? parsedVmd : parseVmd(parsedVmd)
  const fps = finite(options.fps, parsed.fps || DEFAULT_FPS) > 0 ? finite(options.fps, DEFAULT_FPS) : DEFAULT_FPS
  const scale = finite(options.scale, DEFAULT_SCALE)
  const restArmAngleDeg = finite(options.restArmAngleDeg, DEFAULT_ARM_ANGLE_DEG)
  const restArmAngleRad = (restArmAngleDeg * Math.PI) / 180
  const douyinGuard = options.douyinGuard !== false
  const douyinSmileMax = clamp(finite(options.douyinSmileMax, DOUYIN_SMILE_MAX), 0, 1)

  const tracks = {}
  const unmappedBones = []
  const ikTargets = []
  let mappedBoneTracks = 0
  let boneKeyframeCount = 0

  const boneEntries = Object.entries(parsed.boneTracks).sort(([a], [b]) => {
    const pa = PELVIS_PRIORITY[a] ?? 10
    const pb = PELVIS_PRIORITY[b] ?? 10
    return pa - pb
  })

  for (const [mmdName, rawKeys] of boneEntries) {
    const match = resolveBone(mmdName)
    if (!match) {
      unmappedBones.push(mmdName)
      continue
    }
    mappedBoneTracks++
    const { epicBone, ikMeta } = match
    const keyframes = rawKeys.map(k => ({
      frame: k.frame,
      time: k.frame / fps,
      position: convertMmdPosition(k.position, scale),
      rotation: compensateArmRotation(epicBone, convertMmdQuaternion(k.rotation), restArmAngleRad),
      interpolation: {
        x: k.interpolation.x.slice(),
        y: k.interpolation.y.slice(),
        z: k.interpolation.z.slice(),
        r: k.interpolation.r.slice(),
      },
    }))
    boneKeyframeCount += keyframes.length

    if (!tracks[epicBone]) {
      tracks[epicBone] = {
        bone: epicBone,
        sourceBone: mmdName,
        sourceBones: [mmdName],
        isIk: Boolean(ikMeta),
        ikMeta,
        keyframes,
      }
      if (ikMeta) ikTargets.push(epicBone)
    } else {
      const existing = tracks[epicBone]
      existing.sourceBones.push(mmdName)
      if (!existing.layers) {
        existing.layers = [{ sourceBone: existing.sourceBone, keyframes: existing.keyframes }]
      }
      existing.layers.push({ sourceBone: mmdName, keyframes })
    }
  }

  const morphTracks = {}
  const unmappedMorphs = []
  let mappedMorphTracks = 0
  let morphKeyframeCount = 0
  let douyinClampedKeyframes = 0

  for (const [mmdName, rawKeys] of Object.entries(parsed.morphTracks)) {
    const match = resolveMorph(mmdName)
    if (!match) {
      unmappedMorphs.push(mmdName)
      continue
    }
    mappedMorphTracks++
    const { spec } = match
    const channelCap = douyinGuard
      ? spec.guardGroup === 'smile'
        ? douyinSmileMax
        : (spec.douyinMax ?? spec.maxWeight ?? 1)
      : (spec.maxWeight ?? 1)

    const keyframes = rawKeys.map(k => {
      const rawWeight = clamp(finite(k.weight, 0), 0, 2)
      const weight = clamp(rawWeight, 0, channelCap)
      const clamped = douyinGuard && rawWeight > channelCap + 1e-7
      if (clamped) douyinClampedKeyframes++
      return { frame: k.frame, time: k.frame / fps, weight, rawWeight, clamped }
    })
    morphKeyframeCount += keyframes.length

    if (!morphTracks[spec.channel]) {
      morphTracks[spec.channel] = {
        channel: spec.channel,
        sourceMorph: mmdName,
        sourceMorphs: [mmdName],
        arkit: [...spec.arkit],
        raw: { ...spec.raw },
        guarded: douyinGuard && spec.douyinMax != null,
        maxWeight: channelCap,
        keyframes,
      }
    } else {
      const existing = morphTracks[spec.channel]
      existing.sourceMorphs.push(mmdName)
      existing.maxWeight = Math.min(existing.maxWeight, channelCap)
      existing.guarded = existing.guarded || (douyinGuard && spec.douyinMax != null)
      if (!existing.layers) {
        existing.layers = [{ sourceMorph: existing.sourceMorph, raw: existing.raw, keyframes: existing.keyframes }]
      }
      existing.layers.push({ sourceMorph: mmdName, raw: { ...spec.raw }, keyframes })
    }
  }

  unmappedBones.sort()
  unmappedMorphs.sort()
  ikTargets.sort()

  const hasFrames = parsed.boneFrameCount > 0 || parsed.morphFrameCount > 0
  const frameCount = hasFrames ? parsed.maxFrame + 1 : 0
  const duration = hasFrames ? parsed.maxFrame / fps : 0

  return {
    format: 'humanoit-vmd-clip',
    version: 1,
    fps,
    duration,
    frameCount,
    modelName: parsed.modelName,
    options: { scale, restArmAngleDeg, douyinGuard, douyinSmileMax },
    tracks,
    morphTracks,
    ikTargets,
    unmappedBones,
    unmappedMorphs,
    stats: {
      totalBoneTracks: Object.keys(parsed.boneTracks).length,
      mappedBoneTracks,
      unmappedBoneTracks: unmappedBones.length,
      ikBoneTracks: ikTargets.length,
      totalMorphTracks: Object.keys(parsed.morphTracks).length,
      mappedMorphTracks,
      unmappedMorphTracks: unmappedMorphs.length,
      boneKeyframeCount,
      morphKeyframeCount,
      douyinClampedKeyframes,
    },
  }
}

function findBracket(keyframes, frame) {
  const n = keyframes.length
  if (n === 0) return null
  if (frame <= keyframes[0].frame) return [keyframes[0], keyframes[0], 0]
  if (frame >= keyframes[n - 1].frame) return [keyframes[n - 1], keyframes[n - 1], 0]
  let lo = 0
  let hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (keyframes[mid].frame <= frame) lo = mid
    else hi = mid
  }
  const k0 = keyframes[lo]
  const k1 = keyframes[hi]
  const span = k1.frame - k0.frame
  return [k0, k1, span > 0 ? (frame - k0.frame) / span : 0]
}

function sampleBoneKeyframes(keyframes, frame) {
  const bracket = findBracket(keyframes, frame)
  if (!bracket) return { position: [0, 0, 0], rotation: [0, 0, 0, 1] }
  const [k0, k1, u] = bracket
  if (k0 === k1 || u <= 0) {
    return { position: k0.position.slice(), rotation: normalizeQuat(k0.rotation) }
  }
  if (u >= 1) {
    return { position: k1.position.slice(), rotation: normalizeQuat(k1.rotation) }
  }
  // In MMD, the incoming segment curve between k0 -> k1 is stored on destination keyframe k1.
  const c = k1.interpolation
  const tx = evalVmdBezier(c.x[0], c.x[1], c.x[2], c.x[3], u)
  const ty = evalVmdBezier(c.y[0], c.y[1], c.y[2], c.y[3], u)
  const tz = evalVmdBezier(c.z[0], c.z[1], c.z[2], c.z[3], u)
  const tr = evalVmdBezier(c.r[0], c.r[1], c.r[2], c.r[3], u)
  return {
    position: [
      cleanZero(k0.position[0] + (k1.position[0] - k0.position[0]) * tx),
      cleanZero(k0.position[1] + (k1.position[1] - k0.position[1]) * ty),
      cleanZero(k0.position[2] + (k1.position[2] - k0.position[2]) * tz),
    ],
    rotation: slerpQuat(k0.rotation, k1.rotation, tr),
  }
}

function sampleMorphKeyframes(keyframes, frame) {
  const bracket = findBracket(keyframes, frame)
  if (!bracket) return 0
  const [k0, k1, u] = bracket
  if (k0 === k1 || u <= 0) return k0.weight
  if (u >= 1) return k1.weight
  return k0.weight + (k1.weight - k0.weight) * u
}

/**
 * Deterministic evaluator for a retargeted Humanoit VMD clip at any timestamp in seconds.
 */
export function sampleVmdClip(clip, timeSec) {
  if (!Number.isFinite(timeSec)) throw new RangeError(`Invalid sample time: ${timeSec}`)
  const fps = clip?.fps > 0 ? clip.fps : DEFAULT_FPS
  const duration = Math.max(0, finite(clip?.duration, 0))
  const time = clamp(timeSec, 0, duration)
  const frame = time * fps

  const bones = {}
  for (const [epicBone, track] of Object.entries(clip?.tracks || {})) {
    if (!track.layers) {
      const sample = sampleBoneKeyframes(track.keyframes, frame)
      bones[epicBone] = { position: sample.position, rotation: sample.rotation, isIk: Boolean(track.isIk) }
    } else {
      let px = 0, py = 0, pz = 0
      let rot = [0, 0, 0, 1]
      for (const layer of track.layers) {
        const s = sampleBoneKeyframes(layer.keyframes, frame)
        px += s.position[0]
        py += s.position[1]
        pz += s.position[2]
        rot = normalizeQuat(mulQuat(rot, s.rotation))
      }
      bones[epicBone] = { position: [cleanZero(px), cleanZero(py), cleanZero(pz)], rotation: rot, isIk: Boolean(track.isIk) }
    }
  }

  const rootPos = bones.root?.position ?? [0, 0, 0]
  const pelvisPos = bones.pelvis?.position ?? [0, 0, 0]
  const rootOffset = [
    cleanZero(rootPos[0] + pelvisPos[0]),
    cleanZero(rootPos[1] + pelvisPos[1]),
    cleanZero(rootPos[2] + pelvisPos[2]),
  ]

  const morphs = {}
  const rawMorphs = {}
  for (const [channel, track] of Object.entries(clip?.morphTracks || {})) {
    let weight = 0
    if (!track.layers) {
      weight = clamp(sampleMorphKeyframes(track.keyframes, frame), 0, track.maxWeight)
    } else {
      for (const layer of track.layers) weight += sampleMorphKeyframes(layer.keyframes, frame)
      weight = clamp(weight, 0, track.maxWeight)
    }
    morphs[channel] = weight
    for (const [rawKey, gain] of Object.entries(track.raw || {})) {
      const prev = rawMorphs[rawKey] ?? 0
      rawMorphs[rawKey] = gain < 0 ? Math.max(-1, prev + weight * gain) : Math.min(1, prev + weight * gain)
    }
  }

  return { time, frame, bones, morphs, rawMorphs, rootOffset }
}

// Lazy Shift-JIS reverse table inverted directly from standard TextDecoder('shift-jis') (zero deps).
let shiftJisMap = null
function getShiftJisEncoderMap() {
  if (shiftJisMap) return shiftJisMap
  shiftJisMap = new Map()
  for (let b = 0x01; b <= 0x7f; b++) shiftJisMap.set(String.fromCharCode(b), [b])
  for (let b = 0xa1; b <= 0xdf; b++) {
    const ch = shiftJisDecoder.decode(new Uint8Array([b]))
    if (ch.length === 1 && ch !== '\uFFFD' && !shiftJisMap.has(ch)) shiftJisMap.set(ch, [b])
  }
  const leads = []
  for (let l = 0x81; l <= 0x9f; l++) leads.push(l)
  for (let l = 0xe0; l <= 0xfc; l++) leads.push(l)
  const trails = []
  for (let t = 0x40; t <= 0x7e; t++) trails.push(t)
  for (let t = 0x80; t <= 0xfc; t++) trails.push(t)

  const probe = new Uint8Array(leads.length * trails.length * 3)
  let p = 0
  for (const l of leads) {
    for (const t of trails) {
      probe[p++] = l
      probe[p++] = t
      probe[p++] = 0
    }
  }
  const decoded = shiftJisDecoder.decode(probe).split('\0')
  let idx = 0
  for (const l of leads) {
    for (const t of trails) {
      const ch = decoded[idx++]
      if (ch && ch.length === 1 && ch !== '\uFFFD' && !shiftJisMap.has(ch)) {
        shiftJisMap.set(ch, [l, t])
      }
    }
  }
  return shiftJisMap
}

function writeShiftJisFixed(target, offset, maxBytes, text) {
  const map = getShiftJisEncoderMap()
  let pos = 0
  for (const ch of String(text ?? '')) {
    const seq = map.get(ch)
    if (!seq) throw new Error(`Character "${ch}" cannot be encoded in Shift-JIS`)
    if (pos + seq.length > maxBytes) break
    for (const byte of seq) target[offset + pos++] = byte
  }
}

function toControlByte(v) {
  const num = finite(v, 0)
  return clamp(Math.round(num > 1 ? num : num * 127), 0, 127)
}

function writeInterpolationTable(target, offset, interp) {
  if (interp instanceof Uint8Array && interp.length === 64) {
    target.set(interp, offset)
    return
  }
  const linear = [20, 20, 107, 107]
  const pick = key => {
    const c = interp?.[key]
    if (!Array.isArray(c) || c.length < 4) return linear
    const isByteScale = c.some(v => v > 1)
    return c.slice(0, 4).map(v => (isByteScale ? clamp(Math.round(v), 0, 127) : toControlByte(v)))
  }
  const X = pick('x')
  const Y = pick('y')
  const Z = pick('z')
  const R = pick('r')
  // Authentic MMD 4x4x4 shifted table layout (rows 0..3)
  const base16 = [
    X[0], Y[0], Z[0], R[0],
    X[1], Y[1], Z[1], R[1],
    X[2], Y[2], Z[2], R[2],
    X[3], Y[3], Z[3], R[3],
  ]
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 16; col++) {
      const src = col + row
      target[offset + row * 16 + col] = src < 16 ? base16[src] : src === 16 ? 1 : 0
    }
  }
}

/**
 * Encode a synthetic binary VMD v1/v2 buffer with real Shift-JIS Japanese bone/morph names for testing.
 */
export function encodeVmdFixture(spec = {}) {
  const version = spec.version === 1 ? 1 : 2
  const magic = version === 1 ? VMD_MAGIC_V1 : VMD_MAGIC_V2
  const modelNameBytes = version === 1 ? MODEL_NAME_BYTES_V1 : MODEL_NAME_BYTES_V2
  const bones = Array.isArray(spec.bones) ? spec.bones : []
  const morphs = Array.isArray(spec.morphs) ? spec.morphs : []
  const trailing = spec.trailingBytes instanceof Uint8Array
    ? spec.trailingBytes
    : Number.isInteger(spec.trailingBytes) && spec.trailingBytes > 0
      ? new Uint8Array(spec.trailingBytes)
      : new Uint8Array(0)

  const totalBytes =
    MAGIC_BYTES +
    modelNameBytes +
    4 + bones.length * BONE_RECORD_BYTES +
    4 + morphs.length * MORPH_RECORD_BYTES +
    trailing.byteLength

  const buffer = new ArrayBuffer(totalBytes)
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)

  for (let i = 0; i < magic.length; i++) bytes[i] = magic.charCodeAt(i)
  writeShiftJisFixed(bytes, MAGIC_BYTES, modelNameBytes, spec.modelName ?? 'HumanoitVMD')

  let offset = MAGIC_BYTES + modelNameBytes
  view.setUint32(offset, bones.length, true)
  offset += 4

  for (const b of bones) {
    writeShiftJisFixed(bytes, offset, 15, b.name)
    view.setUint32(offset + 15, b.frame ?? 0, true)
    const pos = b.position ?? [0, 0, 0]
    const rot = b.rotation ?? [0, 0, 0, 1]
    view.setFloat32(offset + 19, pos[0] ?? 0, true)
    view.setFloat32(offset + 23, pos[1] ?? 0, true)
    view.setFloat32(offset + 27, pos[2] ?? 0, true)
    view.setFloat32(offset + 31, rot[0] ?? 0, true)
    view.setFloat32(offset + 35, rot[1] ?? 0, true)
    view.setFloat32(offset + 39, rot[2] ?? 0, true)
    view.setFloat32(offset + 43, rot[3] ?? 1, true)
    writeInterpolationTable(bytes, offset + 47, b.interpolation)
    offset += BONE_RECORD_BYTES
  }

  view.setUint32(offset, morphs.length, true)
  offset += 4

  for (const m of morphs) {
    writeShiftJisFixed(bytes, offset, 15, m.name)
    view.setUint32(offset + 15, m.frame ?? 0, true)
    view.setFloat32(offset + 19, m.weight ?? 0, true)
    offset += MORPH_RECORD_BYTES
  }

  if (trailing.byteLength > 0) bytes.set(trailing, offset)
  return buffer
}
