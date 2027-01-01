import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as writes from '../lib/confirmedWrite.mjs';

const root=new URL('../',import.meta.url);
function compile(path,load){
 const {outputText}=ts.transpileModule(fs.readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}
 });
 const exports={};new Function('exports','require',outputText)(exports,load);return exports;
}
const logic=compile('lib/customerPriceLens.ts',()=>{throw Error('unexpected import');});
assert.equal(logic.readAmount('1e2'),null);
assert.equal(logic.readAmount('400.123'),null);
assert.equal(logic.readAmount('400,12'),400.12);
assert.equal(logic.readDeposit(''),null);
assert.equal(logic.readDeposit('0'),0);
assert.equal(logic.readDeposit('100.01'),'invalid');

const uid='customer-A', checks=new Map(), requests=[], alerts=[];
let authListener;
const received={id:'formal-one',job_id:'job-1',urgent_request_id:null,decision:'pending',document:{
 title:'Quote for boiler work',business_name:'Original Trade LTD',total:727.01,scope_included:'Part and fitting',
 scope_excluded:'Building work',vat_amount:120,deposit_percent:33,optional_extras:[{}]
}};
let authOutage=false, proposalsOutage=false, listOutage=false, lostInsert=false, loseUpdateAndVerification=false, verifyFails=false, lostDelete=false;
const supabase={
 auth:{async getUser(){if(authOutage)throw Error('mock auth outage');return {data:{user:{id:uid}}};},onAuthStateChange(fn){authListener=fn;return {data:{subscription:{unsubscribe(){}}}}}},
 rpc(){throw Error('Price Lens should not request a market estimate');},
 from(table){
  let action='read',payload;const filter={};
  const exec=async(single)=>{
   requests.push({table,action,payload,filter});
   assert.equal(filter.customer_id??payload?.customer_id,uid);
   if(table==='trade_customer_proposals'){
    assert.equal(action,'read');
    if(proposalsOutage)throw Error('mock proposal load outage');
    return {data:[structuredClone(received)]};
   }
   assert.equal(table,'customer_price_checks');
   if(action==='read'){
    if(!single&&listOutage)throw Error('mock comparison list outage');
    if(single&&verifyFails){verifyFails=false;throw Error('mock read after lost write');}
    return {data:single?structuredClone(checks.get(filter.id)??null):Array.from(checks.values(),x=>structuredClone(x))};
   }
   if(action==='insert'){
    if(checks.has(payload.id))return {data:null,error:{code:'23505'}};
    const saved={...structuredClone(payload),created_at:'2026-12-04T19:20:00Z',updated_at:'2026-12-04T19:20:00Z'};
    checks.set(saved.id,saved);
    if(lostInsert){lostInsert=false;throw Error('mock lost creation acknowledgement');}
    return {data:structuredClone(saved)};
   }
   const old=checks.get(filter.id);
   assert.ok(filter.updated_at,'mutations must compare the loaded revision');
   if(!old||old.updated_at!==filter.updated_at)return {data:null};
   if(action==='update'){
    const changed={...old,...structuredClone(payload)};
    checks.set(old.id,changed);
    if(loseUpdateAndVerification){loseUpdateAndVerification=false;verifyFails=true;throw Error('mock lost update acknowledgement');}
    return {data:structuredClone(changed)};
   }
   checks.delete(filter.id);
   if(lostDelete){lostDelete=false;throw Error('mock lost delete acknowledgement');}
   return {data:{id:filter.id}};
  };
  const chain={select(){return chain;},eq(k,v){filter[k]=v;return chain;},order(){return chain;},limit(){return chain;},
   insert(x){action='insert';payload=x;return chain;},update(x){action='update';payload=x;return chain;},
   delete(){action='delete';return chain;},single:()=>exec(true),maybeSingle:()=>exec(true),then:(ok,fail)=>exec(false).then(ok,fail)};
  return chain;
 }
};

