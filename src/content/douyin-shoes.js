import {readShoe,shoeParts} from '../clothing/shoe-sections.js'

// Millimetre lasts for the four most common short-video footwear silhouettes.
// They are procedural and contain no third-party meshes or textures.
const last=(heelHeight,strap=false)=>({
  sections:[[-105,34,42,0,-8],[-76,39,47,18,-8],[-28,43,54,28,-8],[24,42,58,30,-8],[74,36,54,18,-8],[105,28,40,0,-8]],
  heel:{from:-66,to:-20,bottom:-8-heelHeight,taper:strap?.48:.16},
  heelHeightMm:heelHeight,strap
})
export const douyinShoes=Object.freeze({
  stilettoPump:{id:'stilettoPump',name:'105 mm stiletto pump',height:105,sole:'red',...last(105)},
  ankleStrapStiletto:{id:'ankleStrapStiletto',name:'105 mm ankle-strap stiletto',height:105,strap:true,sole:'red',...last(105,true)},
  heeledMule:{id:'heeledMule',name:'72 mm heeled mule',height:72,openBack:true,...last(72,true)},
  maryJaneBlock:{id:'maryJaneBlock',name:'55 mm Mary Jane block heel',height:55,strap:true,...last(55,true)},
  // Keep the bow shoe on the narrow stiletto taper. The block-heel taper
  // makes an 85 mm heel read as a heavy wedge at portrait scale.
  bowMaryJane:{id:'bowMaryJane',name:'85 mm bow Mary Jane heel',height:85,...last(85),
    sections:[[-112,28,26,0,-8],[-84,31,29,0,-8],[-54,37,34,0,-8],[-20,45,38,0,-8],[18,53,38,0,-8],[58,49,34,0,-8],[96,38,26,0,-8],[126,24,20,0,-8]],
    heel:{from:-112,to:-62,bottom:-96,taper:.08},
    strap:true,instepStrap:true,bow:true,bowColor:'#f0a6bd'}
})

export function readDouyinShoe(id){
  const source=typeof id==='string'?douyinShoes[id]:id
  if(!source)throw Error('Unknown Douyin shoe preset.')
  const shoe=readShoe(source)
  shoe.id=source.id;shoe.name=source.name;shoe.heelHeightMm=source.height
  shoe.strap=source.strap===true;shoe.openBack=source.openBack===true;shoe.sole=source.sole??'black'
  if(source.bow===true){shoe.bow=true;shoe.bowColor=source.bowColor??'#e9b9c8'}
  return shoe
}

export function douyinShoeParts(id){return shoeParts(readDouyinShoe(id))}

