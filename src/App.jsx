import {contextualQuery} from './chatMemory.js'
import {VoiceOrb} from './VoiceOrb.jsx'
import {flushSync} from 'react-dom'
import {LocalSpeech,micMessage} from './localSpeech.js'
import {openWake,sleepClock} from './wake.js'
import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'

const legacyWelcome = {who:'Jarvis',text:'How can I help? Ask about campus services or check a sample ticket like 101.'}
const suggestions = ['Enrollment certificate','Ticket status','Library loans']
const idle = 'Tap to speak'

function Review({sessionId}){
  const [status,setStatus]=useState('')
  async function submit(){
    setStatus('Saving…')
    try{
      const r=await fetch('/handoff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'',sessionId})})
      const {ref}=await r.json()
      if(!ref)throw Error()
      setStatus('Sample review '+ref+' saved locally. No staff notification sent.')
    }catch{setStatus('Could not save. Please visit student services.')}
  }
  return status?<p role="status">{status}</p>:<button onClick={submit}>Request staff review · demo</button>
}

function CopyReply({text}){
  const [label,setLabel]=useState('Copy reply')
  return <button className="copy" title={label} aria-label={label} onClick={async()=>{
    try{await navigator.clipboard.writeText(text);setLabel('Copied')}catch{setLabel('Select text to copy')}
    setTimeout(()=>setLabel('Copy reply'),1800)
  }}>{label==='Copy reply'?<Icon name="copy"/>:label}</button>
}

function ReplayReply({recording,playback}){
  const player=useRef(null)
  const [failed,setFailed]=useState(false)
  async function replay(){
    try{
      setFailed(false)
      player.current.currentTime=0
      await player.current.play()
    }catch{setFailed(true)}
  }
  return <>
    <audio hidden ref={player} preload="metadata" src={recording} {...playback}/>
    <button className="replay" type="button" onClick={replay} aria-label="Replay spoken reply"><Icon name="replay"/>Replay</button>
    {failed&&<small role="status">Could not play this reply.</small>}
  </>
}

function Conversation({messages,sessionId,playback,busy}){
  const log = useRef(null)
  useEffect(()=>{ const pane=log.current.parentElement; pane.scrollTop=pane.scrollHeight },[messages])
  return <div ref={log} id="log" aria-live="polite">
    {messages.map(({who,text,qr,sources,handoff,recording},i)=>
      <article key={i} className={who.startsWith('You')?'mine':'answer'}><small>{who==='Jarvis'&&<i/>}{who}</small><div className="body-text">{text}</div>
        {recording&&<ReplayReply recording={recording} playback={playback}/>}
        {handoff&&<Review sessionId={sessionId}/>}
        {sources?.map(s=><div className="source" key={s.chunk}>{s.url?<a href={s.url} target="_blank" rel="noreferrer">EMAA Business School · {s.title}</a>:<strong>Classroom example · {s.file}</strong>} · {s.chunk}</div>)}
        {qr && sources?.length>0 && <details>
          <summary>{sources[0].url?'Scan to open the official EMAA page':'Scan sample policy'} · {sources[0].id}</summary>
          <a href={qr} download="EMAA-policy.png"><img alt="Download policy QR code" src={qr}/></a>

        </details>}
        {who==='Jarvis'&&<CopyReply text={text}/>}
      </article>)}
      {busy&&messages.at(-1)?.who.startsWith('You')&&<div className="typing">JARVIS is thinking<span>•••</span></div>}
  </div>
}

function Waveform({active,shared,level}){
  const canvas=useRef(null)
  useEffect(()=>{
    if(!active||!navigator.mediaDevices?.getUserMedia||!window.AudioContext)return
    let disposed=false,stream,frame
    const context=new AudioContext()
    function release(){
      disposed=true
      cancelAnimationFrame(frame)
      level.current=0
      if(!shared)stream?.getTracks().forEach(t=>t.stop())

      if(context.state!=='closed')context.close().catch(()=>{})
    }
    Promise.resolve(shared||navigator.mediaDevices.getUserMedia({audio:true})).then(input=>{
      stream=input
      if(disposed)return release()
      const analyser=context.createAnalyser()
      analyser.fftSize=1024
      context.createMediaStreamSource(input).connect(analyser)
      const samples=new Uint8Array(analyser.fftSize)
      const c=canvas.current.getContext('2d')
      function draw(){
        analyser.getByteTimeDomainData(samples)
        let energy=0
        for(const v of samples)energy+=((v-128)/128)**2
        level.current=Math.min(1,Math.sqrt(energy/samples.length)*8)
        c.clearRect(0,0,360,54)
        c.strokeStyle='#16a9ce'
        c.lineWidth=2
        c.beginPath()
        samples.forEach((v,i)=>c.lineTo(i*360/samples.length,27+(v-128)*0.55))
        c.stroke()
        frame=requestAnimationFrame(draw)
      }
      draw()
    }).catch(release)
    return release
  },[active,shared,level])
  return active?<canvas ref={canvas} width="360" height="54" style={{maxWidth:'100%'}} aria-label="Microphone waveform"/>:null
}

function stored(key,fallback){
  try{return JSON.parse(localStorage.getItem('jarvis.'+key))??fallback}catch{return fallback}
}

function Icon({name}){
 const paths={
  pin:'M8 3h8l-1 7 4 4v1H5v-1l4-4z M12 15v6',
  edit:'M4 16 16 4l4 4L8 20H4z M13 7l4 4',
  trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  document:'M6 3h8l4 4v14H6z M14 3v5h4M9 12h6m-6 4h4',
  ticket:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M14 6v2m0 3v2m0 3v2',
  books:'M4 4h4v16H4z M11 4v16M14 5l4-1 3 15-4 1z',
  copy:'M9 8h11v13H9z M15 5V3H4v13h2',
  arrow:'M6 18 18 6 M7 6h11v11',
  search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  summary:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M15 4v16',
  chat:'M4 4h16v13H9l-5 4z M9 10h6 M12 7v6',
  menu:'M3 5h18v14H3z M9 5v14',
  plus:'M12 5v14 M5 12h14',
  settings:'M19.8 10.3 22.3 10.4 22.3 13.6 19.8 13.7 18.8 16.3 20.4 18.2 18.2 20.4 16.3 18.8 13.7 19.8 13.6 22.3 10.4 22.3 10.3 19.8 7.7 18.8 5.8 20.4 3.6 18.2 5.2 16.3 4.2 13.7 1.7 13.6 1.7 10.4 4.2 10.3 5.2 7.7 3.6 5.8 5.8 3.6 7.7 5.2 10.3 4.2 10.4 1.7 13.6 1.7 13.7 4.2 16.3 5.2 18.2 3.6 20.4 5.8 18.8 7.7Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  close:'M6 6l12 12M18 6 6 18',
  replay:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  send:'M12 20V4m-7 7 7-7 7 7',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  wave:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4'
 }
 return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

function ResizeEdge({side,width,min,max,change}){
  const drag=useRef(null)
  const direction=side==='left'?1:-1
  function resize(delta,base=width){
    change(Math.round(Math.max(min,Math.min(max,base+direction*delta))))
  }
  return <div className={'resize-edge '+side} role="separator" tabIndex={0}
    aria-label={side==='left'?'Resize chats':'Resize summary'} aria-orientation="vertical"
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
    title="Drag to resize · Double-click to reset"
    onPointerDown={e=>{
      if(e.button!==0||!e.isPrimary)return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={x:e.clientX,width,id:e.pointerId}
    }}
    onPointerMove={e=>{
      const d=drag.current
      if(d?.id===e.pointerId)resize(e.clientX-d.x,d.width)
    }}
    onLostPointerCapture={()=>{drag.current=null}}
    onDoubleClick={()=>change(null)}
    onKeyDown={e=>{
      const step=e.shiftKey?40:10
      if(e.key==='ArrowLeft')resize(-step)
      else if(e.key==='ArrowRight')resize(step)
      else if(e.key==='Home')change(min)
      else if(e.key==='End')change(max)
      else if(e.key==='Enter')change(null)
      else return
      e.preventDefault()
    }}/>
}

function usePanelWidths(sidebar,summaryOpen){
  const [viewport,setViewport]=useState(window.innerWidth)
  const [sizes,setSizes]=useState(()=>stored('panelWidths',{}))
  useEffect(()=>{
    const update=()=>setViewport(window.innerWidth)
    window.addEventListener('resize',update)
    return ()=>window.removeEventListener('resize',update)
  },[])
  useEffect(()=>{
    try{localStorage.setItem('jarvis.panelWidths',JSON.stringify(sizes))}catch{}
  },[sizes])
  const mobile=viewport<=760
  const together=sidebar&&summaryOpen&&viewport>1020
  const budget=viewport-420
  const leftLimit=mobile?Math.floor(viewport*.9):viewport<=1020&&summaryOpen?viewport-60:budget
  const rightLimit=mobile?viewport-50:budget-60
  const left=Math.max(210,Math.min(sizes.left??298,together?budget-240:leftLimit))
  const right=Math.max(240,Math.min(sizes.right??(mobile?365:Math.round(Math.max(280,Math.min(390,viewport/4)))),together?budget-left:rightLimit))
  function panel(side,width,min,max){
    return {side,width,min,max:Math.max(min,max),change:value=>setSizes(old=>({...old,[side]:value}))}
  }
  return [panel('left',left,210,together?budget-right:leftLimit),panel('right',right,240,together?budget-left:rightLimit)]
}

function Summary({messages,busy,onClose,panel}){
  const [points,setPoints]=useState([])
  const [loading,setLoading]=useState(false)
  const [fallback,setFallback]=useState(false)
  useEffect(()=>{
    if(busy||!messages.length)return
    const controller=new AbortController()
    generate(controller)
    return ()=>controller.abort()
  },[messages,busy])
  async function generate(controller){
    const turns=messages.filter(m=>m.who==='Jarvis'||m.who.startsWith('You')).slice(-20)
    setPoints([])
    setFallback(false)
    if(!turns.length)return
    setLoading(true)
    try{
      const r=await fetch('/summary',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({turns:turns.map(m=>[m.who==='Jarvis'?'Assistant':'Student',m.text.slice(0,600)])})})
      if(!r.ok)throw Error()
      const {points}=await r.json()
      if(!points?.length)throw Error()
      setPoints(points)
    }catch{
      if(!controller.signal.aborted){
        setFallback(true)
        setPoints([...new Set(turns.filter(t=>t.who==='Jarvis').map(t=>t.text))].slice(-4))
      }
    }finally{if(!controller.signal.aborted)setLoading(false)}
  }
  return <aside className="recap" id="recap" aria-label="Chat summary" style={{width:panel.width}}>
      <ResizeEdge {...panel}/>
      <header><Icon name="summary"/><b>Summary</b><button aria-label="Close summary" onClick={onClose}>×</button></header>
      <div aria-live="polite">
        {!messages.length?<p>Start a conversation to see its summary here.</p>:busy?<p>Waiting for the reply…</p>:loading?<p>Summarizing this chat locally…</p>:<>
          <p>{fallback?'Summary unavailable. Recent replies':messages.length>20?'Based on the last 20 messages':'Based on this conversation'}</p>
          <ul>{points.map((line,i)=><li key={i}>{line}</li>)}</ul>
        </>}
      </div>
    </aside>
}

function Recents({history,setHistory,sessionId,busy,filter,openChat,reset,collapsed,setCollapsed}){
  const menu=useRef(null),dialog=useRef(null)
  const [deleting,setDeleting]=useState(false)
  const [deleteError,setDeleteError]=useState('')
  const [target,setTarget]=useState(null)
  const [action,setAction]=useState('')
  const [title,setTitle]=useState('')
  const chats=history.filter(c=>c.title.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned))
  function show(e,c){
    const trigger=e.currentTarget
    const rect=trigger.getBoundingClientRect()
    const box=menu.current
    setTarget(c)
    box.style.left=Math.max(8,rect.right-176)+'px'
    box.style.top=Math.max(8,Math.min(rect.bottom+4,window.innerHeight-154))+'px'
    box.showPopover()
    box.querySelector('button').focus()
  }
  function choose(kind){
    menu.current.hidePopover()
    if(kind==='Pin'){
      setCollapsed(old=>({...old,[target.pinned?'Recents':'Pinned']:false}))
      setHistory(old=>old.map(c=>c.id===target.id?{...c,pinned:!c.pinned}:c))
      return
    }
    setDeleteError('')
    setAction(kind)
    setTitle(target.title)
    dialog.current.showModal()
    requestAnimationFrame(()=>dialog.current.querySelector('input')?.select())
  }
  async function submit(e){
    e.preventDefault()
    if(busy||deleting)return
    if(action==='Delete'){
      setDeleting(true)
      setDeleteError('')
      try{
        const response=await fetch('/chat/'+encodeURIComponent(target.id),{
          method:'DELETE',headers:{'X-Jarvis-Action':'delete-chat'}
        })
        if(response.status!==204){
          setDeleteError(response.status===409?'Chat is busy. Try again shortly.':'Could not confirm memory deletion. Check PostgreSQL and try again.')
          return
        }
      }catch{
        setDeleteError('Could not reach JARVIS. Try again.')
        return
      }finally{setDeleting(false)}
      if(target.id===sessionId)reset()
      setHistory(old=>old.filter(c=>c.id!==target.id))
    }else if(title.trim()){
      setHistory(old=>old.map(c=>c.id===target.id?{...c,title:title.trim(),draft:false}:c))
    }else return
    dialog.current.close()
  }
  return <>
    <nav aria-label="Chats" onScroll={()=>menu.current?.hidePopover?.()}>
      {['Pinned','Recents'].map(group=>{
        const items=chats.filter(c=>Boolean(c.pinned)===(group==='Pinned'))
        if(!items.length&&group==='Pinned')return null
        return <React.Fragment key={group}>
          <h3><button aria-expanded={!collapsed[group]} onClick={()=>setCollapsed(old=>({...old,[group]:!old[group]}))}>
            {group}<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg>
          </button></h3>
          {!collapsed[group]&&<>
          {!items.length&&<p>{filter?'No matching recent chats.':history.length?'No recent chats.':'Your chats will appear here.'}</p>}
          {items.map(c=><div className={c.id===sessionId?'selected':''} key={c.id}>
        <button disabled={busy} title={c.title} onClick={()=>openChat(c)}>{c.pinned&&<Icon name="pin"/>}<span>{c.title}</span></button>
        <button className="more" disabled={busy} aria-label={'Chat options for '+c.title} onClick={e=>show(e,c)}>
          <svg width="18" height="18" fill="currentColor" aria-hidden="true">{[3,9,15].map(x=><circle key={x} cx={x} cy="9" r="1.5"/>)}</svg>
        </button>
      </div>)}
          </>}
        </React.Fragment>
      })}
    </nav>
    <div popover="auto" ref={menu} className="chat-actions">
      <button onClick={()=>choose('Rename')}><Icon name="edit"/>Rename</button>
      <button onClick={()=>choose('Pin')}><Icon name="pin"/>{target?.pinned?'Unpin':'Pin'}</button>
      <button className="danger" onClick={()=>choose('Delete')}><Icon name="trash"/>Delete</button>
    </div>
    <dialog ref={dialog} aria-label={action+' chat'} className="chat-edit" onCancel={e=>{if(deleting)e.preventDefault()}}>
      <b>{action} chat</b>
      <form onSubmit={submit}>
        {action==='Rename'?<input aria-label="Chat name" required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/>:<p>Delete “{target?.title}” and its PostgreSQL memory? This cannot be undone.</p>}
        {deleteError&&<p role="alert" className="danger">{deleteError}</p>}
        <div><button type="button" disabled={deleting} onClick={()=>dialog.current.close()}>Cancel</button>
          <button disabled={busy||deleting||(action==='Rename'&&!title.trim())} className={action==='Delete'?'danger':'save'}>{deleting?'Deleting…':action==='Rename'?'Save':action}</button>
        </div>
      </form>
    </dialog>
  </>
}

