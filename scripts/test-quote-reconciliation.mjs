import assert from 'node:assert/strict';
import {quoteComparisonInsights} from '../lib/nextWorkflows.mjs';
import {loadQuoteComparison} from '../lib/quoteComparisonRepo.mjs';
const now=new Date('2027-01-01T08:00:00Z');
const make=(id,unit,qty,rate=20)=>{
 const p=Number((BigInt(unit)*BigInt(qty)+5000n)/10000n);
 const vat=Number((BigInt(p)*BigInt(rate)+50n)/100n);
 return {id,quote_id:'q-'+id,customer_id:'owner',job_id:'job',urgent_request_id:null,decision:'pending',document:{business_name:id,subtotal:p/100,vat_rate:rate,vat_amount:vat/100,total:(p+vat)/100,scope_included:'Supply valve',scope_excluded:'Decoration',valid_until:'2027-01-08',deposit_percent:25,items:[{description:'Valve',kind:'material',unit:'each',quantity:qty/10000,unit_price:unit/100}]}};
};
for(let i=1;i<=500;i++){
 const qty=10000+(i*7919)%100000,rate=[0,5,20][i%3],a=make('a',500+i*13,qty,rate),b=make('b',9500+i*11,qty,rate);
 const r=quoteComparisonInsights([a,b],'a',now);
 assert.equal(r.quotes[0].reconciled,true);
 assert.equal(r.quotes[1].reconciled,true);
 assert.equal(r.spread,Math.abs(Math.round(a.document.total*100)-Math.round(b.document.total*100))/100);
 assert.equal(quoteComparisonInsights([a,{...b,document:{...b.document,total:b.document.total+.01}}],'a',now).spread,null);
}
const a=make('a',1995,15000),b=make('b',2050,15000);
assert.equal(a.document.subtotal,29.93);
assert.equal(quoteComparisonInsights([a,b],'a',now).spread,.98);
assert.equal(quoteComparisonInsights([a,{...b,id:'a'}],'a',now).spread,null);
assert.equal(quoteComparisonInsights([a,{...b,quote_id:a.quote_id}],'a',now).spread,null);
for(const malformed of [null,'',false,'1e2','1.001'])assert.equal(quoteComparisonInsights([a,{...b,document:{...b.document,total:malformed}}],'a',now).spread,null);
const calls=[];
function fake({chosen=a,result=[a,b],count=result.length,change=false,err=false}={}){
 let auth=0;
 return {auth:{getUser:async()=>({data:{user:{id:change&&++auth>=2?'changed':'owner'}}})},from(table){
  assert.equal(table,'trade_customer_proposals');const filters=[];
  const q={select(_fields,options){calls.push(options);return q},eq(k,v){filters.push([k,v]);return q},is(k,v){filters.push([k,v]);return q},order(){return q},limit(n){assert.equal(n,501);assert.deepEqual(filters,[['customer_id','owner'],['job_id','job'],['urgent_request_id',null]]);return Promise.resolve({data:result,count,error:err?{message:'offline'}:null})},maybeSingle(){assert.deepEqual(filters,[['customer_id','owner'],['id','a']]);return Promise.resolve({data:chosen})}};return q;
 }};
}
assert.equal((await loadQuoteComparison(fake(),'a')).records.length,2);
assert.equal(calls.at(-1).count,'exact');
for(const options of [{count:3},{change:true},{err:true},{result:[{...a,customer_id:'other'},b]},{result:[b]},{chosen:{...a,urgent_request_id:'urgent'}}])await assert.rejects(()=>loadQuoteComparison(fake(options),'a'));
console.log('500 independently computed same-job quotes reconcile exact line/VAT pence; inconsistent totals, identities, coverage and account changes fail closed.');
