import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {templates,validateDocument} from '../lib/professionalDocuments.mjs';
import {tradarrDocumentHtml} from '../lib/professionalDocumentHtml.mjs';

const dir=mkdtempSync(join(tmpdir(),'tradarr-print-'));
try {
 const t=templates.tradesperson.find(x=>x.id==='plumbing-contract');
 const fields=t.groups.flatMap(g=>g.fields);
 const v=Object.fromEntries(fields.filter(f=>f.required).map(f=>[f.key,f.options?.[0]||(f.date?'2027-01-01':f.amount?'0':'Fictional QA example')]));
 Object.assign(v,{traderEmail:'qa@example.invalid',total:'1200',deposit:'200',finalAmount:'1000',salesChannel:'Distance (online / phone)',scope:Array.from({length:40},(_,i)=>'Example scope item '+(i+1)+': verify specification, materials, access and agreed finish.').join('\n')+'\nSCOPEENDCHECK',additional:'FINALDETAILCHECK'});
 assert.deepEqual(validateDocument(t,v),[]);
 const input=join(dir,'contract.html'),pdf=join(dir,'contract.pdf');
 writeFileSync(input,tradarrDocumentHtml(t,v));
 execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-pdf-header-footer','--user-data-dir='+join(dir,'chrome'),'--print-to-pdf='+pdf,pathToFileURL(input).href],{timeout:60000,stdio:'pipe'});
 const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'});
 const pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);
 assert.ok(pages>=3&&pages<30,info);
 const size=info.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
 assert.ok(size&&Math.abs(Number(size[1])-210*72/25.4)<1&&Math.abs(Number(size[2])-297*72/25.4)<1,info);
 const raw=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});
 const printed=raw.replace(/\s+/g,' ');
 for(const marker of ['SCOPEENDCHECK','FINALDETAILCHECK','Agreement acceptance','Business representative','Cancellation form (optional)','Consumer address','2026-11-28.3']) assert.ok(printed.includes(marker),marker);
 assert.ok(printed.indexOf('Agreement acceptance')<printed.indexOf('Cancellation form (optional)'));
 const pageTexts=raw.split('\f').filter(p=>p.trim());
 assert.equal(pageTexts.length,pages,'Unexpected blank page');
 assert.ok(pageTexts.at(-1).includes('Cancellation form (optional)'),'Cancellation form should be on its separate final page');
 console.log('PASS real Chromium A4 PDF: '+pages+' non-empty pages; long text, signature and cancellation form preserved');
} finally {rmSync(dir,{recursive:true,force:true});}
