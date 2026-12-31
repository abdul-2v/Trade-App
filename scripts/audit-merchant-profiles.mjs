import fs from 'node:fs';
import {classifyMerchant} from '../lib/merchantRelevance.mjs';
import {merchantFields} from '../lib/merchantProfile.mjs';
import {createMerchantResearch} from '../lib/merchantResearch.mjs';
const files=['TradeSupplierDirectory','TradeSupplierDirectoryNorth','TradeSupplierDirectoryEastSouth','TradeSupplierDirectoryOuter'];
const data=JSON.parse(fs.readFileSync(new URL('../data/merchant-research.json',import.meta.url),'utf8'));
const enrich=createMerchantResearch(data),seen=new Set(),fields=['phone','email','website','openingHours','description','delivery'];
let total=0,raw=0,brand=0,branch=0,description=0;const fieldsBefore={},fieldsAfter={},unresearched=[];
for(const file of files){
 for(const line of fs.readFileSync(new URL('../data/'+file+'.ts',import.meta.url),'utf8').split('\n').filter(l=>l.startsWith('{"type"'))){
  raw++;const r=JSON.parse(line.replace(/ as DirectoryElement,?$/,'')),id=r.type+'/'+r.id;
  if(seen.has(id))continue;seen.add(id);const t=r.tags;if(!classifyMerchant(t))continue;total++;
  const address=[t['addr:housenumber'],t['addr:street'],t['addr:city']||t['addr:town']||t['addr:village'],t['addr:postcode']].filter(Boolean).join(' ');
  const base={id,name:t.name||t.brand,brand:t.brand,address,...merchantFields(t)},next=enrich(base);
  if(next.brandSource)brand++;if(next.branchSource)branch++;if(next.description)description++;
  for(const k of fields){fieldsBefore[k]=(fieldsBefore[k]||0)+Number(!!base[k]);fieldsAfter[k]=(fieldsAfter[k]||0)+Number(!!next[k]);}
  if(!next.branchSource)unresearched.push({id,name:base.name,brand:base.brand,address,website:base.website,latitude:r.lat,longitude:r.lon,missing:fields.filter(k=>!next[k])});
 }
}
console.log(JSON.stringify({total,raw,brand,branch,description,curatedBranchProfiles:data.branches.length,curatedBrandProfiles:Object.keys(data.brands).length,fieldsBefore,fieldsAfter},null,2));
if(process.argv.includes('--queue'))fs.writeFileSync('merchant-research-queue.json',JSON.stringify(unresearched,null,2)+'\n');
