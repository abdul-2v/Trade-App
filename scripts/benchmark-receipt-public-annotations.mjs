// Optional research-only benchmark. No raw receipt fields or names are
// printed. Supply downloaded public SROIE metadata JSON as arguments.
// Requires the archive-stage baseline revision in local Git history.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseReceipt as current} from '../lib/receiptScanner.mjs';
const baselineSha='48be88306b3824930b4c1c806a48b4236834daf3';
const root=new URL('../lib/',import.meta.url);
const raw=execFileSync('git',['show',baselineSha+':lib/receiptScanner.mjs'],{encoding:'utf8'});
// These parser dependencies are local and their monetary helper semantics
// were unchanged; the baseline is used solely for annotated gross totals.
const baselineSource=raw.replace(/from\s+['"](\.\/[^'"]+)['"]/g,(_,path)=>'from '+JSON.stringify(new URL(path,root).href));
const {parseReceipt:baseline}=await import('data:text/javascript;base64,'+Buffer.from(baselineSource).toString('base64'));
const inputs=process.argv.slice(2);if(!inputs.length)throw Error('Provide public SROIE metadata JSON files.');
const rows=inputs.flatMap(path=>JSON.parse(fs.readFileSync(path,'utf8')).rows??[]);
const stat=parse=>{const counts={positiveExact:0,positiveWrong:0,positiveWithheld:0,negativeWithheld:0,negativeWrong:0,unusableLabel:0};
 for(const {row} of rows){if(!Array.isArray(row?.words)||!Array.isArray(row.bboxes)||row.words.length!==row.bboxes.length)continue;const expected=Number(String(row.entities?.total||'').replace(/[^\d.-]/g,''));if(!Number.isFinite(expected)||!String(row.entities?.total||'').match(/\d/)){counts.unusableLabel++;continue;}
  const obs=row.words.map((text,i)=>{const b=row.bboxes[i];return {text,page:0,x:b[0]/1000,y:b[1]/1000,width:(b[2]-b[0])/1000,height:(b[3]-b[1])/1000};});
  const got=parse(obs).total;
  if(expected<0)counts[got?'negativeWrong':'negativeWithheld']++;
  else counts[!got?'positiveWithheld':Number(got)===expected?'positiveExact':'positiveWrong']++;
 }return counts;
};
console.log('Annotated records:',rows.length);console.log('Earlier parser:',stat(baseline));console.log('Current parser:',stat(current));
