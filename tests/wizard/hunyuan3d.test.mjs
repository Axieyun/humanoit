import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
  DEFAULT_HUNYUAN_ENDPOINT,
  DOUYIN_PROP_RECIPES,
  validateHunyuanEndpoint,
  validateGlbBytes,
  checkHunyuanHealth,
  generateHunyuan3DProp
} from '../../services/hunyuan3d.mjs'
import {fitGeneratedPropToSocket} from '../../src/wizard/hunyuan-prop-fit.js'

const EPIC_BONES=new Set([
  'head','neck_01','spine_05',
  'clavicle_l','clavicle_r',
  'lowerarm_l','lowerarm_r',
  'hand_l','hand_r',
  'foot_l','foot_r'
])

const finiteVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`)

function makeMinimalGlb(jsonObj={asset:{version:'2.0'}}){
  const rawJson=Buffer.from(JSON.stringify(jsonObj),'utf8')
  const pad=(4-(rawJson.length%4))%4
  const jsonChunk=Buffer.concat([rawJson,Buffer.alloc(pad,0x20)])
  const totalLen=12+8+jsonChunk.length
  const buf=Buffer.alloc(totalLen)
  buf.writeUInt32LE(0x46546c67,0) // 'glTF'
  buf.writeUInt32LE(2,4)          // version 2
  buf.writeUInt32LE(totalLen,8)   // total byte length
  buf.writeUInt32LE(jsonChunk.length,12)
  buf.writeUInt32LE(0x4e4f534a,16) // 'JSON'
  jsonChunk.copy(buf,20)
  return buf
}

async function withMockServer(handler,fn){
  const server=http.createServer(handler)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const {port}=server.address()
  const endpoint=`http://127.0.0.1:${port}`
  try{
    return await fn(endpoint,port)
  }finally{
    await new Promise(resolve=>server.close(resolve))
  }
}

test('validateHunyuanEndpoint allows only strict loopback origins and blocks SSRF/credentials',()=>{
  assert.equal(validateHunyuanEndpoint(DEFAULT_HUNYUAN_ENDPOINT),'http://127.0.0.1:8080')
  assert.equal(validateHunyuanEndpoint('http://127.0.0.1:8080/'),'http://127.0.0.1:8080')
  assert.equal(validateHunyuanEndpoint('http://localhost:8080'),'http://localhost:8080')
  assert.equal(validateHunyuanEndpoint('http://[::1]:8080'),'http://[::1]:8080')
  assert.equal(validateHunyuanEndpoint('https://127.0.0.1:8443'),'https://127.0.0.1:8443')

  const rejected=[
    'http://example.com',
    'https://example.com:8080',
    'http://192.168.1.5:8080',
    'http://127.0.0.2:8080',
    'http://127.1:8080',
    'http://0.0.0.0:8080',
    'http://localhost.evil.com:8080',
    'file:///etc/passwd',
    'ftp://127.0.0.1:8080',
    'http://user:pass@127.0.0.1:8080',
    'http://@127.0.0.1:8080',
    'http://127.0.0.1:8080/custom-path',
    'http://127.0.0.1:8080/?x=1',
    '',
    'not-a-url'
  ]
  for(const bad of rejected){
    assert.throws(()=>validateHunyuanEndpoint(bad),`Expected rejection for "${bad}"`)
  }
})

test('validateGlbBytes accepts valid glTF 2.0 binary and rejects corrupt/truncated/oversized payloads',()=>{
  const valid=makeMinimalGlb()
  const info=validateGlbBytes(valid)
  assert.equal(info.valid,true)
  assert.equal(info.version,2)
  assert.equal(info.declaredLength,valid.length)

  // Non-GLB payload
  assert.throws(()=>validateGlbBytes(Buffer.from('{"error":"not glb"}')),/magic/i)
  // Too short
  assert.throws(()=>validateGlbBytes(Buffer.from('glTF')),/at least 12/i)
  // Wrong version
  const badVer=Buffer.from(valid)
  badVer.writeUInt32LE(1,4)
  assert.throws(()=>validateGlbBytes(badVer),/version/i)
  // Truncated (declared length > actual length)
  const truncated=Buffer.from(valid)
  truncated.writeUInt32LE(valid.length+64,8)
  assert.throws(()=>validateGlbBytes(truncated),/declared length/i)
  // Exceeds max cap
  assert.throws(()=>validateGlbBytes(valid,16),/exceeds limit/i)
})

