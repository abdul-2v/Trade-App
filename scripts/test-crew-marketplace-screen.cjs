const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const React=require('react'),{create}=require('react-test-renderer'),{act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
(async()=>{
 const [flows,confirmed,deadline,market]=await Promise.all(['businessSuiteWorkflows','confirmedWrite','requestDeadline','crewMarketplace'].map(m=>import('../lib/'+m+'.mjs')));
 let owner='fixture-hirer',listener,writes=0,dropAck=true;
 const rows={crew_profiles:[],crew_requests:[],crew_applications:[],crew_saved:[],tradarr_notifications:[],tradarr_user_blocks:[]};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const db={auth:{getUser:async()=>({data:{user:{id:owner}},error:null}),onAuthStateChange:fn=>{listener=fn;return {data:{subscription:{unsubscribe(){}}}}}},
 from(table){let payload;const preds=[];const matching=()=>rows[table].filter(row=>preds.every(([key,v])=>Array.isArray(v)?v.includes(row[key]):row[key]===v));
 const q={select(){return q},eq(k,v){preds.push([k,v]);return q},in(k,v){preds.push([k,v]);return q},order(){return q},limit(){return q},insert(v){payload=v;return q},
 then(ok,bad){return Promise.resolve({data:matching(),error:null}).then(ok,bad)},
 async maybeSingle(){
  if(!payload)return {data:matching()[0]??null,error:null};
  assert.equal(payload.owner_id,owner);assert(!rows[table].some(r=>r.id===payload.id));writes++;rows[table].push({...payload,expires_at:'2027-02-01T00:00:00Z',created_at:'2027-01-01T00:00:00Z'});
  if(dropAck){dropAck=false;throw Error('Fixture response lost after insert');}
  return {data:rows[table].at(-1),error:null};
 }};return q;}};
 const rn={ActivityIndicator:'Progress',Alert:{alert(){}},KeyboardAvoidingView:'Keyboard',Linking:{},Platform:{OS:'ios'},ScrollView:'Scroll',StyleSheet:{create:x=>x,hairlineWidth:1},Text:'Text',TextInput:'Input',View:'View'};
 const mocks={react:React,'react-native':rn,'lucide-react-native':new Proxy({},{get:()=> 'Icon'}),'./Motion':{MotionPressable:'Press'},'./lib/supabase':{supabase:db},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},'./theme':{theme:{colors:{},shadow:{}}},'./lib/confirmedWrite.mjs':confirmed,'./lib/businessSuiteWorkflows.mjs':flows,'./lib/requestDeadline.mjs':deadline,'./lib/crewMarketplace.mjs':market};
 mocks['./ToolInterface']=require('./load-tool-interface.cjs')(mocks);
 const src=ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../TradarrCrewScreen.tsx'),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function('require','module','exports','localStorage',src)(name=>{assert(name in mocks,name);return mocks[name]},mod,mod.exports,localStorage);
 let screen;
 const wait=()=>new Promise(r=>setImmediate(r));
 const text=()=>screen.root.findAllByType('Text').flatMap(n=>n.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ');
 const button=label=>screen.root.findAllByType('Press').find(n=>n.props.accessibilityLabel===label||n.findAllByType('Text').some(t=>t.children.includes(label)));
 const press=async(label,count=1)=>{const n=button(label);assert(n,label);assert(!n.props.disabled);await act(async()=>{for(let i=0;i<count;i++)n.props.onPress();await wait()})};
 const input=async(label,val)=>{const n=screen.root.findAllByType('Input').find(n=>n.props.accessibilityLabel===label);assert(n,label);await act(async()=>n.props.onChangeText(val))};
 await act(async()=>{screen=create(React.createElement(mod.exports.default,{goBack(){},initialEntry:'post'}));await wait()});
 await press('Review request');assert.equal(writes,0);assert.match(text(),/advertised amount/);
 await input('Job title','Bathroom work helper');
 await input('Trade','Plumbing');await input('Town / general area','Leicester');await input('Work and requirements','Help move materials under appropriate supervision and confirm safe access.');
 await press('Hour');await input('Pay offered (£)','12.71');await input('How many people?','2');
 await press('Review request');assert(button('Confirm and publish request'));
 await input('Pay offered (£)','12.70');assert(!button('Confirm and publish request'));
 await press('Review request');assert.match(text(),/below the current Crew pilot floor/);assert.equal(writes,0);
 await input('Pay offered (£)','12.71');await press('Review request');await press('Confirm and publish request',2);
 assert.equal(writes,1);assert.equal(storage.size,0);assert.match(text(),/Bathroom work helper/);
 owner='fixture-other';await act(async()=>{listener('SIGNED_IN',{user:{id:owner}});await new Promise(r=>setTimeout(r,25));});
 assert.doesNotMatch(text(),/My requests \(1\)/); // other owner can see public listing only in work tab
 await act(async()=>screen.unmount());
 console.log('Actual Crew marketplace: field validation, review invalidation after edit, exact pay floor, double-tap and lost ACK receipt, owner-scoped reset passed.');
})().catch(e=>{console.error(e);process.exit(1)});
