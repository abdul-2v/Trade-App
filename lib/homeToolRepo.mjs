// Read an exact customer-only home record snapshot; no address/notes
// fields are needed to show or export the recorded due dates.
export async function loadHomeToolRecords(db,expectedOwner){
 const auth=await db.auth.getUser(),owner=auth.data?.user?.id;
 if(auth.error||!owner||expectedOwner&&owner!==expectedOwner)throw Error('Sign in to review your home records.');
 const [propertyResult,recordResult]=await Promise.all([
  db.from('customer_properties').select('id,customer_id,label',{count:'exact'}).eq('customer_id',owner).order('id',{ascending:true}).limit(501),
  db.from('customer_home_records').select('id,customer_id,property_id,title,category,completed_on,next_due,created_at',{count:'exact'}).eq('customer_id',owner).order('created_at',{ascending:false}).order('id',{ascending:true}).limit(501)
 ]);
 const after=await db.auth.getUser();
 if(after.error||after.data?.user?.id!==owner)throw Error('Your account changed. Refresh your home records.');
 for(const result of [propertyResult,recordResult])if(result.error||!Array.isArray(result.data)||!Number.isSafeInteger(result.count)||result.count!==result.data.length||result.count>500||result.data.some(r=>r.customer_id!==owner))throw Error('Home record coverage could not be verified. Review Home Passport or try again.');
 const properties=propertyResult.data,records=recordResult.data,ids=new Set(properties.map(p=>p.id));
 if(ids.size!==properties.length||records.some(r=>!ids.has(r.property_id)))throw Error('A property record could not be matched to this account.');
 return {owner,properties,records};
}
