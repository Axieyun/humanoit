import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SUPPORTED_LOCALES,
  dictionaryStats,
  getLocale,
  isChinese,
  normalizeLocale,
  onLocaleChange,
  setLocale,
  t,
  toggleLocale
} from '../../src/i18n/index.js'
import douyinPoses from '../../src/posing/douyin-poses.json' with {type:'json'}

test('merged Chinese dictionary loads cleanly with broad domain coverage',()=>{
  const stats=dictionaryStats()
  assert.ok(stats.total>=3000,`expected >=3000 merged entries, got ${stats.total}`)
  assert.ok(stats.core>=1000,`expected >=1000 core entries, got ${stats.core}`)
  assert.ok(stats.beauty>=1000,`expected >=1000 beauty entries, got ${stats.beauty}`)
  assert.ok(stats.wardrobeHair>=800,`expected >=800 wardrobe/hair entries, got ${stats.wardrobeHair}`)
  assert.deepEqual(SUPPORTED_LOCALES,['zh-CN','en'])
})

test('core tabs, top bar, viewport chrome, and Douyin features translate cleanly in zh-CN',()=>{
  const mustTranslate=[
    'Presets','Body','Face','Eyes','Hair','Hands','Feet','Style','Clothing','Pose','Dynamics','Animation',
    'Params','Sculpt','Blend','Measure','Settings','Open','Open wizard','Switch project','Humanoit Editor',
    'Full','Clay','Wireframe','Rig','Front','Full body','Persp','Realistic settings','References',
    'Douyin Youthful','Soft Porcelain','Shadow Blonde · Layered Waves',
    'Petite · Fitted','Kawaii','Sitting','Oil-shine 10D','Classic sheer 35D','Stiletto pump','Air bangs','Crown lift'
  ]
  for(const label of mustTranslate){
    const zh=t(label,'zh-CN')
    assert.notEqual(zh,label,`missing zh-CN translation for "${label}"`)
    assert.match(zh,/[\u4e00-\u9fff]/,`expected Chinese characters for "${label}", got "${zh}"`)
    assert.equal(t(label,'en'),label,`en locale must preserve "${label}" verbatim`)
  }
  for(const [id,pose] of Object.entries(douyinPoses)){
    const zh=t(pose.label,'zh-CN')
    assert.notEqual(zh,pose.label,`missing zh-CN translation for pose ${id}: "${pose.label}"`)
    assert.match(zh,/[\u4e00-\u9fff]/)
  }
})

test('preserves shortcuts, whitespace, compound middle-dot titles, and dynamic patterns',()=>{
  assert.match(t('Fit view (F)','zh-CN'),/\(F\)$/)
  assert.match(t('Fit view (F)','zh-CN'),/[\u4e00-\u9fff]/)
  assert.match(t('Turntable (Space)','zh-CN'),/\(Space\)$/)
  assert.match(t('Open project (⌘O)','zh-CN'),/\(⌘O\)$/)
  assert.equal(t('  Settings  ','zh-CN'),'  '+t('Settings','zh-CN')+'  ')
  assert.equal(t('Petite 01 · Humanoit Editor','zh-CN'),'Petite 01 · Humanoit 编辑器')
  assert.equal(t('Close Petite 01','zh-CN'),'关闭 Petite 01')
  assert.equal(t('15/15 verified','zh-CN'),'15/15 已校验')
  assert.equal(t('20,000 strands','zh-CN'),'20,000 根发丝')
  assert.match(t('Baking face textures…','zh-CN'),/^正在烘焙.+贴图…$/)
})

test('never corrupts numbers, units, hex colors, URLs, file paths, or existing Chinese',()=>{
  const passthrough=[
    '168.8 cm','624%','-12.5°','0.028','105 mm','35D','#e8cfc8','#ffffff',
    'https://humanoit.dev/editor','./thumbs/faces/douyin.webp','Runtime/epic/form-v1.bin',
    '冷白皮带点粉嫩','F','X'
  ]
  for(const raw of passthrough){
    assert.equal(t(raw,'zh-CN'),raw,`must not alter "${raw}"`)
  }
})

test('locale switching, normalization, and change notifications work cleanly',()=>{
  assert.equal(normalizeLocale('zh'),'zh-CN')
  assert.equal(normalizeLocale('zh-Hans'),'zh-CN')
  assert.equal(normalizeLocale('en-US'),'en')
  assert.equal(normalizeLocale('fr'),null)

  const seen=[]
  const off=onLocaleChange(loc=>seen.push(loc))
  try{
    setLocale('en',{persist:false})
    assert.equal(getLocale(),'en')
    assert.equal(isChinese(),false)

    toggleLocale()
    assert.equal(getLocale(),'zh-CN')
    assert.equal(isChinese(),true)

    toggleLocale()
    assert.equal(getLocale(),'en')
    assert.ok(seen.includes('zh-CN'))
    assert.ok(seen.includes('en'))
  }finally{
    off()
    setLocale('zh-CN',{persist:false})
  }
})
