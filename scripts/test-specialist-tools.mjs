import assert from 'node:assert/strict';
import {specialistCategories as categories,specialistTools as tools,specialistCount,searchSpecialistTools,hasSpecialistCalculation as has,calculateSpecialist as calculate,specialistReport} from '../lib/specialistTools.mjs';
assert.equal(categories.length,26);
assert.equal(specialistCount,130);
assert.equal(new Set(tools.map(t=>t.id)).size,130);
assert.ok(categories.every(c=>c.tools.length===5));
assert.ok(tools.every(t=>t.fields.length>=3&&t.fields.every(f=>f.label)));
assert.ok(searchSpecialistTools('mechanic').length>=5);
assert.ok(searchSpecialistTools('grout').some(t=>t.id==='tiler-3'));
assert.equal(searchSpecialistTools('qzxnosuchtool').length,0);
assert.equal(tools.filter(t=>has(t.id)).length,51);
const lookup=id=>tools.find(t=>t.id===id);
const run=(id,values)=>calculate(lookup(id),values);
const tests=[
 ['builder-4',{0:'5',1:'4',2:'0.15',3:'10'},'3.3'],
 ['painter-decorator-2',{0:'60',1:'10',2:'2',3:'5',4:'10'},'3'],
 ['landscaper-1',{0:'18',1:'5',2:'10'},'4'],
 ['groundworker-1',{0:'2',1:'3',2:'1',3:'4',4:'25'},'2'],
 ['mechanic-5',{1:'45000',2:'40000',3:'10000'},'5000'],
 ['mechanic-2',{1:'P0300, P0100',2:'P0300, P0420'},'P0420'],
 ['plumber-4',{1:'2, 3, 1.5',2:'3'},'3'],
 ['locksmith-2',{1:'35',2:'45'},'80'],
 ['tiler-1',{0:'2460',1:'600',2:'3'},'324 mm edge cuts · 3 full interior tiles'],
 ['handyman-1',{0:'120',1:'15',2:'45,40,15,40'},'3'],
 ['engineer-4',{0:'10,20',1:'0.2,0.3',2:'0.1,0.2'},'30.5'],
 ['hvac-engineer-4',{1:'2',2:'300',3:'200',4:'3'},'6'],
 ['other-2',{0:'100',1:'101',2:'99',3:'150',4:'152',5:'150',6:'180',7:'181'},'2'],
 ['welder-2',{0:'5',1:'2',2:'7.85'},'0.2']
];
for(const [id,values,expected] of tests){
 const r=run(id,values);assert.equal(r.error,'',id);assert.ok(r.results.some(x=>x.value===expected),id+' '+JSON.stringify(r));
}
for(const tool of tools.filter(t=>has(t.id))){
 const empty=calculate(tool,{});assert.ok(empty.error,tool.id+' rejects empty inputs');
}
assert.ok(run('builder-4',{0:'4',1:'2',2:'-1',3:'0'}).error);
assert.ok(run('plumber-4',{1:'2,3',2:'0'}).error);
assert.ok(run('tiler-1',{0:'300',1:'600',2:'3'}).error);
assert.ok(run('engineer-4',{0:'1,2',1:'1',2:'1'}).error);
assert.match(specialistReport(lookup('mechanic-1'),{0:'Vehicle A',2:'Observed leak'},'Follow up'),/Vehicle A[\s\S]*Observed leak[\s\S]*Follow up/);
console.log('Specialist tools: 26 categories, 130 unique worksheets, 51 calculation engines, representative calculations, validation and reporting passed.');
