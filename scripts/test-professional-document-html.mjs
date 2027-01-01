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

const {linePence,lineAmount,documentPricePence,documentQuantity,quoteMarginCoach,civilDocumentDate,ukDocumentToday,offsetDocumentDate}=await import('../lib/documentMoney.mjs');
assert.equal(linePence({quantity:1.5,unit_price:19.95}),2993);
assert.equal(lineAmount({quantity:'1,5',unit_price:'19,95'}),29.93);
assert.equal(linePence({quantity:-1,unit_price:19.95}),0);
assert.equal(linePence({quantity:2,unit_price:'Infinity'}),0);
assert.equal(linePence({quantity:1.5,unit_price:19.951}),2993,'Round the unit to pence before multiplying');

const {readFileSync}=await import('node:fs');
const typescript=(await import('typescript')).default;
const transpile=(filename,imports={})=>{
 const src=readFileSync(new URL('../'+filename,import.meta.url),'utf8');
 const module={exports:{}};
 const js=typescript.transpileModule(src,{compilerOptions:{module:typescript.ModuleKind.CommonJS,target:typescript.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(path=>{assert.ok(Object.hasOwn(imports,path),path);return imports[path]},module,module.exports);
 return module.exports;
};
const {invoiceHtml}=transpile('lib/tradarrInvoicePdf.ts',{'./documentUnits':transpile('lib/documentUnits.ts'),'./documentMoney.mjs':{lineAmount}});
const invoice={
 invoice_no:47,status:'sent',business_name:'Example Trade',business_address:'Test trading address',
 customer_name:'Invoice Test Customer',customer_address:'Test billing address',
 items:[{kind:'labour',description:'Fractional labour',quantity:1.5,unit_price:19.95,unit:'hour'}],
 vat_number:'GB123456789',invoice_date:'2027-01-10',service_date:'2027-01-10',due_date:'2027-01-23',
 vat_rate:20,subtotal:29.93,vat_amount:5.99,total:35.92,
};
const rendered=invoiceHtml(invoice);
assert.match(rendered,/<td class="right bold">£29\.93<\/td>/);
assert.match(rendered,/Invoice Test Customer/);
assert.match(rendered,/VAT registration: GB123456789/);
assert.match(rendered,/£5\.99/);
assert.match(rendered,/£35\.92/);
assert.match(invoiceHtml({...invoice,total:35.91}),/£35\.91/,'Existing stored totals must not be recomputed');
const src=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const customer=src('CustomerInvoicesScreen.tsx');
assert.match(customer,/money\(lineAmount\(line\)\)/);
assert.ok(customer.indexOf('onPress={()=>setPdfPreview(true)}')>customer.indexOf('Business & billing details'));
assert.equal((customer.match(/setPdfPreview\(true\)/g)||[]).length,1,'The only launch button belongs to the reachable issued invoice, not inside its preview');
assert.match(src('CustomerQuotesScreen.tsx'),/money\(lineAmount\(line\)\)/);
assert.match(src('TradeInvoicesScreen.tsx'),/vat_number:vatRate\?vatNumber\|\|null:null,customer_name:customerName/);
assert.match(src('TradeInvoicesScreen.tsx'),/vat_rate:vatRate,subtotal,discount_amount:discount,vat_amount:vat,total/);
console.log('PASS customer/trader line amounts, saved totals, reachable customer invoice preview, draft billing and VAT fields');

const {withRequestDeadline}=await import('../lib/requestDeadline.mjs');
assert.equal(await withRequestDeadline(()=>42,200,'deadline'),42);
await assert.rejects(withRequestDeadline(()=>new Promise(()=>{}),5,'deadline'),/deadline/);
await assert.rejects(withRequestDeadline(()=>{throw Error('auth failed');},100,'deadline'),/auth failed/);
const quote=src('CustomerQuotesScreen.tsx');
assert.match(quote,/reads\.current\.invalidate\(\);\s*setLoading\(false\);setRefreshing\(false\);/);
assert.match(quote,/createSingleFlight\(\)/);
assert.match(quote,/confirmedWrite<Delivered>/);
assert.match(quote,/\.eq\('customer_id',customerId\)\.eq\('decision','pending'\)/);
assert.match(quote,/verify:[\s\S]*\.eq\('id',proposal\.id\)\.eq\('customer_id',customerId\)\.maybeSingle\(/);
assert.match(quote,/accessibilityLabel="Retry loading quotes"/);
assert.match(quote,/row\.decision===decision&&\(row\.feedback\?\?null\)===submittedFeedback/);
console.log('PASS quote request deadlines and scoped lost-response reconciliation wiring');

for(const invalid of ['','1e3','12.345','-1','0x20','1,2,3'])assert.equal(documentPricePence(invalid),null);
assert.equal(documentPricePence('£1,234.50'),123450);assert.equal(documentPricePence('0'),0);
assert.equal(documentQuantity('1.5'),1.5);assert.equal(documentQuantity('1e2'),null);
assert.equal(quoteMarginCoach(100,'','30'),null);
assert.deepEqual(quoteMarginCoach(10,'1.00','30'),{cost:1,contribution:9,margin:90,target:1.43,change:-8.57});
assert.equal(civilDocumentDate('2027-02-30'),false);assert.equal(offsetDocumentDate('2028-02-28',1),'2028-02-29');assert.equal(ukDocumentToday(new Date('2027-06-30T23:30:00Z')),'2027-07-01');
