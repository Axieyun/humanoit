import {dictCore} from './dict-core.js'
import {dictBeauty} from './dict-beauty.js'
import {dictWardrobeHair} from './dict-wardrobe-hair.js'

export const SUPPORTED_LOCALES=Object.freeze(['zh-CN','en'])
export const STORAGE_KEY='humanoit.locale'

const OVERRIDES={
  'Dynamics':'物理动态',
  'Spine':'脊柱',
  'Anime fit':'二次元体型',
  'Petite fit':'纤细体型',
  'Apply Anime fit':'应用二次元体型',
  'Apply Petite fit':'应用纤细体型',
  'Drag a dot to pose. Select a bone, then drag its ring to twist. Shift-drag to edit one side.':'拖动圆点摆姿势；选中骨骼后拖动圆环旋转；按住 Shift 拖动可单侧调整。'
}
const EXACT=Object.assign(Object.create(null),dictCore,dictBeauty,dictWardrobeHair,OVERRIDES)
const LOWER=Object.create(null)
for(const [en,zh] of Object.entries(EXACT)){
  const key=en.toLowerCase()
  if(!(key in LOWER))LOWER[key]=zh
}

const HAS_CJK=/[\u4e00-\u9fff]/
const NON_TEXT=/^(?:[-+−]?[\d.,]+(?:\s*(?:%|cm|mm|m|px|deg|°|fps|Hz|kHz|MB|KB|GB|B|ms|s|x|×|D))?|#[0-9a-f]{3,8}|https?:\/\/\S+|[A-Za-z0-9._-]+@[A-Za-z0-9._-]+|(?:[A-Za-z]:)?[\\/].+|\S+\.(?:js|mjs|ts|json|css|html|png|jpg|jpeg|webp|bin|glb|gltf|obj|vrm|vmd|fbx|py|txt|zip)|[A-Za-z])$/i
const SHORTCUT_TAIL=/^(.+?)\s+(\((?:[A-Z]|F\d{1,2}|Esc|Space|Tab|Enter|Del|Backspace|(?:⌘|Ctrl|Alt|Shift|Opt)[+ -]?[A-Z0-9])\))$/

const PHRASE_PATTERNS=[
  [/^Baking (.+?) textures(?:…|\.\.\.)?$/i,(_,r)=>`正在烘焙${translateInner(r)}贴图…`],
  [/^Encoding (.+?) · (.+)$/i,(_,r,m)=>`正在编码 ${translateInner(r)} · ${translateInner(m)}`],
  [/^Loading (.+?)(?:…|\.\.\.)?$/i,(_,x)=>`正在加载${translateInner(x)}…`],
  [/^Preparing (.+?)(?:…|\.\.\.)?$/i,(_,x)=>`正在准备${translateInner(x)}…`],
  [/^Fitting (.+?)(?:…|\.\.\.)?$/i,(_,x)=>`正在贴合${translateInner(x)}…`],
  [/^Close (.+)$/,(_,x)=>`关闭 ${translateInner(x)}`],
  [/^Reset (.+)$/,(_,x)=>`重置${translateInner(x)}`],
  [/^Delete (.+)$/,(_,x)=>`删除${translateInner(x)}`],
  [/^Remove (.+)$/,(_,x)=>`移除${translateInner(x)}`],
  [/^Apply (.+)$/,(_,x)=>`应用${translateInner(x)}`],
  [/^Open (.+)$/,(_,x)=>`打开${translateInner(x)}`],
  [/^Hide (.+)$/,(_,x)=>`隐藏${translateInner(x)}`],
  [/^Show (.+)$/,(_,x)=>`显示${translateInner(x)}`],
  [/^Select (.+)$/,(_,x)=>`选择${translateInner(x)}`],
  [/^Import (.+)$/,(_,x)=>`导入${translateInner(x)}`],
  [/^Export (.+)$/,(_,x)=>`导出${translateInner(x)}`],
  [/^Save (.+)$/,(_,x)=>`保存${translateInner(x)}`],
  [/^Add (.+)$/,(_,x)=>`添加${translateInner(x)}`],
  [/^Edit (.+)$/,(_,x)=>`编辑${translateInner(x)}`],
  [/^Set up (.+)$/,(_,x)=>`配置${translateInner(x)}`],
  [/^(\d+)\s+pinned$/i,(_,n)=>`${n} 项已固定`],
  [/^Pin (.+) group$/i,(_,x)=>`固定${translateInner(x)}分组`],
  [/^Use face · (.+)$/i,(_,x)=>`使用脸型 · ${translateInner(x)}`],
  [/^Resize (.+)$/i,(_,x)=>`调整${translateInner(x)}大小`],
  [/^Decrease (.+)$/i,(_,x)=>`减小${translateInner(x)}`],
  [/^Increase (.+)$/i,(_,x)=>`增大${translateInner(x)}`],
  [/^(.+) tools$/i,(_,x)=>`${translateInner(x)}工具`],
  [/^(.+) value$/i,(_,x)=>`${translateInner(x)}数值`],
  [/^(\d+)\s*\/\s*(\d+)\s+verified$/i,(_,a,b)=>`${a}/${b} 已校验`],
  [/^(\d[\d,]*)\s+strands$/i,(_,n)=>`${n} 根发丝`],
  [/^(\d[\d,]*)\s+triangles$/i,(_,n)=>`${n} 个三角面`],
  [/^(\d[\d,]*)\s+vertices$/i,(_,n)=>`${n} 个顶点`],
  [/^(\d[\d,]*)\s+bones$/i,(_,n)=>`${n} 根骨骼`],
  [/^(\d+)\s+of\s+(\d+)$/i,(_,a,b)=>`第 ${a} / ${b}`],
]

export function normalizeLocale(value){
  if(typeof value!=='string')return null
  const v=value.trim().toLowerCase()
  if(v==='zh'||v==='zh-cn'||v==='zh-hans'||v==='zh_cn'||v.startsWith('zh-'))return 'zh-CN'
  if(v==='en'||v==='en-us'||v==='en-gb'||v.startsWith('en-'))return 'en'
  return null
}

function detectInitialLocale(){
  if(typeof globalThis!=='undefined'){
    const forced=normalizeLocale(globalThis.__HUMANOIT_LOCALE__)
    if(forced)return forced
  }
  if(typeof location!=='undefined'&&location.search){
    const q=normalizeLocale(new URLSearchParams(location.search).get('lang'))
    if(q)return q
  }
  try{
    const saved=normalizeLocale(globalThis.localStorage?.getItem(STORAGE_KEY))
    if(saved)return saved
  }catch{}
  if(typeof navigator!=='undefined'){
    const nav=normalizeLocale(navigator.language||navigator.languages?.[0])
    if(nav)return nav
  }
  return 'zh-CN'
}

let currentLocale=detectInitialLocale()
const listeners=new Set()

export function getLocale(){
  return currentLocale
}

export function isChinese(locale=currentLocale){
  return locale==='zh-CN'
}

export function onLocaleChange(fn){
  listeners.add(fn)
  return ()=>listeners.delete(fn)
}

function translateInner(core){
  if(!core||HAS_CJK.test(core)||NON_TEXT.test(core))return core
  if(EXACT[core])return EXACT[core]
  const lower=core.toLowerCase()
  if(LOWER[lower])return LOWER[lower]

  // Trailing shortcut: "Fit view (F)", "Open project (⌘O)", "Turntable (Space)"
  const sc=SHORTCUT_TAIL.exec(core)
  if(sc){
    const stem=translateInner(sc[1])
    if(stem!==sc[1])return `${stem} ${sc[2]}`
  }

  // Trailing ellipsis or colon
  if(core.endsWith('…')||core.endsWith('...')){
    const stem=core.endsWith('…')?core.slice(0,-1):core.slice(0,-3)
    const tr=translateInner(stem)
    if(tr!==stem)return tr.endsWith('…')?tr:tr+'…'
  }
  if(core.endsWith(':')&&core.length>2){
    const stem=core.slice(0,-1)
    const tr=translateInner(stem)
    if(tr!==stem)return tr.endsWith('：')?tr:tr+'：'
  }

  // Compound separators ("Petite · Fitted", "Face · Shape", "Douyin · Cross-Legged Sit")
  for(const sep of [' · ',' — ',' – ',' / ']){
    if(core.includes(sep)){
      const parts=core.split(sep)
      let changed=false
      const out=parts.map(part=>{
        const tr=translateInner(part.trim())
        if(tr!==part.trim())changed=true
        return tr
      })
      if(changed)return out.join(sep)
    }
  }

  for(const [re,fmt] of PHRASE_PATTERNS){
    const m=re.exec(core)
    if(m)return fmt(...m)
  }
  return core
}

export function t(text,locale=currentLocale){
  if(typeof text!=='string'||!text)return text
  if(locale!=='zh-CN')return text
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(text)
  if(!m||!m[2])return text
  const translated=translateInner(m[2])
  return translated===m[2]?text:m[1]+translated+m[3]
}

export function dictionaryStats(){
  return {
    total:Object.keys(EXACT).length,
    core:Object.keys(dictCore).length,
    beauty:Object.keys(dictBeauty).length,
    wardrobeHair:Object.keys(dictWardrobeHair).length
  }
}

// --- Live lossless DOM i18n engine ---
const SKIP_TAGS=new Set(['SCRIPT','STYLE','CODE','PRE','NOSCRIPT','TEMPLATE','TEXTAREA','CANVAS'])
const ATTRS=['title','placeholder','aria-label']
const origText=new WeakMap()
const lastText=new WeakMap()
const origAttrs=new WeakMap()
const lastAttrs=new WeakMap()

let activeRoot=null
let activeObserver=null
let applying=false
let origDocTitle=null
let lastDocTitle=null

function shouldSkipElement(el){
  if(!el||el.nodeType!==1)return true
  const tag=el.tagName
  if(SKIP_TAGS.has(tag))return true
  if(el.closest?.('[data-no-i18n]'))return true
  if(el.namespaceURI==='http://www.w3.org/2000/svg'&&tag!=='title')return true
  return false
}

function shouldSkipTextNode(node){
  const parent=node.parentElement
  if(!parent||shouldSkipElement(parent))return true
  if(parent.closest?.('.pg-project-tab-name'))return true
  return false
}

function syncTextNode(node){
  if(shouldSkipTextNode(node))return
  const cur=node.nodeValue
  if(cur==null||!cur.trim())return
  if(!origText.has(node)||cur!==lastText.get(node)){
    origText.set(node,cur)
  }
  const source=origText.get(node)
  const next=t(source,currentLocale)
  if(next!==cur){
    node.nodeValue=next
  }
  lastText.set(node,next)
}

function syncElementAttrs(el){
  if(shouldSkipElement(el))return
  let oMap=origAttrs.get(el)
  let lMap=lastAttrs.get(el)
  for(const attr of ATTRS){
    if(!el.hasAttribute(attr))continue
    const cur=el.getAttribute(attr)
    if(!cur||!cur.trim())continue
    if(!oMap){oMap=Object.create(null);origAttrs.set(el,oMap)}
    if(!lMap){lMap=Object.create(null);lastAttrs.set(el,lMap)}
    if(!(attr in oMap)||cur!==lMap[attr]){
      oMap[attr]=cur
    }
    const next=t(oMap[attr],currentLocale)
    if(next!==cur)el.setAttribute(attr,next)
    lMap[attr]=next
  }
}

function syncDocTitle(){
  if(typeof document==='undefined')return
  const cur=document.title
  if(origDocTitle===null||cur!==lastDocTitle){
    origDocTitle=cur
  }
  const next=t(origDocTitle,currentLocale)
  if(next!==cur)document.title=next
  lastDocTitle=next
}

function walkNode(node){
  if(!node)return
  if(node.nodeType===3){
    syncTextNode(node)
    return
  }
  if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return
  if(node.nodeType===1){
    if(shouldSkipElement(node))return
    syncElementAttrs(node)
  }
  for(let child=node.firstChild;child;child=child.nextSibling){
    walkNode(child)
  }
}

export function refreshDomI18n(root=activeRoot){
  if(!root||typeof document==='undefined')return
  applying=true
  try{
    document.documentElement.lang=currentLocale
    syncDocTitle()
    walkNode(root===document?document.body||document.documentElement:root)
  }finally{
    applying=false
  }
}

export function setLocale(next,{persist=true}={}){
  const normalized=normalizeLocale(next)
  if(!normalized)throw Error('Unsupported locale: '+next)
  const changed=normalized!==currentLocale
  currentLocale=normalized
  if(persist){
    try{globalThis.localStorage?.setItem(STORAGE_KEY,normalized)}catch{}
  }
  if(activeRoot)refreshDomI18n(activeRoot)
  if(changed){
    for(const fn of listeners){try{fn(normalized)}catch{}}
    if(typeof window!=='undefined'&&typeof CustomEvent==='function'){
      window.dispatchEvent(new CustomEvent('humanoit-locale-change',{detail:{locale:normalized}}))
    }
  }
  return currentLocale
}

export function toggleLocale(){
  return setLocale(currentLocale==='zh-CN'?'en':'zh-CN')
}

export function installDomI18n(root=typeof document!=='undefined'?document:null){
  if(!root||typeof MutationObserver==='undefined')return ()=>{}
  if(activeObserver&&activeRoot===root){
    refreshDomI18n(root)
    return ()=>uninstallDomI18n()
  }
  uninstallDomI18n()
  activeRoot=root
  refreshDomI18n(root)
  const target=root===document?document.documentElement:root
  activeObserver=new MutationObserver(mutations=>{
    if(applying)return
    applying=true
    try{
      for(const m of mutations){
        if(m.type==='characterData'){
          if(m.target.parentElement?.tagName==='TITLE')syncDocTitle()
          else syncTextNode(m.target)
        }else if(m.type==='attributes'){
          syncElementAttrs(m.target)
        }else if(m.type==='childList'){
          if(m.target.tagName==='TITLE')syncDocTitle()
          for(const added of m.addedNodes)walkNode(added)
        }
      }
    }finally{
      applying=false
    }
  })
  activeObserver.observe(target,{
    subtree:true,
    childList:true,
    characterData:true,
    attributes:true,
    attributeFilter:ATTRS
  })
  return ()=>uninstallDomI18n()
}

export function uninstallDomI18n(){
  activeObserver?.disconnect()
  activeObserver=null
  activeRoot=null
}

export function createLocaleToggleButton({buttonFactory}={}){
  const el=buttonFactory
    ?buttonFactory('',()=>toggleLocale(),'Globe','pg-app-btn pg-locale-btn')
    :Object.assign(document.createElement('button'),{type:'button',className:'pg-app-btn pg-locale-btn'})
  if(!buttonFactory)el.onclick=()=>toggleLocale()
  el.setAttribute('data-no-i18n','true')
  const label=document.createElement('span')
  label.className='pg-locale-label'
  el.append(label)
  const sync=()=>{
    const zh=isChinese()
    label.textContent=zh?'中文':'EN'
    el.title=zh?'切换为英文界面 (Switch to English)':'切换为中文界面 (Switch to 简体中文)'
    el.setAttribute('aria-label',el.title)
    el.setAttribute('aria-pressed',String(zh))
  }
  sync()
  onLocaleChange(sync)
  return el
}
