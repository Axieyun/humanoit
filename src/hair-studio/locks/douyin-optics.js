// Chiang 2016 pale-hair multi-scattering compensation and calibrated Douyin
// influencer hair dye palettes for Hair Studio lock optics.

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const finite=(v,fallback)=>Number.isFinite(v)?v:fallback
const smoothstep=(edge0,edge1,x)=>{
  const t=clamp((x-edge0)/(edge1-edge0),0,1)
  return t*t*(3-2*t)
}
const srgbChannelToLinear=c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)

export function hexToLinearRgb(hex){
  if(typeof hex!=='string')throw new TypeError('Expected #rrggbb hex color string')
  const m=/^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if(!m)throw new RangeError('Invalid hex hair color: '+hex)
  const n=parseInt(m[1],16)
  return [
    srgbChannelToLinear(((n>>16)&255)/255),
    srgbChannelToLinear(((n>>8)&255)/255),
    srgbChannelToLinear((n&255)/255)
  ]
}

function resolveRgb(input,fallback){
  if(typeof input==='string')return hexToLinearRgb(input)
  if(input&&typeof input.length==='number'&&input.length>=3){
    return [
      Math.max(0,finite(Number(input[0]),fallback[0])),
      Math.max(0,finite(Number(input[1]),fallback[1])),
      Math.max(0,finite(Number(input[2]),fallback[2]))
    ]
  }
  return fallback.slice()
}

export const DOUYIN_HAIR_PALETTES=Object.freeze({
  roseChampagne:Object.freeze({
    id:'roseChampagne',
    label:'白金玫瑰香槟',
    baseHex:'#dfc3c7',
    rootHex:'#9d7d84',
    tipHex:'#f1dde0',
    pale:1.0,
    sheenBoost:1.18,
    scatterTint:'#f6d8dd'
  }),
  silverMoon:Object.freeze({
    id:'silverMoon',
    label:'月光银',
    baseHex:'#d9dfe8',
    rootHex:'#7d8494',
    tipHex:'#eef2f8',
    pale:1.0,
    sheenBoost:1.24,
    scatterTint:'#e8eef8'
  }),
  milkTeaBlonde:Object.freeze({
    id:'milkTeaBlonde',
    label:'奶茶金',
    baseHex:'#c6a58f',
    rootHex:'#7c6252',
    tipHex:'#dec4b0',
    pale:0.82,
    sheenBoost:1.14,
    scatterTint:'#e5cab5'
  }),
  coolBrown:Object.freeze({
    id:'coolBrown',
    label:'冷茶棕',
    baseHex:'#4a3437',
    rootHex:'#2c1e21',
    tipHex:'#694d50',
    pale:0.08,
    sheenBoost:1.04,
    scatterTint:'#7a595c'
  }),
  softBlack:Object.freeze({
    id:'softBlack',
    label:'柔雾黑',
    baseHex:'#211c25',
    rootHex:'#141118',
    tipHex:'#352e3b',
    pale:0.02,
    sheenBoost:1.0,
    scatterTint:'#3b3342'
  }),
  mistLavender:Object.freeze({
    id:'mistLavender',
    label:'雾紫丁香',
    baseHex:'#b9a8cc',
    rootHex:'#6e5e82',
    tipHex:'#d9cceb',
    pale:0.86,
    sheenBoost:1.16,
    scatterTint:'#dfd2f2'
  }),
  cherryWine:Object.freeze({
    id:'cherryWine',
    label:'车厘子酒红',
    baseHex:'#6b2333',
    rootHex:'#3a121c',
    tipHex:'#94354a',
    pale:0.14,
    sheenBoost:1.1,
    scatterTint:'#b04058'
  }),
  ashLinen:Object.freeze({
    id:'ashLinen',
    label:'亚麻青灰',
    baseHex:'#a9a292',
    rootHex:'#645f53',
    tipHex:'#cbc4b4',
    pale:0.72,
    sheenBoost:1.12,
    scatterTint:'#d6cfc0'
  })
})

