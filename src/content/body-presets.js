// Shared by the launcher, body solver and character library. A fitted card
// can reuse a solver input while carrying its own editable contour settings.
import {animeFit} from './anime.js'
import petiteRaw from '../survey/petite.raw.json' with {type:'json'}

export const petite={
  id:'asian',name:'Petite',fit:'petite',recommendedFill:'realistic',outfit:['sandShorts','sandTop'],
  sourceRaw:petiteRaw,whiteness:.70,skinBodyDefinition:10,
  detail:{
    length:-57,abdomen:-22,
    survey:{
      neckLift:.6,shoulderLevel:3,throatTop:.6,throatBase:6.6,neckChest:10.2,collarChest:9.4,
      napeTop:-2.6,napeMid:10.3,napeBase:10.2,neckBack:6.1,napeSlope:12.5,trapezius:11.6,shoulderBlade:3.4
    }
  }
}

const anime={
  ...petite,id:'anime',base:petite.id,name:'Anime',thumb:'./thumbs/bodies/anime.webp',
  recommendedFill:'anime',face:'anime',drawingFit:true,
  detail:{
    ...petite.detail,survey:{...petite.detail.survey,...animeFit.survey},
    proportions:animeFit.proportions,localContours:animeFit.localContours
  },
  pose:animeFit.pose,angles:animeFit.angles,digits:animeFit.digits,
  outfit:['boots','choker','crossChain','plaidDress'],
  hair:{
    packageId:'shadow-blonde',color:'#ebd5c0',
    groom:{cut:'waves',density:16000,width:62,frizz:6,gloss:36,roots:41,tips:4,
      rootColor:'#211b17',rootLength:17,rootFeather:22}
  }
}

// Procedural Douyin body cards share the licensed petite bind and only carry
// bounded contour edits.  They are intentionally data-only, so they work with
// the installed Creator body and never require a private reference mesh.
const douyinDetail=(proportions,breasts,glutes,physics={firmness:48,damping:38,support:22})=>({
  proportions,proportionVersion:2,
  breasts:{left:breasts,right:{...breasts},physics},
  glutes:{left:glutes,right:{...glutes},physics:{firmness:44,damping:42,support:18}}
})
export const douyinBodyPresets=[
  {...petite,id:'douyinChunyu',base:'asian',name:'Douyin Chunyu · 164 cm',recommendedFill:'douyin',
    detail:douyinDetail({head:-2,headWidth:-1,neck:-8,shoulder:-8,waist:-9,hip:7,chest:-3,ribDepth:-3,waistDepth:-4,seatDepth:3},
      {size:55,projection:22,cleavage:78,pushUp:65,roundness:14,upper:8,lift:2,spacing:-3},{size:8,projection:4,roundness:10,lift:2,width:2},{firmness:28,damping:38,support:25})},
  {...petite,id:'douyinYujie',base:'asian',name:'Douyin Yujie · 172 cm',recommendedFill:'douyin',
    detail:douyinDetail({head:-1,neck:-5,shoulder:-4,waist:-13,hip:16,chest:4,ribDepth:1,waistDepth:-6,seatDepth:7},
      {size:28,projection:14,cleavage:45,pushUp:50,roundness:24,upper:12,lower:8,lift:1,spacing:-2},{size:16,projection:8,roundness:22,lift:3,width:5,upper:8,lower:7},{firmness:36,damping:40,support:24})},
  {...petite,id:'douyinHourglassS',base:'asian',name:'Douyin Hourglass S · 170 cm',recommendedFill:'douyin',
    detail:douyinDetail({head:-3,neck:-10,shoulder:-3,waist:-8,hip:5,chest:-2,pelvisY:15,kneeY:20,arm:4,thigh:-4,calf:-5},
      {size:46,projection:20,cleavage:72,pushUp:78,roundness:10,upper:4,lift:3,spacing:-2},{size:5,projection:3,roundness:8,lift:3,width:1},{firmness:32,damping:40,support:26})},
  {...petite,id:'douyinSweetPetite',base:'asian',name:'Douyin Sweet Petite · 163 cm',recommendedFill:'douyin',
    detail:douyinDetail({head:3,headWidth:2,neck:-12,shoulder:-12,waist:-8,hip:12,chest:-1,thigh:5,calf:2},
      {size:16,projection:8,cleavage:25,pushUp:35,roundness:18,upper:10,lift:4,spacing:-4},{size:11,projection:5,roundness:15,lift:3,width:3,transition:3},{firmness:42,damping:42,support:20})},
  {...petite,id:'douyinGolden169',base:'asian',name:'Douyin Golden 169 · 169 cm',recommendedFill:'douyin',
    detail:douyinDetail({head:-2,headWidth:-2,neck:-7,shoulder:-6,waist:-11,hip:10,chest:-2,ribDepth:-6,waistDepth:-7,seatDepth:8,seatZ:4},
      {size:58,projection:24,cleavage:82,pushUp:74,roundness:20,upper:14,lower:5,lift:2,spacing:-3},{size:12,projection:7,roundness:19,lift:2,width:4,upper:9},{firmness:24,damping:36,support:27})}
]

export const builtInBodies=[petite,anime,...douyinBodyPresets]
