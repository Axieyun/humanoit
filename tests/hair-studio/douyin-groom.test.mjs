import assert from 'node:assert/strict'
import test from 'node:test'
import {N,stride} from '../../src/hair-studio/curves.js'
import {hairGLSL} from '../../src/hair-studio/locks/optics.js'
import {
  DOUYIN_HAIR_PALETTES,
  chiangMultiScatterGLSL,
  evalChiangBounceCPU,
  hexToLinearRgb,
  patchHairOpticsGLSL
} from '../../src/hair-studio/locks/douyin-optics.js'
import {
  DEFAULT_HEAD_FRAME,
  DOUYIN_GROOM_PRESETS,
  STRAND_STATIONS,
  STRAND_STRIDE,
  applyCrownLiftAndFraming,
  applyDouyinGroom,
  babyHairGuides,
  generateParametricBangs,
  generateVellusBabyHair,
  normalizeDouyinGroom
} from '../../src/hair-studio/douyin-groom.js'

const luma=rgb=>0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]

function ellipsoidDist(x,y,z,frame=DEFAULT_HEAD_FRAME){
  const [cx,cy,cz]=frame.center
  const [rx,ry,rz]=frame.radii
  return Math.hypot((x-cx)/rx,(y-cy)/ry,(z-cz)/rz)
}

function makeTestGroom(frame=DEFAULT_HEAD_FRAME){
  // 4 test strands: top crown, left parietal, right cheek-framing anterior lock, back nape.
  const [cx,cy,cz]=frame.center
  const [rx,ry,rz]=frame.radii
  const positions=new Float32Array(4*STRAND_STRIDE)
  const specs=[
    // Crown strand arching over top dome
    t=>[cx+0.01*t,cy+ry+0.004-0.03*t*t,cz+0.01+0.04*t],
    // Left parietal strand along side of skull
    t=>[cx-(rx+0.004+0.008*t),cy+0.05-0.14*t,cz+0.005],
    // Right anterior face-framing side-lock passing along cheekbone
    t=>[cx+(rx+0.006),cy+0.035-0.16*t,cz+0.055+0.01*t],
    // Back occipital strand
    t=>[cx,cy+0.02-0.18*t,cz-(rz+0.005)]
  ]
  for(let s=0;s<specs.length;s++){
    for(let j=0;j<STRAND_STATIONS;j++){
      const [x,y,z]=specs[s](j/(STRAND_STATIONS-1))
      const k=s*STRAND_STRIDE+j*3
      positions[k]=x
      positions[k+1]=y
      positions[k+2]=z
    }
  }
  return positions
}

