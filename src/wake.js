import {createDetector} from './detector.js'

export function sleepClock(expire){
  let timer
  const pause=()=>clearTimeout(timer)
  const arm=()=>{pause();timer=setTimeout(expire,15000)}
  return {pause,arm}
}

export async function openWake(signal,onWake,onError){
  const ctx=new AudioContext({sampleRate:16000})
  let stream,node,model,running=false,disposed=false
  function close(){
    disposed=true
    stream?.getTracks().forEach(t=>t.stop())
    node?.disconnect()
    if(ctx.state!=='closed')ctx.close().catch(()=>{})
    if(!running&&model){model.release();model=null}
  }
  signal.addEventListener('abort',close,{once:true})
  try{
    await ctx.resume()
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
    if(disposed)return close()
    await ctx.audioWorklet.addModule('/wake-input.js')
    const ort=await import('/wake/ort.wasm.min.mjs')
    ort.env.wasm.wasmPaths=location.origin+'/wake/'
    model=await createDetector(ort,n=>'/wake/'+n+'.onnx')
    if(disposed)return close()
    node=new AudioWorkletNode(ctx,'wake-input')
    ctx.createMediaStreamSource(stream).connect(node)
    node.connect(ctx.destination)
    let enabled=false,epoch=0
    node.port.onmessage=async({data})=>{
      if(disposed||!enabled||running)return
      running=true
      const token=epoch
      try{
        const score=await model.score(data)
        if(token===epoch&&enabled&&!disposed&&score>=0.5)onWake()
      }catch{if(!disposed)onError()}
      finally{
        running=false
        if(disposed)close()
        else if(token!==epoch)model.reset()
      }
    }
    const enable=active=>{
      enabled=active
      epoch++
      if(!running)model.reset()
    }
    enable.stream=stream
    return enable
  }catch(e){close();if(!signal.aborted)throw e}
}
