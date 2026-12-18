import {createDetector} from './src/detector.js'
import fs from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
const detector=await createDetector(ort,n=>fs.readFileSync('.runtime/wake/'+n+'.onnx'))
const wav=fs.readFileSync('.runtime/wake/test.wav')
const clip=new Int16Array(wav.buffer,wav.byteOffset+wav.indexOf('data')+8)
const input=new Int16Array(1280*75)
input.set(clip,32000)
let highest=0
for(let i=0;i<input.length;i+=1280){
 const score=await detector.score(input.subarray(i,i+1280))
 if(i<32000&&score>=0.5)throw Error('Silence triggered')
 highest=Math.max(score,highest)
}
console.log('Peak',highest)
await detector.release()
if(highest<0.5)throw Error('Wake missed')
