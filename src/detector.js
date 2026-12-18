export async function createDetector(ort,load){
  ort.env.wasm.numThreads=1
  const sessions=[]
  const pcm=new Float32Array(1760), mel=new Float32Array(76*32), history=new Float32Array(16*96)
  let count=0
  function reset(){pcm.fill(0);mel.fill(1);history.fill(0);count=0}
  const release=()=>Promise.all(sessions.map(s=>s.release()))
  try{
    for(const name of ['melspectrogram','embedding_model','hey_jarvis_v0.1']){
      sessions.push(await ort.InferenceSession.create(load(name),{executionProviders:['wasm']}))
    }
  }catch(e){await release();throw e}
  async function run(i,data,dims){
    const m=sessions[i]
    return (await m.run({[m.inputNames[0]]:new ort.Tensor('float32',data,dims)}))[m.outputNames[0]].data
  }
  reset()
  async function score(frame){
    // 80 ms at 16 kHz, retaining 30 ms of context for the mel transform.
    pcm.copyWithin(0,1280)
    pcm.set(frame,480)
    const features=await run(0,pcm,[1,1760])
    mel.copyWithin(0,256)
    mel.set(features.slice(-256).map(v=>v/10+2),68*32)
    history.copyWithin(0,96)
    history.set(await run(1,mel,[1,76,32,1]),15*96)
    if(++count<16)return 0
    return (await run(2,history,[1,16,96]))[0]
  }
  return {score,reset,release}
}