export const chiangMultiScatterGLSL=
`float occ = clamp(1.0 - visibility, 0.0, 1.0);
vec3 multiTint = pow(max(dye, vec3(0.01)), vec3(0.72));
vec3 bounce = color * multiTint * ((0.065 + 0.18 * occ) + pale * (0.14 * occ + 0.11 * occ * occ))
            * (0.68 + 0.32 * cosL);`

// Matches both the original single-line bounce in locks/optics.js and the
// unclamped Chiang variant so patching is safe and idempotent.
const LEGACY_BOUNCE_RE=/([ \t]*)vec3\s+bounce\s*=\s*color\s*\*\s*sqrt\(\s*dye\s*\)\s*\*\s*\(\s*0?\.065\s*\+\s*0?\.18\s*\*\s*\(\s*1\.?0?\s*-\s*visibility\s*\)\s*\)\s*\*\s*\(\s*0?\.68\s*\+\s*0?\.32\s*\*\s*cosL\s*\)\s*;/
const CHIANG_VARIANT_RE=/([ \t]*)float\s+occ\s*=\s*(?:1\.?0?\s*-\s*visibility|clamp\(\s*1\.?0?\s*-\s*visibility\s*,\s*0\.?0?\s*,\s*1\.?0?\s*\))\s*;\s*\r?\n[ \t]*vec3\s+multiTint\s*=\s*pow\(\s*max\(\s*dye\s*,\s*vec3\(\s*0?\.01\s*\)\s*\)\s*,\s*vec3\(\s*0?\.72\s*\)\s*\)\s*;\s*\r?\n[ \t]*vec3\s+bounce\s*=\s*color\s*\*\s*multiTint\s*\*\s*\(\s*\(\s*0?\.065\s*\+\s*0?\.18\s*\*\s*occ\s*\)\s*\+\s*pale\s*\*\s*\(\s*0?\.14\s*\*\s*occ\s*\+\s*0?\.11\s*\*\s*occ\s*\*\s*occ\s*\)\s*\)\s*(?:\r?\n[ \t]*)?\*\s*\(\s*0?\.68\s*\+\s*0?\.32\s*\*\s*cosL\s*\)\s*;/

const indentBlock=(block,indent)=>block.split('\n').map(line=>indent+line).join('\n')

export function patchHairOpticsGLSL(source){
  if(typeof source!=='string')throw new TypeError('Expected GLSL source string')
  if(source.includes(chiangMultiScatterGLSL))return source
  if(LEGACY_BOUNCE_RE.test(source)){
    return source.replace(LEGACY_BOUNCE_RE,(_,indent)=>indentBlock(chiangMultiScatterGLSL,indent))
  }
  if(CHIANG_VARIANT_RE.test(source)){
    return source.replace(CHIANG_VARIANT_RE,(_,indent)=>indentBlock(chiangMultiScatterGLSL,indent))
  }
  throw new Error('Chiang multi-scatter bounce anchor not found in hairGLSL')
}

export function evalChiangBounceCPU(dyeRgb,lightColorRgb=[1,1,1],visibility=1,cosL=1,pale){
  const dye=resolveRgb(dyeRgb,[0,0,0])
  const light=resolveRgb(lightColorRgb,[1,1,1])
  const vis=clamp(finite(Number(visibility),1),0,1)
  const cL=clamp(finite(Number(cosL),1),0,1)
  const occ=clamp(1-vis,0,1)
  const luma=0.2126*dye[0]+0.7152*dye[1]+0.0722*dye[2]
  const p=pale===undefined
    ? smoothstep(0.02,0.55,luma)
    : clamp(finite(Number(pale),0),0,1)
  const gain=((0.065+0.18*occ)+p*(0.14*occ+0.11*occ*occ))*(0.68+0.32*cL)
  return [
    dye[0]*light[0]*Math.pow(Math.max(dye[0],0.01),0.72)*gain,
    dye[1]*light[1]*Math.pow(Math.max(dye[1],0.01),0.72)*gain,
    dye[2]*light[2]*Math.pow(Math.max(dye[2],0.01),0.72)*gain
  ]
}
