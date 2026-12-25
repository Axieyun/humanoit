// Local-only client for Tencent-Hunyuan/Hunyuan3D-2 (api_server.py).
// Strictly enforces loopback endpoints to prevent SSRF and validates GLB headers.

export const DEFAULT_HUNYUAN_ENDPOINT='http://127.0.0.1:8080'
export const MAX_GLB_BYTES=64*1024*1024

const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','[::1]'])
const GLB_MAGIC=0x46546c67 // 'glTF' little-endian
const GLB_JSON_CHUNK=0x4e4f534a // 'JSON' little-endian
const SAFE_UID=/^[\w-]{1,128}$/
const BASE64_BODY=/^[A-Za-z0-9+/]+={0,2}$/

export const DOUYIN_PROP_RECIPES=Object.freeze({
  bunnyEars:Object.freeze({
    id:'bunnyEars',
    name:'兔女郎毛绒发箍',
    targetSocket:'headwear:band',
    targetSpanM:0.22,
    pivotAnchor:'bottom',
    prompt:'plush bunny ears headband, soft velvet fabric, clean single 3D prop on white studio background, symmetrical'
  }),
  nurseCap:Object.freeze({
    id:'nurseCap',
    name:'暗黑甜心小护士帽',
    targetSocket:'headwear:band',
    targetSpanM:0.15,
    pivotAnchor:'bottom',
    prompt:'dark gothic sweet mini nurse cap headband with satin ribbon trim, crisp folded fabric, isolated 3D accessory'
  }),
  clawClip:Object.freeze({
    id:'clawClip',
    name:'珍珠/琥珀鲨鱼夹',
    targetSocket:'headwear:clawClip',
    targetSpanM:0.105,
    pivotAnchor:'front',
    prompt:'pearl and warm amber acetate hair claw clip, glossy polished resin teeth and spring hinge, isolated 3D accessory'
  }),
  sunglasses:Object.freeze({
    id:'sunglasses',
    name:'韩系猫眼墨镜',
    targetSocket:'eyewear:worn_eyes',
    targetSpanM:0.142,
    pivotAnchor:'front',
    prompt:'Korean fashion cat-eye sunglasses, glossy black acetate frame with tinted dark lenses, open temples, isolated 3D prop'
  }),
  chokerCollar:Object.freeze({
    id:'chokerCollar',
    name:'蕾丝铃铛颈圈',
    targetSocket:'choker_collar',
    targetSpanM:0.115,
    pivotAnchor:'center',
    prompt:'delicate black lace choker collar with small polished silver bell pendant at front center, isolated 3D accessory'
  }),
  angelWings:Object.freeze({
    id:'angelWings',
    name:'轻盈羽毛小恶魔/天使翼',
    targetSocket:'wings_back',
    targetSpanM:0.58,
    pivotAnchor:'front',
    prompt:'lightweight layered feathered angel and imp cosplay back wings pair, delicate sculpted plumes, symmetrical 3D prop'
  }),
  miniHandbag:Object.freeze({
    id:'miniHandbag',
    name:'法式链条腋下小包',
    targetSocket:'handbag:shoulder_strap',
    targetSpanM:0.21,
    pivotAnchor:'top',
    prompt:'French chic quilted leather underarm mini handbag with slender metallic chain shoulder strap, isolated 3D fashion prop'
  }),
  stilettoHeel:Object.freeze({
    id:'stilettoHeel',
    name:'漆皮红底细高跟鞋',
    targetSocket:'shoe:stilettoPump',
    targetSpanM:0.235,
    pivotAnchor:'heel',
    prompt:'glossy black patent leather pointed-toe stiletto high heel pump with lacquered red sole, isolated single 3D shoe'
  })
})

