import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import QRCode from 'npm:qrcode@1.5.4';
const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS' };
serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...cors,'Content-Type':'application/json'}});
  try{
    const body=await req.json();const token=String(body.token||'');if(!/^[a-f0-9]{64}$/.test(token))throw new Error('Invalid attendance token.');
    const dataUrl=await QRCode.toDataURL(token,{errorCorrectionLevel:'M',margin:2,width:320,color:{dark:'#172b4d',light:'#ffffff'}});
    return new Response(JSON.stringify({dataUrl}),{headers:{...cors,'Content-Type':'application/json'}});
  }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'QR generation failed'}),{status:400,headers:{...cors,'Content-Type':'application/json'}})}
});
