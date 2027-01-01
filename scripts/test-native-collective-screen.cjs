/* Optional real screen under fake native hosts and database:
 * TRADARR_TEST_RENDERER=/tmp/tradarr-workflow-renderer node scripts/test-native-collective-screen.cjs
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const deps=require('module').createRequire(path.join(process.env.TRADARR_TEST_RENDERER||path.resolve(__dirname,'..'),'package.json'));
const React=deps('react'),{create}=deps('react-test-renderer'),{act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
const owner='fixture-trader';
const future=new Date(Date.now()+86400000).toISOString();
const group={id:'g',service:'Gutter clean',trade:'Roofing',area_label:'Leicester',desired_window:null,target_homes:5,member_count:2,status:'open',closes_at:future};
const rows={trade_collectives:[group],trade_collective_offers:[]};
const mutations=[],reads=[];
let failRead=false,throwInsert=false,throwUpdate=false,authEvent,user=owner;
function query(table){
 let action='select',payload,fields;
 const predicates=[];
 const permitted=row=>table==='trade_collectives'?row.status==='open':row.tradesperson_id===user;
 const matching=()=>rows[table].filter(row=>permitted(row)&&predicates.every(([k,v])=>row[k]===v));
 const api={
  select(f){fields=f;return api},order(){return api},eq(k,v){predicates.push([k,v]);return api},
  insert(value){action='insert';payload=value;return api},update(value){action='update';payload=value;return api},
  async limit(n){reads.push({table,fields,predicates});return {data:matching().slice(0,n),error:null};},
  async single(){
   assert.equal(action,'insert');mutations.push({action,payload,predicates});
   if(group.status!=='open')throw Error('RLS closed group');
   if(!rows[table].length)rows[table].push({...payload});
   if(throwInsert)throw Error('ack lost after insert');
   return {data:{...payload},error:null};
  },
  async maybeSingle(){
   reads.push({table,fields,predicates});
   if(action==='update'){
    mutations.push({action,payload,predicates});
    const record=matching()[0];if(record)Object.assign(record,payload);
    if(throwUpdate)throw Error('ack lost after update');
    return {data:record??null,error:null};
   }
   if(table==='trade_collective_offers'&&failRead)throw Error('disconnected');
   return {data:matching()[0]??null,error:null};
  },
 };
 return api;
}
const mocks={react:React,'./Motion':{MotionPressable:'Action'},'./theme':{theme:{colors:{},shadow:{}}},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},
 'react-native':{ActivityIndicator:'Progress',Alert:{alert(){}},RefreshControl:'Refresh',ScrollView:'Scroll',StyleSheet:{create:x=>x},Switch:'Switch',Text:'Text',TextInput:'TextInput',View:'View'},
 'lucide-react-native':new Proxy({},{get:()=> 'Icon'}),
 './lib/supabase':{supabase:{from:query,auth:{getUser:async()=>({data:{user:{id:user}},error:null}),onAuthStateChange:fn=>{authEvent=fn;return {data:{subscription:{unsubscribe(){}}}}}}}},
};
mocks['./CrewManagerScreen']={NewGroupOfferScreen:()=>null};
const planner={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../CollectiveCostPlanner.tsx'),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(name=>mocks[name]??require(path.resolve(__dirname,'..',name)),planner,planner.exports);mocks['./CollectiveCostPlanner']=planner.exports;
mocks['./ToolInterface']=require('./load-tool-interface.cjs')(mocks);
const filename=path.resolve(__dirname,'../TradeCollectiveScreen.tsx'),mod={exports:{}};
const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
new Function('require','module','exports',compiled)(name=>mocks[name]??require(path.resolve(path.dirname(filename),name)),mod,mod.exports);
const Screen=mod.exports.default;
let screen;
const included=(node,name)=>node.findAllByType('Text').some(text=>text.children.includes(name));
const has=name=>included(screen.root,name);
const button=name=>screen.root.findAllByType('Action').find(node=>node.props.accessibilityLabel===name||included(node,name));
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const press=async(name,count=1)=>{const node=button(name);assert(node,'missing action '+name);assert(!node.props.disabled);await act(async()=>{for(let i=0;i<count;i++)node.props.onPress();await wait();});};
const input=async(name,val)=>{const node=screen.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel===name);assert(node);await act(async()=>node.props.onChangeText(val));};
const start=async()=>await act(async()=>{screen=create(React.createElement(Screen,{goBack(){}}));await wait();});
(async()=>{
 await start();await press('Gutter clean');
 await input('Indicative price per home','15.40');await press('Private group cost scenario');await input('Retained revenue per home (£)','15');await input('Direct cost per home (£)','5');await input('Shared cost for the run (£)','25');await input('Assumed paying households (1–250)','3');assert(has('£5.00'));assert.equal(mutations.length,0);await input('Included work and conditions','Includes a standard gutter clean.');
 await input('Earliest available date','2026-02-30');await press('Review group offer');assert.equal(button('Confirm and publish'),undefined);
 await input('Earliest available date','');await press('Review group offer');assert(button('Confirm and publish'));assert.equal(mutations.length,0);
 group.status='closed';await press('Confirm and publish',2);assert.equal(mutations.length,0);assert(has('This group closed. No new change was sent.'));
 await act(async()=>screen.unmount());
 group.status='open';await start();await press('Gutter clean');
 await input('Indicative price per home','15,40');await input('Included work and conditions','Includes a standard gutter clean.');
 await press('Review group offer');assert.equal(mutations.length,0);
 throwInsert=true;failRead=true;await press('Confirm and publish',2);assert.equal(mutations.length,1);assert(button('Retry same change'));
 failRead=false;await press('Retry same change');assert.equal(mutations.length,1);assert(has('Publication confirmed. Joined households can see your active offer.'));
 assert(reads.some(r=>r.table==='trade_collective_offers'&&r.predicates.some(([k,v])=>k==='id'&&v===mutations[0].payload.id)));
 for(const r of reads)assert(!/organiser_id|customer_id|address|\*/i.test(r.fields));
 await press('Withdraw this offer');throwUpdate=true;await press('Confirm withdrawal',2);assert.equal(mutations.length,2);
 assert(has('Withdrawal confirmed. This offer is no longer active.'));
 assert(mutations[1].predicates.some(([k,v])=>k==='tradesperson_id'&&v===owner));
 await press('Restore previous offer');group.status='closed';await press('Confirm restoration');assert.equal(mutations.length,2);
 await press('Back');assert(has('Your offer receipts'));await press('Saved group offer');assert(has('Includes a standard gutter clean.'));
 user='other';await act(async()=>authEvent('SIGNED_IN',{user:{id:user}}));assert(!has('Includes a standard gutter clean.'));
 await act(async()=>screen.unmount());
 console.log('Actual Collective screen: review-before-publish, double-tap and closure guards, lost acknowledgements, private receipts and account reset passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
