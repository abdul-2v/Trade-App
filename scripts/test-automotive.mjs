import assert from 'node:assert/strict';
import {mechanicTools,customerTools,groups,automotiveExamples,automotiveCalculate as calc,validateVehicle,validateRecord,dueItems,calendarReminder,recordText,sumRunning} from '../lib/automotive.mjs';
assert.equal(mechanicTools.length,15);assert.equal(customerTools.length,17);
for(const [role,tools] of [['mechanic',mechanicTools],['customer',customerTools]]){
 assert.equal(groups[role].length,8);
 const ids=groups[role].flatMap(x=>x.slice(1));
 for(const t of tools)assert.ok(ids.includes(t.id),role+' '+t.id);
 assert.equal(new Set(tools.map(t=>t.id)).size,tools.length);
}
const test=(id,input,value)=>{const r=calc(id,input);assert.equal(r.error,'',id);assert.ok(r.results.some(x=>x.value===value),id+' '+JSON.stringify(r));};
test('fuel',{distance:'100',litres:'10',cost:'15'},'45.46 mpg');
test('tyre',{width:'205',aspect:'55',rim:'16',width2:'205',aspect2:'55',rim2:'16',speed:'60'},'0 %');
test('wheel',{width:'7',offset:'40',width2:'8',offset2:'40'},'12.7 mm');
test('compression',{readings:'150,145,135,150',unit:'psi'},'10 %');
test('battery',{rest:'12.5',crank:'10',running:'14'},'2.5 V');
test('cost',{hours:'2',rate:'60',costRate:'20',parts:'100',markup:'20',extras:'0'},'100 GBP');
test('parts',{qty:'3',price:'4'},'12 GBP');
test('running',{cost:'31.50'},'31.5 GBP');
test('compare',{priceA:'100',priceB:'150'},'50 GBP');
test('pressure',{pressure:'32',target:'35'},'-3 psi');
assert.ok(calc('fuel',{distance:'0',litres:'10',cost:'15'}).error);
assert.ok(calc('compression',{readings:'10,0'}).error);
assert.throws(()=>validateVehicle({make:'Ford',model:'Focus',mot_due:'2026-02-30'}));
assert.equal(validateVehicle({make:' Ford ',model:'Focus',year:'2020'}).make,'Ford');
assert.throws(()=>validateRecord(mechanicTools.find(t=>t.id==='tyre'),{}));
assert.equal(sumRunning([{kind:'running',data:{cost:'20'}},{kind:'running',data:{cost:'15'}},{kind:'fuel',data:{cost:'100'}}]),35);
assert.equal(dueItems({mot_due:'2026-01-01'},[],'2026-12-18')[0].status,'Overdue');
assert.ok(calendarReminder('MOT','2027-01-01').includes('TRIGGER:-P2D'));
assert.match(recordText(mechanicTools[0],{make:'Ford',model:'Focus'},{check0:'Attention',notes:'Check with owner'}),/Tyres & wheels: Attention/);
test('fault',{previous:'P0300, P0100',codes:'P0300, P0420'},'P0420');
test('journey',{distance:'100',mpg:'45.4609',price:'1.5'},'15 GBP');
test('annual-cost',{miles:'10000',mpg:'45.4609',price:'1.5',insurance:'500',tax:'200',maintenance:'300'},'2500 GBP');
for(const t of [...mechanicTools,...customerTools].filter(t=>t.calc)){const r=calc(t.calc,automotiveExamples[t.calc]);assert.equal(r.error,'',t.id);assert.ok(r.results.length);}
console.log('Automotive toolkit: 15 mechanic and 17 customer tools, all live calculation examples, dates, reports and reminders passed.');

import "./test-automotive-sync.mjs";

import "./test-automotive-hook.mjs";
