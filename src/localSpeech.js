import {speechDetector} from './speechDetector.js'
export function micMessage(code){
  if(['not-allowed','NotAllowedError','SecurityError'].includes(code))return 'Microphone blocked. Allow microphone access in site settings and Windows privacy settings.'
  if(['NotFoundError','audio-capture'].includes(code))return 'No microphone detected. Check the default Windows input device.'
  if(code==='NotReadableError')return 'Microphone unavailable. Close other recording apps and retry.'
  return 'Microphone error: '+code
}

export class LocalSpeech {
  constructor(shared,language){this.language=language;this.shared=shared;this.controller=new AbortController()}
  abort(){
    if(this.closed)return
    this.closed=true
    this.controller.abort()
    this.node?.disconnect()
    if(!this.shared)this.stream?.getTracks().forEach(t=>t.stop())
    this.ctx?.close().catch(()=>{})
  }
  fail(error){
    if(!this.closed){this.abort();this.onerror({error})}
  }
  async start(){
    try{
      this.ctx=new AudioContext({sampleRate:16000})
      await this.ctx.resume()
      if(this.closed)return
      this.stream=this.shared||await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
      if(this.closed){if(!this.shared)this.stream.getTracks().forEach(t=>t.stop());return}
      await this.ctx.audioWorklet.addModule('/wake-input.js')
      if(this.closed)return
      const detect=await speechDetector()
      if(this.closed)return
      const node=this.node=new AudioWorkletNode(this.ctx,'wake-input')
      this.ctx.createMediaStreamSource(this.stream).connect(node)
      node.connect(this.ctx.destination)
      let frames=[],active=false,quiet=0,inFlight=false,ending=false
      const transcribe=async final=>{
        inFlight=true
        const pcm=new Blob(frames,{type:'application/octet-stream'})
        try{
          const res=await fetch('/transcribe',{method:'POST',headers:{'X-Speech-Language':this.language},body:pcm,signal:this.controller.signal})
          if(!res.ok)throw Error()
          const {text}=await res.json()
          if(this.closed||(!final&&ending))return
          if(final&&!text){this.abort();this.onend();return}
          if(text)this.onresult({results:[Object.assign([{transcript:text}],{isFinal:final})]})
          if(final)this.abort()
        }catch{if(final)this.fail('Whisper unavailable. Start JARVIS again.')}
        finally{inFlight=false}
      }
      // Keep 560 ms of pre-roll and wait for 880 ms of non-speech.
      let queue=Promise.resolve()
      node.port.onmessage=({data})=>{
        queue=queue.then(()=>processFrame(data)).catch(()=>this.fail('Speech detector unavailable'))
      }
      const processFrame=async data=>{
        if(this.closed||ending)return
        const voiced=await detect(data)
        if(this.closed)return
        frames.push(data)
        if(!active){
          if(frames.length>7)frames.shift()
          if(!voiced)return
          active=true
        }
        quiet=voiced?0:quiet+1
        if(voiced)this.onspeechstart()
        if(quiet>=11||frames.length>=350){
          ending=true
          this.onspeechend()
          transcribe(true)
        }else if(!inFlight&&quiet<4&&frames.length%12===0)transcribe(false)
      }
      this.onready()
    }catch(e){console.error(e);this.fail(e?.name||'Whisper unavailable')}
  }
}
