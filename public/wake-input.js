class WakeInput extends AudioWorkletProcessor {
  constructor(){
    super()
    this.frame=new Int16Array(1280)
    this.offset=0
  }
  process(inputs){
    const channel=inputs[0]?.[0]
    if(channel)for(const value of channel){
      this.frame[this.offset++]=Math.max(-32768,Math.min(32767,value*32768))
      if(this.offset===1280){
        this.port.postMessage(this.frame)
        this.offset=0
      }
    }
    return true
  }
}
registerProcessor('wake-input',WakeInput)
