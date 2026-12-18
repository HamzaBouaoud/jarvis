/** Resolve short follow-ups from this chat only. Never replay a write or confirmation. */
export function contextualQuery(text,messages){
  const q=text.trim().replace(/[.!?]+$/,'').trim()
  const turns=messages.filter(m=>m.who==='Jarvis').slice(-20).reverse()
  const weekday=q.match(/^(?:(?:and|what about|how about|what about on|and on|on) )?(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i)
  if(weekday){
    const last=turns.find(m=>m.trace||m.sources?.length)
    if(last?.trace?.name==='academic_schedule')return 'My schedule for '+weekday[1]
  }
  if(/^(?:(?:please )?(?:check|track|show)(?: the status of)? (?:my|that|the)(?: last| support)? ticket(?: again)?|(?:what is|what.s) (?:the status of (?:my|that) ticket|my ticket status)|(?:check|track) (?:it|its status) again)$/i.test(q)){
    const indirect=/\bit(s)?\b/i.test(q)
    for(const m of turns){
      if(indirect&&(m.sources?.length||m.trace&&!/ticket|support_status/.test(m.trace.name)))break
      const t=m.trace
      if(!t)continue
      let id
      if(t.name==='lookup_ticket'||t.name==='support_status')id=t.input?.value??t.input?.input
      if(t.name==='create_support_ticket')id=t.output?.match(/(?:demo (?:support )?ticket) (\d{3})(?: created|\.)/i)?.[1]
      if(/^\d{3}$/.test(id))return 'Track ticket '+id
    }
  }
  const last=turns.find(m=>m.sources?.length||m.trace)
  const topic=last?.sources?.[0]?.chunk?.split('. ')[0]
  if(topic&&topic.length<180&&/^(?:how long (?:does|will|would) (?:it|that|this) take|how long is (?:it|that)|how many (?:credits|semesters) (?:is it|does it have)|can you repeat (?:it|that)|tell me more(?: about (?:it|that))?|where (?:can|do) I (?:get|request|apply for) (?:it|that)|what documents do I need(?: for (?:it|that))?)$/i.test(q)){
    return topic+'. '+q
  }
  return text
}
