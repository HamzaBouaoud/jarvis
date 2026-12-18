import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,invoke,plan} from './services.js'
process.env.JARVIS_DB=':memory:'
function turn(text,session='a'){
 const task=plan(text,session)
 if(task.reply)return task.reply
 const action=begin(task,session)
 const {result}=invoke(action.token,task.name)
 assert.equal(invoke(action.token,task.name).result,result)
 action.finish()
 assert.ok(invoke(action.token,task.name).error)
 return result
}
test('booking requires confirmation and rejects conflicts',()=>{
 const q='Book a registrar appointment Friday at 10 AM'
 assert.match(turn(q),/confirm/)
 assert.match(turn('cancel'),/cancelled/)
 assert.match(turn('confirm'),/no pending/)
 turn(q)
 assert.match(turn('confirm'),/booked/)
 turn(q,'b')
 assert.match(turn('confirm','b'),/taken/)
})
test('support follow-up, duplicate prevention and isolation',()=>{
 assert.match(turn('Create a support ticket'),/issue/)
 assert.match(turn('Library access failed'),/confirm/)
 assert.match(turn('yes'),/200/)
 assert.match(turn('track ticket 200'),/open/)
 assert.match(turn('track ticket 200','b'),/cannot find/)
 turn('Open a ticket for Library access failed')
 assert.match(turn('confirm'),/already/)
})
test('timetable asks for a day',()=>{
 assert.match(turn('my academic schedule'),/weekday/)
 assert.match(turn('Tuesday'),/Marketing/)
})