function mount(){
 let slot=0,opens=0,backs=0;
 const hooks=[],effects=[],leaveGuard={current:null};
 const React={
  createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},
  useState(initial){
   const i=slot++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;
   return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];
  },
  useRef(initial){const i=slot++;return hooks[i]??(hooks[i]={current:initial});},
  useCallback(fn){slot++;return fn;},
  useMemo(fn){slot++;return fn();},
  useEffect(effect,deps){
   const i=slot++,old=hooks[i];if(old&&deps.every((value,j)=>value===old.deps[j]))return;
   effects.push(()=>{old?.clean?.();hooks[i]={deps,clean:effect()};});
  }
 };
 // useCallback must return a stable reference so the screen does not reread on each paint.
 React.useCallback=(fn,deps)=>{
  const i=slot++,old=hooks[i];
  if(old&&deps.every((value,j)=>value===old.deps[j]))return old.fn;
  hooks[i]={fn,deps};return fn;
 };
 const sources={
  react:{__esModule:true,default:React,...React},'react-native':new Proxy({
   StyleSheet:{create:s=>s},Alert:{alert:(...a)=>alerts.push(a)}
  },{get:(o,k)=>o[k]??String(k)}),
  'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),'./Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase},
  './theme':{theme:{colors:{},font:{},shadow:{}}},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},
  './lib/confirmedWrite.mjs':writes,'./lib/customerPriceLens':logic
 };
 sources['./ToolWorkspaceSummary']=loadToolWorkspace(sources);
 const screen=compile('CustomerPriceLensScreen.tsx',name=>{assert.ok(name in sources,name);return sources[name];}).default;
 const all=n=>!n?.children?[]:typeof n.type==='function'?all(n.type(n.props)):[n,...n.children.flatMap(all)];
 const render=()=>{slot=0;const view=screen({goBack:()=>backs++,openQuoteCentre:()=>opens++,leaveGuard});effects.splice(0).forEach(fn=>fn());return all(view);};
 const control=(label)=>render().find(n=>n.props.accessibilityLabel===label)?.props;
 return {render,control,press(label){const p=control(label);assert.ok(p,'Missing: '+label);assert.notEqual(p.disabled,true,label);return p.onPress();},
  edit(label,value){const p=control(label);assert.ok(p,'Missing: '+label);assert.equal(p.editable,true,label);p.onChangeText(value);},
  text(){return render().flatMap(n=>n.children.filter(c=>['string','number'].includes(typeof c))).join(' ');},leaveGuard,opens:()=>opens,backs:()=>backs};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const dialog=(text)=>alerts.at(-1)[2].find(x=>x.text===text).onPress();
authOutage=true;
const page=mount();
page.render();await tick();
assert.match(page.text(),/Could not load Price Lens/);
authOutage=false;proposalsOutage=true;
page.press('Try loading price comparisons again');await tick();
assert.match(page.text(),/Could not refresh proposals/);
assert.equal(page.control('Start a comparison').disabled,false);
proposalsOutage=false;listOutage=true;
page.press('Retry proposals');await tick();
assert.match(page.text(),/Could not refresh your saved comparisons/);
assert.match(page.text(),/Original Trade LTD/);
assert.match(page.text(),/£120.00 shown on proposal/);
assert.match(page.text(),/Part and fitting/);
assert.match(page.text(),/33%/);
page.press('Review original proposals');
assert.equal(page.opens(),1);
listOutage=false;
page.press('Retry saved comparisons');await tick();

page.press('Start a comparison');page.edit('Job name','Radiator comparison');
page.render();page.leaveGuard.current(()=>{throw Error('lost new comparison draft');});
assert.equal(alerts.at(-1)[0],'Leave this draft?');
lostInsert=true;
const create=page.control('Create price check').onPress;
await Promise.all([create(),create()]);
assert.equal(requests.filter(r=>r.action==='insert').length,1);
assert.equal(checks.size,1);
assert.match(page.text(),/Radiator comparison/);
const id=Array.from(checks.keys())[0];
const writeQuote=(company,amount,vat)=>{
 page.edit('Company or tradesperson',company);
 page.edit('Quoted amount (£)',amount);
 page.edit("What's included?",'Supply and fit');
 if(!page.control("What's not included?"))page.press('Optional exclusions and deposit terms');
 page.edit("What's not included?",'None');
 page.press(vat);
};
writeQuote('Provider A','630','VAT included in quoted total');
page.edit('Deposit requested (%)','20.5');
loseUpdateAndVerification=true;
await page.press('Save quotation');
assert.match(page.text(),/Your draft is still here/);
assert.equal(page.control('Company or tradesperson').value,'Provider A');
assert.equal(checks.get(id).quotes.length,1);
const writesBeforeRetry=requests.filter(r=>r.action==='update').length;
await page.press('Save quotation');
assert.equal(requests.filter(r=>r.action==='update').length,writesBeforeRetry);
assert.match(page.text(),/20.5%/);
assert.equal(checks.get(id).quotes.length,1);

writeQuote('Provider B','521','VAT will be added');
await page.press('Save quotation');
assert.match(page.text(),/Confirm the final VAT treatment/);
assert.doesNotMatch(page.text(),/Difference between recorded totals/);
page.press('Remove quote Provider B');await dialog('Remove');
assert.equal(checks.get(id).quotes.length,1);

writeQuote('Provider C','700','No VAT charged');
const old=checks.get(id);
checks.set(id,{...old,updated_at:'2026-12-05T10:00:00Z',quotes:[...old.quotes,{
 id:'remote',name:'Provider remote',amount:600,vat_included:true,vat_status:'included',included:'Supply and fit',excluded:'None',deposit_percent:null
}]});
await page.press('Save quotation');
assert.match(page.text(),/Could not confirm the quote/);
await page.press('Save quotation');
assert.match(page.text(),/Review the latest quotes, then retry/);
assert.match(page.text(),/Provider remote/);
await page.press('Save quotation');
assert.equal(checks.get(id).quotes.length,3);
assert.match(page.text(),/Difference between recorded totals: +£100.00/);
assert.match(page.text(),/No VAT, deposits, extras or market rates are assumed/);

