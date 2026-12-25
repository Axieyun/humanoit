import test from 'node:test'
import assert from 'node:assert/strict'
import {cameraGaze,dualEyeCameraGaze} from '../../src/portrait/look-at.js'

test('camera gaze follows the lens and clamps to prevent white-eye flips',()=>{
  const gaze=cameraGaze({x:0,y:1.6,z:.1},{x:.2,y:1.65,z:1})
  assert.ok(gaze.x>.1&&gaze.y>0)
  const limited=cameraGaze({x:0,y:0,z:0},{x:100,y:-100,z:1})
  assert.equal(limited.x,.78)
  assert.equal(limited.y,-.64)
  const both=dualEyeCameraGaze({x:-.03,y:1.6,z:.1},{x:.03,y:1.6,z:.1},{x:0,y:1.6,z:1})
  assert.ok(both.left.x>0&&both.right.x<0)
})
