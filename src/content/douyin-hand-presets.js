import {captureHands} from '../extremities/hand-presets.js'

// Shared slender Douyin hand proportions and sheer gloss nail base.
// Finger gesture controls stay inside src/extremities/controls.js bounds.
const baseShape={
  palmWidth:-1.2,palmDepth:-12,wristWidth:-2.5,wristDepth:-10,knuckleHeight:.8,
  thumbLength:-3,indexLength:6,middleLength:14,ringLength:14,pinkyLength:6,
  palmLength:10,fingerSpacing:.4,wristSupport:100,
  fingerPlates:100,fingerPlateEdge:7,fingerPlateTaper:26,fingerPlateGloss:24,
  fingerPlateTint:46,fingerPlateRed:232,fingerPlateGreen:188,fingerPlateBlue:210,
  fingerPlateSheer:76,fingerPlateArch:10,fingerPlateCool:28
}

function preset(id,name,labelZh,description,left,right=left){
  return {
    id,name,labelZh,description,
    identity:captureHands({
      digits:{...baseShape,left,right},
      look:{}
    })
  }
}

export const douyinHandPresets=[
  preset(
    'finger-heart','Finger Heart','比心',
    'Crossed thumb and index tip forming a classic finger heart with outer fingers tucked.',
    {
      opposition:72,palmCup:36,fingerSpread:-12,
      thumbBase:26,thumbSpread:14,thumbRoll:-28,thumbMcp:24,thumbIp:14,
      indexBase:4,indexMcp:36,indexPip:58,indexDip:14,indexSpread:6,indexRoll:-8,
      middleBase:2,middleMcp:48,middlePip:74,middleDip:48,
      ringBase:8,ringMcp:50,ringPip:76,ringDip:52,
      pinkyBase:10,pinkyMcp:48,pinkyPip:74,pinkyDip:50
    },
    {
      opposition:74,palmCup:38,fingerSpread:-10,
      thumbBase:28,thumbSpread:15,thumbRoll:-29,thumbMcp:25,thumbIp:15,
      indexBase:4,indexMcp:38,indexPip:60,indexDip:15,indexSpread:7,indexRoll:-8,
      middleBase:2,middleMcp:49,middlePip:75,middleDip:50,
      ringBase:9,ringMcp:51,ringPip:77,ringDip:53,
      pinkyBase:11,pinkyMcp:49,pinkyPip:75,pinkyDip:51
    }
  ),
  preset(
    'cheek-poke','Cheek Poke','戳脸卖萌',
    'Extended index fingertip for cute cheek-dimple framing with soft tucked fingers.',
    {
      opposition:52,palmCup:32,fingerSpread:12,
      thumbBase:18,thumbSpread:10,thumbRoll:-22,thumbMcp:28,thumbIp:24,
      indexBase:-2,indexMcp:-14,indexPip:-12,indexDip:-4,indexSpread:4,
      middleBase:2,middleMcp:44,middlePip:68,middleDip:44,
      ringBase:8,ringMcp:48,ringPip:72,ringDip:48,
      pinkyBase:10,pinkyMcp:46,pinkyPip:70,pinkyDip:46
    }
  ),
  preset(
    'peace-v','Peace V','剪刀手',
    'Crisp splayed index and middle V-sign with thumb securing curled ring and pinky.',
    {
      opposition:64,palmCup:34,fingerSpread:28,
      thumbBase:22,thumbSpread:16,thumbRoll:-26,thumbMcp:36,thumbIp:32,
      indexBase:-2,indexMcp:-14,indexPip:-14,indexDip:-4,indexSpread:12,
      middleBase:-2,middleMcp:-16,middlePip:-18,middleDip:-4,middleSpread:-10,
      ringBase:8,ringMcp:48,ringPip:74,ringDip:48,
      pinkyBase:10,pinkyMcp:50,pinkyPip:76,pinkyDip:50
    }
  ),
  preset(
    'chin-rest','Chin Rest','托腮',
    'Softly cupped open fingers cradling cheek and jawline with relaxed thumb support.',
    {
      opposition:22,palmCup:26,fingerSpread:12,
      thumbBase:10,thumbSpread:18,thumbRoll:-12,thumbMcp:8,thumbIp:6,
      indexBase:1,indexMcp:12,indexPip:18,indexDip:10,indexSpread:3,
      middleBase:2,middleMcp:14,middlePip:22,middleDip:12,
      ringBase:4,ringMcp:18,ringPip:26,ringDip:14,ringSpread:-2,
      pinkyBase:6,pinkyMcp:22,pinkyPip:28,pinkyDip:14,pinkySpread:-5
    }
  ),
  preset(
    'glasses-pinch','Glasses Pinch','捏墨镜腿',
    'Precision thumb-index pinch on sunglasses temple with outer fingers fanned softly.',
    {
      pinch:76,palmCup:14,fingerSpread:18,
      thumbRoll:-10,thumbMcp:12,thumbIp:14,
      indexMcp:12,indexPip:18,indexDip:12,
      middleMcp:-6,middlePip:12,middleDip:8,middleSpread:-4,
      ringBase:2,ringMcp:4,ringPip:18,ringDip:10,ringSpread:-6,
      pinkyBase:2,pinkyMcp:-8,pinkyPip:8,pinkyDip:6,pinkySpread:-10
    }
  ),
  preset(
    'wine-stem-hold','Wine Stem Hold','优雅持高脚杯',
    'Delicate tripod stem hold between thumb, index and middle with poised lifted pinky.',
    {
      opposition:58,palmCup:24,fingerSpread:10,
      thumbBase:14,thumbSpread:14,thumbRoll:-20,thumbMcp:16,thumbIp:18,
      indexBase:2,indexMcp:28,indexPip:46,indexDip:26,indexSpread:4,
      middleBase:2,middleMcp:30,middlePip:48,middleDip:28,
      ringBase:6,ringMcp:34,ringPip:44,ringDip:22,ringSpread:-4,
      pinkyBase:4,pinkyMcp:8,pinkyPip:14,pinkyDip:8,pinkySpread:-9
    }
  ),
  preset(
    'hair-strand-twirl','Hair Strand Twirl','撩发绕发丝',
    'Graceful curled index and middle teasing a hair strand with airy outer finger poise.',
    {
      opposition:40,palmCup:20,fingerSpread:22,
      thumbBase:12,thumbSpread:16,thumbRoll:-16,thumbMcp:14,thumbIp:10,
      indexBase:2,indexMcp:18,indexPip:42,indexDip:34,indexSpread:6,indexRoll:-6,
      middleBase:2,middleMcp:24,middlePip:36,middleDip:26,middleSpread:-6,middleRoll:5,
      ringBase:5,ringMcp:32,ringPip:40,ringDip:24,
      pinkyBase:6,pinkyMcp:22,pinkyPip:26,pinkyDip:16,pinkySpread:-8
    }
  ),
  preset(
    'phone-selfie-grip','Phone Selfie Grip','单手握手机自拍',
    'Single-hand smartphone selfie hold with bottom pinky shelf and lateral shutter thumb.',
    {
      opposition:46,palmCup:42,fingerSpread:14,
      thumbBase:16,thumbSpread:22,thumbRoll:-14,thumbMcp:12,thumbIp:16,
      indexBase:2,indexMcp:22,indexPip:38,indexDip:28,indexSpread:5,
      middleBase:3,middleMcp:32,middlePip:54,middleDip:36,
      ringBase:8,ringMcp:36,ringPip:58,ringDip:38,
      pinkyBase:12,pinkyMcp:42,pinkyPip:64,pinkyDip:42,pinkySpread:-6
    }
  )
]

const byId=new Map(douyinHandPresets.map(item=>[item.id,item]))
export function douyinHandPresetById(id){
  return byId.get(id)??null
}
