import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {specialistTools,specialistExamples,calculateSpecialist} from '../lib/specialistTools.mjs';
// Shared between the native and web repositories. This is a deterministic
// compatibility contract, not an independent accuracy reference or a frozen UI.
// For an intentional calculator change, review the changed outputs and update
// this contract in BOTH repositories using --print-digest; independent unit
// and physical validation remain necessary.
const expected='60cef990d84e36d5ab5d4c6fbc39ec1977353486b6b74af1296f5b5aaf646707';
const hash=createHash('sha256');
let scenarios=0,valid=0,invalid=0;
const write=(entry,values)=>{
 const r=calculateSpecialist(entry,values);
 // Normalise chart-size display precision to avoid immaterial floating-point
 // differences between runtimes; retain all displayed outputs and errors.
 const visual=r.visual?{title:r.visual.title,tracks:r.visual.tracks.map(t=>({label:t.label,segments:t.segments.map(s=>({...s,size:Number(s.size.toPrecision(10))}))}))}:null;
 hash.update(JSON.stringify([entry.id,values,r.error,r.results,visual])+'\n');
 scenarios++;if(r.error)invalid++;else valid++;
 return r;
};
assert.equal(specialistTools.length,130);
for(const tool of specialistTools){
 const baseline=specialistExamples(tool);assert.equal(write(tool,baseline).error,'',tool.id);
 for(let i=0;i<tool.fields.length;i++){
  if(!tool.fields[i].numeric)continue;
  for(const input of ['', '0','0.01','-1','100.125','999999','1e4'])write(tool,{...baseline,[i]:input});
 }
}
const digest=hash.digest('hex');
assert.equal(scenarios,3133);assert.equal(valid,1372);assert.equal(invalid,1761);
if(process.argv.includes('--print-digest'))console.log(digest);
else {assert.equal(digest,expected,'Specialist outputs changed: review and publish the same intentional contract on both native and web.');console.log('Specialist compatibility contract: '+scenarios+' scenarios, '+valid+' valid and '+invalid+' rejected outputs matched the shared digest.');}
