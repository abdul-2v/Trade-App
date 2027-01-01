import assert from 'node:assert/strict';
import {specialistCategories as categories,specialistTools as tools,specialistCount,searchSpecialistTools,hasSpecialistCalculation as has,calculateSpecialist as calculate,specialistExamples as examples,specialistReport} from '../lib/specialistTools.mjs';
assert.equal(categories.length,26);
assert.equal(specialistCount,130);
assert.equal(new Set(tools.map(t=>t.id)).size,130);
assert.ok(categories.every(c=>c.tools.length===5));
assert.ok(tools.every(t=>t.fields.length&&t.fields.every(f=>f.label&&f.example)&&has(t.id)&&t.type));
let visuals=0;
for(const tool of tools){
 const r=calculate(tool,examples(tool));
 assert.equal(r.error,'',tool.id);
 assert.ok(r.results.length,tool.id+' returns an output');
 assert.ok(r.results.every(r=>r.label&&r.value&&!/NaN|Infinity/.test(r.value)),tool.id);
 assert.ok(calculate(tool,{}).error,tool.id+' rejects blank inputs');
 if(r.visual){visuals++;assert.ok(r.visual.tracks.length);for(const track of r.visual.tracks)assert.ok(track.segments.every(s=>s.size>0&&Number.isFinite(s.size)&&s.label));}
}
assert.ok(visuals>=60);
assert.ok(searchSpecialistTools('mechanic').length>=5);
assert.ok(searchSpecialistTools('grout').some(t=>t.id==='tiler-3'));
assert.equal(searchSpecialistTools('qzxnosuchtool').length,0);
const find=id=>tools.find(t=>t.id===id);
const run=(id,input)=>calculate(find(id),input);
const expected=[
 ['builder-4',{0:'5',1:'4',2:'0.15',3:'10'},'3.3'],
 ['plumber-1',{0:'10',1:'24',2:'80'},'25'],
 ['carpenter-1',{0:'1200, 800, 1350, 600, 950',1:'2400',2:'3'},'3'],
 ['tiler-1',{0:'2460',1:'600',2:'3'},'324'],
 ['landscaper-1',{0:'18',1:'5',2:'10'},'4'],
 ['heating-1',{0:'1500',1:'1200',2:'1800'},'-300'],
 ['mechanic-5',{0:'45000',1:'40000',2:'10000',3:'12000'},'5000'],
 ['handyman-4',{0:'300, 450, 300',1:'80',2:'1800'},'445, 900, 1355'],
 ['painter-decorator-2',{0:'13',1:'2.5',2:'29',3:'5',4:'48'},'144'],
 ['multi-trade-2',{0:'0',1:'12,3,8',2:'25'},'-2'],
 ['plasterer-2',{0:'2403',1:'1200',2:'3'},'None'],
 ['tiler-5',{0:'S12-C3, S12-C4',1:'S12-C3, S15-C3'},'S15-C3']
];
for(const [id,v,want] of expected){const r=run(id,v);assert.equal(r.error,'',id);assert.ok(r.results.some(x=>x.value===want),id+' '+JSON.stringify(r));}
assert.ok(run('builder-4',{0:'4',1:'2',2:'-1',3:'0'}).error);
assert.ok(run('carpenter-1',{0:'2500',1:'2400',2:'3'}).error);
assert.ok(run('handyman-4',{0:'1000, 1000',1:'100',2:'1800'}).error);
assert.ok(run('mechanic-5',{0:'30000',1:'40000',2:'10000',3:'12000'}).error);
assert.match(specialistReport(find('builder-4'),examples(find('builder-4'))),/Order volume \(m³\): 3.3/);
console.log('Passed: 130 functional tools across 26 trades, '+visuals+' visual results, validation, representative calculations and export.');

await import('./test-pattern-stock.mjs');

await import('./test-fit-bounds.mjs');

await import('./test-specialist-parity-contract.mjs');
