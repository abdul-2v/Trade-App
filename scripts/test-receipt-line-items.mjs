import assert from 'node:assert/strict';
import {parseReceipt,receiptItemReconciliation} from '../lib/receiptScanner.mjs';
const read=(...lines)=>parseReceipt(lines.map(text=>({text})));
const fmt=p=>(p/100).toFixed(2);
const receipt=read('NORTHFIELD TRADE','Receipt no: 77A','Pipe couplers','2 x £4.25 £8.50','TOTAL £8.50');
assert.equal(receipt.items[0].name,'Pipe couplers');assert.equal(receipt.items[0].quantity,'2');assert.equal(receipt.items[0].unitPrice,'4.25');assert.equal(receipt.items[0].arithmetic,'matches');assert.deepEqual(receiptItemReconciliation(receipt.items,receipt.subtotal,receipt.total),{status:'gross',sum:'8.50'});
const bad=read('NORTHFIELD TRADE','Pipe couplers 2 x £4.25 £9.50','TOTAL £9.50');assert.equal(bad.items[0].arithmetic,'check');assert.match(bad.warnings.join(' '),/Check the printed quantity/);
const unknown=read('NORTHFIELD TRADE','Copper pipe 7.00 8.40','TOTAL £8.40');assert.equal(unknown.items.length,0);assert.match(unknown.warnings.join(' '),/could not be reliably separated/);
const malformed=read('NORTHFIELD TRADE','Description Qty Unit Price VAT Amount Gross','Copper pipe 4 6.50 6.00','TOTAL £6.00');assert.equal(malformed.items.length,0);
const metadata=read('NORTHFIELD TRADE','Bank account 12.00','Sort code 12.34','Tel 123.45','TOTAL £22.00');assert.equal(metadata.items.length,0);
// Synthetic invoice fixtures: exact quantities, net/VAT/gross and descriptions,
// with mixed rates and deliberate line-extension errors. No actual OCR claim.
for(let i=1;i<=300;i++){
 const qty=1+i%30,unit=100+i*7,net=qty*unit,rate=i%3===0?0:i%3===1?5:20,vat=Math.round(net*rate/100),gross=net+vat;
 const doc=read('WILLOW BUILDING LTD','TAX INVOICE','Description Qty Unit price Net VAT rate VAT amount Gross',`Copper pipe ${qty} ${fmt(unit)} ${fmt(net)} ${rate}% ${fmt(vat)} ${fmt(gross)}`,`Subtotal £${fmt(net)}`,`VAT £${fmt(vat)}`,`TOTAL £${fmt(gross)}`);
 assert.equal(doc.items.length,1);const item=doc.items[0];assert.equal(item.name,'Copper pipe');assert.equal(item.quantity,String(qty));assert.equal(item.unitPrice,fmt(unit));assert.equal(item.netAmount,fmt(net));assert.equal(item.vatAmount,fmt(vat));assert.equal(item.amount,fmt(gross));assert.equal(item.arithmetic,'matches');assert.equal(receiptItemReconciliation(doc.items,doc.subtotal,doc.total).status,'gross');
 const broken=read('WILLOW BUILDING LTD','Description Qty Unit price Net VAT rate VAT amount Gross',`Copper pipe ${qty} ${fmt(unit)} ${fmt(net)} ${rate}% ${fmt(vat+3)} ${fmt(gross)}`,`TOTAL £${fmt(gross)}`);
 assert.equal(broken.items[0].arithmetic,'check');
}
console.log('PASS 300 structured invoice lines (exact quantity, price, net, VAT, gross) and 300 conflicting lines flagged; split thermal receipt, header and metadata guards.');
const dense=read('Supplier: Willow Building Ltd','TAX INVOICE','Invoice date: 12/12/2026 Due date: 01/01/2027 Payment date: 15/12/2026','Gross total £15.00');
assert.equal(dense.date,'2026-12-12');assert.equal(dense.paymentDate,'2026-12-15');assert.equal(dense.total,'15.00');assert.equal(dense.supplier,'Willow Building Ltd');
assert.equal(read('TAX INVOICE','Due date: 01/01/2027','TOTAL £15.00').date,'');
assert.equal(read('Supplier: One Ltd','Seller: Two Ltd','TOTAL £15.00').supplier,'');
assert.equal(read('TAX INVOICE','TOTAL INCL. VAT £15.00').total,'15.00');
assert.equal(receiptItemReconciliation([{amount:'1.00',basis:'net'},{amount:'2.00',basis:'gross'}],'3.00','3.00').status,'check');