lostDelete=true;
page.press('Delete comparison');await dialog('Delete');
assert.equal(checks.size,0);
assert.match(page.text(),/Quotes received in Tradar/);
page.press('Start a comparison');page.edit('Job name','Another price check');
lostInsert=true;verifyFails=true;
await page.press('Create price check');
assert.match(page.text(),/Could not confirm the comparison/);
const firstCreate=requests.filter(r=>r.action==='insert').at(-1).payload.id;
await page.press('Create price check');
assert.equal(requests.filter(r=>r.action==='insert').at(-1).payload.id,firstCreate);
assert.equal(checks.size,1);
// Explicit trader-confirmed inclusive amount: no automatic VAT or market estimate.
writeQuote('Net quote','521','VAT will be added');page.edit('Confirmed payable total (£)','500');await page.press('Save quotation');assert.match(page.text(),/at least as much as the quoted amount/);assert.equal(checks.get(firstCreate).quotes.length,0);
page.edit('Confirmed payable total (£)','625.20');await page.press('Save quotation');assert.equal(checks.get(firstCreate).quotes[0].confirmed_total,625.2);assert.match(page.text(),/Recorded payable total: +£625.20/);
writeQuote('All inclusive','630','VAT included in quoted total');page.edit('Deposit requested (%)','20.5');await page.press('Save quotation');assert.match(page.text(),/Lowest recorded payable total: +£625.20/);assert.match(page.text(),/Difference between recorded totals: +£4.80/);assert.match(page.text(),/£129.15/);assert.match(page.text(),/£500.85/);
const ambiguous={amount:100,vat_included:true,included:'Supply and fit',excluded:'None',deposit_percent:null};assert.equal(logic.payablePence(ambiguous),null);
assert.equal(logic.payablePence({...ambiguous,vat_status:'excluded',confirmed_total:99}),null);
assert.equal(logic.quoteReview({...ambiguous,vat_status:'included',deposit_percent:0}).illustrativeDeposit,0);
const mismatch=[
 {id:'one',name:'One',amount:200,vat_status:'included',included:'Fit only',excluded:'None'},
 {id:'two',name:'Two',amount:400,vat_status:'included',included:'Supply and fit',excluded:'None'}
];
assert.match(logic.comparablePrices(mismatch).message,/recorded scope or exclusions differ/);
assert.equal(logic.comparablePrices(mismatch).difference,undefined);
assert.equal(requests.filter(r=>r.table==='trade_customer_proposals').every(r=>r.action==='read'),true);
console.log('PASS Price Lens: independent reads and retry, no proposal writes/market RPC, exact scope/VAT/deposit, stable retries, and concurrent quote-array protection');

const oldWeb={id:'web-one',company:'Legacy Web Ltd',amount:'250.50',vat:'included',included:'Supply and fit',timeframe:'Next month',notes:'Existing web note',unrelated:'preserve'};
assert.equal(logic.priceLensView(oldWeb).name,'Legacy Web Ltd');
assert.equal(logic.priceLensView(oldWeb).timeframe,'Next month');
assert.equal(logic.payablePence(oldWeb),25050);
assert.equal(logic.quoteReview(oldWeb).depositKnown,false);
assert.equal(logic.payablePence({...oldWeb,vat_status:'excluded'}),null);
assert.equal(logic.payablePence({...oldWeb,confirmed_total:'broken'}),null);
const edited=logic.buildLensQuote({...oldWeb,name:'Legacy Web Ltd',vat_status:'excluded',confirmed_total:'300.60',deposit_percent:'20',excluded:'None'},oldWeb);
assert.equal(edited.company,edited.name);assert.equal(edited.vat,edited.vat_status);assert.equal(edited.unrelated,'preserve');
assert.equal(logic.payablePence(edited),30060);assert.equal(logic.quoteReview(edited).illustrativeDeposit,6012);
assert(logic.sameLensQuote(edited,structuredClone(edited)));
assert(!logic.sameLensQuote(edited,{...edited,confirmed_total:300.61}));
assert.throws(()=>logic.buildLensQuote({...edited,deposit_percent:'101'}),/deposit/);
assert.throws(()=>logic.buildLensQuote({...edited,amount:'1e3'}),/quoted amount/);
assert.match(logic.comparablePrices([edited,{...edited}]).message,/review the saved quote/i);
checks.get(firstCreate).quotes.push(oldWeb);
checks.get(firstCreate).updated_at=new Date(Date.now()+500).toISOString();
const refreshNode=page.render().find(x=>x.type==='RefreshControl');
if(refreshNode?.props.onRefresh)await refreshNode.props.onRefresh();else {const scroll=page.render().find(x=>x.props.refreshControl);await scroll?.props.refreshControl?.props?.onRefresh?.();}
await tick();
assert.match(page.text(),/Legacy Web Ltd/);
assert.match(page.text(),/Next month/);assert.match(page.text(),/Existing web note/);
console.log('Cross-platform Price Lens: legacy web fields, ambiguity, strict amounts, canonical aliases, unknown metadata preservation and exact receipt checks passed.');

authListener('SIGNED_IN',{user:{id:'customer-B'}});assert.doesNotMatch(page.text(),/Legacy Web Ltd|Net quote/);assert.match(page.text(),/Your account changed/);
