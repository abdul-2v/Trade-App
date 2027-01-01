// Read the selected customer's exact same-job quote set; union RLS also
// permits seller access, so every query explicitly scopes the customer.
export async function loadQuoteComparison(db,selectedId){
 const before=await db.auth.getUser();
 const owner=before.data?.user?.id;
 if(before.error||!owner||!selectedId)throw Error('Sign in and choose a quotation first.');
 const fields='id,quote_id,customer_id,job_id,urgent_request_id,decision,document,delivered_at';
 const chosen=await db.from('trade_customer_proposals').select(fields).eq('customer_id',owner).eq('id',selectedId).maybeSingle();
 const row=chosen.data;
 if(chosen.error||!row||row.customer_id!==owner||row.id!==selectedId||Boolean(row.job_id)===Boolean(row.urgent_request_id))throw Error('Could not verify this received quotation.');
 const field=row.job_id?'job_id':'urgent_request_id',other=row.job_id?'urgent_request_id':'job_id';
 const result=await db.from('trade_customer_proposals').select(fields,{count:'exact'}).eq('customer_id',owner).eq(field,row[field]).is(other,null).order('delivered_at',{ascending:false}).order('id',{ascending:false}).limit(501);
 const after=await db.auth.getUser();
 if(result.error||after.error||after.data?.user?.id!==owner)throw Error('Could not verify the current quote set.');
 const records=Array.isArray(result.data)?result.data:[];
 if(!Number.isSafeInteger(result.count)||records.length!==result.count||result.count>500||!records.some(p=>p.id===selectedId)||records.some(p=>p.customer_id!==owner||p[field]!==row[field]||p[other]!=null))throw Error('This comparison could be incomplete. Open received quotes to review the full set.');
 return {owner,records};
}