export function validateHunyuanEndpoint(urlString){
  if(typeof urlString!=='string'||!urlString.trim()){
    throw new Error('Hunyuan3D endpoint must be a non-empty loopback URL.')
  }
  const raw=urlString.trim()
  let parsed
  try{
    parsed=new URL(raw)
  }catch{
    throw new Error(`Invalid Hunyuan3D endpoint URL: "${raw}".`)
  }
  if(parsed.protocol!=='http:'&&parsed.protocol!=='https:'){
    throw new Error(`Hunyuan3D endpoint must use http: or https: (got "${parsed.protocol}").`)
  }
  const authorityMatch=/^https?:\/\/([^/?#]+)/i.exec(raw)
  const authority=authorityMatch?authorityMatch[1]:''
  if(parsed.username||parsed.password||authority.includes('@')){
    throw new Error('Hunyuan3D endpoint must not contain embedded credentials.')
  }
  // Enforce literal loopback hosts before URL IPv4 shorthand normalization (e.g. 127.1).
  const isLiteralLoopback=/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(authority)
  if(!isLiteralLoopback||!LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())){
    throw new Error(`Hunyuan3D endpoint host "${parsed.hostname}" is forbidden; only loopback hosts (127.0.0.1, localhost, [::1]) are allowed.`)
  }
  if(parsed.search||parsed.hash||(parsed.pathname&&parsed.pathname!=='/')){
    throw new Error('Hunyuan3D endpoint must be a bare loopback origin without path, query, or fragment.')
  }
  return parsed.origin
}

function resolveEndpoint(endpoint){
  if(endpoint!==undefined&&endpoint!==null)return validateHunyuanEndpoint(endpoint)
  const envUrl=process.env.HUMANOIT_HUNYUAN3D_URL?.trim()
  return validateHunyuanEndpoint(envUrl||DEFAULT_HUNYUAN_ENDPOINT)
}

function toUint8Array(bytes){
  if(bytes instanceof Uint8Array){
    return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  }
  if(bytes instanceof ArrayBuffer){
    return new Uint8Array(bytes)
  }
  if(ArrayBuffer.isView(bytes)){
    return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  }
  throw new Error('Invalid GLB payload: expected Uint8Array, Buffer, or ArrayBuffer.')
}

export function validateGlbBytes(bytes,maxBytes=MAX_GLB_BYTES){
  if(!Number.isFinite(maxBytes)||maxBytes<12){
    throw new RangeError('maxBytes must be a finite number >= 12.')
  }
  const view=toUint8Array(bytes)
  if(view.byteLength<12){
    throw new Error(`Invalid GLB: expected at least 12 header bytes, got ${view.byteLength}.`)
  }
  if(view.byteLength>maxBytes){
    throw new Error(`Invalid GLB: size ${view.byteLength} bytes exceeds limit of ${maxBytes} bytes.`)
  }
  const dv=new DataView(view.buffer,view.byteOffset,view.byteLength)
  const magic=dv.getUint32(0,true)
  if(magic!==GLB_MAGIC){
    throw new Error(`Invalid GLB: bad magic 0x${magic.toString(16)} (expected 0x46546c67 "glTF").`)
  }
  const version=dv.getUint32(4,true)
  if(version!==2){
    throw new Error(`Invalid GLB: unsupported glTF version ${version} (expected 2).`)
  }
  const declaredLength=dv.getUint32(8,true)
  if(declaredLength<12||declaredLength>view.byteLength){
    throw new Error(`Invalid GLB: declared length ${declaredLength} is outside payload length ${view.byteLength}.`)
  }
  if(declaredLength>12){
    if(declaredLength<20){
      throw new Error(`Invalid GLB: declared length ${declaredLength} is too short for a JSON chunk header.`)
    }
    const chunkLength=dv.getUint32(12,true)
    const chunkType=dv.getUint32(16,true)
    if(chunkType!==GLB_JSON_CHUNK){
      throw new Error(`Invalid GLB: first chunk must be JSON (got 0x${chunkType.toString(16)}).`)
    }
    if(20+chunkLength>declaredLength){
      throw new Error(`Invalid GLB: JSON chunk (${chunkLength} bytes) exceeds declared length ${declaredLength}.`)
    }
  }
  return {valid:true,magic:'glTF',version:2,declaredLength,byteLength:view.byteLength}
}

function combineSignals(signal,timeoutMs){
  const timeout=AbortSignal.timeout(timeoutMs)
  return signal?AbortSignal.any([signal,timeout]):timeout
}

function normalizeImageBase64(imageBase64){
  if(typeof imageBase64!=='string')throw new Error('imageBase64 must be a base64 string.')
  const trimmed=imageBase64.trim()
  const raw=trimmed.startsWith('data:')?trimmed.replace(/^data:image\/[a-z0-9.+-]+;base64,/i,''):trimmed
  const compact=raw.replace(/\s+/g,'')
  if(!compact||compact.length%4!==0||!BASE64_BODY.test(compact)){
    throw new Error('imageBase64 is empty or not valid base64.')
  }
  return compact
}

async function readBoundedBytes(response,maxBytes){
  const headerLen=Number(response.headers?.get?.('content-length'))
  if(Number.isFinite(headerLen)&&headerLen>maxBytes){
    await response.body?.cancel?.().catch(()=>{})
    throw new Error(`Hunyuan3D response (${headerLen} bytes) exceeds maximum allowed size (${maxBytes} bytes).`)
  }
  if(response.body&&typeof response.body[Symbol.asyncIterator]==='function'){
    const chunks=[]
    let total=0
    for await(const chunk of response.body){
      const buf=chunk instanceof Uint8Array?chunk:Buffer.from(chunk)
      total+=buf.byteLength
      if(total>maxBytes){
        await response.body.cancel?.().catch(()=>{})
        throw new Error(`Hunyuan3D response exceeds maximum allowed size (${maxBytes} bytes).`)
      }
      chunks.push(buf)
    }
    return Buffer.concat(chunks,total)
  }
  const ab=await response.arrayBuffer()
  if(ab.byteLength>maxBytes){
    throw new Error(`Hunyuan3D response (${ab.byteLength} bytes) exceeds maximum allowed size (${maxBytes} bytes).`)
  }
  return Buffer.from(ab)
}

function looksLikeJson(response,bytes){
  const contentType=response.headers?.get?.('content-type')??''
  if(/\bjson\b/i.test(contentType))return true
  for(let i=0;i<Math.min(bytes.byteLength,32);i++){
    const ch=bytes[i]
    if(ch===0x20||ch===0x09||ch===0x0a||ch===0x0d)continue
    return ch===0x7b // '{'
  }
  return false
}

function abortableDelay(ms,signal){
  if(ms<=0)return Promise.resolve()
  return new Promise((resolve,reject)=>{
    if(signal?.aborted)return reject(signal.reason??new Error('Aborted'))
    const onAbort=()=>{
      clearTimeout(timer)
      reject(signal.reason??new Error('Aborted'))
    }
    const timer=setTimeout(()=>{
      signal?.removeEventListener('abort',onAbort)
      resolve()
    },ms)
    signal?.addEventListener('abort',onAbort,{once:true})
  })
}

export async function checkHunyuanHealth(options={}){
  const startedAt=performance.now()
  const opts=options&&typeof options==='object'?options:{}
  const fetcher=opts.fetcher??globalThis.fetch
  const timeoutMs=Number.isFinite(opts.timeoutMs)&&opts.timeoutMs>0?opts.timeoutMs:3000
  let origin
  try{
    origin=resolveEndpoint(opts.endpoint)
  }catch(err){
    return {
      ok:false,
      endpoint:typeof opts.endpoint==='string'?opts.endpoint:(process.env.HUMANOIT_HUNYUAN3D_URL??DEFAULT_HUNYUAN_ENDPOINT),
      latencyMs:Math.max(0,Math.round(performance.now()-startedAt)),
      error:err instanceof Error?err.message:String(err)
    }
  }
  const signal=combineSignals(opts.signal,timeoutMs)
  const probe=async path=>{
    const res=await fetcher(`${origin}${path}`,{method:'GET',redirect:'error',signal})
    await res.body?.cancel?.().catch(()=>{})
    return res
  }
  try{
    let res=await probe('/health')
    if(!res.ok&&(res.status===404||res.status===405)){
      res=await probe('/')
    }
    const latencyMs=Math.max(0,Math.round(performance.now()-startedAt))
    if(res.ok){
      return {ok:true,endpoint:origin,latencyMs}
    }
    return {ok:false,endpoint:origin,latencyMs,error:`Hunyuan3D health check returned HTTP ${res.status}.`}
  }catch(err){
    return {
      ok:false,
      endpoint:origin,
      latencyMs:Math.max(0,Math.round(performance.now()-startedAt)),
      error:err instanceof Error?err.message:String(err)
    }
  }
}

export async function generateHunyuan3DProp({
  imageBase64,
  prompt,
  recipeId,
  texture=true,
  steps=30,
  octreeResolution=256,
  seed,
  endpoint,
  signal,
  timeoutMs=180000,
  pollIntervalMs=500,
  maxGlbBytes=MAX_GLB_BYTES,
  mode='auto',
  fetcher=globalThis.fetch
}={}){
  const startedAt=performance.now()
  const origin=resolveEndpoint(endpoint)

  let recipe=null
  if(recipeId!==undefined&&recipeId!==null&&recipeId!==''){
    if(typeof recipeId!=='string'||!Object.hasOwn(DOUYIN_PROP_RECIPES,recipeId)){
      throw new Error(`Unknown Hunyuan3D prop recipe: "${recipeId}".`)
    }
    recipe=DOUYIN_PROP_RECIPES[recipeId]
  }

  const normalizedImage=imageBase64!==undefined&&imageBase64!==null&&imageBase64!==''
    ? normalizeImageBase64(imageBase64)
    : null
  const resolvedPrompt=typeof prompt==='string'&&prompt.trim()
    ? prompt.trim()
    : (recipe?.prompt??null)

  if(!normalizedImage&&!resolvedPrompt){
    throw new Error('generateHunyuan3DProp requires imageBase64, prompt, or a valid recipeId.')
  }
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0){
    throw new RangeError('timeoutMs must be a positive finite number.')
  }

  const resolvedSteps=Math.max(1,Math.min(100,Math.round(Number.isFinite(steps)?steps:30)))
  const resolvedOctree=Math.max(64,Math.min(512,Math.round(Number.isFinite(octreeResolution)?octreeResolution:256)))
  const resolvedTexture=Boolean(texture)
  const payload={
    type:'glb',
    texture:resolvedTexture,
    num_inference_steps:resolvedSteps,
    octree_resolution:resolvedOctree
  }
  if(normalizedImage)payload.image=normalizedImage
  if(resolvedPrompt){
    payload.text=resolvedPrompt
    payload.prompt=resolvedPrompt
  }
  if(seed!==undefined&&seed!==null){
    if(!Number.isFinite(seed))throw new RangeError('seed must be a finite number.')
    payload.seed=Math.trunc(seed)
  }

  const reqSignal=combineSignals(signal,timeoutMs)
  const postJson=path=>fetcher(`${origin}${path}`,{
    method:'POST',
    redirect:'error',
    signal:reqSignal,
    headers:{'Content-Type':'application/json','Accept':'model/gltf-binary, application/octet-stream, application/json'},
    body:JSON.stringify(payload)
  })

  let res=await postJson(mode==='async'?'/send':'/generate')
  if(mode!=='async'&&(res.status===404||res.status===405)){
    await res.body?.cancel?.().catch(()=>{})
    res=await postJson('/send')
  }
  if(!res.ok){
    await res.body?.cancel?.().catch(()=>{})
    throw new Error(`Hunyuan3D generation request failed (HTTP ${res.status}).`)
  }

  const initialBytes=await readBoundedBytes(res,maxGlbBytes)
  let glbBytes=null
  let usedAsync=false
  let uid=null

  if(looksLikeJson(res,initialBytes)){
    let parsed
    try{
      parsed=JSON.parse(initialBytes.toString('utf8'))
    }catch{
      throw new Error('Hunyuan3D returned malformed JSON instead of a GLB payload.')
    }
    if(parsed&&typeof parsed.uid==='string'&&SAFE_UID.test(parsed.uid)){
      usedAsync=true
      uid=parsed.uid
    }else if(parsed&&typeof (parsed.model_base64??parsed.glb_base64)==='string'){
      glbBytes=Buffer.from(parsed.model_base64??parsed.glb_base64,'base64')
    }else{
      throw new Error('Hunyuan3D returned JSON without a valid task uid or GLB payload.')
    }
  }else{
    glbBytes=initialBytes
  }

  if(usedAsync){
    const safePollMs=Number.isFinite(pollIntervalMs)&&pollIntervalMs>=0?pollIntervalMs:500
    while(!glbBytes){
      reqSignal.throwIfAborted()
      const statusRes=await fetcher(`${origin}/status/${encodeURIComponent(uid)}`,{
        method:'GET',
        redirect:'error',
        signal:reqSignal,
        headers:{'Accept':'model/gltf-binary, application/octet-stream, application/json'}
      })
      if(!statusRes.ok){
        await statusRes.body?.cancel?.().catch(()=>{})
        throw new Error(`Hunyuan3D status poll failed for uid "${uid}" (HTTP ${statusRes.status}).`)
      }
      const pollBytes=await readBoundedBytes(statusRes,maxGlbBytes)
      if(!looksLikeJson(statusRes,pollBytes)){
        glbBytes=pollBytes
        break
      }
      let state
      try{
        state=JSON.parse(pollBytes.toString('utf8'))
      }catch{
        throw new Error(`Hunyuan3D status endpoint returned malformed JSON for uid "${uid}".`)
      }
      const status=typeof state?.status==='string'?state.status.toLowerCase():''
      if(status==='completed'||status==='done'||status==='success'){
        const b64=state.model_base64??state.glb_base64
        if(typeof b64==='string'&&b64.length>0){
          glbBytes=Buffer.from(b64,'base64')
          break
        }
        throw new Error(`Hunyuan3D task "${uid}" completed without GLB data.`)
      }
      if(status==='failed'||status==='error'||status==='cancelled'||status==='canceled'){
        throw new Error(`Hunyuan3D task "${uid}" ${status}.`)
      }
      await abortableDelay(safePollMs,reqSignal)
    }
  }

  const header=validateGlbBytes(glbBytes,maxGlbBytes)
  const finalBytes=new Uint8Array(glbBytes.buffer,glbBytes.byteOffset,glbBytes.byteLength)

  return {
    bytes:finalBytes,
    byteLength:finalBytes.byteLength,
    format:'glb',
    recipe,
    metadata:{
      endpoint:origin,
      mode:usedAsync?'async':'sync',
      uid,
      recipeId:recipe?.id??null,
      targetSocket:recipe?.targetSocket??null,
      targetSpanM:recipe?.targetSpanM??null,
      recipe:recipe?{
        id:recipe.id,name:recipe.name,targetSocket:recipe.targetSocket,
        targetSpanM:recipe.targetSpanM,pivotAnchor:recipe.pivotAnchor
      }:null,
      texture:resolvedTexture,
      steps:resolvedSteps,
      octreeResolution:resolvedOctree,
      ...(payload.seed!==undefined?{seed:payload.seed}:{}),
      glbVersion:header.version,
      declaredLength:header.declaredLength,
      elapsedMs:Math.max(0,Math.round(performance.now()-startedAt))
    }
  }
}

