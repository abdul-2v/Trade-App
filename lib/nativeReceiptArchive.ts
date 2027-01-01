import {Directory,File,Paths,FileMode} from 'expo-file-system';
import {Platform} from 'react-native';
import {receiptArchiveCsv} from './receiptArchiveExport.mjs';
import {makeClientWriteId} from './confirmedWrite.mjs';
import type {ReceiptDraft} from './receiptScanner.mjs';
import {archiveScope,readReceiptArchiveRecord,receiptAttachmentFormat,saveReceiptArchiveRecord,makeReceiptArchiveRecord,type ReceiptArchiveRecord,type ReceiptArchiveRole,type ReceiptArchiveSource,type ReceiptArchiveInput,type ReceiptArchiveAttachment,type ReceiptArchiveIo} from './receiptArchive.mjs';
const safe=(id:string)=>{if(!/^[A-Za-z0-9_-]{1,250}$/.test(id))throw Error('Invalid document record.');return id;};
const root=(scope:string)=>new Directory(Paths.document,'receipt-archive-v1',safe(scope));
const folder=(scope:string,id:string)=>new Directory(root(scope),safe(id));
const meta=(scope:string,id:string)=>new File(folder(scope,id),'record.json');
const original=(scope:string,id:string,attachment:ReceiptArchiveAttachment)=>new File(folder(scope,id),'original.'+safe(attachment.extension));
function ioFor(owner:string,role:ReceiptArchiveRole):ReceiptArchiveIo{
 const scope=archiveScope(owner,role);
 const guard=(s:string)=>{if(s!==scope)throw Error('Document does not belong to this account.');};
 const io:ReceiptArchiveIo={
  async hasOriginal(s,record){guard(s);if(!record.attachment)return true;const f=original(s,record.id,record.attachment);return f.exists&&f.size===record.attachment.size;},
  async read(s,id){guard(s);const file=meta(s,id);if(!file.exists)return null;if(file.size>750000)throw Error('Saved document details are too large.');const record=readReceiptArchiveRecord(await file.text(),owner,role,id);if(!record)throw Error('Saved document details could not be read.');return record;},
  async inspect(source){if(!source.uri||!['image','pdf'].includes(source.kind))throw Error('Choose an original document.');const file=new File(source.uri);if(!file.exists||file.size<5||file.size>15*1024*1024)throw Error('Choose an original document up to 15 MB.');
   let bytes:Uint8Array;try{const handle=file.open(FileMode.ReadOnly);try{bytes=await handle.readBytes(Math.min(16,file.size));}finally{await handle.close();}}catch{bytes=(await file.bytes()).slice(0,16);}const format=receiptAttachmentFormat(bytes,source.kind);if(!format)throw Error('This original document format could not be verified.');
   let digest:string|undefined;try{const d=await file.digest('SHA-256');if(/^[a-f0-9]{64}$/.test(d))digest=d;}catch{/* Older native module; size is still verified. */}return {...format,size:file.size,digest};},
  async list(s){guard(s);const dir=root(s);if(!dir.exists)return [];const records:ReceiptArchiveRecord[]=[];for(const entry of dir.list()){if(!(entry instanceof Directory))continue;const id=entry.name;if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))continue;try{const r=await io.read(s,id);if(r)records.push(r);}catch{/* Never delete an unreadable record. */}}return records;},
  async prepare(s,id){guard(s);const dir=folder(s,id);if(dir.exists)throw Error('A document with this identifier is already on this device.');dir.create({intermediates:true,idempotent:false});},
  async copy(s,id,source,attachment){guard(s);const src=new File(source.uri!);const dest=original(s,id,attachment);await src.copy(dest);if(!dest.exists||dest.size!==attachment.size)throw Error('The original document copy was incomplete.');if(attachment.digest&&await dest.digest('SHA-256')!==attachment.digest)throw Error('The copied document did not match the original.');},
  async commit(s,record){guard(s);const tmp=new File(folder(s,record.id),'record.tmp');const destination=meta(s,record.id);tmp.create({overwrite:false});await tmp.write(JSON.stringify(record));await tmp.move(destination);},
  async rollback(s,id){guard(s);const dir=folder(s,id);if(dir.exists)dir.delete();}
 };return io;
}
const requireNative=()=>{if(Platform.OS==='web')throw Error('The private original-file archive is available in the mobile app.');};
export async function readReceiptArchive(owner:string,role:ReceiptArchiveRole){requireNative();return ioFor(owner,role).list(archiveScope(owner,role));}
export async function persistReceiptArchive(owner:string,role:ReceiptArchiveRole,input:ReceiptArchiveInput){requireNative();return saveReceiptArchiveRecord(ioFor(owner,role),owner,role,input);}
export async function deleteReceiptArchive(owner:string,role:ReceiptArchiveRole,id:string){requireNative();const scope=archiveScope(owner,role),io=ioFor(owner,role);const record=await io.read(scope,id);if(!record)return;await io.rollback(scope,id);if(folder(scope,id).exists)throw Error('The document could not be deleted.');}
export function receiptArchiveUri(owner:string,role:ReceiptArchiveRole,record:ReceiptArchiveRecord){try{if(record.owner!==owner||record.role!==role||!record.attachment)return null;const f=original(archiveScope(owner,role),record.id,record.attachment);return f.exists&&f.size===record.attachment.size?f.uri:null;}catch{return null;}}
export async function openReceiptArchive(owner:string,role:ReceiptArchiveRole,record:ReceiptArchiveRecord){const uri=receiptArchiveUri(owner,role,record);if(!uri||!record.attachment)throw Error('The saved original is not available on this device.');const file=new File(uri);try{if(await file.canPreview({mimeType:record.attachment.mime})){await file.preview({title:record.source.name,mimeType:record.attachment.mime});return;}}catch{/* Older mobile builds may not have file previews. */}const Sharing=await import('expo-sharing');if(!await Sharing.isAvailableAsync())throw Error('File preview is not available on this device.');await Sharing.shareAsync(uri,{mimeType:record.attachment.mime,dialogTitle:'Open or share saved document'});}

