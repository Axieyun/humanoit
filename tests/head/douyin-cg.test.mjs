import test from 'node:test'
import assert from 'node:assert/strict'
import {readEpic} from '../../src/epic/archive.js'
import {loadHead} from '../../src/head/index.js'
import {faceSettings,expressionPresets} from '../../src/head/catalog.js'
import {filterDouyinExpression} from '../../src/head/douyin-cg.js'
import {fillPipelines,resolvePipeline,checkPipelines} from '../../src/studio/preview-pipelines.js'
import {sweep} from '../../scripts/precision/expression-sweep.mjs'

test('Douyin CG render pipeline registers cleanly without altering realistic mode', () => {
  assert.ok(fillPipelines.some(p => p.id === 'douyin'))
  const real = resolvePipeline({shade: 'studio', renderStyle: 'realistic', skin: '#f6dfdc', skinLines: 12})
  assert.equal(real.id, 'realistic')
  assert.equal(real.look.realisticShading?.douyinBeauty, undefined)
  assert.equal(real.look.skinLines, 12)

  const douyin = resolvePipeline({shade: 'studio', renderStyle: 'douyin', skin: '#f6dfdc', skinLines: 12})
  assert.equal(douyin.id, 'douyin')
  assert.ok(douyin.look.realisticShading.douyinBeauty > 0.5)
  assert.equal(douyin.look.skinLines, 0)
  assert.equal(douyin.look.skinCrevice, 0)

  const look = {shade: 'studio', renderStyle: 'douyin'}
  checkPipelines(look)
  assert.equal(look.renderStyle, 'douyin')
})

test('Douyin CG head solver is a no-op at 0 and zero-flag smooth at 100', async () => {
  const data = await readEpic()
  const rig = await loadHead(data)
  await rig.enableCreator()

  const neutral = faceSettings('neutral')
  const smileExpr = expressionPresets.smile.values
  const off = rig.apply({positions: data.anchor}, {...neutral, douyinCG: 0, expression: smileExpr}).head.anchor
  const base = rig.apply({positions: data.anchor}, {...neutral, expression: smileExpr}).head.anchor
  assert.deepEqual(off, base)

  const on = rig.apply({positions: data.anchor}, {...neutral, douyinCG: 100, expression: smileExpr}).head.anchor
  let maxDiff = 0
  for (let i = 0; i < on.length; i++) {
    assert.ok(Number.isFinite(on[i]))
    maxDiff = Math.max(maxDiff, Math.abs(on[i] - off[i]))
  }
  assert.ok(maxDiff > 0.0005, 'expected active crease smoothing displacement during smile')

  const res = sweep(data.triangles, h => rig.apply({positions: data.anchor}, h).head.anchor, neutral, {...neutral, douyinCG: 100})
  assert.equal(res.flags.length, 0)

  const raw = new Float32Array(rig.rawControls.length)
  const dimp = rig.rawControls.indexOf('mouthDimpleL')
  raw[dimp] = 0.8
  assert.equal(filterDouyinExpression({raw: rig.rawControls}, raw, 0)[dimp], raw[dimp])
  assert.ok(filterDouyinExpression({raw: rig.rawControls}, raw, 100)[dimp] < 0.1)
})
