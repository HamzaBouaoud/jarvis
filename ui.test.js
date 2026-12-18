import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'

test('React conversation, voice transcript, QR, memory and reset',async t=>{
  const dom=new JSDOM(readFileSync('public/index.html','utf8'),{runScripts:'outside-only',url:'http://localhost/'})
  t.after(()=>dom.window.close())
  const w=dom.window
  const find=s=>w.document.querySelector(s)
  const calls=[]
  w.HTMLMediaElement.prototype.pause=w.HTMLMediaElement.prototype.load=()=>{}
  w.SpeechRecognition=class{
    start(){
      assert.equal(this.interimResults,true)
      w.finish=()=>this.onresult({results:[Object.assign([{transcript:'101'}],{isFinal:true})]})
      this.onresult({results:[Object.assign([{transcript:'one zero'}],{isFinal:false})]})
    }
  }
  w.fetch=async(url,options)=>{
    if(url==='/mode')return new Response('Text only')
    calls.push(JSON.parse(options.body))
    return Response.json(calls.length===1?{reply:'Policy',sources:[{file:'library.md',chunk:'Books'}],qr:'data:image/png;base64,AAAA'}:{reply:'Ticket',pending:true,tool:'lookup_ticket 101',trace:{name:'lookup_ticket',input:{input:'101'},output:'Ticket'}})
  }
  w.localStorage.setItem('jarvis.showTools','true')
  w.eval(readFileSync('public/app.js','utf8'))
  async function until(check){
    for(let i=0;i<100;i++){if(check())return;await wait(10)}
    assert.fail('Timed out waiting for React')
  }
  await until(()=>find('#mode')?.textContent==='Text only')
  assert.equal(find('.summary-button'),null)
  find('#chips button:last-child').click()
  await until(()=>find('details img'))
  assert.equal(find('.summary-button').textContent,'')
  assert.equal(find('#log article small').textContent,'You')
  assert.doesNotMatch(find('#log').textContent,/sample ticket like 101/)
  find('#chips button:nth-child(2)').click()
  await until(()=>find('#log').textContent.includes('JarvisTicket'))
  assert.doesNotMatch(find('#log').textContent,/lookup_ticket|Tool input and output/)
  assert.match(find('dialog pre').textContent,/lookup_ticket/)
  assert.equal(find('#log pre'),null)
  find('#mic').click()
  await until(()=>find('textarea').value==='one zero')
  assert.equal(calls.length,2)
  w.finish()
  await until(()=>find('#log').textContent.includes('microphone transcript')&&!find('#mic').disabled)
  assert.equal(calls[2].query,'101')
  assert.equal(calls[2].pending,true)
  assert.match(find('#log').textContent,/microphone transcript/)
  find('.row button').click()
  await until(()=>!find('#log details')&&find('nav .selected span')?.textContent==='New chat')
  find('#chips button').click()
  await until(()=>calls.length===4&&find('#log article:nth-child(2)')&&!find('#mic').disabled)
  assert.notEqual(calls[3].sessionId,calls[2].sessionId)
  assert.equal(calls[3].pending,false)
  await until(()=>w.document.querySelectorAll('nav div').length===2)
  find('nav div:last-child button').click()
  await until(()=>find('#log').textContent.includes('microphone transcript'))
  assert.equal(JSON.parse(w.localStorage.getItem('jarvis.history')).length,2)
})



