import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
serve(async(req)=>{
  if(req.method!=='POST')return new Response('Method not allowed',{status:405});
  const secret=Deno.env.get('DAILY_REMINDERS_SECRET');if(!secret||req.headers.get('x-reminders-secret')!==secret)return new Response('Unauthorized',{status:401});
  const url=Deno.env.get('SUPABASE_URL');const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!url||!serviceKey)return new Response('Missing service configuration',{status:500});
  const client=createClient(url,serviceKey);const now=new Date();
  const {data:reminders,error}=await client.from('due_reminders').select('id,hostel_id,resident_id,title,amount,due_date,hostels(timezone)').eq('status','open').is('notified_at',null).limit(1000);
  if(error)return new Response(JSON.stringify({error:error.message}),{status:500,headers:{'Content-Type':'application/json'}});
  const localDate=(zone:string)=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}catch{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}};
  const due=(reminders||[]).filter(item=>String(item.due_date)<=localDate(String((item as any).hostels?.timezone||'Asia/Dhaka')));
  let notified=0;let skipped=0;
  for(const item of due){
    const {data:resident}=await client.from('residents').select('user_id,full_name').eq('id',item.resident_id).eq('hostel_id',item.hostel_id).maybeSingle();
    if(!resident?.user_id){skipped++;continue;}
    const {error:insertError}=await client.from('app_notifications').insert({hostel_id:item.hostel_id,user_id:resident.user_id,title:'Payment due reminder',body:`${item.title} · BDT ${Number(item.amount).toFixed(2)} · Due ${item.due_date}`,kind:'due_reminder'});
    if(insertError){skipped++;continue;}
    await client.from('due_reminders').update({notified_at:new Date().toISOString()}).eq('id',item.id);notified++;
  }
  return new Response(JSON.stringify({ok:true,checked:reminders?.length||0,due:due.length,notified,skipped}),{headers:{'Content-Type':'application/json'}});
});
