import test from 'node:test'
import assert from 'node:assert/strict'
import {douyinBeautyUniforms,updateDouyinBeauty,douyinMakeupPresets,douyinBeautyGLSL} from '../../src/portrait/douyin-makeup.js'
import {resolvePipeline} from '../../src/studio/preview-pipelines.js'

test('Douyin beauty & makeup uniforms stay zero in Realistic mode and activate cleanly in Douyin CG mode',()=>{
  const u=douyinBeautyUniforms()
  const realistic=resolvePipeline({shade:'studio',renderStyle:'realistic'}).look
  assert.equal(updateDouyinBeauty(u,realistic),0)
  assert.deepEqual(u.douyinMakeupA.value.toArray(),[0,0,0,0])
  assert.deepEqual(u.douyinMakeupB.value.toArray(),[0,0,0,0])

  const douyin=resolvePipeline({shade:'studio',renderStyle:'douyin'}).look
  const strength=updateDouyinBeauty(u,douyin)
  assert.ok(strength>.8,'Douyin CG beauty strength should be active')
  const a=u.douyinMakeupA.value.toArray()
  const b=u.douyinMakeupB.value.toArray()
  assert.ok(a.every(v=>v>.5),'aegyo-sal, glitter, nose sculpt, midface blush should be active')
  assert.ok(b[0]>.7&&b[1]>.6,'crease erase and jelly lip glow should be active')
})

test('Douyin makeup presets validate cleanly through preview pipeline and expose complete GLSL hooks',()=>{
  assert.equal(douyinMakeupPresets.length,4)
  assert.ok(douyinBeautyGLSL.includes('liftDouyinAO')&&douyinBeautyGLSL.includes('applyDouyinMakeup'))
  for(const preset of douyinMakeupPresets){
    const res=resolvePipeline({shade:'studio',renderStyle:'douyin',pipelineSettings:{douyin:preset.settings}})
    assert.equal(res.id,'douyin')
    const u=douyinBeautyUniforms()
    assert.ok(updateDouyinBeauty(u,res.look)>.7)
  }
})
