// Private archive schema. No customer scan is a financial transaction, and
// an archived invoice (paid or unpaid) does not create a job expense.
const text=(v,max)=>String(v??'').trim().slice(0,max);
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const roles=['customer','trade'],kinds=['image','pdf','text'];
const formats={pdf:'application/pdf',jpg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',heic:'image/heic',avif:'image/avif'};
export function archiveScope(owner,role){if(!safeId(owner)||!roles.includes(role))throw Error('Sign in to save documents.');return `u-${owner}-${role}`;}
export function receiptAttachmentFormat(bytes,kind){
 if(!(bytes instanceof Uint8Array)||bytes.length<5)return null;
 const tag=(a,b)=>String.fromCharCode(...bytes.slice(a,b));let extension;
 if(tag(0,5)==='%PDF-')extension='pdf';
 else if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)extension='jpg';
 else if(bytes[0]===137&&tag(1,4)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)extension='png';
 else if(tag(0,4)==='RIFF'&&tag(8,12)==='WEBP')extension='webp';
 else if(/^GIF8[79]a$/.test(tag(0,6)))extension='gif';
 else if(tag(4,8)==='ftyp'&&/^(?:heic|heix|hevc|hevx|mif1|msf1|avif|avis)$/.test(tag(8,12)))extension=/^avi/.test(tag(8,12))?'avif':'heic';
 if(!extension||(kind==='pdf')!==(extension==='pdf')||!['pdf','image'].includes(kind))return null;
 return {extension,mime:formats[extension]};
}
export function makeReceiptArchiveRecord(owner,role,{id,createdAt,draft,source,attachment,expenseId}){
 archiveScope(owner,role);if(!safeId(id)||!Number.isFinite(Date.parse(createdAt))||!draft||!source||!kinds.includes(source.kind)||!['receipt','invoice'].includes(draft.kind))throw Error('Invalid document record.');
 if(source.kind==='text'&&attachment||source.kind!=='text'&&!attachment)throw Error('The original document has not been saved.');
 if(attachment&&(!formats[attachment.extension]||formats[attachment.extension]!==attachment.mime||!Number.isInteger(attachment.size)||attachment.size<5||attachment.size>15*1024*1024||(source.kind==='pdf')!==(attachment.extension==='pdf')||attachment.digest!=null&&!/^[a-f0-9]{64}$/.test(attachment.digest)))throw Error('Invalid document attachment.');
 const details={kind:draft.kind,supplier:text(draft.supplier,160),date:text(draft.date,32),reference:text(draft.reference,80),total:text(draft.total,32),vat:text(draft.vat,32),subtotal:text(draft.subtotal,32),discount:text(draft.discount,32),rounding:text(draft.rounding,32),grossBeforeRounding:text(draft.grossBeforeRounding,32),paidAmount:text(draft.paidAmount,32),balanceDue:text(draft.balanceDue,32),paymentDate:text(draft.paymentDate,32),paymentUncertain:!!draft.paymentUncertain,paymentDateUncertain:!!draft.paymentDateUncertain,currency:text(draft.currency,10),category:['materials','labour','travel','subcontractor','other'].includes(draft.category)?draft.category:'other',unsupported:!!draft.unsupported,text:text(draft.text,60000),warnings:(Array.isArray(draft.warnings)?draft.warnings:[]).slice(0,100).map(v=>text(v,250)),evidence:{},items:[]};
 const allowed=['total','vat','subtotal','discount','paidAmount','balanceDue','rounding'];
 for(const k of allowed)if(Array.isArray(draft.evidence?.[k]))details.evidence[k]=draft.evidence[k].slice(0,10).map(v=>text(v,500));
 details.items=(Array.isArray(draft.items)?draft.items:[]).slice(0,80).map(item=>{const out={name:text(item?.name,120),amount:text(item?.amount,32)};for(const k of ['quantity','unitPrice','sku','unitOfMeasure','netAmount','vatRate','vatAmount','grossAmount','discount','basis','arithmetic'])if(item?.[k]!=null)out[k]=text(item[k],32);if(item?.source)out.source=text(item.source,500);return out;});
 return {version:1,id,owner,role,createdAt:new Date(createdAt).toISOString(),source:{kind:source.kind,name:text(source.name,120),...(source.kind==='image'&&Number.isFinite(source.width)&&Number.isFinite(source.height)&&source.width>0&&source.height>0?{width:source.width,height:source.height}:{})},draft:details,...(attachment?{attachment:{extension:attachment.extension,mime:attachment.mime,size:attachment.size,...(attachment.digest?{digest:attachment.digest}:{})}}:{}),...(role==='trade'&&safeId(expenseId)?{expenseId}:{})};
}
export function readReceiptArchiveRecord(raw,owner,role,id){
 try{const r=JSON.parse(raw);if(r.version!==1||r.owner!==owner||r.role!==role||r.id!==id)return null;return makeReceiptArchiveRecord(owner,role,r);}catch{return null;}
}
export function matchingReceiptArchive(records,record){
 if(record.attachment?.digest)return records.find(other=>other.owner===record.owner&&other.role===record.role&&other.attachment?.digest===record.attachment.digest)??null;
 if(record.source.kind!=='text')return null;
 const a=record.draft;
 if(!a.reference||!a.supplier||!a.date||!a.total)return null;
 return records.find(other=>other.owner===record.owner&&other.role===record.role&&other.source.kind==='text'&&other.draft.reference===a.reference&&other.draft.supplier===a.supplier&&other.draft.date===a.date&&other.draft.total===a.total&&other.draft.text===a.text)??null;
}
export function filterReceiptArchive(records,query=''){
 const q=text(query,160).toLowerCase();return records.filter(r=>!q||[r.source.name,r.draft.supplier,r.draft.reference,r.draft.date,r.draft.total,r.draft.currency,r.draft.kind,...r.draft.items.flatMap(i=>[i.name,i.sku])].some(v=>String(v).toLowerCase().includes(q))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
// Adapter is passed explicitly so the same transaction guards can be tested
// with an in-memory file store. Only commit metadata after verified copy.
export async function saveReceiptArchiveRecord(io,owner,role,input){
 const scope=archiveScope(owner,role);if(!safeId(input.id))throw Error('Invalid document record.');
 const existing=await io.read(scope,input.id);if(existing){if(existing.owner!==owner||existing.role!==role)throw Error('Document does not belong to this account.');if(existing.attachment&&io.hasOriginal&&!await io.hasOriginal(scope,existing))throw Error('The original saved file is missing. Delete that archived entry and scan the original again.');return {record:existing,reused:true};}
 const attachment=input.source.kind==='text'?undefined:await io.inspect(input.source);
 const record=makeReceiptArchiveRecord(owner,role,{...input,attachment});
 const records=await io.list(scope);const duplicate=matchingReceiptArchive(records,record);if(duplicate&&(!duplicate.attachment||!io.hasOriginal||await io.hasOriginal(scope,duplicate)))return {record:duplicate,reused:true};
 if(records.length>=250||records.reduce((n,r)=>n+(r.attachment?.size??0),0)+(record.attachment?.size??0)>300*1024*1024)throw Error('Your local document archive is full. Remove a document before saving more.');
 let prepared=false;
 try{
  await io.prepare(scope,record.id);prepared=true;
  if(record.attachment)await io.copy(scope,record.id,input.source,record.attachment);
  await io.commit(scope,record);
  const confirmed=await io.read(scope,record.id);
  if(!confirmed||JSON.stringify(confirmed)!==JSON.stringify(record))throw Error('The saved document could not be confirmed.');
  return {record:confirmed,reused:false};
 }catch(e){
  // A metadata rename might have succeeded despite a lost response. Never
  // delete a successfully committed copy solely because a confirmation failed.
  if(prepared){try{const confirmed=await io.read(scope,record.id);if(confirmed&&JSON.stringify(confirmed)===JSON.stringify(record))return {record:confirmed,reused:false};await io.rollback(scope,record.id);}catch{/* Leave unknown state intact; retry same record ID. */}}
  throw e;
 }
}
