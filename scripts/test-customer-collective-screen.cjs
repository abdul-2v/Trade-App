const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const React=require('react'),{create}=require('react-test-renderer'),{act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
(async()=>{
 const [native,flows,guards,deadline,smart,scenario]=await Promise.all(['nativeCollectiveTools','businessSuiteWorkflows','confirmedWrite','requestDeadline','customerCollectiveIntelligence','collectiveScenario'].map(m=>import('../lib/'+m+'.mjs')));
 let uid='customer-a',authListener,dropGroup=true,dropJoin=true,dropMessage=true,dropMessageRead=false,mutations=[],opened=0;
 const future=new Date(Date.now()+86400000).toISOString();
 const groups=[{id:'group-1',organiser_id:'trader-a',trade:'Roofing',service:'Gutter cleaning',area_label:'Leicester LE4',desired_window:null,target_homes:5,member_count:0,status:'open',created_at:new Date().toISOString(),closes_at:future}];
 const tables={trade_collectives:groups,trade_collective_members:[],trade_collective_offers:[{id:'offer-1',collective_id:'group-1',tradesperson_id:'trader-a',price_per_home:20,includes_vat:false,terms:'Standard gutter clearing and waste removal',earliest_date:null,status:'active',created_at:new Date().toISOString()}],tradesperson_profiles:[{user_id:'trader-a',display_name:'Fixture Roofer',primary_trade:'Roofing'}],profiles:[{id:'customer-a',first_name:'Fixture',last_name:'Customer'}],conversations:[],messages:[]};
 const store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const db={auth:{getUser:async()=>({data:{user:{id:uid}}}),onAuthStateChange:fn=>{authListener=fn;return {data:{subscription:{unsubscribe(){}}}}}},
  from(table){
   let action='read',payload,filters=[],single=false;
   const permit=r=>table==='trade_collective_members'?r.customer_id===uid:table==='trade_collective_offers'?tables.trade_collective_members.some(m=>m.collective_id===r.collective_id&&m.customer_id===uid):table==='conversations'?r.customer_id===uid:table==='messages'?r.sender_id===uid:true;
   const matching=()=>tables[table].filter(r=>permit(r)&&filters.every(([k,v])=>Array.isArray(v)?v.includes(r[k]):r[k]===v));
   const q={select(){return q},eq(k,v){filters.push([k,v]);return q},in(k,v){filters.push([k,v]);return q},order(){return q},limit(){return q},maybeSingle(){single=true;return q;},insert(v){action='insert';payload=v;return q},upsert(v){action='upsert';payload=v;return q},update(v){action='update';payload=v;return q},delete(){action='delete';return q},then(ok,bad){return Promise.resolve().then(()=>{
    if(action==='read'){if(table==='messages'&&dropMessageRead){dropMessageRead=false;throw Error('receipt unavailable');}return {data:single?matching()[0]??null:matching(),error:null};}
    if(action==='delete'){mutations.push({table,action});const records=matching();for(const r of records)tables[table].splice(tables[table].indexOf(r),1);return {data:null,error:null};}
    if(action==='update'){const row=matching()[0];if(row)Object.assign(row,payload);return {data:row??null,error:null};}
    mutations.push({table,action,payload});
    if(table==='trade_collectives'){const row={...payload,member_count:1,status:'open',created_at:new Date().toISOString(),closes_at:future};tables[table].push(row);tables.trade_collective_members.push({collective_id:row.id,customer_id:uid});if(dropGroup){dropGroup=false;throw Error('group response lost');}return {data:row,error:null}}
    if(table==='trade_collective_members'){tables[table].push(payload);if(dropJoin){dropJoin=false;throw Error('join response lost');}return {data:payload,error:null};}
    if(table==='conversations'){const row={id:'thread-1',...payload};tables[table].push(row);return {data:null,error:null};}
    if(table==='messages'){assert.equal(payload.id,undefined,'server generates bigint primary key');assert.ok(payload.client_token);const row={id:tables[table].length+1,...payload};tables[table].push(row);if(dropMessage){dropMessage=false;dropMessageRead=true;throw Error('message response lost');}return {data:row,error:null};}
    return {data:payload,error:null};
   }).then(ok,bad)}};return q;
  }
 };
 const alerts=[];
 const rn={ActivityIndicator:'Progress',Alert:{alert:(...args)=>alerts.push(args)},RefreshControl:'Refresh',ScrollView:'Scroll',Share:{share:async()=>{}},StyleSheet:{create:x=>x,hairlineWidth:1},Switch:'Switch',Text:'Text',TextInput:'Input',View:'View'};
 const mocks={react:React,'react-native':rn,'lucide-react-native':new Proxy({},{get:()=> 'Icon'}),'./Motion':{MotionPressable:'Press'},'./lib/supabase':{supabase:db},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},'./theme':{theme:{colors:{},shadow:{}}},'./lib/nativeCollectiveTools.mjs':native,'./lib/businessSuiteWorkflows.mjs':flows,'./lib/confirmedWrite.mjs':guards,'./lib/requestDeadline.mjs':deadline,'./lib/customerCollectiveIntelligence.mjs':smart,'./lib/collectiveScenario.mjs':scenario};
 mocks['./ToolWorkspaceSummary']=require('./load-tool-workspace.cjs')(mocks);
 const src=ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../CustomerCollectiveScreen.tsx'),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function('require','module','exports','localStorage',src)(name=>{assert(name in mocks,name);return mocks[name]},mod,mod.exports,localStorage);
 let ui;
 const pause=()=>new Promise(r=>setImmediate(r));
 const text=()=>ui.root.findAllByType('Text').flatMap(n=>n.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ');
 const button=label=>ui.root.findAllByType('Press').find(n=>n.props.accessibilityLabel===label||n.findAllByType('Text').some(t=>t.children.includes(label)));
 const press=async(label,count=1)=>{const n=button(label);assert(n,label);assert(!n.props.disabled);await act(async()=>{for(let i=0;i<count;i++)n.props.onPress();await pause();})};
 const field=async(label,value)=>{const n=ui.root.findAllByType('Input').find(n=>n.props.accessibilityLabel===label);assert(n,label);await act(async()=>n.props.onChangeText(value));};
 await act(async()=>{ui=create(React.createElement(mod.exports.default,{goBack(){},openMessages(){opened++}}));await pause();});
 await press('Gutter cleaning');assert.doesNotMatch(text(),/Fixture Roofer|Advertised per-home prices/);
 await press('Join this group',2);assert.equal(mutations.filter(m=>m.table==='trade_collective_members').length,1);assert.match(text(),/Fixture Roofer/);assert.match(text(),/Advertised per-home prices/);assert.match(text(),/1 +VAT unconfirmed/);
 await press('Review enquiry about this offer');assert.equal(mutations.filter(m=>m.table==='messages').length,0);assert.match(text(),/full price including any applicable VAT/);
 await press('Confirm and send enquiry',2);assert.equal(mutations.filter(m=>m.table==='messages').length,1);assert.equal(opened,0);assert.equal(store.size,1);
 groups[0].status='closed';await press('Confirm and send enquiry');assert.equal(mutations.filter(m=>m.table==='messages').length,1);assert.equal(opened,1);assert.equal(store.size,0);groups[0].status='open';
 await press('Leave this group');const leave=alerts.at(-1)[2].find(a=>a.text==='Leave group');await act(async()=>{leave.onPress();await pause();});assert.doesNotMatch(text(),/Fixture Roofer|Advertised per-home prices/);
 // Navigate back through unlabeled icon actual control.
 const first=ui.root.findAllByType('Press')[0];await act(async()=>first.props.onPress());await press('Start a neighbourhood group');
 await field('Service everyone needs *','Annual window cleaning');await field('Broad area *','LE4 1AA');await press('Review Collective');assert.match(alerts.at(-1)[1],/broad area/);
 await field('Broad area *','Leicester LE4');await press('Review Collective');await press('Confirm and create Collective',2);assert.equal(mutations.filter(m=>m.table==='trade_collectives').length,1);assert.equal(store.size,0);assert.match(text(),/Annual window cleaning/);
 uid='customer-b';await act(async()=>{authListener('SIGNED_IN',{user:{id:uid}});await new Promise(r=>setTimeout(r,20));});assert.doesNotMatch(text(),/You're part of this Collective/);
 await act(async()=>ui.unmount());
 console.log('Actual customer Collective: private joined-only offers, atomic join lost ACK, quote review, exact enquiry receipt, leave and group creation retry, full postcode guard and account reset passed.');
})().catch(e=>{console.error(e);process.exit(1)});
