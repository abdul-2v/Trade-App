// Svix signs the exact raw request, including event ID and timestamp.
export async function verifyReceipt(raw,headers,secret,now=Date.now()){
 const id=headers.get('svix-id')||'',stamp=headers.get('svix-timestamp')||'',signatures=headers.get('svix-signature')||'';
 if(!/^[A-Za-z0-9_-]{1,200}$/.test(id)||!/^\d{1,12}$/.test(stamp)||Math.abs(now/1000-Number(stamp))>300||!secret.startsWith('whsec_')||signatures.length>4096)return false;
 try{
  const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(secret.slice(6)),c=>c.charCodeAt(0)),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const data=new TextEncoder().encode(id+'.'+stamp+'.'+raw);
  for(const entry of signatures.split(/\s+/)){
   if(!entry.startsWith('v1,'))continue;
   try{if(await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(entry.slice(3)),c=>c.charCodeAt(0)),data))return true;}catch{}
  }
 }catch{}
 return false;
}
export const receiptKinds=new Set(['email.sent','email.delivered','email.delivery_delayed','email.bounced','email.complained','email.failed','email.suppressed']);
export function receiptFields(raw,id){
 const event=JSON.parse(raw);
 if(!receiptKinds.has(event?.type))return null;
 if(typeof event.data?.email_id!=='string'||!event.data.email_id||event.data.email_id.length>100||typeof event.created_at!=='string'||!Number.isFinite(Date.parse(event.created_at)))throw new Error('Invalid event');
 return {p_event_id:id,p_provider_id:event.data.email_id,p_event_type:event.type,p_event_at:event.created_at};
}
