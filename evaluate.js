import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import fs from 'node:fs'
import {speechText} from './server.js'
const cases=[
 ['How do I get an enrollment certificate?','registrar#1','portal'],
 ['How long does that take?','registrar#1','two working days',true],
 ['Where is EMAA located?','contact#1','Agadir'],
 ['What is the phone number for EMAA?','contact#2','528'],
 ['Can I apply to the Licence with a literature baccalaureate?','admissions#1','any'],
 ['What are the admission requirements for a Master?','admissions#2','equivalent'],
 ['Can I transfer into the third year?','admissions#3','three'],
 ['How do I apply for a scholarship?','scholarships#1','pre-register'],
 ['Does a scholarship cover registration fees?','scholarships#2','exclude'],
 ['How many credits are in a Licence?','degrees#1','180'],
 ['How long does a Master take?','degrees#2','four'],
 ['Which Licence programs are offered?','programs#1','Analytics'],
 ['What do students study in Business Analytics?','programs#2','databases'],
 ['What are the Commerce and Management specializations?','programs#3','logistics'],
 ['Which Masters are offered?','programs#4','healthcare'],
 ['How do international students apply?','international#1','online'],
 ['Can international students get help with a residence card?','international#2','residence'],
 ['Who should international students email?','international#3','info@'],
 ['Can I transfer credits to study abroad?','abroad#1','credits'],
 ['Which American universities does EMAA mention?','abroad#2','Purdue'],
 ['How long are English immersion trips?','abroad#3','weeks'],
 ['Is there a gym on campus?','campus#1','gym'],
 ['Which resources does the library provide?','campus#2','magazines'],
 ['Where can I eat on campus?','campus#3','cafeteria'],
 ['What does the BDE do?','life#1','association'],
 ['What sports can I play?','life#2','tennis'],
 ['How many library books can I borrow?','library#1','three'],
 ['Does the Licence require 180 credits?','degrees#1','180'],
 ['How many credits are in the Master?','degrees#2','120'],
 ['How long does that take?','degrees#2','four',true],
 ['What is the exact tuition price?'],['Who won the football match?'],['When is the final exam for accounting?'],['What is the library fine for a late book?'],['What is the application deadline?'],['How long does that take?']
]
const rows=[]
let sessionId
for(const [query,expected,keyword,follow] of cases){
 if(!follow)sessionId=crypto.randomUUID()
 const start=performance.now()
 const r=await fetch('http://127.0.0.1:3005/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,sessionId,speak:false})})
 const x=await r.json(),ms=Math.round(performance.now()-start)
 const s=x.sources?.[0]
 let decoded=''
 if(x.qr){
  const png=PNG.sync.read(Buffer.from(x.qr.split(',')[1],'base64'))
  decoded=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data
 }
 const speech=x.reply?speechText(x):''
 const file=expected?.split('#')[0]
 const original=file?fs.readFileSync('data/'+file+'.md','utf8'):''
 const link=original.match(/Source: (https:[^\s]+)/)?.[1]
 const match=(!expected||(s?.url===link&&original.includes(s?.chunk)))&&s?.id===expected?.replace('#','.md#')
 const correct=expected?match&&x.reply.toLowerCase().includes(keyword.toLowerCase())&&speech.includes(s.title)&&speech.toLowerCase().includes(keyword.toLowerCase())&&!!decoded&&(s.url?decoded===s.url:decoded.endsWith(s.chunk)):!s&&!x.qr&&x.reply?.includes('cannot confirm')
 rows.push({query,expected:expected||'refuse',correct:!!correct,ms,source:s?.id,reply:x.reply,decoded,speech})
 if(!correct)console.log(query,s?.id,x.reply?.slice(0,40))
}
fs.writeFileSync('evaluation.json',JSON.stringify(rows,null,2))
console.log(rows.filter(x=>x.correct).length,'/',rows.length)
if(rows.some(x=>!x.correct))process.exitCode=1
