import loadToolWorkspace from './load-tool-workspace.cjs';
/* Render the native Quote Workbench with isolated account, SQLite-storage and DB fixtures. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=process.env.TRADARR_NATIVE_QA_ROOT||fileURLToPath(new URL('..',import.meta.url));
const load=path=>import(pathToFileURL(resolve(root,path)));
const [workflows,confirmed,deadlines]=await Promise.all(['businessSuiteWorkflows','confirmedWrite','requestDeadline'].map(x=>load('lib/'+x+'.mjs')));
const store=new Map(), templates=new Map(), shares=[], handoffs=[], ledger=[];
let userid='person-a', lostAck=true, mutations=0;
const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
const client={auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}}},async getUser(){return {data:{user:{id:userid}}}},async getSession(){return {data:{session:{user:{id:userid}}}}}},
 from(table){
  assert.equal(table,'trade_suite_templates');
  const criteria={};let body;
  const matching=()=>[...templates.values()].filter(r=>Object.entries(criteria).every(([k,v])=>r[k]===v));
  const chain={
   select(){return chain;},limit(){return chain;},eq(k,v){criteria[k]=v;return chain;},insert(value){body=value;return chain;},
   then(ok,bad){ledger.push(criteria);return Promise.resolve({data:matching(),error:null}).then(ok,bad);},
   async maybeSingle(){
    if(!body){ledger.push(criteria);return {data:matching()[0]||null,error:null};}
    assert.equal(body.tradesperson_id,userid);
    assert.ok(body.id);assert.equal(body.category,'quote');
    assert.ok(!templates.has(body.id),'must not create duplicate template');
    mutations++;templates.set(body.id,body);
    if(lostAck){lostAck=false;throw Error('Fixture connection dropped after commit');}
    return {data:body,error:null};
   }
  };
  return chain;
 }
};
const icons=new Proxy({}, {get:(_,x)=>String(x)});
const rn=Object.fromEntries(['ActivityIndicator','ScrollView','Text','TextInput','View'].map(x=>[x,x]));
Object.assign(rn,{StyleSheet:{create:x=>x},Platform:{OS:'ios'},Alert:{alert(){}},Share:{share:async value=>shares.push(value)}});
const compile=(file)=>ts.transpileModule(fs.readFileSync(resolve(root,file),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}
}).outputText;
const wait=()=>new Promise(ok=>setImmediate(ok));
const money=await load('lib/documentMoney.mjs');
function mount(builderDraft){
 const state=[], effects=[];
 let i=0;
 const React={
  createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
  useState(initial){const n=i++;if(!(n in state))state[n]=typeof initial==='function'?initial():initial;return [state[n],v=>{state[n]=typeof v==='function'?v(state[n]):v;}];},
  useCallback(fn,deps){const n=i++,prev=state[n];if(!prev||deps.some((d,j)=>d!==prev[1][j]))state[n]=[fn,deps];return state[n][0];},
  useEffect(fn,deps){const n=i++,prev=state[n];if(!prev||deps.some((d,j)=>d!==prev[0][j]))effects.push(()=>{prev?.[1]?.();state[n]=[deps,fn()];});},
  useRef(initial){const n=i++;return state[n]??(state[n]={current:initial});},useMemo:fn=>fn(),
 };
 const modules={react:{...React,default:React,__esModule:true},'react-native':rn,'expo-document-picker':{},'expo-file-system':{},'lucide-react-native':icons,'./Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase:client},'./theme':{theme:{colors:icons,font:icons}},'./lib/scheduling':{},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},'./lib/businessSuiteWorkflows.mjs':workflows,'./lib/confirmedWrite.mjs':confirmed,'./lib/requestDeadline.mjs':deadlines};
 if(builderDraft){
  const quoteClient={...client,from(table){if(table==='trade_suite_templates')return client.from(table);
   const chain={select(){return chain},eq(){return chain},order(){return chain},limit(){return chain},in(){return chain},
    async maybeSingle(){return {data:table==='tradesperson_profiles'?{business_name:'Fixture Trade'}:null,error:null};},
    then(ok,bad){return Promise.resolve({data:[],error:null}).then(ok,bad);}
   };return chain;
  }};
  Object.assign(modules,{'./SwipeNavigation':{useSwipeActions(){}},'./lib/documentMoney.mjs':money,'expo-print':{},'expo-sharing':{},
  'react-native-webview':{WebView:'WebView'},'./lib/supabase':{supabase:quoteClient},'./lib/workspaceSync':{watchWorkspace:()=>()=>{}},
  './lib/documentUnits':{formatTradeQuantity:String},'./PremiumFormFlow':{FormFlowSteps:'FormFlowSteps',FormFlowFooter:'FormFlowFooter',DocumentPreviewRegion:'DocumentPreviewRegion',useInlineDocumentFooter:()=>true},
  './SavedWorkLibrary':{SavedWorkLibrary:'SavedWorkLibrary',SaveWorkPreset:'SaveWorkPreset',DocumentPresetBar:'DocumentPresetBar'},
  './DocumentComposerOverview':{__esModule:true,default:'DocumentComposerOverview'}});
 }
 modules['./ToolWorkspaceSummary']=loadToolWorkspace(modules,root);
 const exports={};new Function('exports','require','localStorage',compile(builderDraft?'TradeQuotesScreen.tsx':'TradeBusinessSuiteScreen.tsx'))(exports,name=>{assert.ok(name in modules,name);return modules[name];},storage);
 const flat=n=>n?.children?[n,...n.children.flatMap(flat)]:[];
 const nodes=()=>{i=0;const tree=exports.default({feature:'quoteStudio',goBack(){},openTool(){},openQuoteDraft:d=>handoffs.push(d),initialDraft:builderDraft});effects.splice(0).forEach(fn=>fn());return flat(tree);};
 const field=label=>{const match=nodes().find(n=>n.props.label===label);assert.ok(match,label);return match.props;};
 return {nodes,field,press:label=>field(label).onPress(),text:()=>nodes().flatMap(n=>n.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ')};
}
const view=mount();view.nodes();await wait();view.nodes();view.nodes();
const entry={'Project or template name':'Fixture bathroom','Work included':'Fit sanitaryware','Not included (optional)':'Tiling','Customer to confirm (optional)':'Parking access'};
for(const [label,value] of Object.entries(entry))view.field(label).onChange(value);
view.press('Continue to pricing');
view.field('Total chargeable hours').onChange('2.5');view.field('Agreed selling rate per hour (£)').onChange('40.10');view.press('Use calculated labour estimate');assert.equal(view.field('Labour estimate (£)').value,'100.25');view.field('Materials cost (£)').onChange('29.95');view.field('Materials markup (%)').onChange('10');
assert.match(view.text(),/£133\.20/);
view.press('Continue in full quote builder');
assert.deepEqual(Object.fromEntries(['title','labour','materials','markup','excluded','assumptions'].map(key=>[key,handoffs[0][key]])),{title:'Fixture bathroom',labour:100.25,materials:29.95,markup:10,excluded:'Tiling',assumptions:'Parking access'});
view.press('Share draft scope');await wait();assert.match(shares[0].message,/Parking access/);
const save=view.field('Save as quote template').onPress;save();save();await wait();
assert.equal(mutations,1,'double tap and lost ACK yield one owned template');
assert.ok(ledger.some(x=>x.id===[...templates.keys()][0]&&x.tradesperson_id==='person-a'),'lost ACK replay uses exact ID and owner');
view.press('Use template in full quote');const {subtotal,knownSubtotal,materialsSelling,...builderDraft}=handoffs[0];assert.equal(subtotal,133.2);assert.deepEqual(handoffs[1],builderDraft);
const reopened=mount();reopened.nodes();await wait();reopened.nodes();assert.equal(reopened.field('Project or template name').value,'Fixture bathroom');
userid='person-b';const other=mount();other.nodes();await wait();other.nodes();assert.equal(other.field('Project or template name').value,'');
other.press('Saved templates');assert.match(other.text(),/No saved quote scopes yet/);
console.log('PASS Quote Workbench scope/pricing, share and builder handoff, lost-ACK exact reread, rapid-save guard, template round-trip, and account-isolated local drafts');

const builder=mount(handoffs[1]);builder.nodes();await wait();builder.nodes();
// The quote builder now uses four inline steps, rather than the retired
// DocumentComposerOverview / FormFlowSteps shell. Drive the actual visible
// buttons and verify the same handoff fields and private preview.
const pressBuilderText=label=>{
 const candidates=builder.nodes().filter(n=>n.type==='MotionPressable'&&n.props.onPress&&n.children.some(c=>c?.type==='Text'&&c.children.includes(label)));
 assert.equal(candidates.length,1,'unique visible '+label);
 candidates[0].props.onPress();
};
assert.match(builder.text(),/£133\.20/);
pressBuilderText('Next: Work');
for(const [key,value] of [['Project title *','Fixture bathroom'],['What does the customer need?','Customer to confirm: Parking access'],["What's included in the price?",'Fit sanitaryware']]){
 const input=builder.nodes().find(n=>n.props.name===key);assert.ok(input,key);assert.equal(input.props.value,value);
}
pressBuilderText('Next: Price');
assert.deepEqual(builder.nodes().filter(n=>n.props.name==='Price per unit (£)').map(n=>n.props.value),['100.25','32.95']);
pressBuilderText('Next: Send');
const preview=builder.nodes().find(n=>n.props.accessibilityLabel==='Preview quotation');
assert.ok(preview,'visible preview action');
preview.props.onPress();
const webview=builder.nodes().find(n=>n.type==='WebView');
assert.equal(webview.props.javaScriptEnabled,false);
for(const expected of ['Fixture bathroom','Fit sanitaryware','Tiling','Parking access','£133.20','£32.95'])assert.ok(webview.props.source.html.includes(expected),'preview contains '+expected);
// Builder and rendered preview never created or sent a quote; only the template was saved.
assert.equal(mutations,1);
console.log('PASS Quote Workbench reopens actual native builder and unsent HTML preview with full scope, amount and rounded price lines');

const partial=workflows.buildQuoteScope({...entry,title:'Partial scope',included:'Fit sanitaryware',labour:'100',materials:'',markup:'0'});
assert.equal(partial.subtotal,null);assert.equal(partial.knownSubtotal,100);
const partialBuilder=mount(partial);partialBuilder.nodes();await wait();partialBuilder.nodes();
const partialButton=name=>{const n=partialBuilder.nodes().find(n=>n.type==='MotionPressable'&&n.props.onPress&&n.children.some(c=>c?.type==='Text'&&c.children.includes(name)));assert(n,name);n.props.onPress();};
partialButton('Next: Work');partialButton('Next: Price');
assert.deepEqual(partialBuilder.nodes().filter(n=>n.props.name==='Price per unit (£)').map(n=>n.props.value),['100','']);
console.log('PASS native quote handoff: unknown materials remain a blank editable quote line, not a zero charge.');
