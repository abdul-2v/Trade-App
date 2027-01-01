// Compare complete, independently observed readings. Do not combine rows
// from different engines into an invented invoice. Disagreeing fields remain
// blank in the shared parser, while the selected source's geometry stays intact.
import {parseReceipt,receiptReview} from './receiptScanner.mjs';
const valid=lines=>Array.isArray(lines)&&lines.length<=1000&&lines.some(l=>typeof l?.text==='string'&&l.text.trim());
const keys={total:'total-conflict',vat:'vat-conflict',subtotal:'subtotal-conflict',paidAmount:'paid-conflict',balanceDue:'due-conflict',discount:'discount-conflict',date:'date-conflict',paymentDate:'paymentDate-conflict',currency:'currency-conflict',supplier:'supplier-conflict',reference:'reference-conflict'};
const norm=(key,value)=>key==='supplier'||key==='reference'?String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,''):String(value||'');
function assess(lines){
 if(!valid(lines))return null;
 const draft=parseReceipt(lines),issues=receiptReview(draft).filter(s=>!s.includes('sterling expense'));
 const score=(draft.total?28:0)+(draft.supplier?5:0)+(draft.date?5:0)+(draft.reference?3:0)+(draft.currency?2:0)+[draft.vat,draft.subtotal,draft.paidAmount,draft.balanceDue].filter(Boolean).length*3+Math.min(8,draft.items.length)-issues.length*4;
 return {draft,score,issues};
}
export function needsSecondReceiptReading(lines){
 const a=assess(lines);return !a||!a.draft.total||(!a.draft.supplier&&!a.draft.date)||lines.length<3||a.issues.some(s=>/reconcile|exceeds/.test(s));
}
export function compareReceiptReadings(primary,alternate){
 const a=assess(primary),b=assess(alternate);
 if(!a)return b?alternate:[];
 if(!b)return primary;
 const flags=new Set([...primary,...alternate].flatMap(o=>[o.reviewWarning,...(Array.isArray(o.reviewWarnings)?o.reviewWarnings:[])].filter(Boolean)));
 // An internally contradictory native read is evidence of uncertainty even
 // when its parser correctly leaves the field blank.
 const conflicts={'total':'total-conflict','VAT':'vat-conflict','subtotal':'subtotal-conflict','payment amount':'paid-conflict','outstanding amount':'due-conflict','discount':'discount-conflict'};
 for(const draft of [a.draft,b.draft])for(const [label,flag] of Object.entries(conflicts))if(draft.warnings.some(w=>w.startsWith('Conflicting '+label+' readings')))flags.add(flag);
 for(const [key,flag] of Object.entries(keys)){
  const x=norm(key,a.draft[key]),y=norm(key,b.draft[key]);
  if(x&&y&&x!==y)flags.add(flag);
 }
 if(a.draft.unsupported||b.draft.unsupported)flags.add('unsupported-document');
 // Preserve the whole reading with the stronger evidence. Never lift one
 // isolated value out of an alternate scan that contradicts the same field.
 const chosen=b.score>a.score+2?alternate:primary;
 return chosen.map((row,i)=>i===0?{...row,reviewWarnings:[...flags]}:row);
}
