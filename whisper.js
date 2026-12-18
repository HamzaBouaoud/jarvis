export async function transcribe(req,res){
  if(req.method!=='POST'||req.headers['content-type']!=='application/octet-stream'){
    res.writeHead(415);return res.end()
  }
  let size=0
  const parts=[]
  for await(const part of req){
    size+=part.length
    if(size>960000){res.writeHead(413);return res.end()}
    parts.push(part)
  }
  if(!size||size%2){res.writeHead(400);return res.end()}
  const h=Buffer.alloc(44)
  h.write('RIFF');h.writeUInt32LE(size+36,4);h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22)
  h.writeUInt32LE(16000,24);h.writeUInt32LE(32000,28)
  h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(size,40)
  const body=new FormData()
  body.append('file',new Blob([h,...parts],{type:'audio/wav'}),'speech.wav')
  body.append('response_format','json')
  const language=req.headers['x-speech-language']
  body.append('language',['auto','en','fr','ar'].includes(language)?language:'en')
  body.append('temperature','0')
  const response=await fetch('http://127.0.0.1:8178/inference',{method:'POST',body,signal:AbortSignal.timeout(14000)})
  if(!response.ok)throw Error('Whisper failed')
  const {text}=await response.json()
  const clean=text.replace(/\[[^\]]*\]|\([^)]*\)/g,'').trim()
  res.setHeader('Cache-Control','no-store')
  res.end(JSON.stringify({text:clean}))
}
