// Read only the signed-in trader's exact accounting period. Bound the result
// and refuse to export a partial or different-account snapshot.
import {accountingIdentityRows} from './nextWorkflows.mjs';
const sources=[
 ['invoices','trade_invoices','invoice_date','id,tradesperson_id,invoice_date,invoice_no,status,subtotal,vat_amount,discount_amount,total,description'],
 ['payments','trade_invoice_payments','paid_on','id,tradesperson_id,invoice_id,paid_on,amount,method,reference'],
 ['costs','trade_job_costs','spent_on','id,tradesperson_id,spent_on,amount,description']
];
export async function verifyAccountingOwner(db,expected){
 const {data,error}=await db.auth.getUser(),uid=data?.user?.id;
 if(error||!uid||expected&&uid!==expected)throw Error('Sign in to the same account before loading or exporting accounting records.');
 return uid;
}
export async function loadAccountingRange(db,from,to,expectedOwner=null,limit=500){
 accountingIdentityRows([],'issued',from,to); // validate exact civil dates
 if(!Number.isInteger(limit)||limit<1||limit>500)throw Error('Invalid accounting record limit.');
 const owner=await verifyAccountingOwner(db,expectedOwner);
 const sets=await Promise.all(sources.map(async ([kind,table,day,columns])=>{
  let q=db.from(table).select(columns).eq('tradesperson_id',owner).gte(day,from).lte(day,to);
  if(kind==='invoices')q=q.in('status',['sent','paid']);
  const {data,error}=await q.order(day,{ascending:false}).order('id',{ascending:false}).limit(limit+1);
  if(error||!Array.isArray(data))throw Error('Unable to load the complete '+kind+' records. Please retry.');
  if(data.some(r=>r?.tradesperson_id!==owner||typeof r[day]!=='string'||r[day]<from||r[day]>to||kind==='invoices'&&!['sent','paid'].includes(r.status)))throw Error('The accounting response did not match the requested account or date range.');
  return [kind,data.slice(0,limit),data.length>limit];
 }));
 await verifyAccountingOwner(db,owner);
 return {owner,from,to,limited:sets.filter(x=>x[2]).map(x=>x[0]),data:Object.fromEntries(sets.map(([kind,records])=>[kind,records]))};
}
