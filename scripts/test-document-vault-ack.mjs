import loadToolWorkspace from './load-tool-workspace.cjs';
/* Lost acknowledgement regression for actual private Document Vault controls, no network. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=process.env.TRADARR_NATIVE_QA_ROOT||fileURLToPath(new URL('..',import.meta.url));
const load=path=>import(pathToFileURL(resolve(root,path)));
const [flows,confirmed,deadline]=await Promise.all(['businessSuiteWorkflows','confirmedWrite','requestDeadline'].map(x=>load('lib/'+x+'.mjs')));
const files=new Map(),rows=new Map(),opened=[],alerts=[],reads=[];
let failAck=true,uploadAckLost=Boolean(process.env.TRADARR_QA_VAULT_STORAGE_ACK),created=0,removed=0,uploads=0;
const existence=[],operations=[];
let readAckLost=Boolean(process.env.TRADARR_QA_VAULT_RETRY);
const userid='owner-fixture';
const doc={name:'sample.pdf',uri:'file:///fixture.pdf',size:16};
const client={
 auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},async getUser(){return {data:{user:{id:userid}}};},async getSession(){return {data:{session:{user:{id:userid}}}};}},
 from(table){assert.equal(table,'trade_suite_documents');const criteria={};let body,removeRow=false;
  const match=()=>[...rows.values()].filter(r=>Object.entries(criteria).every(([k,v])=>r[k]===v));
  const lookup=()=>{reads.push({...criteria});return match()[0]||null;};
  const chain={
   select(){return chain}, order(){return chain},limit(){return chain},eq(k,v){criteria[k]=v;return chain;},
   insert(payload){body=payload;return chain;}, delete(){removeRow=true;return chain;},
   then(ok,bad){
    if(removeRow){assert.equal(criteria.tradesperson_id,userid);assert.ok(criteria.id);operations.push('metadata delete');match().forEach(row=>rows.delete(row.id));}
    return Promise.resolve({data:match(),error:null}).then(ok,bad);
   },
   single(){return chain.maybeSingle();},
   async maybeSingle(){if(!body){
    if(readAckLost&&criteria.id){readAckLost=false;return {data:null,error:{message:'Metadata could not be checked'}};}
    return {data:lookup(),error:null};
   }
    assert.equal(body.tradesperson_id,userid);
    const id=body.id||'server-generated-'+(created+1);
    if(rows.has(id))return {data:null,error:{code:'23505'}};
    created++;const row={...body,id,created_at:'2026-12-04T07:00:00Z'};
    assert.ok(files.has(row.object_path),'object must exist before metadata is committed');rows.set(id,row);
    if(failAck){failAck=false;throw Error('Fixture transport lost metadata acknowledgement');}
    return {data:row,error:null};
   }
  };return chain;
 },
 storage:{from(bucket){
  assert.equal(bucket,'tradarr-trade-vault');
  return {
   async upload(path,bytes,options){
    assert.ok(path.startsWith(userid+'/'));assert.equal(options.upsert,false);assert.equal(options.contentType,'application/pdf');
    assert.deepEqual([...bytes],[37,80,68,70,45,49,46,55,10,65,65,37,37,69,79,70]);
    if(files.has(path))return {error:{code:'409'}};
    uploads++;files.set(path,bytes);
    if(uploadAckLost){uploadAckLost=false;throw Error('Fixture transport lost storage acknowledgement');}
    return {data:{path},error:null};
   },
   async exists(path){assert.ok(path.startsWith(userid+'/'));existence.push(path);return {data:files.has(path),error:null};},
   async remove(paths){operations.push('binary delete');removed++;paths.forEach(path=>files.delete(path));return {error:null};},
   async createSignedUrl(path,seconds){assert.equal(seconds,120);return files.has(path)?{data:{signedUrl:'https://fixture.invalid/signed-test'},error:null}:{data:null,error:{message:'Object missing'}};}
  };
 }}
};
const icons=new Proxy({}, {get:(_,key)=>String(key)});
const rn=Object.fromEntries(['ActivityIndicator','ScrollView','Text','TextInput','View'].map(x=>[x,x]));
Object.assign(rn,{StyleSheet:{create:x=>x},Alert:{alert:(...v)=>alerts.push(v)},Linking:{openURL:async url=>opened.push(url)}});
const stack=[],effects=[];
let i=0;
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const n=i++;if(!(n in stack))stack[n]=typeof initial==='function'?initial():initial;return [stack[n],v=>{stack[n]=typeof v==='function'?v(stack[n]):v;}];},
 useCallback(fn,deps){const n=i++,prev=stack[n];if(!prev||deps.some((d,j)=>d!==prev[1][j]))stack[n]=[fn,deps];return stack[n][0];},
 useEffect(fn,deps){const n=i++,prev=stack[n];if(!prev||deps.some((d,j)=>d!==prev[0][j]))effects.push(()=>{prev?.[1]?.();stack[n]=[deps,fn()];});},
 useRef(initial){const n=i++;return stack[n]??(stack[n]={current:initial});},useMemo:fn=>fn()
};
const modules={react:{...React,__esModule:true,default:React},'react-native':rn,'expo-document-picker':{getDocumentAsync:async()=>({canceled:false,assets:[doc]})},
 'expo-file-system':{File:class{constructor(path){assert.equal(path,doc.uri);this.size=doc.size}async bytes(){return Uint8Array.from([37,80,68,70,45,49,46,55,10,65,65,37,37,69,79,70]);}}},
 'lucide-react-native':icons,'./Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase:client},'./theme':{theme:{colors:icons,font:icons}},
 './lib/scheduling':{},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}}, './lib/businessSuiteWorkflows.mjs':flows,'./lib/confirmedWrite.mjs':confirmed,'./lib/requestDeadline.mjs':deadline};
modules['./ToolWorkspaceSummary']=loadToolWorkspace(modules,root);
const compiled=ts.transpileModule(fs.readFileSync(resolve(root,'TradeBusinessSuiteScreen.tsx'),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}
}).outputText;
const receipts=new Map();const localStorage={getItem:key=>receipts.get(key)??null,setItem:(key,value)=>receipts.set(key,value),removeItem:key=>receipts.delete(key)};
const exports={};new Function('exports','require','localStorage',compiled)(exports,name=>{assert.ok(name in modules,name);return modules[name];},localStorage);
const flat=n=>n?.children?[n,...n.children.flatMap(flat)]:[];
const ui=()=>{i=0;const tree=exports.default({feature:'documentVault',goBack(){},openTool(){},openQuoteDraft(){}});effects.splice(0).forEach(fn=>fn());return flat(tree);};
const field=label=>{const n=ui().find(x=>x.props.label===label);assert.ok(n,label);return n.props;};
const wait=()=>new Promise(ok=>setImmediate(ok));
ui();await wait();field('Choose file').onPress();await wait();
field('Document name').onChange('Synthetic qualification');
field('qualification').onPress();
if(process.env.TRADARR_QA_VAULT_VALIDATE){
 field('Expiry date, if any (YYYY-MM-DD)').onChange('2027-02-31');field('Store document privately').onPress();await wait();
 assert.equal(uploads,0,'impossible calendar dates must not upload a file');
 assert.ok(ui().some(n=>n.children.some(c=>typeof c==='string'&&/expiry|valid date/i.test(c))),'expiry guidance visible');
}
field('Expiry date, if any (YYYY-MM-DD)').onChange('2027-01-31');
const save=field('Store document privately').onPress;
save();save();await wait();
if(process.env.TRADARR_QA_VAULT_RETRY){
 assert.equal(created,1);assert.equal(files.size,1);assert.equal(removed,0);
 assert.equal(receipts.size,1,'unconfirmed attempt retains receipt');
 assert.ok(ui().some(n=>n.children.some(c=>typeof c==='string'&&/document save not confirmed/i.test(c))),'uncertainty visible');
 stack.length=0;ui();await wait();field('Choose file').onPress();await wait();
 field('Document name').onChange('Synthetic qualification');field('qualification').onPress();
 field('Expiry date, if any (YYYY-MM-DD)').onChange('2027-01-31');
 field('Store document privately').onPress();await wait();
 assert.equal(receipts.size,0,'original receipt clears after verified retry');
}
assert.equal(created,1);
assert.equal(removed,0,'an ambiguous metadata write must never delete the underlying stored object');
assert.equal(files.size,1);
assert.equal(uploads,1);
if(process.env.TRADARR_QA_VAULT_STORAGE_ACK)assert.equal(existence.length>0,true,'lost storage ack must check exact attempted path');
assert.equal(rows.size,1);
const row=[...rows.values()][0];
assert.equal(row.category,'qualification');
assert.equal(row.expiry_date,'2027-01-31');
assert.ok(reads.some(x=>x.tradesperson_id===userid&&(x.id===row.id||x.object_path===row.object_path)),'confirmation is owner scoped and exact');
field('Open private document').onPress();await wait();
assert.deepEqual(opened,['https://fixture.invalid/signed-test']);
console.log('PASS actual Document Vault store/verify/open after lost metadata acknowledgement, without removing file or double saving');

if(process.env.TRADARR_QA_VAULT_DELETE){
 field('Delete document').onPress();
 assert.equal(alerts.at(-1)[0],'Delete private document?');
 assert.equal(removed,0);assert.equal(rows.size,1);
 alerts.at(-1)[2].find(x=>x.text==='Delete').onPress();await wait();
 assert.deepEqual(operations,['metadata delete','binary delete'],'metadata must be confirmed removed before the underlying object');
 assert.equal(rows.size,0);assert.equal(files.size,0);
 console.log('PASS deliberate Vault delete confirmation and metadata-before-binary cleanup ordering');
}
