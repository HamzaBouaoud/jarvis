import React,{useEffect,useRef} from 'react'

// Draw the voice control locally. Pause when the page is hidden.
// Measure the existing reply in 30 ms windows without changing playback.
async function envelope(player){
  const bytes=await (await fetch(player.src)).arrayBuffer()
  const ctx=new OfflineAudioContext(1,1,16000)
  const buffer=await ctx.decodeAudioData(bytes)
  const data=buffer.getChannelData(0)
  const levels=new Float32Array(Math.ceil(data.length/480))
  for(let i=0;i<data.length;i++)levels[Math.floor(i/480)]+=data[i]*data[i]
  return levels.map(sum=>Math.min(1,Math.sqrt(sum/480)*5))
}

export function VoiceOrb({phase:mode,active,monitor,handsFree,onClick,disabled,micLevel,player}){
  const ref=useRef(null)
  useEffect(()=>{
    if(!window.requestAnimationFrame)return
    const canvas=ref.current,ctx=canvas.getContext('2d')
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame,last=-100,level=0,levels,phase=0
    const button=canvas.parentElement
    const thinking=mode==='thinking'
    const bars=button.querySelectorAll('em')
    if(player)envelope(player).then(values=>{levels=values}).catch(()=>{})
    function paint(now){
      if(!reduce||monitor||player)frame=requestAnimationFrame(paint)
      if(now-last<33)return
      last=now
      const target=player?(player.paused?0:levels?.[Math.floor(player.currentTime/.03)]??0):monitor?micLevel.current:0
      level+=(target-level)*(target>level ? .65 : .19)
      button.style.setProperty('--energy',level.toFixed(3))
      const intensity=reduce?0:level
      phase+=(thinking ? .075 : monitor||player ? .038 : .019)+intensity*.09
      const t=reduce?0:phase
      bars.forEach((bar,i)=>{bar.style.transform='scaleY('+(0.55+intensity*(1.1+.55*Math.sin(i*2+t*5)))+')'})
      ctx.setTransform(2,0,0,2,200,200)
      ctx.clearRect(-100,-100,200,200)
      const pulse=reduce ? 0 : (thinking ? .046 : .026)*Math.sin(t*1.8)
      const scale=.98+pulse+intensity*(handsFree ? .09 : .075)
      ctx.scale(scale,scale)
      ctx.globalCompositeOperation='source-over'
      const g=ctx.createRadialGradient(-20,-30,0,0,0,82)
      g.addColorStop(0,'#08668a');g.addColorStop(.55,'#092c55');g.addColorStop(.92,'#061b45');g.addColorStop(1,'#26b7fe')
      ctx.fillStyle=g
      ctx.beginPath();ctx.arc(0,0,81,0,2*Math.PI);ctx.fill()
      ctx.globalCompositeOperation='lighter'
      for(let i=0;i<54;i++){
        const k=i/53
        ctx.beginPath()
        for(let j=0;j<=144;j++){
          const a=j*Math.PI/72
          const r=80+intensity*6*Math.sin(a*7+t*4)-(.5+.5*Math.sin(3*a+t+5*k))*Math.sin(Math.PI*k)*35-13*Math.sin(k*Math.PI)*Math.cos(a*2-t+k*3)
          const x=Math.cos(a)*r,y=Math.sin(a)*r
          if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y)
        }
        ctx.closePath()
        ctx.lineWidth=.55
        ctx.strokeStyle='hsla('+((player?209:173)+55*k)+',96%,57%,.31)'
        ctx.stroke()
      }
      // Rotate a spherical particle shell. Depth controls perspective and brightness.
      const angle=t*.55,cos=Math.cos(angle),sin=Math.sin(angle)
      for(let i=0;i<320;i++){
        const y=1-2*(i+.5)/320, radius=Math.sqrt(1-y*y)
        const a=i*2.399963+angle
        const x=radius*Math.cos(a),z=radius*Math.sin(a)
        const depth=z*cos-y*sin
        const size=(69+intensity*7*Math.sin(a*3+t*4))/(1-depth*.16)
        ctx.fillStyle='rgba(141,231,255,'+(.36+.3*depth)+')'
        ctx.fillRect(x*size,(y*cos+z*sin)*size,1+depth*.6,1+depth*.6)
      }
      if(thinking){
        ctx.strokeStyle='#ffc576'
        ctx.lineWidth=2.5
        for(let i=0;i<3;i++){
          const start=t+i*Math.PI*2/3
          ctx.beginPath();ctx.arc(0,0,92,start,start+1.2);ctx.stroke()
        }
      }
      ctx.strokeStyle='#90edff99'
      ctx.lineWidth=1
      ctx.beginPath();ctx.arc(0,0,88,0,Math.PI*2)
      ctx.setLineDash([1,4]);ctx.stroke();ctx.setLineDash([])
    }
    paint(0)
    return ()=>cancelAnimationFrame(frame)
  },[mode,monitor,handsFree,player,micLevel])
  return <button className="orb" disabled={disabled} onClick={onClick} title={active?'Stop listening':player?'Interrupt and speak':'Speak to JARVIS'} aria-label={active?'Stop listening':player?'Interrupt and speak':'Speak to JARVIS'}>
    <canvas ref={ref} width="400" height="400" aria-hidden="true"/>
    <span aria-hidden="true">{[10,20,32,17,26,12].map(h=><em key={h} style={{height:h,animationDelay:-h/30+'s'}}/>)}</span>
  </button>
}