test('DOUYIN_HAIR_PALETTES defines all 8 calibrated palettes with valid metadata',()=>{
  const expected=[
    'roseChampagne','silverMoon','milkTeaBlonde','coolBrown',
    'softBlack','mistLavender','cherryWine','ashLinen'
  ]
  assert.deepEqual(Object.keys(DOUYIN_HAIR_PALETTES),expected)
  for(const key of expected){
    const p=DOUYIN_HAIR_PALETTES[key]
    assert.equal(p.id,key)
    assert.equal(typeof p.label,'string')
    for(const field of ['baseHex','rootHex','tipHex','scatterTint']){
      assert.match(p[field],/^#[0-9a-f]{6}$/i,`${key}.${field}`)
    }
    assert.ok(p.pale>=0&&p.pale<=1)
    assert.ok(p.sheenBoost>=1&&p.sheenBoost<=1.5)
  }
})

test('patchHairOpticsGLSL patches live hairGLSL and legacy bounce cleanly without syntax corruption',()=>{
  const patchedLive=patchHairOpticsGLSL(hairGLSL)
  assert.ok(patchedLive.includes('clamp(1.0 - visibility, 0.0, 1.0)'))
  assert.ok(patchedLive.includes('vec3 multiTint = pow(max(dye, vec3(0.01)), vec3(0.72));'))
  assert.ok(patchedLive.includes('vec3 body=color*(local+incident)+bounce;'))
  assert.equal(patchHairOpticsGLSL(patchedLive),patchedLive,'patching must be idempotent')

  // Verify brace and parenthesis balance on patched GLSL.
  const openBraces=(patchedLive.match(/\{/g)||[]).length
  const closeBraces=(patchedLive.match(/\}/g)||[]).length
  const openParens=(patchedLive.match(/\(/g)||[]).length
  const closeParens=(patchedLive.match(/\)/g)||[]).length
  assert.equal(openBraces,closeBraces)
  assert.equal(openParens,closeParens)

  // Also verify legacy upstream single-line bounce anchor patches identically.
  const legacy='vec3 hairLighting(){\n  vec3 bounce=color*sqrt(dye)*(.065+.18*(1.-visibility))*(.68+.32*cosL);\n  vec3 body=color*(local+incident)+bounce;\n}'
  const patchedLegacy=patchHairOpticsGLSL(legacy)
  assert.ok(patchedLegacy.includes(chiangMultiScatterGLSL.split('\n')[0]))
  assert.throws(()=>patchHairOpticsGLSL('void main(){}'),/anchor not found/i)
})

test('evalChiangBounceCPU keeps pale shades luminous under deep occlusion with finite non-negative energy',()=>{
  const silver=evalChiangBounceCPU(hexToLinearRgb(DOUYIN_HAIR_PALETTES.silverMoon.baseHex),[1,1,1],0.15,0.85,DOUYIN_HAIR_PALETTES.silverMoon.pale)
  const rose=evalChiangBounceCPU(hexToLinearRgb(DOUYIN_HAIR_PALETTES.roseChampagne.baseHex),[1,1,1],0.15,0.85,DOUYIN_HAIR_PALETTES.roseChampagne.pale)
  const black=evalChiangBounceCPU(hexToLinearRgb(DOUYIN_HAIR_PALETTES.softBlack.baseHex),[1,1,1],0.15,0.85,DOUYIN_HAIR_PALETTES.softBlack.pale)

  for(const rgb of [silver,rose,black]){
    for(const c of rgb){
      assert.ok(Number.isFinite(c)&&c>=0&&c<=1,`channel out of bounds: ${c}`)
    }
  }
  assert.ok(luma(silver)>luma(black)*100,'silverMoon must stay luminous under deep occlusion')
  assert.ok(luma(rose)>luma(black)*100,'roseChampagne must stay luminous under deep occlusion')
  assert.ok(rose[0]>rose[1],'roseChampagne preserves warm rose chroma')

  // Edge-case resilience: NaN/out-of-range inputs must never produce NaN or negative energy.
  const extreme=evalChiangBounceCPU([1,1,1],[1,1,1],0,1,1)
  assert.ok(extreme.every(c=>Number.isFinite(c)&&c>=0&&c<0.5),'strictly energy-bounded')
  const sanitized=evalChiangBounceCPU([NaN,-0.5,0.5],[1,1,1],-2,5,NaN)
  assert.ok(sanitized.every(c=>Number.isFinite(c)&&c>=0))
})

test('constants align with curves.js and DOUYIN_GROOM_PRESETS exposes all 6 influencer hairstyles',()=>{
  assert.equal(STRAND_STATIONS,N)
  assert.equal(STRAND_STRIDE,stride)
  assert.deepEqual(Object.keys(DOUYIN_GROOM_PRESETS),[
    'highCrownAirBangs',
    'curtain8Waves',
    'bluntWispyHime',
    'clawClipUpdo',
    'twinPigtailsRibbons',
    'sleekSidePartSilk'
  ])
})

test('applyCrownLiftAndFraming is exact zero-delta at neutral, pins roots, lifts crown, widens sides, and avoids penetration',()=>{
  const base=makeTestGroom()
  const neutral=applyCrownLiftAndFraming(base,{crownLiftMm:0,sideFullnessMm:0,faceFraming:0})
  assert.notEqual(neutral,base)
  for(let i=0;i<base.length;i++)assert.equal(neutral[i],base[i])

  const styled=applyCrownLiftAndFraming(base,{crownLiftMm:22,sideFullnessMm:16,faceFraming:0.9})

  // Station 0 scalp roots stay strictly pinned (< 1e-6 drift).
  for(let s=0;s<4;s++){
    const k=s*STRAND_STRIDE
    const drift=Math.hypot(styled[k]-base[k],styled[k+1]-base[k+1],styled[k+2]-base[k+2])
    assert.ok(drift<1e-6,`root ${s} drifted by ${drift}`)
  }

  // Crown strand lifts noticeably around peak stations (t ~ 0.25..0.40).
  const crownPeakK=0*STRAND_STRIDE+8*3
  assert.ok(styled[crownPeakK+1]-base[crownPeakK+1]>0.012,'crown should lift > 12mm at crownLiftMm=22')

  // Left parietal strand widens outward (more negative X) for "头包脸" silhouette.
  const parietalK=1*STRAND_STRIDE+6*3
  assert.ok(styled[parietalK]<base[parietalK]-0.005,'parietal side silhouette should widen')

  // Anterior side-lock frames inward along cheekbone when faceFraming is enabled alone.
  const framedOnly=applyCrownLiftAndFraming(base,{crownLiftMm:0,sideFullnessMm:0,faceFraming:1})
  const cheekK=2*STRAND_STRIDE+14*3
  assert.ok(framedOnly[cheekK]<base[cheekK]-0.003,'faceFraming should curve anterior side-lock inward')

  // All stations >= 1 stay finite and outside head ellipsoid under both combined and framing-only passes.
  for(const buf of [styled,framedOnly]){
    for(let s=0;s<4;s++){
      for(let j=1;j<STRAND_STATIONS;j++){
        const k=s*STRAND_STRIDE+j*3
        assert.ok(Number.isFinite(buf[k])&&Number.isFinite(buf[k+1])&&Number.isFinite(buf[k+2]))
        assert.ok(ellipsoidDist(buf[k],buf[k+1],buf[k+2])>=1.0,`strand ${s} station ${j} penetrated head ellipsoid`)
      }
    }
  }
})

test('generateParametricBangs generates deterministic, finite, non-penetrating 24-station strands for all 3 types',()=>{
  for(const type of ['airBangs','curtain8Bangs','bluntWispy']){
    const a=generateParametricBangs(type)
    const b=generateParametricBangs(type)
    assert.equal(a.layer,'bangs')
    assert.equal(a.stations,STRAND_STATIONS)
    assert.equal(a.positions.length,a.count*STRAND_STRIDE)
    assert.equal(a.radii.length,a.count)
    assert.deepEqual(a.positions,b.positions,`${type} must be deterministic`)
    assert.deepEqual(a.radii,b.radii,`${type} radii must be deterministic`)

    let frontRoots=0
    for(let i=0;i<a.count;i++){
      assert.ok(Number.isFinite(a.radii[i])&&a.radii[i]>0)
      const rootK=i*STRAND_STRIDE
      if(a.positions[rootK+2]>DEFAULT_HEAD_FRAME.center[2])frontRoots++
      for(let j=0;j<STRAND_STATIONS;j++){
        const k=rootK+j*3
        const x=a.positions[k],y=a.positions[k+1],z=a.positions[k+2]
        assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))
        assert.ok(ellipsoidDist(x,y,z)>=1.0,`${type} strand ${i} station ${j} penetrated forehead/head proxy`)
      }
    }
    assert.equal(frontRoots,a.count,`${type} roots must lie on anterior hairline (z > center.z)`)
  }
  assert.throws(()=>generateParametricBangs('invalidBangs'),/Unsupported bangs type/)
})