export async function updateReceiptArchive(owner:string,role:ReceiptArchiveRole,id:string,draft:ReceiptDraft,expenseId?:string){
 requireNative();const scope=archiveScope(owner,role),io=ioFor(owner,role),before=await io.read(scope,id);if(!before)throw Error('The saved document is no longer available.');
 const next=makeReceiptArchiveRecord(owner,role,{...before,draft,expenseId:before.expenseId??expenseId});
 const destination=meta(scope,id),temporary=new File(folder(scope,id),'record-update.tmp');
 if(temporary.exists)temporary.delete();temporary.create({overwrite:false});await temporary.write(JSON.stringify(next));
 const check=readReceiptArchiveRecord(await temporary.text(),owner,role,id);if(!check||JSON.stringify(check)!==JSON.stringify(next)){temporary.delete();throw Error('The corrected details could not be prepared.');}
 try{await temporary.move(destination,{overwrite:true});}catch(e){const after=await io.read(scope,id).catch(()=>null);if(after&&JSON.stringify(after)===JSON.stringify(next))return next;if(!destination.exists){destination.create({overwrite:false});await destination.write(JSON.stringify(before));}throw e;}
 const after=await io.read(scope,id);if(!after||JSON.stringify(after)!==JSON.stringify(next))throw Error('The corrected details could not be confirmed.');return after;
}

/** Create a temporary CSV of precisely the selected saved records; the user
 * chooses a destination using the OS share sheet. No automatic upload. */
export async function shareReceiptArchiveCsv(owner:string,role:ReceiptArchiveRole,ids:string[],isCurrent:()=>boolean){
 requireNative();const scope=archiveScope(owner,role),io=ioFor(owner,role);
 if(!ids.length||ids.length>250||new Set(ids).size!==ids.length)throw Error('Choose at least one saved document.');
 const records:ReceiptArchiveRecord[]=[];for(const id of ids){const r=await io.read(scope,safe(id));if(!r)throw Error('A selected document is no longer saved. Refresh the archive.');records.push(r);}
 if(!isCurrent())return false;
 const Sharing=await import('expo-sharing');if(!await Sharing.isAvailableAsync())throw Error('CSV sharing is not available on this device.');
 if(!isCurrent())return false;
 const dir=new Directory(Paths.cache,'receipt-exports-v1',scope);dir.create({intermediates:true,idempotent:true});
 // Remove stale exports in this account's temporary directory only.
 try{for(const entry of dir.list())if(entry instanceof File&&/^tradar-documents-[A-Za-z0-9_-]+\.csv$/.test(entry.name)&&typeof entry.modificationTime==='number'&&Date.now()-entry.modificationTime>86400000)entry.delete();}catch{/* OS cache cleanup is also available. */}
 const file=new File(dir,'tradar-documents-'+makeClientWriteId()+'.csv');
 try{file.create({overwrite:false});const csv=receiptArchiveCsv(owner,role,records);await file.write(csv);
  const readback=file.exists?await file.text():'';if(readback!==csv&&readback!==csv.slice(1))throw Error('The CSV export could not be verified.');
  if(!isCurrent()){file.delete();return false;}
  await Sharing.shareAsync(file.uri,{mimeType:'text/csv',dialogTitle:'Share reviewed document register'});return true;
 }catch(e){try{if(file.exists)file.delete();}catch{}throw e;}
}
