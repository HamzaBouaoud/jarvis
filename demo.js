import assert from 'node:assert/strict'
const missing=['N8N_WEBHOOK_URL','ELEVENLABS_API_KEY'].filter(k=>!process.env[k])
if(missing.length){
 console.error('Live demo blocked. Configure '+missing.join(' and ')+' in .env.')
 process.exit(1)
}
const base='http://127.0.0.1:'+(process.env.PORT||3000)
const sessionId=crypto.randomUUID()
const mode=await (await fetch(base+'/mode')).text()
assert.match(mode,/n8n configured.*Ollama search.*ElevenLabs configured/,'Restart the configured server')
async function ask(query,speak=false){
 const res=await fetch(base+'/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,sessionId,speak})})
 const data=await res.json()
 assert.ok(res.ok,data.error)
 console.log(query,'→',data.reply,data.tool||'')
 return data
}
const policy=await ask('How do I get an enrollment certificate?',true)
assert.match(policy.reply,/portal/i)
assert.ok(policy.sources.some(s=>s.file==='registrar.md')&&policy.qr)
assert.ok(policy.audio,policy.voiceError)
assert.match((await ask('Track my ticket')).reply,/number/i)
assert.match((await ask('101')).tool||'',/lookup_ticket 101/)
assert.match((await ask('What is tuition?')).reply,/cannot confirm/)
console.log('Server checks passed. Verify the microphone, playback, QR scan and n8n memory manually.')