test('generateVellusBabyHair enforces [600, 1200] count, [0.035, 0.055] mm radii, lengths, and layer metadata',()=>{
  const low=generateVellusBabyHair({count:120})
  const def=generateVellusBabyHair()
  const high=generateVellusBabyHair({count:5000,stations:24})

  assert.equal(low.count,600)
  assert.equal(def.count,840)
  assert.equal(high.count,1200)
  assert.equal(def.stations,8)
  assert.equal(high.stations,24)
  assert.equal(high.positions.length,1200*STRAND_STRIDE)

  for(const res of [low,def,high]){
    assert.equal(res.layer,'vellus')
    assert.equal(res.independentMaterial,true)
    assert.ok(res.opacity>=0.05&&res.opacity<=1)
    assert.equal(res.positions.length,res.count*res.stations*3)
    for(let i=0;i<res.count;i++){
      assert.ok(res.radii[i]>=0.000035&&res.radii[i]<=0.000055,`vellus radius out of bounds: ${res.radii[i]}`)
      assert.ok(res.lengths[i]>=0.008&&res.lengths[i]<=0.018,`vellus length out of bounds: ${res.lengths[i]}`)
    }
    for(let j=0;j<res.positions.length;j+=3){
      const x=res.positions[j],y=res.positions[j+1],z=res.positions[j+2]
      assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))
      assert.ok(ellipsoidDist(x,y,z)>=1.0,'vellus baby hair must not penetrate head proxy')
    }
  }

  // All 4 anatomical zones populated; sideburns carry longer whisper curls than anterior hairline.
  const zoneSums=[0,0,0,0],zoneCounts=[0,0,0,0]
  for(let i=0;i<def.count;i++){
    zoneSums[def.zoneIds[i]]+=def.lengths[i]
    zoneCounts[def.zoneIds[i]]++
  }
  assert.ok(zoneCounts.every(c=>c>0),'all 4 vellus zones must be populated')
  assert.ok(zoneSums[2]/zoneCounts[2]>zoneSums[0]/zoneCounts[0],'sideburn whisper curls should average longer than hairline')

  // Determinism check.
  assert.deepEqual(def.positions,generateVellusBabyHair().positions)

  // Ensure Codex's existing douyin-groom helpers stay intact.
  const norm=normalizeDouyinGroom({crownLift:80,babyHairCount:700})
  assert.equal(norm.babyHairCount,700)
  assert.equal(babyHairGuides(norm).length,700)
  assert.ok(applyDouyinGroom({groom:{}},norm).groom.babyHairGuides.length===700)
})
