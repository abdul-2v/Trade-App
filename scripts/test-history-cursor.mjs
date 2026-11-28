import assert from 'node:assert/strict';
import {historyBefore,compareHistory,mergeHistory} from '../lib/historyCursor.mjs';
const stamp='2026-11-28T14:00:00.123456+00:00';
const rows=Array.from({length:120},(_,i)=>({id:i+1,created_at:stamp}));
let page=rows.slice(-50),all=page.slice();
while(page.length===50){const cursor=page[0];assert.match(historyBefore(cursor),/id\.lt\./);page=rows.filter(r=>compareHistory(r,cursor)<0).slice(-50);all=[...page,...all];}
assert.deepEqual(all,rows);
assert.ok(compareHistory({id:99,created_at:'2026-11-28T14:00:00.123455Z'},rows[0])<0);
assert.ok(compareHistory({id:'999999999999999999',created_at:stamp},{id:'1000000000000000000',created_at:stamp})<0);
for(const bad of ['1),id.gt.0','9223372036854775808','01','-1'])assert.throws(()=>historyBefore({id:bad,created_at:stamp}));
assert.throws(()=>historyBefore({id:1,created_at:stamp+',id.gt.0'}));
const next=Array.from({length:50},(_,i)=>({id:i+81,created_at:stamp}));
assert.equal(mergeHistory(rows,next).rows.length,130);
assert.equal(mergeHistory(rows,[...next.map(x=>({...x,id:x.id+200}))]).rows.length,50);
assert.equal(mergeHistory(rows,next,50,60).trimmed,true);
console.log('History cursor ties, precision, malformed input, overlap and bounded refresh tests passed');