test('checkHunyuanHealth reports ok on live mock server, supports / fallback, and never throws on closed port',async()=>{
  await withMockServer((req,res)=>{
    if(req.url==='/health'){
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({status:'ok'}))
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    const health=await checkHunyuanHealth({endpoint,timeoutMs:2000})
    assert.equal(health.ok,true)
    assert.equal(health.endpoint,endpoint)
    assert.ok(Number.isFinite(health.latencyMs)&&health.latencyMs>=0)

    // Verify HUMANOIT_HUNYUAN3D_URL env override works and rejects remote hosts.
    const prevEnv=process.env.HUMANOIT_HUNYUAN3D_URL
    try{
      process.env.HUMANOIT_HUNYUAN3D_URL=endpoint
      const envHealth=await checkHunyuanHealth({timeoutMs:2000})
      assert.equal(envHealth.ok,true)
      assert.equal(envHealth.endpoint,endpoint)

      process.env.HUMANOIT_HUNYUAN3D_URL='http://example.com:8080'
      const badEnvHealth=await checkHunyuanHealth({timeoutMs:2000})
      assert.equal(badEnvHealth.ok,false)
      assert.match(badEnvHealth.error,/loopback/i)
    }finally{
      if(prevEnv===undefined)delete process.env.HUMANOIT_HUNYUAN3D_URL
      else process.env.HUMANOIT_HUNYUAN3D_URL=prevEnv
    }
  })

  // Fallback to GET / when /health returns 404.
  await withMockServer((req,res)=>{
    if(req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/plain'})
      return res.end('Hunyuan3D-2 API')
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    const health=await checkHunyuanHealth({endpoint,timeoutMs:2000})
    assert.equal(health.ok,true)
    assert.equal(health.endpoint,endpoint)
  })

  // Closed port must return { ok: false } without rejecting.
  const closedServer=http.createServer()
  await new Promise(resolve=>closedServer.listen(0,'127.0.0.1',resolve))
  const {port:closedPort}=closedServer.address()
  await new Promise(resolve=>closedServer.close(resolve))

  const down=await checkHunyuanHealth({endpoint:`http://127.0.0.1:${closedPort}`,timeoutMs:1500})
  assert.equal(down.ok,false)
  assert.equal(typeof down.error,'string')
  assert.ok(down.error.length>0)

  // Invalid remote endpoint must also return { ok: false } without throwing.
  const remote=await checkHunyuanHealth({endpoint:'http://example.com'})
  assert.equal(remote.ok,false)
  assert.match(remote.error,/loopback/i)
})

test('generateHunyuan3DProp supports sync /generate, async /send + /status/{uid}, and rejects corrupt GLB or redirects',async()=>{
  const validGlb=makeMinimalGlb({asset:{version:'2.0',generator:'hunyuan3d-mock'}})
  let receivedSyncBody=null
  let pollCount=0

  // 1. Synchronous POST /generate returning GLB bytes directly.
  await withMockServer(async(req,res)=>{
    if(req.method==='POST'&&req.url==='/generate'){
      const chunks=[]
      for await(const c of req)chunks.push(c)
      receivedSyncBody=JSON.parse(Buffer.concat(chunks).toString('utf8'))
      res.writeHead(200,{'Content-Type':'model/gltf-binary'})
      return res.end(validGlb)
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    const result=await generateHunyuan3DProp({
      recipeId:'bunnyEars',
      imageBase64:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      texture:true,
      steps:24,
      octreeResolution:256,
      seed:42,
      endpoint
    })
    assert.equal(result.format,'glb')
    assert.equal(result.byteLength,validGlb.length)
    assert.deepEqual(Buffer.from(result.bytes),validGlb)
    assert.equal(result.recipe.id,'bunnyEars')
    assert.equal(result.metadata.mode,'sync')
    assert.equal(result.metadata.targetSocket,'headwear:band')
    assert.equal(result.metadata.targetSpanM,0.22)
    assert.equal(receivedSyncBody.num_inference_steps,24)
    assert.equal(receivedSyncBody.octree_resolution,256)
    assert.equal(receivedSyncBody.seed,42)
    assert.equal(receivedSyncBody.image,'iVBORw0KGgoAAAANSUhEUg==')
  })

  // 2. Async flow: POST /generate returns 404 -> falls back to POST /send -> GET /status/{uid} polling.
  await withMockServer((req,res)=>{
    if(req.method==='POST'&&req.url==='/send'){
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({uid:'job_async_01'}))
    }
    if(req.method==='GET'&&req.url==='/status/job_async_01'){
      pollCount++
      res.writeHead(200,{'Content-Type':'application/json'})
      if(pollCount<2){
        return res.end(JSON.stringify({status:'processing',progress:50}))
      }
      return res.end(JSON.stringify({status:'completed',model_base64:validGlb.toString('base64')}))
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    const result=await generateHunyuan3DProp({
      recipeId:'sunglasses',
      endpoint,
      pollIntervalMs:10
    })
    assert.equal(pollCount,2)
    assert.equal(result.format,'glb')
    assert.equal(result.metadata.mode,'async')
    assert.equal(result.metadata.uid,'job_async_01')
    assert.deepEqual(Buffer.from(result.bytes),validGlb)
  })

  // 3. Async flow where POST /generate returns { uid } and GET /status/{uid} streams binary GLB directly.
  await withMockServer((req,res)=>{
    if(req.method==='POST'&&req.url==='/generate'){
      res.writeHead(200,{'Content-Type':'application/json'})
      return res.end(JSON.stringify({uid:'job_stream_02'}))
    }
    if(req.method==='GET'&&req.url==='/status/job_stream_02'){
      res.writeHead(200,{'Content-Type':'model/gltf-binary'})
      return res.end(validGlb)
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    const result=await generateHunyuan3DProp({
      prompt:'minimalist gold earring',
      endpoint,
      pollIntervalMs:5
    })
    assert.equal(result.metadata.mode,'async')
    assert.equal(result.metadata.uid,'job_stream_02')
    assert.equal(result.recipe,null)
    assert.equal(result.byteLength,validGlb.length)
  })

  // 4. Rejects corrupt non-GLB binary responses and SSRF redirect attempts.
  await withMockServer((req,res)=>{
    if(req.url==='/generate'){
      res.writeHead(200,{'Content-Type':'application/octet-stream'})
      return res.end(Buffer.from('CORRUPT_NOT_A_GLB_FILE_DATA'))
    }
    res.writeHead(404)
    res.end()
  },async endpoint=>{
    await assert.rejects(
      ()=>generateHunyuan3DProp({recipeId:'clawClip',endpoint}),
      /Invalid GLB/i
    )
  })

  await withMockServer((req,res)=>{
    res.writeHead(302,{Location:'http://example.com/evil.glb'})
    res.end()
  },async endpoint=>{
    await assert.rejects(()=>generateHunyuan3DProp({recipeId:'clawClip',endpoint}))
  })

  // 5. Rejects missing inputs and unknown recipeId.
  await assert.rejects(()=>generateHunyuan3DProp({endpoint:DEFAULT_HUNYUAN_ENDPOINT}),/requires imageBase64/i)
  await assert.rejects(()=>generateHunyuan3DProp({recipeId:'nonexistent',endpoint:DEFAULT_HUNYUAN_ENDPOINT}),/Unknown Hunyuan3D prop recipe/i)
})

test('fitGeneratedPropToSocket accurately scales, recenters, and snaps all 8 DOUYIN_PROP_RECIPES onto Epic MetaHuman bones',()=>{
  const expectedRecipes=[
    ['bunnyEars','headwear:band',0.22,'head','bottom'],
    ['nurseCap','headwear:band',0.15,'head','bottom'],
    ['clawClip','headwear:clawClip',0.105,'head','front'],
    ['sunglasses','eyewear:worn_eyes',0.142,'head','front'],
    ['chokerCollar','choker_collar',0.115,'neck_01','center'],
    ['angelWings','wings_back',0.58,'spine_05','front'],
    ['miniHandbag','handbag:shoulder_strap',0.21,'clavicle_r','top'],
    ['stilettoHeel','shoe:stilettoPump',0.235,'foot_r','heel']
  ]
  assert.deepEqual(Object.keys(DOUYIN_PROP_RECIPES),expectedRecipes.map(r=>r[0]))

  // Off-center raw AABB (maxAxisSpan = 2.0 along X).
  const rawBounds={min:[1.0,2.0,-0.5],max:[3.0,3.2,0.7]}

  for(const [id,expectedSocket,expectedSpan,expectedBone,expectedPivot] of expectedRecipes){
    const recipe=DOUYIN_PROP_RECIPES[id]
    assert.equal(recipe.targetSocket,expectedSocket)
    assert.equal(recipe.targetSpanM,expectedSpan)

    const fit=fitGeneratedPropToSocket(rawBounds,recipe.targetSocket,{targetSpanM:recipe.targetSpanM})
    assert.equal(fit.attachBone,expectedBone,`wrong attachBone for ${id}`)
    assert.equal(fit.userData.jewelryJoint,expectedBone,`jewelryJoint mismatch for ${id}`)
    assert.ok(EPIC_BONES.has(fit.attachBone),`non-Epic bone ${fit.attachBone}`)
    assert.equal(fit.pivotAnchor,expectedPivot,`wrong pivotAnchor for ${id}`)

    near(fit.scale,expectedSpan/2.0,1e-9)
    near(fit.fittedSpanM,expectedSpan,1e-9)
    assert.equal(fit.clamped,false)
    assert.ok(finiteVec(fit.localPos),`non-finite localPos on ${id}`)
    assert.ok(finiteVec(fit.localEulerDeg),`non-finite localEulerDeg on ${id}`)
    assert.ok(finiteVec(fit.pivotOffset),`non-finite pivotOffset on ${id}`)
    assert.ok(finiteVec(fit.fittedSize),`non-finite fittedSize on ${id}`)

    // Verify pivotOffset maps the chosen anchor point to [0, 0, 0] in scaled socket space.
    const center=[2.0,2.6,0.1]
    const expectedAnchor=expectedPivot==='bottom'?[center[0],2.0,center[2]]
      :expectedPivot==='top'?[center[0],3.2,center[2]]
      :expectedPivot==='front'?[center[0],center[1],0.7]
      :expectedPivot==='heel'?[center[0],3.2-0.25*1.2,-0.5+0.32*1.2]
      :center
    for(let axis=0;axis<3;axis++){
      near(expectedAnchor[axis]*fit.scale+fit.pivotOffset[axis],0,1e-9)
    }

    // Passing recipe object directly produces identical scale and attachment.
    const fromRecipeObj=fitGeneratedPropToSocket(rawBounds,recipe)
    assert.equal(fromRecipeObj.attachBone,fit.attachBone)
    near(fromRecipeObj.fittedSpanM,expectedSpan,1e-9)
  }
})

test('fitGeneratedPropToSocket covers all eyewear states, wine_glass, side mirroring, scale clamping, and invalid input rejection',()=>{
  const unitBox={min:[-0.5,-0.5,-0.5],max:[0.5,0.5,0.5]}

  assert.equal(fitGeneratedPropToSocket(unitBox,'eyewear:worn_eyes').attachBone,'head')
  assert.equal(fitGeneratedPropToSocket(unitBox,'eyewear:perched_hair').attachBone,'head')
  assert.equal(fitGeneratedPropToSocket(unitBox,'eyewear:slid_nose').attachBone,'head')
  assert.equal(fitGeneratedPropToSocket(unitBox,'eyewear:hand_pinch_l').attachBone,'hand_l')
  assert.equal(fitGeneratedPropToSocket(unitBox,'eyewear:hand_pinch_r').attachBone,'hand_r')
  assert.equal(fitGeneratedPropToSocket(unitBox,'wine_glass:stem_hold_r').attachBone,'hand_r')
  assert.equal(fitGeneratedPropToSocket(unitBox,'wine_glass:stem_hold_l').attachBone,'hand_l')
  assert.equal(fitGeneratedPropToSocket(unitBox,'shoe:stilettoPump',{side:'l'}).attachBone,'foot_l')
  assert.equal(fitGeneratedPropToSocket(unitBox,'handbag:shoulder_strap',{side:'l'}).attachBone,'clavicle_l')

  // Clamps gigantic and microscopic meshes safely to [0.01, 5.0].
  const giant=fitGeneratedPropToSocket({min:[0,0,0],max:[1000,1000,1000]},'eyewear:worn_eyes',{targetSpanM:0.142})
  assert.equal(giant.scale,0.01)
  assert.equal(giant.clamped,true)

  const tiny=fitGeneratedPropToSocket({min:[0,0,0],max:[0.001,0.001,0.001]},'wings_back',{targetSpanM:0.58})
  assert.equal(tiny.scale,5.0)
  assert.equal(tiny.clamped,true)

  // Rejects degenerate bounds, NaN bounds, and unknown sockets.
  assert.throws(()=>fitGeneratedPropToSocket({min:[0,0,0],max:[0,0,0]},'choker_collar'),RangeError)
  assert.throws(()=>fitGeneratedPropToSocket({min:[NaN,0,0],max:[1,1,1]},'choker_collar'),RangeError)
  assert.throws(()=>fitGeneratedPropToSocket(unitBox,'unknown_socket:foo'),RangeError)
  assert.throws(()=>fitGeneratedPropToSocket(unitBox,'eyewear:not_a_state'),RangeError)
})