// Companion middleware for the optional local Hunyuan3D-2 prop generator.
// The route accepts only the already validated wizard JSON envelope and
// returns an in-memory GLB.  It never writes generated meshes to the project or
// forwards a request beyond the loopback endpoint validated above.
export function hunyuan3dMiddleware({fetcher=globalThis.fetch}={}){
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    const fail=(status,message)=>{
      res.statusCode=status
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify({error:message}))
    }
    const {host,origin}=req.headers
    if(!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)||
      !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
      origin!==(req.socket.encrypted?'https://':'http://')+host||
      req.headers['x-humanoit']!=='wizard')return fail(403,'Local editor access only.')
    if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']))
      return fail(400,'Expected a JSON Hunyuan3D prop request.')
    const abort=new AbortController()
    res.once('close',()=>{if(!res.writableEnded)abort.abort()})
    try{
      const chunks=[]
      let size=0
      for await(const chunk of req){
        size+=chunk.length
        if(size>20e6)return fail(413,'Hunyuan3D prop request is too large.')
        chunks.push(chunk)
      }
      let input
      try{input=JSON.parse(Buffer.concat(chunks))}catch{return fail(400,'Invalid Hunyuan3D prop JSON.')}
      if(!input||typeof input!=='object'||Array.isArray(input))return fail(400,'Invalid Hunyuan3D prop request.')
      const result=await generateHunyuan3DProp({...input,signal:abort.signal,fetcher})
      res.statusCode=200
      res.setHeader('Content-Type','model/gltf-binary')
      res.setHeader('Content-Length',String(result.bytes.byteLength))
      res.setHeader('X-Humanoit-Hunyuan-Meta',JSON.stringify(result.metadata))
      return res.end(Buffer.from(result.bytes))
    }catch(error){
      if(res.destroyed)return
      const message=error instanceof Error?error.message:'Hunyuan3D generation failed.'
      return fail(error?.name==='AbortError'?499:400,message.slice(0,500))
    }
  }
}

export const hunyuan3dService={
  name:'humanoit-hunyuan3d',
  configureServer(server){server.middlewares.use('/api/humanoit/wizard/hunyuan3d',hunyuan3dMiddleware())},
  configurePreviewServer(server){server.middlewares.use('/api/humanoit/wizard/hunyuan3d',hunyuan3dMiddleware())}
}
