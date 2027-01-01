// Only use rows already scoped by the authenticated owner, actual payment date
// and amount. A same-amount payment is not necessarily the same transaction.
const clean=v=>String(v??'').normalize('NFKC').trim().toLowerCase();
const compact=v=>clean(v).replace(/[^\p{L}\p{N}]/gu,'');
export function receiptExpenseMatches(draft,rows){
 const supplier=compact(draft?.supplier),reference=clean(draft?.reference),refCompact=compact(reference);
 const same=[],possible=[];
 if(!supplier||!Array.isArray(rows))return {same,possible};
 for(const row of rows){
  if(typeof row?.id!=='string'||typeof row.description!=='string')continue;
  const parts=row.description.split(' · '),oldSupplier=compact(parts[0]);
  const scanned=['receipt','supplier invoice'].includes(clean(parts[1]));
  if(oldSupplier!==supplier)continue;
  const priorRef=clean(parts.find((part,i)=>i>=2&&/^Ref\s+/i.test(part))?.replace(/^Ref\s+/i,''));
  if(scanned&&reference&&priorRef&&reference===priorRef)same.push(row.id);
  else if(!reference||!priorRef||refCompact&&refCompact===compact(priorRef))possible.push(row.id);
 }
 return {same:[...new Set(same)].sort(),possible:[...new Set(possible)].sort()};
}
