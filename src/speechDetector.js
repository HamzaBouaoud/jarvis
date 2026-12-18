 // Silero VAD v5.1.2 (see silero-LICENSE.txt). Share the model, never the voice state.
let loading
async function load(){
  const ort=await import('/wake/ort.wasm.min.mjs')
  ort.env.wasm.numThreads=1
  ort.env.wasm.wasmPaths=location.origin+'/wake/'
  const bytes=(await import('./silero.onnx')).default
  const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
  return {session,Tensor:ort.Tensor}
}

export async function speechDetector(){
  const {session,Tensor}=await (loading??=load().catch(error=>{loading=null;throw error}))
  const sr=new Tensor('int64',BigInt64Array.of(16000n),[])
  let state=new Tensor('float32',new Float32Array(256),[2,1,128])
  // Each 32 ms window needs the previous 64 samples as context.
  const input=new Float32Array(576)
  let offset=64, consecutive=0
  return async frame=>{
    let speech=false
    for(const sample of frame){
      input[offset++]=sample/32768
      if(offset<576)continue
      const result=await session.run({input:new Tensor('float32',input,[1,576]),state,sr})
      state=result.stateN
      input.copyWithin(0,512)
      offset=64
      consecutive=result.output.data[0]>=.55?consecutive+1:0
      if(consecutive>=4)speech=true
    }
    return speech
  }
}

