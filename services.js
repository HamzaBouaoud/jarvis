import {DatabaseSync} from 'node:sqlite'
import schedule from './schedule.json' with {type:'json'}
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const drafts=new Map()
export function clearDraft(session){drafts.delete(session)}
const calls=new Map()
let db
function database(){
 if(db)return db
 db=new DatabaseSync(process.env.JARVIS_DB||'student-services.sqlite')
 db.exec(`CREATE TABLE IF NOT EXISTS bookings(slot TEXT PRIMARY KEY, session TEXT, ref TEXT);
 CREATE TABLE IF NOT EXISTS support(id INTEGER PRIMARY KEY, session TEXT, issue TEXT, UNIQUE(session,issue));`)
 return db
}
function dateFor(day){
 const today=new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Casablanca'}).format(new Date())+'T00:00:00Z')
 today.setUTCDate(today.getUTCDate()+((days.indexOf(day)-today.getUTCDay()+7)%7||7))
 return today.toISOString().slice(0,10)
}
function execute({session,task}){
 const {name,value,confirm}=task
 if(name==='academic_schedule')return value?'Sample '+value+' schedule: '+(schedule[value]||'no classes')+'.':'Which weekday should I check?'
 if(name==='support_status'){
  const row=database().prepare('SELECT id FROM support WHERE id=? AND session=?').get(value,session)
  return row?'Sample ticket '+value+' is open and awaiting staff review.':'I cannot find that ticket in this chat.'
 }
 if(!value)return name==='book_appointment'?'Which weekday and time? The demo registrar offers 10 AM or 2 PM on weekdays.':'What issue should I put on the ticket? Please omit personal details.'
 if(!confirm){
  drafts.set(session,{...task,until:Date.now()+300000})
  return (name==='book_appointment'?'Book the demo registrar for ':'Open a demo support ticket for ')+value+'? Say confirm or cancel.'
 }
 if(name==='book_appointment'){
  const ref='A'+crypto.randomUUID().slice(0,6).toUpperCase()
  database().prepare('INSERT OR IGNORE INTO bookings VALUES(?,?,?)').run(value,session,ref)
  const row=db.prepare('SELECT * FROM bookings WHERE slot=?').get(value)
  return row.session===session?'Demo registrar appointment booked for '+value+'. Reference '+row.ref+'.':'That slot is taken. Please choose another weekday or time.'
 }
 const store=database()
 const existing=store.prepare('SELECT id FROM support WHERE session=? AND issue=?').get(session,value)
 if(existing)return 'That issue already has demo ticket '+existing.id+'.'
 const id=store.prepare('SELECT COALESCE(MAX(id),199)+1 AS id FROM support').get().id
 if(id>998)return 'The demo queue is full. Please contact student services.'
 store.prepare('INSERT INTO support VALUES(?,?,?)').run(id,session,value)
 return 'Demo support ticket '+id+' created. It is open and awaiting staff review.'
}
export function plan(q,session){
 const draft=drafts.get(session)
 drafts.delete(session)
 if(draft?.until>Date.now()&&/^(yes|confirm|yes please|confirm it|yes confirm)[.! ]*$/i.test(q))return {...draft,confirm:true}
 if(/^(cancel|no|confirm|yes)[.! ]*$/i.test(q))return {reply:draft?'Request cancelled.':'There is no pending request in this chat.'}
 const day=days.find(d=>new RegExp(d,'i').test(q))
 const id=q.match(/\b[2-9]\d\d\b/)?.[0]
 if(/schedule|timetable|classes|class times/i.test(q)||draft?.name==='academic_schedule'&&day){
  if(!day)drafts.set(session,{name:'academic_schedule',until:Date.now()+300000})
  return {name:'academic_schedule',value:day||''}
 }
 if(/appointment|book.*registrar/i.test(q)||draft?.name==='book_appointment'&&!draft.value){
  const time=/\b(10|ten)\s*(a\.?m\.?)?\b/i.test(q)?'10 AM':/\b(2|two|14)\s*(p\.?m\.?)?\b/i.test(q)?'2 PM':''
  const invalid=/\b(10|ten)\s*p|\b(2|two)\s*a|:\d*[1-9]|\d{4}|today|tomorrow/i.test(q)
  return {name:'book_appointment',value:day&&schedule[day]&&time&&!invalid?day+' '+dateFor(day)+' at '+time+' Casablanca time':''}
 }
 if(/(create|open|raise|submit|file|new).*ticket|support ticket for/i.test(q)||draft?.name==='create_support_ticket'&&!draft.value){
  const issue=q.replace(/^.*?ticket\b\s*(?:for|about|because|:|-)?\s*/i,'').trim().replace(/[.!?]+$/,'')
  return {name:'create_support_ticket',value:issue.slice(0,240)}
 }
 if(id&&(/ticket|status|track/i.test(q)||/^\d{3}[.?!]?$/.test(q)))return {name:'support_status',value:id}
 return null
}
export function begin(task,session){
 const token=crypto.randomUUID()
 const call={task,session}
 calls.set(token,call)
 return {token,call,finish:()=>calls.delete(token)}
}
export function invoke(token,name){
 const call=calls.get(token)
 if(!call||call.task.name!==name)return {error:'No matching student request'}
 if(!call.result){
  if(!call.task.value)drafts.set(call.session,{...call.task,until:Date.now()+300000})
  call.result=execute(call)
 }
 return {result:call.result}
}