function App(){
  const [mode,setMode]=useState('Connecting…')
  const [voice,setVoice]=useState(false)
  const [messages,setMessages]=useState([])
  const [query,setQuery]=useState('')
  const [status,setStatus]=useState(idle)
  const [busy,setBusy]=useState(false)
  const [sessionId,setSession]=useState(()=>crypto.randomUUID())
  const [metrics,setMetrics]=useState({})
  const [light,setLight]=useState(()=>stored('light',false))
  const [history,setHistory]=useState(()=>stored('history',[]))
  const [sidebar,setSidebar]=useState(()=>window.innerWidth>760)
  const [summaryOpen,setSummaryOpen]=useState(false)
  const [leftPanel,rightPanel]=usePanelWidths(sidebar,summaryOpen)
  useEffect(()=>{
    function escape(e){
      if(e.key==='Escape'&&!settings.current?.open)setSummaryOpen(false)
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[])
  const [collapsed,setCollapsed]=useState(()=>stored('collapsed',{}))
  const [filter,setFilter]=useState('')
  const [warning,setWarning]=useState('')
  const [stats,setStats]=useState(()=>stored('stats',false))
  const settings=useRef(null), draft=useRef(null)
  const [language,setLanguage]=useState(()=>stored('language','en'))
  const [preferLocal,setPreferLocal]=useState(()=>stored('whisper',Boolean(window.AudioWorkletNode)))
  const offline=useRef(preferLocal)
  const recording=status==='Listening…'
  useEffect(()=>{
    if(!messages.length)return
    setHistory(old=>{
      const prior=old.find(c=>c.id===sessionId)
      const current={id:sessionId,messages,pending:pending.current,title:prior?.draft?messages[0].text:prior?.title||messages[0].text,pinned:!!prior?.pinned}
      const rest=old.filter(c=>c.id!==sessionId)
      const pinned=rest.filter(c=>c.pinned)
      return [current,...pinned,...rest.filter(c=>!c.pinned).slice(0,Math.max(0,29-pinned.length))]
    })
  },[messages,sessionId])
  useEffect(()=>{
    try{
      for(const [key,value] of Object.entries({history,light,stats,collapsed}))localStorage.setItem('jarvis.'+key,JSON.stringify(value,(key,v)=>key==='recording'?undefined:v))
      setWarning('')
    }catch{setWarning('Browser storage full or unavailable. Changes may not persist.')}
  },[history,light,stats,collapsed])
  useEffect(()=>{
    const box=draft.current
    box.style.height='auto'
    box.style.height=Math.min(160,box.scrollHeight)+'px'
    if(recording)box.scrollTop=box.scrollHeight
  },[query,recording])
  function openChat(chat){
    const id=crypto.randomUUID()
    reset(id)
    if(!chat){
      setFilter('')
      setCollapsed(old=>({...old,Recents:false}))
      setHistory(old=>{
        const titles=new Set(old.map(chat=>chat.title))
        let title='New chat'
        for(let n=2;titles.has(title);n++)title='New chat '+n
        return [{id,title,draft:true,messages:[],pending:false},...old]
      })
      if(window.innerWidth>760)setSidebar(true)
      window.requestAnimationFrame?.(()=>{document.querySelector('nav .selected')?.scrollIntoView?.({block:'nearest'});draft.current?.focus()})
    }
    if(chat){
      setSession(chat.id)
      pending.current=chat.pending
      const first=chat.messages[0]
      setMessages(first?.who===legacyWelcome.who&&first.text===legacyWelcome.text?chat.messages.slice(1):chat.messages)
    }
    if(window.innerWidth<=760)setSidebar(false)
  }
  const submitted=useRef(0)
  const pending=useRef(false), mic=useRef(null), audio=useRef(null)
  const [hands,setHands]=useState('Off')
  const wake=useRef(null),latestListen=useRef(null)
  const append=message=>setMessages(prev=>[...prev,message])

  useEffect(()=>{
    fetch('/mode').then(r=>r.text()).then(value=>{
      setMode(value)
      setVoice(value.includes('ElevenLabs configured')&&stored('voice',true))
    }).catch(()=>setMode('Server unavailable'))
  },[])

  function stop(){
    const recognition=mic.current
    mic.current=null
    recognition?.abort()
    const player=audio.current
    audio.current=null
    player?.pause()
    setStatus(idle)
  }

  function disableWake(){
    const w=wake.current
    wake.current=null
    w?.controller.abort()
    w?.clock.pause()
    clearTimeout(w?.retry)
    setHands('Off')
    if(mic.current)stop();else setStatus(idle)
  }

  function sleep(){
    const w=wake.current
    if(!w?.enable)return
    clearTimeout(w.retry)
    w.clock.pause()
    w.awake=false
    if(mic.current)stop()
    w.enable(true)
    setHands('Sleeping · say “Hey Jarvis”')
    setStatus('Listening for “Hey Jarvis”')
  }

  function resume(){
    const w=wake.current
    if(!w?.enable)return
    if(!w.awake)return sleep()
    w.clock.arm()
    clearTimeout(w.retry)
    w.retry=setTimeout(()=>{if(wake.current===w&&w.awake&&!mic.current&&audio.current?.paused!==false)latestListen.current()},300)
  }

  async function toggleWake(){
    if(wake.current)return disableWake()

    stop()
    const w={controller:new AbortController(),clock:sleepClock(sleep)}
    wake.current=w
    setHands('Starting…')
    setStatus('Starting wake word listener…')
    const fail=()=>{if(wake.current===w){disableWake();setStatus('Wake unavailable · check microphone and model files')}}
    try{
      w.enable=await openWake(w.controller.signal,()=>{
        if(wake.current!==w||w.awake)return
        w.enable(false)
        w.awake=true
        setHands('Awake · sleeps after 15 s idle')
        w.clock.arm()
        latestListen.current()
      },fail)
      if(wake.current===w)sleep()
    }catch(e){fail();if(e?.name)setStatus(micMessage(e.name))}
  }
  useEffect(()=>()=>disableWake(),[])

  function reset(id=crypto.randomUUID()){
    stop()
    sleep()
    setMetrics({})
    setSummaryOpen(false)
    setSession(id)
    pending.current=false
    setQuery('')
    setMessages([])
  }

  async function ask(text,spoken=false,stt){
    if(busy||!text.trim())return
    stop()
    const w=wake.current
    w?.enable?.(false)
    w?.clock.pause()
    clearTimeout(w?.retry)
    setBusy(true)
    setStatus('Thinking…')
    setQuery('')
    append({who:spoken?'You · microphone transcript':'You',text})
    const start=performance.now()
    submitted.current=start
    setMetrics(stt==null?{}:{STT:stt})
    try{
      const response=await fetch('/ask',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query:contextualQuery(text,messages),sessionId,pending:pending.current,speak:voice})
      })
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'Request failed')
      pending.current=Boolean(result.pending)
      const {sources,qr,reply}=result
      setMetrics(prev=>({...prev,...result.timing}))
      const recording=result.audio&&voice?'data:audio/mpeg;base64,'+result.audio:undefined
      flushSync(()=>append({who:'Jarvis',text:reply,qr,sources,handoff:result.handoff,trace:result.trace,recording}))
      setStatus(idle)
      if(result.voiceError)append({who:'Voice',text:result.voiceError})
      if(recording){
        const player=document.querySelector('#log article:last-child audio')
        try{await player.play()}
        catch{setStatus('Click Replay to hear the reply')}
      }
    }catch(error){
      append({who:'System',text:error.message})
      setStatus(idle)
    }finally{setBusy(false);if(audio.current?.paused!==false)resume()}
  }

  latestListen.current=listen
  function listen(forceLocal=false){
    if(mic.current){stop();sleep();return}
    const w=wake.current
    if(w?.enable&&!w.awake){
      w.enable(false)
      w.awake=true
      setHands('Awake · sleeps after 15 s idle')
      w.clock.arm()
    }
    stop()
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
    const local=Boolean(w?.enable?.stream)||forceLocal===true||offline.current||!Recognition
    const r=local?new LocalSpeech(w?.enable?.stream,language):new Recognition()
    r.onready=()=>{if(mic.current===r){setStatus('Listening…');w?.clock.arm()}}
    mic.current=r
    r.lang='en-US'
    r.interimResults=true
    const prefix=w?.awake?'':query.trim()
    const started=performance.now()
    r.onspeechstart=()=>{if(mic.current===r)w?.clock.arm()}
    r.onspeechend=()=>{if(mic.current===r)w?.clock.arm()}
    r.onresult=e=>{
      if(mic.current!==r)return
      const results=Array.from(e.results)
      let text=[prefix,...results.map(result=>result[0].transcript.trim())].filter(Boolean).join(' ')
      if(w?.awake)text=text.replace(/^(?:(?:hey\s+)?jarvis[,.!? ]*)+/i,'').trim()
      setQuery(text)
      if(results.some(result=>result.isFinal===false))return
      mic.current=null
      if(!text){
        setStatus(idle)
        resume()
        return
      }
      if(text.length>500){setStatus('Please shorten your message');sleep();return}
      ask(text,true,Math.round(performance.now()-started))
    }
    function finished(error){
      if(mic.current!==r)return
      mic.current=null
      if(!local&&error!=='not-allowed'&&navigator.mediaDevices?.getUserMedia&&window.AudioContext){
        offline.current=true
        setPreferLocal(true)
        try{localStorage.setItem('jarvis.whisper','true')}catch{}
        listen(true)
        return
      }
      if(error&&error!=='no-speech'){
        disableWake()
        setStatus(micMessage(error))
      }else if(w?.awake){
        w.retry=setTimeout(()=>{if(wake.current===w&&w.awake&&!mic.current)latestListen.current()},300)
      }else setStatus(idle)
    }
    r.onerror=e=>finished(e.error)
    r.onend=()=>finished()
    try{setStatus(local?'Starting offline microphone…':'Listening…');r.start()}
    catch(e){finished(e.name)}
  }

  function playbackStopped(e){
    if(audio.current!==e.currentTarget||!e.currentTarget.paused)return
    audio.current=null
    setStatus(idle)
    if(!busy)resume()
  }
  const playback={
    onPlay:e=>{
      if(audio.current!==e.currentTarget)stop()
      audio.current=e.currentTarget
      const w=wake.current
      w?.enable?.(false)
      w?.clock.pause()
      clearTimeout(w?.retry)
    },
    onPlaying:()=>{
      setStatus('Speaking · tap to interrupt')
      setMetrics(m=>({...m,TTFA:m.TTFA??Math.round(performance.now()-submitted.current)}))
    },
    onPause:playbackStopped,onEnded:playbackStopped,onError:playbackStopped
  }
  const micLevel=useRef(0)
  const speaking=status.startsWith('Speaking')
  const handsFree=hands!=='Off'
  const showVoiceStage=hands.startsWith('Awake')
  const monitor=recording
  const phase=recording?"listening":speaking?"speaking":busy?"thinking":"idle"
  const orb=<VoiceOrb phase={phase} active={recording} monitor={monitor} handsFree={handsFree} micLevel={micLevel} player={speaking?audio.current:null} disabled={busy||hands==='Starting…'} onClick={listen}/>
  const handsButton=<button type="button" className="hands" aria-label="Hands-free" title={hands==='Off'?'Start voice conversation':'Hands-free · '+hands} aria-pressed={hands!=='Off'} disabled={busy&&hands==='Off'} onClick={toggleWake}><Icon name="wave"/></button>
  return <div className={(light?'light':'dark')+(sidebar?' expanded':'')}>
    {sidebar&&<><button className="shade" aria-label="Close sidebar" onClick={()=>setSidebar(false)}/>
      <aside className="chats" style={{width:leftPanel.width}}>
        <ResizeEdge {...leftPanel}/>
        <div className="brand"><i/> JARVIS<button title="Hide sidebar" aria-label="Hide sidebar" onClick={()=>setSidebar(false)}><Icon name="menu"/></button></div>
        <div className="row"><button disabled={busy} onClick={()=>openChat()}><Icon name="plus"/>New chat</button></div>
        <div className="searchbox"><Icon name="search"/><input type="search" placeholder="Search chats" aria-label="Search chats" value={filter} onChange={e=>setFilter(e.target.value)}/></div>
        <Recents {...{history,setHistory,sessionId,busy,filter,openChat,reset,collapsed,setCollapsed}}/>
        <button onClick={()=>settings.current.showModal()}><Icon name="settings"/>Settings</button>
      </aside></>}
    {!sidebar&&<aside className="rail" aria-label="Chat shortcuts">
      <button title="Show sidebar" aria-label="Show sidebar" onClick={()=>{if(window.innerWidth<=760)setSummaryOpen(false);setSidebar(true)}}><i/></button>
      <button title="New chat" aria-label="New chat" disabled={busy} onClick={()=>{openChat();if(window.innerWidth<=760)setSummaryOpen(false)}}><Icon name="chat"/></button>
      <button title="Settings" aria-label="Settings" onClick={()=>settings.current.showModal()}><Icon name="settings"/></button>
    </aside>}
    <main data-phase={phase}>
      <section data-voice={showVoiceStage} className={messages.length===0?'empty':'thread'}>
        <div className="chat-top">
      <header>
        <b>EMAA Business School</b><span>Student services</span>
        <div className="activity">{recording?'Listening':speaking?'Speaking':busy?'Thinking':hands==='Off'?'Ready':hands.startsWith('Sleeping')?'Standby':'Active'}</div>
        {messages.length>0&&<button title={summaryOpen?"Hide summary":"Show summary"} aria-label="Toggle chat summary" className="summary-button" type="button" aria-pressed={summaryOpen} aria-expanded={summaryOpen} aria-controls="recap" onClick={()=>{
          if(!summaryOpen&&window.innerWidth<=1020)setSidebar(false)
          setSummaryOpen(!summaryOpen)
        }}><Icon name="summary"/></button>}
      </header>
        {!handsFree&&orb}
        </div>
        {messages.length===0?<div className="intro">
          <h1>{recording?'I’m listening…':hands.startsWith('Sleeping')?'Say “Hey Jarvis”':'How can I help you?'}</h1>
          <p>{recording?'Pause when you finish to send your question.':'Talk to JARVIS or type a question about EMAA.'}</p>
        </div>:
          <Conversation busy={busy} playback={playback} key={sessionId} messages={messages} sessionId={sessionId}/>}
        <div className="chat-bottom">
        {showVoiceStage&&<div className="voice-stage">{orb}</div>}
        <div className="compose">
          <form onSubmit={e=>{e.preventDefault();ask(query)}}>
            <textarea ref={draft} rows="1" maxLength={500} required value={query} readOnly={recording} onChange={e=>setQuery(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!recording)ask(query)}}}
              placeholder={recording?'Listening…':'Ask JARVIS…'} aria-label="Question"/>
            <div className="tools">{handsButton}<Waveform level={micLevel} active={monitor} shared={mic.current?.stream||wake.current?.enable?.stream}/>
              <button type="button" id="mic" title={recording?'Stop listening':speaking?'Interrupt and speak':'Start microphone'} className={recording?'live':''} disabled={busy||hands==='Starting…'} aria-label="Start or stop voice" onClick={listen}><Icon name="mic"/></button>
              <button className="send" aria-label="Send" disabled={busy||recording||!query.trim()}><Icon name="send"/></button>
            </div>
          </form>
          <div id="state" role="status">{status===idle?'':recording&&mic.current instanceof LocalSpeech?'Listening… · Whisper':status}</div>
          <div id="chips">{suggestions.map((s,i)=><button key={s} disabled={busy||recording} onClick={()=>ask(s)}><Icon name={['document','ticket','books'][i]}/>{s}<Icon name="arrow"/></button>)}</div>
          {stats&&<div className="metrics">{['STT','RAG','n8n','TTS','TTFA'].map(k=><span key={k}>{k} {metrics[k]==null?'—':metrics[k]+' ms'}</span>)}</div>}
          {warning}
        </div>
        <footer>EMAA classroom demo · Appointments, schedules and tickets are simulated.</footer>
        </div>
      </section>
    </main>
    {summaryOpen&&<Summary panel={rightPanel} key={sessionId} messages={messages} busy={busy} onClose={()=>setSummaryOpen(false)}/>}
    <dialog className="preferences" ref={settings} aria-label="Settings">
      <header><Icon name="settings"/><b>Settings</b><button aria-label="Close settings" onClick={()=>settings.current.close()}><Icon name="close"/></button></header>
      <h2>Appearance</h2>
      <label>Light mode<input type="checkbox" checked={light} onChange={e=>setLight(e.target.checked)}/></label>
      <label>Show response timings<input type="checkbox" checked={stats} onChange={e=>setStats(e.target.checked)}/></label>
      <h2>Voice</h2>
      <label>Whisper language<select value={language} disabled={busy||!!mic.current} onChange={e=>{
        setLanguage(e.target.value)
        try{localStorage.setItem('jarvis.language',JSON.stringify(e.target.value))}catch{}
      }}><option value="en">English</option><option value="auto">Auto-detect</option><option value="fr">Français</option><option value="ar">العربية</option></select></label>
      <label><span>Local Whisper <small>Large v3 Turbo</small></span><input type="checkbox" checked={preferLocal} disabled={busy||!!mic.current} onChange={e=>{
        offline.current=e.target.checked
        setPreferLocal(e.target.checked)
        try{localStorage.setItem('jarvis.whisper',JSON.stringify(e.target.checked))}catch{}
      }}/></label>
      <label>ElevenLabs spoken replies<input type="checkbox" checked={voice} disabled={busy||recording} onChange={e=>{setVoice(e.target.checked);try{localStorage.setItem('jarvis.voice',JSON.stringify(e.target.checked))}catch{}if(!e.target.checked){stop();resume()}}}/></label>
      <div className="voice-option"><span>Hands-free</span>{handsButton}</div>
      <p>Say “Hey Jarvis” to wake the orb, then ask your question. After 15 seconds of silence, say “Hey Jarvis” to wake it again.</p>
      <h2>System</h2>
      <small id="mode">{mode}</small>
      <p>Follow-ups use the last 20 replies in this chat. Start a new chat for a fresh memory. Chats are saved in this browser without audio. Deleting a chat also removes its PostgreSQL memory. Wake detection runs locally. Voice services may process speech or reply text remotely.</p>
      <details className="inspection">
        <summary>Developer tools · current chat</summary>
        {messages.some(m=>m.trace)?messages.filter(m=>m.trace).map((m,i)=>
          <pre key={i}>{JSON.stringify(m.trace,null,2)}</pre>):<p>No tool calls in this chat.</p>}
      </details>
    </dialog>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)

