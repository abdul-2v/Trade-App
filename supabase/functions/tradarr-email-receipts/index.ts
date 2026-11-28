import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
import {verifyReceipt,receiptFields} from './receipt.mjs';
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const secret=Deno.env.get('TRADARR_RESEND_WEBHOOK_SECRET'),url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!secret||!url||!key)return json({error:'Webhook not configured'},503);
 if(Number(req.headers.get('content-length')||0)>65536)return json({error:'Request too large'},413);
 const raw=await req.text();
 if(new TextEncoder().encode(raw).length>65536)return json({error:'Request too large'},413);
 if(!(await verifyReceipt(raw,req.headers,secret)))return json({error:'Invalid signature'},401);
 let fields;try{fields=receiptFields(raw,req.headers.get('svix-id'));}catch{return json({error:'Invalid event'},400);}
 if(!fields)return json({ignored:true});
 const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const {error,data}=await admin.rpc('tradarr_record_email_receipt',fields);
 if(error||data!==true)return json({error:'Receipt not saved'},503);
 return json({ok:true});
});
