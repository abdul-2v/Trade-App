import assert from 'node:assert/strict';
import {templates,validateDocument,clauses,signatureLabels} from '../lib/professionalDocuments.mjs';
import {tradarrDocumentHtml} from '../lib/professionalDocumentHtml.mjs';
for(const t of [...templates.tradesperson,...templates.customer]){
 const fields=t.groups.flatMap(g=>g.fields),v=Object.fromEntries(fields.filter(f=>f.required).map(f=>[f.key,f.options?.[0]||(f.date?'2027-01-01':f.amount?'0':'Example')]));
 if(t.contract){v.traderEmail='example@example.com';v.total='100';v.deposit='10';v.finalAmount='90';v.salesChannel='Distance (online / phone)';}
 if(t.id==='payment-receipt')v.paidAmount='100';if(t.id==='timesheet')v.hours='8';
 assert.deepEqual(validateDocument(t,v),[],t.id);
 const html=tradarrDocumentHtml(t,v);
 assert.ok(html.startsWith('<!doctype html>')&&html.endsWith('</html>'),t.id);
 assert.ok(html.includes('DRAFT · REVIEW BEFORE SHARING'));
 assert.ok(html.includes('Content-Security-Policy'));
 for(const section of clauses(t,v))assert.ok(html.includes(section.title.replaceAll('&','&amp;')),section.title);
 assert.equal((html.match(/class="signature"/g)||[]).length,signatureLabels(t).length,t.id);
 const hostile='<script>alert(1)</script><img src=x onerror=alert(1)>';
 const escaped=tradarrDocumentHtml(t,{...v,title:hostile,address:hostile});
 assert.ok(!escaped.includes(hostile)&&escaped.includes('&lt;script&gt;'),t.id);
 if(t.contract)assert.ok(html.includes('Cancellation form (optional)'));
}
console.log('PASS printable HTML for every template, clauses, blank signatures and escaped inputs');

const contract=templates.tradesperson.find(t=>t.id==='plumbing-contract');
const html=tradarrDocumentHtml(contract,{salesChannel:'Distance (online / phone)'});
assert.ok(html.indexOf('Agreement acceptance — sign only once agreed')<html.indexOf('Cancellation form (optional)'));
assert.ok(html.includes('cancellationForm'));
