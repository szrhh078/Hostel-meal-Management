import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS' };
serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...cors,'Content-Type':'application/json'}});
  try{
    const key=Deno.env.get('OPENAI_API_KEY');if(!key)throw new Error('AI assistant is not configured. Set OPENAI_API_KEY in Supabase secrets.');
    const body=await req.json();const question=String(body.question||'').trim();if(!question||question.length>1500)throw new Error('Ask a question up to 1,500 characters.');
    const s=body.summary||{};const summary={recent_meals:Number(s.recent_meals||0),recent_food_cost:Number(s.recent_food_cost||0),estimated_daily_meals:Number(s.estimated_daily_meals||0),estimated_daily_food_spend:Number(s.estimated_daily_food_spend||0),meal_rate:Number(s.meal_rate||0),period_days:Number(s.period_days||0)};
    const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model:Deno.env.get('OPENAI_MODEL')||'gpt-4o-mini',temperature:0.2,max_tokens:500,messages:[{role:'system',content:'You are HMS Pro’s hostel operations analyst. Answer using only the supplied aggregate data. Explain calculations clearly. Do not invent missing data or claim to know individual residents. If data is insufficient, say exactly what additional records are needed. Keep advice practical for a Bangladesh hostel; amounts are BDT.'},{role:'user',content:JSON.stringify({question,aggregate_data:summary})}]})});
    const data=await response.json();if(!response.ok)throw new Error(data?.error?.message||'AI provider request failed.');
    const answer=String(data?.choices?.[0]?.message?.content||'');if(!answer)throw new Error('AI returned an empty answer.');
    return new Response(JSON.stringify({answer}),{headers:{...cors,'Content-Type':'application/json'}});
  }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'Assistant failed'}),{status:400,headers:{...cors,'Content-Type':'application/json'}})}
});
