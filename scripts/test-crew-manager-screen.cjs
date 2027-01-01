// Exercise actual native Crew Manager and Group Offer with isolated owner-scoped data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const React=require('react'),{create}=require('react-test-renderer'),{act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
(async()=>{
 const helpers=await import('../lib/crewManager.mjs'),confirmed=await import('../lib/confirmedWrite.mjs');
 const owner='owner-a';
 let uid=owner,authListener,write=0,rpc=0,loseGroup=false,published=0;
 const rpcPayloads=[];
 const members=[{id:'member-1',owner_id:owner,name:'Alex',role:'apprentice',status:'active',notes:'Original'}];
 const tasks=[{id:'task-1',owner_id:owner,member_id:'member-1',title:'Training review',kind:'training',due_on:'2020-01-01',status:'planned',notes:'Supervisor to confirm',actual_hours:1.5,hourly_cost:19.95}];
 const tables={crew_team_members:members,crew_team_tasks:tasks,crew_requests:[{id:'req-a',owner_id:owner,title:'First job'},{id:'req-b',owner_id:owner,title:'Second job'}],trade_suite_crew_hours:[{id:'h1',tradesperson_id:owner,application_id:'a',worked_on:helpers.ukToday(),hours:2,hourly_cost:20},{id:'h2',tradesperson_id:owner,application_id:'b',worked_on:helpers.ukToday(),hours:3,hourly_cost:null}],crew_applications:[{id:'a',request_id:'req-a',worker_id:'worker',status:'accepted'},{id:'b',request_id:'req-b',worker_id:'worker',status:'accepted'}],crew_profiles:[{user_id:'worker',display_name:'Verified helper'}],trade_collectives:[],trade_collective_offers:[]};
 const supabase={auth:{getUser:async()=>({data:{user:{id:uid}}}),onAuthStateChange:cb=>{authListener=cb;return {data:{subscription:{unsubscribe(){}}}}}},
  rpc:async(name,payload)=>{rpc++;rpcPayloads.push(payload);assert.equal(name,'create_trade_group_offer');if(loseGroup)throw Error('connection lost');return {data:payload.p_group_id,error:null}},
  from(table){let operation='read',payload,filters=[];const matching=()=>tables[table].filter(row=>filters.every(([key,val])=>Array.isArray(val)?val.includes(row[key]):row[key]===val));
   const q={select(){return q},eq(k,v){filters.push([k,v]);return q},in(k,v){filters.push([k,v]);return q},is(k,v){filters.push([k,v]);return q},order(){return q},range(start,end){return Promise.resolve({data:matching().slice(start,end+1),error:null})},
    then(resolve,reject){return Promise.resolve({data:matching(),error:null}).then(resolve,reject)},update(v){operation='update';payload=v;return q},insert(v){operation='insert';payload=v;return q},
    async maybeSingle(){
     if(operation==='insert'){write++;tables[table].push({...payload});return {data:payload,error:null}}
     if(operation==='update'){const row=matching()[0];if(row){write++;Object.assign(row,payload);}return {data:row??null,error:null}}
     return {data:matching()[0]??null,error:null};
    }};return q;
  }
 };
 const rn={ActivityIndicator:'Progress',ScrollView:'Scroll',StyleSheet:{create:x=>x,hairlineWidth:1},Text:'Text',TextInput:'Input',View:'View',Switch:'Switch'};
 const mocks={react:React,'react-native':rn,'lucide-react-native':new Proxy({},{get:()=> 'Icon'}),'./Motion':{MotionPressable:'Press'},
  './lib/supabase':{supabase},'./lib/confirmedWrite.mjs':confirmed,'./lib/crewManager.mjs':helpers,'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}}};
 const scenario=await import('../lib/collectiveScenario.mjs');
 const plannerMocks={...mocks,'./theme':{theme:{colors:{}}},'./lib/collectiveScenario.mjs':scenario};
 const planner={exports:{}};new Function('require','module','exports',ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../CollectiveCostPlanner.tsx'),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(name=>plannerMocks[name],planner,planner.exports);mocks['./CollectiveCostPlanner']=planner.exports;
 const source=ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../CrewManagerScreen.tsx'),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function('require','module','exports',source)(name=>{assert(name in mocks,name);return mocks[name]},mod,mod.exports);
 let screen;
 const wait=()=>new Promise(r=>setImmediate(r));
 const text=()=>screen.root.findAllByType('Text').flatMap(n=>n.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ');
 const button=label=>screen.root.findAllByType('Press').find(n=>n.props.accessibilityLabel===label||n.findAllByType('Text').some(t=>t.children.includes(label)));
 const press=async(label)=>{const n=button(label);assert(n,label);assert(!n.props.disabled);await act(async()=>{n.props.onPress();await wait()})};
 const input=async(label,value)=>{const n=screen.root.findAllByType('Input').find(n=>n.props.accessibilityLabel===label);assert(n,label);await act(async()=>n.props.onChangeText(value))};
 await act(async()=>{screen=create(React.createElement(mod.exports.default,{goBack(){},openCrew(){},openOperations(){},openCollective(){}}));await wait()});
 assert.match(text(),/Alex/);
 await input('Find by name, role or availability','not found');assert.match(text(),/No team members match/);
 await input('Find by name, role or availability','Alex');await press('Alex');await input('Name','Alex renamed');
 members[0].notes='Website edit';
 await press('Save member');assert.equal(write,1);assert.equal(members[0].notes,'Website edit');assert.equal(members[0].name,'Alex renamed');
 await press('Planner');assert.match(text(),/1\s+overdue/);await press('overdue');assert.match(text(),/Training review/);
 await press('Training review');assert.match(text(),/supervision, training objectives/);
 await press('Cancel');await press('Hours & costs');assert.match(text(),/£29.93/);assert.match(text(),/Verified helper\s+·\s+5\.00\s+h ·\s+£40\.00\s+known cost/);assert.match(text(),/1\s+rates missing/);
 uid='owner-b';await act(async()=>{authListener('SIGNED_IN',{user:{id:uid}});await new Promise(r=>setTimeout(r,20));});
 assert.doesNotMatch(text(),/Alex|Training review/);
 await act(async()=>screen.unmount());
 await act(async()=>{screen=create(React.createElement(mod.exports.NewGroupOfferScreen,{goBack(){},onPublished(){published++}}));await wait()});
 await press('Review offer');assert.equal(rpc,0);assert.match(text(),/Trade must be/);
 await input('Trade','Plumbing');await input('Service / offer title','Boiler service');await input('Town or general area','Leicester');
 await input('Price per home (£)','19.95');await press('Private group cost scenario');await input('Retained revenue per home (£)','18');await input('Direct cost per home (£)','10');await input('Shared cost for the run (£)','24');await input('Assumed paying households (1–250)','3');assert.match(text(),/£0.00 +remaining after these costs/);assert.equal(rpc,0);await input('Offer terms and what is included','Includes agreed standard service scope');
 await input('Town or general area','LE1 5AB');await press('Review offer');assert.match(text(),/broad area/);assert.equal(rpc,0);
 await input('Town or general area','Leicester');await press('Review offer');assert.match(text(),/£99.75/);assert.equal(rpc,0);
 loseGroup=true;await press('Publish group offer');assert.equal(rpc,1);assert.equal(published,0);assert.match(text(),/Publication not confirmed/);assert(button('Edit details').props.disabled);
 loseGroup=false;await press('Retry same group offer');assert.equal(rpc,2);assert.equal(published,1);assert.deepEqual(rpcPayloads[0],rpcPayloads[1]);assert(!Object.keys(rpcPayloads[0]).some(x=>/revenue|variable|fixed|count/i.test(x)));
 uid='owner-c';await act(async()=>{authListener('SIGNED_IN',{user:{id:uid}});await wait()});assert.doesNotMatch(text(),/Boiler service/);assert.match(text(),/Your account changed/);assert.equal(rpc,2);
 await act(async()=>screen.unmount());
 console.log('Actual Crew Manager: roster search, changed-only cross-device edit, overdue training and exact costs, owner reset, group review and publication passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
