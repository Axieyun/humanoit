import {readdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {spawn} from 'node:child_process'
import {join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=join(fileURLToPath(new URL('../',import.meta.url)),'tests')
async function collect(dir){
  const result=[]
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name)
    if(entry.isDirectory())result.push(...await collect(path))
    else if(entry.isFile()&&entry.name.endsWith('.test.mjs'))result.push(path)
  }
  return result
}
let files=(await collect(root)).sort()
const epicRoot=process.env.HUMANOIT_EPIC_ROOT||join(process.env.HUMANOIT_HOME||join(homedir(),'Humanoit'),'PrivateAssets','Epic')
const optional=[['tests/body/engine.test.mjs',join(epicRoot,'Addons','body','momentum.fmr')]]
const skipped=optional.filter(([,asset])=>!existsSync(asset)).map(([file])=>file)
if(skipped.length){
  files=files.filter(file=>!skipped.includes(relative(process.cwd(),file).replaceAll('\\','/')))
  console.warn('Skipping optional tests without installed local assets: '+skipped.join(', '))
}
const run=args=>new Promise(resolve=>{
  const child=spawn(process.execPath,['--test','--test-concurrency=1',...args],{stdio:'inherit',windowsHide:true})
  child.on('exit',(code,signal)=>resolve(code??(signal?1:0)))
})
// Windows has a small command-line limit. Run deterministic batches so the
// package script discovers every test on both Windows and POSIX shells.
for(let i=0;i<files.length;i+=32){
  const code=await run([...files.slice(i,i+32),...process.argv.slice(2)])
  if(code)process.exit(code)
}
