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

// Explicit engineering dimensions and precise billing calculations.
const result=(id,d,label)=>calc(id,d).results.find(r=>r.label===label)?.value;
assert.equal(result('fault',{previous:'P0300, U0100-00',codes:'p0300;U0100:00;P0300'},'Unique codes in current scan'),'2');
assert.match(calc('fault',{previous:'NONE, P0300',codes:'NONE'}).error,/NONE alone/);
assert.match(calc('fault',{previous:'not-a-code',codes:'NONE'}).error,/actual P\/B\/C\/U/);
assert.equal(result('compression',{readings:'0,150,145',unit:'psi'},'Spread relative to highest'),'100 %');
assert.equal(result('compression',{readings:'0,0',unit:'psi'},'Spread relative to highest'),'Unavailable: all readings zero');
assert.ok(calc('compression',{readings:'100,150',unit:'unknown'}).error);
assert.ok(calc('tyre',{...automotiveExamples.tyre,width:'0'}).error);
assert.ok(calc('tyre',{...automotiveExamples.tyre,aspect:'1200'}).error);
assert.ok(calc('wheel',{...automotiveExamples.wheel,offset:'-999'}).error);
assert.ok(calc('battery',{rest:'400',crank:'30',running:'40'}).error);
assert.equal(result('parts',{qty:'3',price:'19.95'},'Total part cost'),'59.85 GBP');
assert.ok(calc('parts',{qty:'1.5',price:'10'}).error);
assert.ok(calc('parts',{qty:'3',price:'10.005'}).error);
assert.equal(result('cost',{hours:'1.5',rate:'19.95',costRate:'10.10',parts:'0.05',markup:'10',extras:'0.01'},'Quoted total before VAT'),'30 GBP');
assert.equal(result('cost',{hours:'0.0',rate:'0',costRate:'0',parts:'0',markup:'0',extras:'0'},'Gross margin'),'Unavailable with zero revenue');
assert.equal(result('compare',{priceA:'100',priceB:'150',scopeA:'Repair A',scopeB:'Repair B',vatA:'Confirmed total',vatB:'Confirmed total'},'Compare scope and total first').includes('no best-value recommendation'),true);
assert.equal(result('compare',{priceA:'100',priceB:'150',scopeA:'Same work',scopeB:'same  work',vatA:'Confirmed total',vatB:'Confirmed total'},'Lower entered total for matching stated scope'),'Quote A');
assert.match(result('pressure',{pressure:'30',target:'32',vehicleClass:'Car / light van',tread:'1.2'},'Tread reference'),/Below 1.6/);
assert.match(result('pressure',{pressure:'30',target:'32',tread:'1.2'},'Tread reference'),/vary by vehicle class/);
const electric={distance:'100',powerMode:'Electric (mi/kWh)',efficiency:'4',tariff:'0.30',chargingOverhead:'10'};
assert.equal(result('journey',electric,'Estimated charger energy'),'27.5 kWh');
assert.equal(result('journey',electric,'Estimated journey cost'),'8.25 GBP');
assert.equal(result('journey',electric,'If efficiency is 10% lower'),'9.17 GBP');
const annual={...electric,miles:'10000',insurance:'500',tax:'200',maintenance:'300',depreciation:'500'};
assert.equal(result('annual-cost',annual,'Annual total'),'2325 GBP');
assert.ok(calc('journey',{...electric,efficiency:'0'}).error);
const {fieldsForAutomotive}=await import('../lib/automotive.mjs');
assert.ok(!fieldsForAutomotive(customerTools.find(t=>t.id==='journey'),electric).some(f=>f.key==='mpg'));
assert.ok(!fieldsForAutomotive(customerTools.find(t=>t.id==='journey'),{}).some(f=>f.key==='tariff'));
for(let i=1;i<=300;i++){
 const metres=i*5,litres=i/3+1,mi=metres/1.609344;
 const a=calc('fuel',{distance:mi.toFixed(5),litres:litres.toFixed(5),cost:'0'});
 assert.equal(a.error,''); const mpg=Number(a.results.find(x=>x.label==='UK miles per gallon').value.split(' ')[0]);
 assert(Math.abs(mpg-mi*4.54609/litres)<.011);
}
console.log('Automotive intelligence: actual OBD formats, zero cylinder readings, guarded dimensions, pence rounding, VAT/scope comparability, vehicle-class tread reference, 300 MPG fixtures and explicit EV charger scenarios passed.');
