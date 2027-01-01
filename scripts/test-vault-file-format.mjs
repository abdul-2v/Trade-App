import assert from 'node:assert/strict';
import {vaultExtension,vaultMime,vaultFileMatches,vaultPathMatches} from '../lib/businessSuiteWorkflows.mjs';
const pdf=Buffer.from('%PDF-1.7\nfixture\n%%EOF');
assert.equal(vaultExtension('Receipt.JPEG'),'jpg');assert.equal(vaultExtension('file.exe'),null);assert.equal(vaultMime('pdf'),'application/pdf');
assert(vaultFileMatches(pdf,'pdf'));assert(!vaultFileMatches(pdf,'jpg'));assert(!vaultFileMatches(Buffer.from('%PDF-1.7\nbroken'),'pdf'));
const jpg=Buffer.from([255,216,255,224,0,9,0,255,217]);assert(vaultFileMatches(jpg,'jpg'));assert(!vaultFileMatches(jpg.slice(0,8),'jpg'));
const png=Buffer.alloc(45);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.write('IHDR',12);png.write('IEND',37);assert(vaultFileMatches(png,'png'));assert(!vaultFileMatches(png.slice(0,-1),'png'));
const webp=Buffer.alloc(20);webp.write('RIFF');webp.writeUInt32LE(12,4);webp.write('WEBPVP8L',8);assert(vaultFileMatches(webp,'webp'));webp.writeUInt32LE(999,4);assert(!vaultFileMatches(webp,'webp'));
function zip(names,options={}){
 const local=[],central=[];let offset=0;
 for(const name of names){
  const n=Buffer.from(name),l=Buffer.alloc(30),c=Buffer.alloc(46),payload=Buffer.from('abc');
  l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(options.encrypted?1:0,6);l.writeUInt32LE(payload.length,18);l.writeUInt32LE(payload.length,22);l.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,6);c.writeUInt16LE(options.encrypted?1:0,8);c.writeUInt32LE(payload.length,20);c.writeUInt32LE(options.expanded||payload.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  local.push(l,n,payload);central.push(c,n);offset+=l.length+n.length+payload.length;
 }
 const cd=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(names.length,8);e.writeUInt16LE(names.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(offset,16);return Buffer.concat([...local,cd,e]);
}
const names=['[Content_Types].xml','_rels/.rels','word/document.xml'];
assert(vaultFileMatches(zip(names),'docx'));
for(const bad of [zip(['a','b','c']),zip([...names,'../evil']),zip([...names,'/absolute']),zip([...names,'word/vbaProject.bin']),zip([...names,names[2]]),zip(names,{encrypted:true}),zip(names,{expanded:40*1024*1024}),zip(names).slice(0,-2)])assert(!vaultFileMatches(bad,'docx'));
const owner='owner',record={id:'id',tradesperson_id:owner,object_path:'owner/id.pdf'};
assert(vaultPathMatches(record,owner));assert(!vaultPathMatches({...record,object_path:'owner/another.pdf'},owner));assert(!vaultPathMatches(record,'other'));assert(!vaultPathMatches({...record,id:'../other',object_path:'owner/../other.pdf'},owner));
console.log('Private Vault format checks: PDF/image signatures, bounded DOCX central directory, archive traversal/encryption/macros/expansion guards and exact owner/record object path passed.');
