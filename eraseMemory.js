import {Client} from 'pg'
import {readFileSync} from 'node:fs'

export async function eraseMemory(id){
 const client=new Client({
  host:'127.0.0.1',port:55432,user:'jarvis_chat',database:'jarvis_memory',
  password:readFileSync('.runtime/pg/private/app','utf8').trim(),
  connectionTimeoutMillis:3000,statement_timeout:5000
 })
 try{
  await client.connect()
  await client.query('DELETE FROM jarvis_chat.jarvis_chat_history WHERE session_id = $1',[id])
 }finally{await client.end()}
}
