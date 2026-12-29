// Server-side encrypted, per-hostel Google Drive backup.
// Deploy only after setting secrets in docs/ADVANCED_SETUP.md.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-backup-secret' };
const tables = ['hostels','hostel_members','rooms','residents','meal_entries','transactions','inventory_items','daily_bazar','meal_advances','guest_meals','meal_off_requests','hostel_messages','app_notifications','living_expenses','cash_ledger','hostel_join_codes','due_reminders','bazar_price_history','resident_wallet_entries','resident_qr_tokens','qr_attendance_scans','marketplace_listings','maintenance_requests','emergency_fund_entries','audit_logs','backup_runs'];
const b64=(bytes:Uint8Array)=>{let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary)};
async function encryptBackup(plain:string,keyB64:string){
 const raw=Uint8Array.from(atob(keyB64),c=>c.charCodeAt(0));if(raw.length!==32)throw new Error('BACKUP_ENCRYPTION_KEY must decode to exactly 32 bytes');
 const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(plain));return JSON.stringify({format:'HMSPRO-AES256-GCM-v1',iv:b64(iv),ciphertext:b64(new Uint8Array(cipher))});
}
async function getDriveToken(){
 const params=new URLSearchParams({client_id:Deno.env.get('GOOGLE_DRIVE_CLIENT_ID')!,client_secret:Deno.env.get('GOOGLE_DRIVE_CLIENT_SECRET')!,refresh_token:Deno.env.get('GOOGLE_DRIVE_REFRESH_TOKEN')!,grant_type:'refresh_token'});
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:params});const data=await res.json();if(!res.ok||!data.access_token)throw new Error(`Google token refresh failed: ${data.error_description||data.error||res.status}`);return data.access_token as string;
}
async function fetchAll(client:ReturnType<typeof createClient>,table:string,hostelId:string){
 const rows:any[]=[];const pageSize=1000;
 for(let from=0;;from+=pageSize){let query=client.from(table).select('*');query=table==='hostels'?query.eq('id',hostelId):query.eq('hostel_id',hostelId);const {data,error}=await query.range(from,from+pageSize-1);if(error)throw new Error(`${table}: ${error.message}`);rows.push(...(data||[]));if(!data||data.length<pageSize)break;}
 return rows;
}
async function uploadDrive(token:string,folder:string|undefined,fileName:string,content:string){
 const boundary='hmspro_backup_boundary';const metadata={name:fileName,mimeType:'application/octet-stream',...(folder?{parents:[folder]}:{})};
 const multipart=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n--${boundary}--`;
 const res=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':`multipart/related; boundary=${boundary}`},body:multipart});const data=await res.json();if(!res.ok)throw new Error(`Google Drive upload failed: ${data.error?.message||res.status}`);return data;
}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});if(req.method!=='POST')return Response.json({error:'POST required'},{status:405,headers:cors});
 const secret=Deno.env.get('BACKUP_CRON_SECRET');if(!secret||req.headers.get('x-backup-secret')!==secret)return Response.json({error:'Unauthorized'},{status:401,headers:cors});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,encryptionKey=Deno.env.get('BACKUP_ENCRYPTION_KEY')!;
  const client=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});const {data:hostels,error:hostelError}=await client.from('hostels').select('id,name');if(hostelError)throw hostelError;
  const token=await getDriveToken();const folder=Deno.env.get('GOOGLE_DRIVE_FOLDER_ID');const results=[];
  for(const hostel of hostels||[]){
   try{
    const backup:any={product:'HMS Pro',formatVersion:1,hostel:{id:hostel.id,name:hostel.name},generatedAt:new Date().toISOString(),tables:{}};
    for(const table of tables)backup.tables[table]=await fetchAll(client,table,hostel.id);
    const recordCount=Object.values(backup.tables).reduce((sum:any,value:any)=>sum+value.length,0);
    const encrypted=await encryptBackup(JSON.stringify(backup),encryptionKey);
    const fileName=`HMS-Pro-${hostel.id}-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.hmsbackup`;
    const drive=await uploadDrive(token,folder,fileName,encrypted);
    const {error:logError}=await client.from('backup_runs').insert({hostel_id:hostel.id,drive_file_id:drive.id,file_name:drive.name,status:'success',record_count:recordCount});
    if(logError)throw new Error(`Backup uploaded but history log failed: ${logError.message}`);
    results.push({hostelId:hostel.id,status:'success',fileName:drive.name,recordCount});
   }catch(error){const message=error instanceof Error?error.message:'Backup failed';await client.from('backup_runs').insert({hostel_id:hostel.id,status:'failed',record_count:0,error_message:message});results.push({hostelId:hostel.id,status:'failed',error:message});}
  }
  const failed=results.filter(x=>x.status==='failed').length;return Response.json({ok:failed===0,results},{status:failed?207:200,headers:cors});
 }catch(error){console.error('HMS Pro backup failed',error);return Response.json({ok:false,error:error instanceof Error?error.message:'Backup failed'},{status:500,headers:cors});}
});
