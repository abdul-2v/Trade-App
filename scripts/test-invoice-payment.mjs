import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clearInvoicePayment,confirmInvoicePayment,newInvoicePayment,parsePaymentAmount,persistInvoicePayment,readPendingInvoicePayment,sameInvoicePayment} from '../lib/invoicePayment.mjs';

const slots=new Map();
const storage={
 getItem:key=>slots.get(key)??null,setItem:(key,value)=>slots.set(key,value),removeItem:key=>slots.delete(key)
};
const newPayment=()=>newInvoicePayment('trader-1','invoice-1',29.93,'2027-01-15');
const first=newPayment();
assert.equal(persistInvoicePayment(storage,first),false);
assert.equal(persistInvoicePayment(storage,first),true);
assert.deepEqual(readPendingInvoicePayment(storage,'trader-1','invoice-1'),first);
assert.equal(readPendingInvoicePayment(storage,'trader-2','invoice-1'),null);
assert.throws(()=>persistInvoicePayment(storage,newPayment()),/Another payment/);
const recorded={...first,amount:'29.93'};
assert.ok(sameInvoicePayment(recorded,first));
for(const field of ['id','invoice_id','tradesperson_id','paid_on','method','reference']){
 assert.ok(!sameInvoicePayment({...recorded,[field]:'wrong-value'},first),field);
}
assert.ok(!sameInvoicePayment({...recorded,amount:29.94},first));
let reads=0,writes=0;
const success=await confirmInvoicePayment({attempt:first,recoverFirst:false,
 write:async()=>{writes++;throw Error('Connection dropped after commit');},
 read:async()=>{reads++;return {data:recorded,error:null};},
});
assert.equal(success,'confirmed');
assert.deepEqual([reads,writes],[1,1]);
const recovery=await confirmInvoicePayment({attempt:first,recoverFirst:true,
 write:async()=>{writes++;return {data:null,error:{code:'42501'}};},
 read:async()=>{reads++;return {data:recorded,error:null};},
});
assert.equal(recovery,'confirmed');
assert.deepEqual([reads,writes],[2,1],'A matched stored attempt is not submitted again');
const paidReplay=await confirmInvoicePayment({attempt:first,recoverFirst:false,
 write:async()=>({data:null,error:{code:'42501'}}),read:async()=>({data:recorded,error:null})});
assert.equal(paidReplay,'confirmed','RLS can fail before an ID conflict on a paid invoice');
assert.equal(await confirmInvoicePayment({attempt:first,recoverFirst:false,
 write:async()=>({data:null,error:{code:'42501'}}),read:async()=>({data:null,error:null})}),'rejected');
assert.equal(await confirmInvoicePayment({attempt:first,recoverFirst:true,
 write:async()=>({data:null,error:{code:'42501'}}),read:async()=>({data:null,error:null})}),'unknown');
assert.equal(await confirmInvoicePayment({attempt:first,recoverFirst:true,
 write:async()=>assert.fail('Do not blindly write while the exact row is unreadable'),
 read:async()=>({data:null,error:{code:'502'}})}),'unknown');
assert.equal(await confirmInvoicePayment({attempt:first,recoverFirst:true,
 write:async()=>assert.fail('Do not overwrite a different row'),
 read:async()=>({data:{...recorded,reference:'different'},error:null})}),'conflict');
clearInvoicePayment(storage,first);
assert.equal(readPendingInvoicePayment(storage,'trader-1','invoice-1'),null);
const second=newPayment();
assert.notEqual(second.id,first.id,'A real separate same-amount payment gets a new ID');
assert.equal(second.amount,first.amount);
assert.equal(persistInvoicePayment(storage,second),false);

const source=readFileSync(new URL('../InvoicePaymentModal.tsx',import.meta.url),'utf8');
assert.match(source,/persistInvoicePayment\(localStorage,payment\)[\s\S]*\.insert\(payment\)/);
assert.match(source,/\.eq\('id',payment\.id\)\.eq\('invoice_id',payment\.invoice_id\)\s*\.eq\('tradesperson_id',payment\.tradesperson_id\)/);
assert.match(source,/accessibilityRole="alert" accessibilityLiveRegion="polite"/);
console.log('PASS stable invoice ledger identity, wrong-scope and wrong-payload rejection, lost ACK, 42501 recovery, and legitimate same-amount attempts');

for(const v of ['0','0.001','100.01','1e2','-1','0x10',''])assert.equal(parsePaymentAmount(v,100),null);
assert.equal(parsePaymentAmount('12,30',100),12.3);assert.equal(parsePaymentAmount('£100',100),100);assert.throws(()=>newInvoicePayment('t','i',1,'2027-02-30'));
