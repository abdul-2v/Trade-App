import assert from 'node:assert/strict';
import {explicitLength,lengthUnitForLabel} from '../lib/measurementUnits.mjs';
import {calculateSpecialist,specialistTools} from '../lib/specialistTools.mjs';
assert.equal(lengthUnitForLabel('Cut lengths (m, comma separated)'),'m');
assert.equal(lengthUnitForLabel('Pack coverage (m²)'),null);assert.equal(lengthUnitForLabel('Flow (L/min)'),null);assert.equal(lengthUnitForLabel('Energy (kWh)'),null);
assert.equal(explicitLength('120 cm','mm').value,1200);
assert.equal(explicitLength('6 ft 2 1/2 in','mm').value,1892.3);assert.equal(explicitLength('6′2″','mm').value,1879.6);
assert.equal(explicitLength('1/16 in','m').value,.001588);assert.equal(explicitLength('-1/16 in','m').value,-.001588);
assert.equal(explicitLength('4 feet','m').value,1.2192);assert.equal(explicitLength('15 mm','mm').value,15);assert.equal(explicitLength('1200','mm'),null);
assert.throws(()=>explicitLength('6ft 12in','mm'));assert.throws(()=>explicitLength('6.5ft 2in','mm'));assert.throws(()=>explicitLength('1/0 in','mm'));assert.throws(()=>explicitLength('2 m²','mm'));
const run=(id,vals)=>calculateSpecialist(specialistTools.find(t=>t.id===id),vals);
const cut=run('plumber-2',{0:'120 cm, 31 1/2 in',1:'2.1 m',2:'3 mm'});
assert.equal(cut.error,'');assert.equal(cut.results[0].value,'1');assert.match(cut.results.find(r=>r.label==='Converted inputs').value,/1.2, 0.8001 m/);
assert.match(cut.results.find(r=>r.label==='Cut allocation').value,/0.8001/);
assert.equal(run('carpenter-2',{0:'83.8 cm',1:'1.988 m',2:'826 mm',3:'1981 mm',4:'3mm',5:'5mm'}).results[0].value,'6');
assert.match(run('builder-1',{0:'6 m',1:'2.4 m',2:'2.1 m²',3:'1.5',4:'10'}).error,/Openings/);
assert.match(run('electrician-3',{0:'50W',1:'8',2:'12',3:'6',4:'.28'}).error,/Existing watts/);
let covered=0;for(const tool of specialistTools){if(tool.fields.some(f=>lengthUnitForLabel(f.label)))covered++;}
console.log(covered+' specialist tools accept explicit linear unit suffixes; metric/imperial fractions, exact ties, lists and incompatible units verified.');
