import assert from 'node:assert/strict';
import {saveInnovation,getInnovation,deleteInnovation,makeInnovationMaterialKit,listInnovationJobs,searchRecallAlerts,searchInnovationSpecialists,recallWatchOnOpen,matchSurplusOffers} from '../lib/innovationRepo.mjs';
const uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id='11111111-1111-4111-8111-111111111111';
const tables={tradar_innovation_records:[],trade_material_kits:[],jobs:[{id:'a',customer_id:uid,updated_at:'2027-01-01'}],urgent_requests:[{id:'b',accepted_tradesperson_id:uid,updated_at:'2027-01-02'}]};
let lostAck=false;
class Query{
 constructor(table){this.table=table;this.filters=[];this.op='read';this.one=false;}
 select(){return this}eq(k,v){this.filters.push(r=>r[k]===v);return this}order(){return this}limit(){return this}maybeSingle(){this.one=true;return this}single(){this.one=true;return this}insert(row){this.op='insert';this.row=row;return this}update(row){this.op='update';this.row=row;return this}delete(){this.op='delete';return this}
 then(resolve,reject){try{let all=tables[this.table],rows=all.filter(r=>this.filters.every(f=>f(r)));if(this.op==='insert'){if(all.some(x=>x.id===this.row.id))return Promise.resolve({error:{code:'23505',message:'duplicate'}}).then(resolve,reject);const row={revision:1,...this.row};all.push(row);rows=[row];if(lostAck){lostAck=false;throw Error('network acknowledgement lost');}}if(this.op==='update')for(const row of rows){Object.assign(row,this.row);row.revision++}if(this.op==='delete')for(const row of rows)all.splice(all.indexOf(row),1);return Promise.resolve({data:structuredClone(this.one?rows[0]??null:rows),error:null}).then(resolve,reject)}catch(e){return Promise.reject(e).then(resolve,reject)}}
}
const db={from:t=>new Query(t),rpc:async(name,args)=>({data:[{trader_id:other,trade:args.p_trade}],error:null})};
const draft={material:'Tiles',surface:'Floor',length:'4',width:'3',coverage:'2',waste:'10'};
lostAck=true;const first=await saveInnovation(db,uid,'tradesperson','room',draft,null,id);
assert.equal(first.id,id);assert.equal(tables.tradar_innovation_records.length,1);
const updated=await saveInnovation(db,uid,'tradesperson','room',{...draft,width:'4'},first);
assert.equal(updated.revision,2);
await assert.rejects(saveInnovation(db,uid,'tradesperson','room',{...draft,width:'10'},first));
assert.equal((await getInnovation(db,uid,'tradesperson',id)).payload.width,'4');
await assert.rejects(getInnovation(db,uid,'customer',id));
await assert.rejects(deleteInnovation(db,other,'tradesperson',updated));
await assert.rejects(saveInnovation(db,uid,'customer','supplier',{order:'a,1,1',delivery:'a,1',invoice:'a,1,1'},null));
const made=await makeInnovationMaterialKit(db,uid,updated),again=await makeInnovationMaterialKit(db,uid,updated);
assert.equal(made.created,true);assert.equal(again.created,false);assert.equal(tables.trade_material_kits.length,1);assert.equal(made.record.items[0].qty,9);assert.equal(made.record.items[0].quantity_confirmed,false);
assert.equal((await listInnovationJobs(db,uid,'tradesperson'))[0].source,'urgent');
let requests=0;const fetcher=async url=>{requests++;assert.ok(url.startsWith('https://www.gov.uk/api/search.json?'));assert.ok(!url.includes('SECRET-SERIAL'));return {ok:true,json:async()=>({results:[{link:'/product-safety-alerts-reports-recalls/example',title:'Example',description:'Example alert',public_timestamp:'2026-12-21T00:00:00Z'},{link:'https://other.example/malicious',title:'reject'}]})}};
assert.equal((await searchRecallAlerts('Bosch','MODEL1',fetcher)).length,1);
const watchedDb={from(){return {select(){return this},eq(){return this},order(){return this},limit(){return Promise.resolve({data:[{id,brand:'Bosch',model:'MODEL1',watch:'On',serial:'SECRET-SERIAL'},{id:other,brand:'Off',model:'ABC',watch:'Off'}]})}}}};
const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
assert.equal((await recallWatchOnOpen(watchedDb,uid,'customer',storage,fetcher)).length,1);
await recallWatchOnOpen(watchedDb,uid,'customer',storage,fetcher);assert.equal(requests,2,'manual and opt-in daily lookup only, cached second watch');
await assert.rejects(searchInnovationSpecialists(db,'LE5 5AA','Plumber',async()=>{throw Error('should not send full postcode')}));
const trades=await searchInnovationSpecialists(db,'LE5','Plumber',async url=>({ok:url.endsWith('/LE5'),json:async()=>({result:{latitude:52.641234,longitude:-1.12345}})}));
assert.equal(trades.lat,52.64);assert.equal(trades.lng,-1.12);assert.equal(trades.rows[0].trade,'Plumber');
assert.equal(matchSurplusOffers([{product:'Different'},{product:'ABC-123'}],[{product:'abc123',kit:'Job'}])[0].matchingNeeds.length,1);
console.log('Innovation repo CAS, lost acknowledgements, materials idempotence, urgent links, recall query, cache and public search passed (synthetic backend).');

// Search by product/SKU and approximate area together without losing exact material-need matches.
const surplusFixtures=[{product:'ABC-123 Tiles',area:'LE5',record_id:'a'},{product:'ABC-123 Tiles',area:'CV1',record_id:'b'},{product:'Decorative trim',area:'LE5',record_id:'c'}];
assert.deepEqual(matchSurplusOffers(surplusFixtures,[],{area:' le5 ',product:'abc123'}).map(x=>x.record_id),['a']);
assert.deepEqual(matchSurplusOffers(surplusFixtures,[],{product:'TRIM'}).map(x=>x.record_id),['c']);
assert.equal(matchSurplusOffers(surplusFixtures,[{product:'ABC123 Tiles',kit:'Job'}],{area:'LE5'})[0].matchingNeeds.length,1);
assert.equal(matchSurplusOffers(surplusFixtures,[],{area:'NOPE'}).length,0);
assert.equal(matchSurplusOffers(surplusFixtures,[],{product:'',area:''}).length,3);
