import assert from 'node:assert/strict';
import {linePence,documentPercentPence,documentTotalsFit} from '../lib/documentMoney.mjs';
let seed=8133;const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
for(let i=0;i<5000;i++){const amount=Math.floor(rng()*999999999999),bp=Math.floor(rng()*10001);const exact=Number((BigInt(amount)*BigInt(bp)+5000n)/10000n);assert.equal(documentPercentPence(amount,bp),exact);}
assert.equal(documentPercentPence(5,1000),1);assert.equal(documentPercentPence(1,5000),1);
assert.equal(documentPercentPence(1,10001),null);assert.equal(documentPercentPence(-1,500),null);
assert(documentTotalsFit(9999999999.99,0,123.45));assert(!documentTotalsFit(10000000000));assert(!documentTotalsFit(1.999));
assert.equal(linePence({quantity:'1.5',unit_price:'19.95'}),2993);
console.log('Exact document percentage pence: 5,000 independent BigInt comparisons; half-penny and numeric(12,2) bounds passed.');
