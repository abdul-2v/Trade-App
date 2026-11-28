import assert from 'node:assert/strict';
import {webcrypto,createHmac} from 'node:crypto';
import {emailKinds,renderEmail,retryableStatus} from '../supabase/functions/tradarr-email-dispatch/templates.mjs';
import {verifyReceipt,receiptFields} from '../supabase/functions/tradarr-email-receipts/receipt.mjs';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
assert.equal(emailKinds.length,30);
for(const kind of emailKinds){
 const t=renderEmail(kind,'https://example.test',{name:'Example & Co'});
 assert.ok(t.subject&&t.text&&t.html);assert.ok(t.html.includes('https://example.test/app')&&t.text.includes('https://example.test/app'));
 assert.ok(t.html.includes('Example &amp; Co')&&t.text.includes('Open Example & Co:'));assert.ok(!t.subject.includes('Tradarr'));
}
for(const origin of ['http://example.test','https://user@example.test','https://example.test/path','https://example.test/?x=1','javascript:alert(1)'])assert.throws(()=>renderEmail('job_status',origin));
assert.throws(()=>renderEmail('__proto__','https://example.test'));
assert.throws(()=>renderEmail('welcome','https://example.test',{name:'Bad\nHeader'}));
assert.equal(retryableStatus(429),true);assert.equal(retryableStatus(503),true);
assert.equal(retryableStatus(409,'concurrent_idempotent_requests'),true);assert.equal(retryableStatus(409,'invalid_idempotent_request'),false);assert.equal(retryableStatus(401),false);
const now=1700000000000,stamp=String(now/1000),id='msg_test_123',key=Buffer.alloc(32,7),secret='whsec_'+key.toString('base64');
const raw=JSON.stringify({type:'email.delivered',created_at:'2023-11-14T22:13:20.000Z',data:{email_id:'email_test',to:['ignored@example.test']}});
const headers=new Headers({'svix-id':id,'svix-timestamp':stamp,'svix-signature':'v1,'+createHmac('sha256',key).update(id+'.'+stamp+'.'+raw).digest('base64')});
assert.equal(await verifyReceipt(raw,headers,secret,now),true);assert.equal(await verifyReceipt(raw+' ',headers,secret,now),false);assert.equal(await verifyReceipt(raw,headers,secret,now+301000),false);
assert.deepEqual(receiptFields(raw,id),{p_event_id:id,p_provider_id:'email_test',p_event_type:'email.delivered',p_event_at:'2023-11-14T22:13:20.000Z'});
assert.equal(receiptFields('{"type":"email.received"}',id),null);
assert.throws(()=>receiptFields('{"type":"email.bounced","data":{}}',id));
console.log('30 transactional templates, brand escaping, retries, signed receipts and event minimisation passed');
