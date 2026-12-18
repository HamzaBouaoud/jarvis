import QRCode from 'qrcode'

export async function embed(text,request=fetch){
 const base=process.env.OLLAMA_BASE_URL||'http://127.0.0.1:11434'
 const response=await request(new URL('/api/embed',base),{
  method:'POST',signal:AbortSignal.timeout(90000),
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({model:process.env.OLLAMA_EMBED_MODEL||'nomic-embed-text',input:text})
 })
 if(!response.ok)throw Error('Embedding service returned '+response.status)
 const values=(await response.json()).embeddings?.[0]
 if(!values?.length||!values.every(Number.isFinite))throw Error('Invalid embedding')
 return values
}

function normalize(v){
 const length=Math.hypot(...v)
 if(!length)throw Error('Empty vector')
 return v.map(x=>x/length)
}

export function semanticSearch(docs,encode=embed){
 let index
 return async query=>{
  // Share the first indexing pass across concurrent questions. Retry failed builds.
  index??=Promise.all(docs.map(async d=>normalize(await encode('search_document: '+d.chunk))))
   .catch(error=>{index=null;throw error})
  const [vectors,question]=await Promise.all([index,encode('search_query: '+query)])
  const q=normalize(question)
  // Rerank qualified passages by overlap with the topic heading.
  const keywords=query.toLowerCase().match(/[a-z]{3,}/g)?.filter(w=>!['the','how','where','when','what','can','are','for','emaa','students','student'].includes(w))||[]
  return docs.map((doc,i)=>({
   ...doc,score:vectors[i].reduce((sum,x,j)=>sum+x*q[j],0)
  })).filter(d=>d.score>=0.55).filter(d=>{
    const contactOnly=/^Email |^Email and telephone/i.test(d.chunk.split('. ').at(-1))||/^Email and telephone/i.test(d.chunk)
    return !contactOnly||/contact|reach|e-?mail|phone|call|number|write to|who.*ask/i.test(query)
  }).map(d=>{
    const topic=d.chunk.split('. ')[0].toLowerCase()
    const overlap=keywords.filter(w=>topic.includes(w)).length
    return {...d,rank:d.score+0.06*overlap}
  }).sort((a,b)=>b.rank-a.rank).slice(0,2)
 }
}

export async function card(source){
 const text=source.url||'EMAA University | Classroom sample\n'+(source.id||source.file)+'\n'+source.chunk
 return QRCode.toDataURL(text,{width:300,margin:4,errorCorrectionLevel:'M'})
}
