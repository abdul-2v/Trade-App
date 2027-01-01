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
const fractional=read('SUPPLIER','Description Qty Unit price Net','Fuel 35.125 £1.4799 £51.98','Subtotal £51.98','Total £51.98');
assert.equal(fractional.items[0].unitPrice,'1.4799');assert.equal(fractional.items[0].quantity,'35.125');assert.equal(fractional.items[0].arithmetic,'matches');
const parts=read('SUPPLIER','SKU Description Qty UOM Unit price Total','PIPE-22 Copper pipe 2.5 m £3.1250 £7.81','Total £7.81');
assert.equal(parts.items[0].sku,'PIPE-22');assert.equal(parts.items[0].unitOfMeasure,'m');assert.equal(parts.items[0].arithmetic,'matches');assert.equal(parts.items[0].unitPrice,'3.1250');
assert.equal(read('SUPPLIER','Quantity Description Unit Price Total','1 Test for 23 fields 1 $100.00','Total $100.00').items[0].arithmetic,'check');
assert.equal(read('SUPPLIER','Copper pipe 3 x £4 £12.00','Total £12.00').items[0].unitPrice,'4.00');
assert.equal(read('SUPPLIER','Description Qty Unit Price Total','Fuel 2 1.33333 2.67','Total £2.67').items.length,0);
for(let i=1;i<=400;i++){
 const q=1000+i*97,u=10000+i*31,p=Number((BigInt(q)*BigInt(u)+50000n)/100000n),quantity=(q/1000).toFixed(3),unit=(u/10000).toFixed(4);
 const good=read('SUPPLIER','Description Qty Unit price Total',`Bulk timber ${quantity} ${unit} ${fmt(p)}`,'Total £'+fmt(p));
 assert.equal(good.items[0].unitPrice,unit);assert.equal(good.items[0].arithmetic,'matches');
 const bad=read('SUPPLIER','Description Qty Unit price Total',`Bulk timber ${quantity} ${unit} ${fmt(p+3)}`,'Total £'+fmt(p+3));
 assert.equal(bad.items[0].arithmetic,'check');
}
console.log('PASS 400 high-precision unit-rate and fractional-quantity fixtures and 400 deliberately wrong extensions; SKU/UOM columns and integer unit price.');
const publicLike=read('CONTOSO LTD. INVOICE','INVOICE: INV-100','DATE: 11/15/2019','QUANTITY DESCRIPTION UNIT PRICE TOTAL','1 Test item 1 $100.00','SUBTOTAL $100.00','SALES TAX $10.00','TOTAL $110.00','PREVIOUS BALANCE $500.00','TOTAL DUE $610.00');
assert.equal(publicLike.supplier,'CONTOSO LTD.');assert.equal(publicLike.items.length,1);assert.equal(publicLike.items[0].arithmetic,'check');assert.equal(publicLike.total,'110.00');assert.equal(publicLike.balanceDue,'610.00');assert.equal(publicLike.paidAmount,'');
