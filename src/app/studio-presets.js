import {builtInBodies,douyinBodyPresets} from '../content/body-presets.js'
// Keep the saved ID stable. The launcher reads this without loading either rig.
export const names=Object.freeze(Object.fromEntries(builtInBodies.map(({id,name})=>[id,name])))
// The two original cards remain the core picker and blend donors.  Derived
// Douyin cards live in their own gallery so old projects and saved picker
// order stay byte-for-byte compatible.
const douyin=new Set(douyinBodyPresets)
export const order=Object.freeze(builtInBodies.filter(card=>!douyin.has(card)).map(({id})=>id))
export const douyinOrder=Object.freeze(builtInBodies.filter(card=>douyin.has(card)).map(({id})=>id))
export const allOrder=Object.freeze([...order,...douyinOrder])
export const bodyPreset=id=>builtInBodies.find(p=>p.id===id)
export const presetsFor=engine=>engine==='epic'?order:[]
export const allPresetsFor=engine=>engine==='epic'?allOrder:[]
// Blend sources use the base solver without post-fit contours or posing.
// Keep derived cards in the gallery and Compare, out of this donor list.
export const donorsFor=engine=>presetsFor(engine).filter(id=>!bodyPreset(id).base)
export const defaultPresetFor=engine=>presetsFor(engine)[0]
export const engines={epic:'MetaHuman',momentum:'Momentum'}
