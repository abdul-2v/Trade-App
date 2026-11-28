import assert from 'node:assert/strict';
import {learnedWork} from '../lib/learnedWork.mjs';
const row=(price,description='Fit radiator')=>({kind:'labour',description,quantity:1,unit_price:price,unit:'job'});
const result=learnedWork([{created_at:'2026-11-28',items:[row(120),row(999)]},{created_at:'2026-11-27',items:[row(80,'fit  radiator')]},{status:'draft',items:[row(999)]},{items:[row(''),row(-1),row(Infinity),null]}]);
assert.equal(result.length,1);assert.equal(result[0].count,2);assert.equal(result[0].typicalPrice,100);assert.equal(result[0].line.unit_price,120);
assert.deepEqual(learnedWork(null),[]);
console.log('Owner history learning, median, duplicate lines and invalid input checks passed');
