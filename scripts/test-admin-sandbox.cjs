const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const React=require('react');
const {randomUUID:makeClientWriteId}=require('node:crypto');
const {act,create}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
const mockError=new Error('sandbox must never call Supabase data APIs');
let verificationCalls=0,mode='staff',assurance='aal2',verifyId='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d';
let token='fixture-original-session', currentId='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d', rotatedToken=null, changedId=null;
const authEvents=new Set();
let alertDialog=null;
const appState=new Set();
const emitAppState=(state)=>{for(const receive of [...appState])receive(state);};
const authClaims=()=>({id:verifyId,app_metadata:{tradarr_staff:mode==='staff'}});
const authCalls={async getUser(snapshot){verificationCalls++;assert.equal(snapshot,token);return {data:{user:authClaims()}};},
 async getSession(){return {data:{session:{access_token:token,user:{...authClaims(),id:currentId}}}};},
 onAuthStateChange(callback){authEvents.add(callback);return {data:{subscription:{unsubscribe(){authEvents.delete(callback);}}}};},
 mfa:{
  async getAuthenticatorAssuranceLevel(snapshot){
   assert.equal(snapshot,token);
   if(rotatedToken)token=rotatedToken;
   if(changedId)currentId=changedId;
   return {data:{currentLevel:assurance}};
  },
  async listFactors(){return {data:{totp:[{id:'totp-fixture'}]}};},
 }
};
let revision=0,state=null,reads=0,writes=0,modeNetwork=null;
const receipts=new Map();
const calls=[];
async function rpc(name,params){
 if(name==='tradarr_admin_sandbox_read'){
  assert.equal(params,undefined);reads++;
  if(mode==='ordinary'||assurance!=='aal2')return {data:null,error:{code:'42501'}};
  if(modeNetwork==='offline')throw Error('offline fixture');
  return {data:{revision,state},error:null};
 }
 if(name!=='tradarr_admin_sandbox_write')throw mockError;
 assert.deepEqual(Object.keys(params).sort(),['p_expected_revision','p_operation_id','p_state']);
 assert.deepEqual(Object.keys(params.p_state),['jobs']);assert.match(params.p_operation_id,/^[a-f0-9-]{36}$/);
 writes++;calls.push(params);
 if(mode==='ordinary'||assurance!=='aal2')return {data:null,error:{code:'42501'}};
 if(modeNetwork==='offline')throw Error('offline fixture');
 if(modeNetwork==='reject')return {data:null,error:{code:'22023'}};
 if(receipts.has(params.p_operation_id)){
  assert.deepEqual(receipts.get(params.p_operation_id),params);return {data:{revision,state,applied:true},error:null};
 }
 if(params.p_expected_revision!==revision)return {data:{revision,state,applied:false},error:null};
 state=structuredClone(params.p_state);revision++;
 receipts.set(params.p_operation_id,params);
 if(modeNetwork==='lost-receipt'){modeNetwork=null;throw Error('connection lost after storing');}
 return {data:{revision,state,applied:true},error:null};
}
const proxy=new Proxy({auth:authCalls,rpc(name,params){return {setHeader(key,value){
 assert.equal(key,'Authorization');assert.equal(value,'Bearer '+token);return rpc(name,params);
}};}},{get(value,key){if(key in value)return value[key];throw mockError;}});
class Value{stopAnimation(){}setValue(){}interpolate(){return 1;}}
let inboxHarness=false;
const inboxSupabase={auth:{async getUser(){return {data:{user:null}}}},from(){throw mockError;},rpc(){throw mockError;}};
const modules=new Map();
const renderModules={
 react:React,
 'react-native':new Proxy({
  StyleSheet:{create:s=>s},BackHandler:{addEventListener:()=>({remove(){}})},
  Alert:{alert(...args){alertDialog=args;}},
  AppState:{addEventListener:(name,cb)=>{appState.add(cb);return {remove(){appState.delete(cb);}};},currentState:'active'},
  useWindowDimensions:()=>({width:320,height:590,fontScale:1.55}),
  Animated:{View:'AnimatedView',Value,timing:()=>({start(){}})},
  AccessibilityInfo:{async isReduceMotionEnabled(){return true;}},Easing:{out:fn=>fn,cubic(){}}
 },{get:(item,key)=>key in item?item[key]:String(key)}),
 'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),
 './theme':{theme:{colors:{ink:'#071818',customerBackground:'#FFFFFF',teal:'#123456',darkTeal:'#051818',muted:'#465656',white:'#FFFFFF'},font:{editorial:'System'}}},
 './Motion':{MotionPressable:'MotionPressable',NavPill:'NavPill'},
 './PhoneLayout':{PhoneKeyboardFrame:'PhoneKeyboardFrame',usePhoneKeyboard:()=>({shown:false,height:0})},
 './TradarrAdminHub':{default:'UnexpectedLiveAdminHub',__esModule:true},
 './UnifiedMessagesScreen':{default:'LiveInboxFixture',__esModule:true},
 './TradarrNotificationsScreen':{default:'ActivityFixture',__esModule:true},
};
const normalize=path=>path.replace(/^\.\//,'');
const load=(original)=>{
 const path=normalize(original);
 if(modules.has(path))return modules.get(path);
 const useFile=fs.existsSync(path+'.ts')?path+'.ts':path+'.tsx';
 const code=fs.readFileSync(useFile,'utf8');
 const output=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 const exports={};modules.set(path,exports);
 new Function('exports','require',output)(exports,name=>{
  if(name in renderModules)return renderModules[name];
  if(name==='./lib/supabase')return {supabase:path==='TradarrInboxScreen'?inboxSupabase:proxy};
  if(name==='./lib/confirmedWrite.mjs')return {makeClientWriteId};
  if(name==='./lib/requestDeadline.mjs')return {withRequestDeadline:job=>Promise.resolve().then(job)};
  if(name==='./adminSandbox')return load('lib/adminSandbox');
  if(name==='./adminSandboxFixtures.json')return require('../lib/adminSandboxFixtures.json');
  assert.match(name,/^\.\/(lib\/(adminSandbox|adminSandboxReplication|jobStageTools)|AdminSandboxScreen|JobStageActions|TradarrAdminGateway)$/);
  return load(name);
 });
 return exports;
};
const fixtures=require('../lib/adminSandboxFixtures.json');
const {createSandbox,sendSandboxReply,advanceSandboxJob,sandboxStaffClaim,sandboxTransitions}=load('lib/adminSandbox');
assert.equal(new Set(fixtures.jobs.map(job=>job.title)).size,13);
assert.equal(new Set(fixtures.jobs.map(job=>job.stage)).size,13);
assert.ok(fixtures.jobs.every(job=>job.messages.length>=2));
assert.equal(sandboxStaffClaim({id:'a69fc047-498d-4c6e-9bcc-8b81e5c10b9d',user_metadata:{tradarr_staff:true}}),false);
assert.equal(sandboxStaffClaim({id:'other',app_metadata:{tradarr_staff:true}},'a69fc047-498d-4c6e-9bcc-8b81e5c10b9d'),false);
assert.equal(sandboxStaffClaim({id:'a69fc047-498d-4c6e-9bcc-8b81e5c10b9d',app_metadata:{tradarr_staff:true}}),true);
assert.equal(sandboxStaffClaim({id:'other',app_metadata:{tradarr_staff:true}}),false);
const zero=createSandbox();
assert.equal(sendSandboxReply(zero,'TEST-2012','customer','No late send','2026-12-05T09:15:00Z'),zero);
assert.equal(sendSandboxReply(zero,'TEST-2013','tradesperson','No late send','2026-12-05T09:15:00Z'),zero);
assert.notEqual(sendSandboxReply(zero,'TEST-2011','customer','Aftercare question','2026-12-05T09:15:00Z'),zero);
assert.equal(advanceSandboxJob(zero,'TEST-2012','cancelled','booked','customer','now'),zero);
assert.equal(advanceSandboxJob(zero,'TEST-2005','booked','en_route','customer','now'),zero);
assert.equal(advanceSandboxJob(zero,'TEST-2005','posted','en_route','tradesperson','now'),zero);

const {default:Session,AdminSandboxEntry}=load('AdminSandboxScreen');
let tree;
const labels=()=>tree.root.findAll(node=>typeof node.type==='string'&&node.props.accessibilityLabel).map(node=>node.props.accessibilityLabel);
const content=()=>tree.root.findAllByType('Text').flatMap(node=>node.children).filter(value=>typeof value==='string'||typeof value==='number').join(' ').replace(/\s+/g,' ');
const findByText=(type,label)=>tree.root.findAllByType(type).find(node=>node.findAllByType('Text')
 .some(textNode=>textNode.children.join('')===label));
const button=(label)=>tree.root.findAllByType('Pressable').find(node=>node.props.accessibilityLabel===label)||findByText('Pressable',label);
const press=(label)=>{const target=button(label);assert.ok(target,'Missing actual button: '+label);act(()=>target.props.onPress());};
const asyncPress=async(label)=>{const target=button(label);assert.ok(target,'Missing actual button: '+label);
 assert.equal(!!target.props.disabled,false,'Cannot press disabled '+label);
 await act(async()=>target.props.onPress());
};
const render=async(role,view,goBack=()=>{})=>{await act(async()=>{tree=create(React.createElement(Session,{userId:'a69fc047-498d-4c6e-9bcc-8b81e5c10b9d',role,view,goBack}));});};
const unmount=()=>act(()=>tree.unmount());
async function entryPointTests(){
 const app=fs.readFileSync('App.tsx','utf8');
 const inbox=fs.readFileSync('UnifiedMessagesScreen.tsx','utf8');
 const entry=fs.readFileSync('TradarrInboxScreen.tsx','utf8');
 const {initialInlineJobs,inlineOffers,inlineRequests,testId}=load('lib/inlineTestJobs');
 const examples=initialInlineJobs();
 assert.equal(examples.length,78);
 assert.equal(new Set(examples.map(j=>j.id)).size,78);
 assert.ok(examples.every(j=>testId(j.id)&&j.messages.length>=2));
 assert.equal(inlineOffers(examples,true).length+inlineOffers(examples,false).length,78);
 assert.equal(inlineRequests(examples).length,78);
 assert.match(app, /<TradeJobsScreen[^\n]+inlinePreview=\{inlinePreview\}/);
 assert.match(app, /<RequestsScreen\b[^<>]{0,160}\binlinePreview=\{inlinePreview\}/);
 assert.match(app, /<TradeMessagesScreen[^\n]+inlinePreview=\{inlinePreview\}/);
 assert.ok(app.includes('const visibleUrgent=[...inlineOffers(testRows,true),...jobs]'));
 assert.ok(app.includes('const visibleMarket=[...inlineOffers(testRows,false),...marketJobs]'));
 assert.ok(app.includes('if(testId(job.offerId))')&&app.includes('!urgent&&!test&&'));
 assert.ok(app.includes('visibleJobs.length?visibleJobs.map(row=>')&&app.includes('visibleJobs.map(row=>')&&app.includes('<JobDetailOverview')&&app.includes('<TestJobToolPanel'));
 assert.ok(app.includes('<CustomerRequestOverview')&&app.includes('test={testJob}')&&app.includes('onTool={tool=>testJob?setCustomerTestTool(tool):openStageTool(tool)}'),'Inline customer jobs must open the full workspace with isolated test tools');
 assert.ok(inbox.includes('const combinedInbox=[...testInbox,...inbox]')&&inbox.includes('if(testId(selectedId))'));
 assert.ok(entry.includes('inlinePreview={inlinePreview}'));
 assert.ok(app.includes('sandboxStaffClaim(session?.user)'));
}
const {createSandboxReplication}=load('lib/adminSandboxReplication');
async function replicationBoundaries(){
 let answerOldRead;
 let readCalls=0,writeCalls=0;
 const newer=sendSandboxReply(zero,'TEST-2010','customer','Confirmed on phone','2026-12-05T13:15:00Z');
 const replica=createSandboxReplication({
  async read(){readCalls++;if(readCalls===1)return {data:{revision:1,state:{jobs:zero.jobs}},error:null};
   return new Promise(resolve=>{answerOldRead=resolve;});},
  async write(input){writeCalls++;return {data:{revision:2,state:input.p_state,applied:true},error:null};},
  id:makeClientWriteId,
 });
 await replica.refresh();
 const race=replica.refresh();
 await replica.change(()=>newer);
 answerOldRead({data:{revision:1,state:{jobs:zero.jobs}},error:null});
 await race;
 assert.equal(replica.getSnapshot().revision,2,'stale read must not undo newer acknowledged write');
 assert.equal(replica.getSnapshot().jobs.find(row=>row.id==='TEST-2010').messages.at(-1).text,'Confirmed on phone');
 assert.equal(writeCalls,1);
 const capped=structuredClone(zero);const job=capped.jobs.find(row=>row.id==='TEST-2010');
 job.messages=Array.from({length:120},(_,i)=>({from:'tradesperson',text:'Fictional note '+i,time:'09:22'}));
 const capReplica=createSandboxReplication({
  async read(){return {data:{revision:8,state:{jobs:capped.jobs}},error:null};},
  async write(){throw Error('message above local cap must not reach network');},id:makeClientWriteId,
 });
 await capReplica.refresh();
 await capReplica.change(old=>sendSandboxReply(old,'TEST-2010','customer','Typed reply is not sent','2026-12-05T13:15:00Z'));
 assert.match(capReplica.getSnapshot().note,/120-message limit/);
 assert.equal(capReplica.getSnapshot().pending,false);
 const resetReplica=createSandboxReplication({
  async read(){return {data:{revision:3,state:{jobs:newer.jobs}},error:null};},
  async write(){return {data:{revision:0,state:null,applied:false},error:null};},id:makeClientWriteId,
 });
 await resetReplica.refresh();
 await resetReplica.change(createSandbox);
 assert.equal(resetReplica.getSnapshot().revision,0);assert.equal(resetReplica.getSnapshot().jobs.length,13);
 assert.match(resetReplica.getSnapshot().note,/Changed on another device/);
}
(async()=>{
 await replicationBoundaries();
 await entryPointTests();
 mode='ordinary';await render('customer','jobs');assert.match(content(),/Owner access unavailable/);assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 mode='staff';assurance='aal1';await render('customer','jobs');assert.match(content(),/Confirm it’s you/);assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 assurance='aal2';verifyId='wrong-user';await render('customer','jobs');assert.match(content(),/Owner access unavailable/);unmount();
 verifyId='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d';changedId='wrong-user';await render('customer','jobs');assert.match(content(),/Owner access unavailable/);unmount();
 changedId=null;currentId='a69fc047-498d-4c6e-9bcc-8b81e5c10b9d';rotatedToken='fixture-rotated-token';await render('customer','jobs');assert.match(content(),/Owner access unavailable/);
 assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 assert.equal(reads,0,'unauthorized entry must not call sandbox RPC');
 rotatedToken=null;let returned=false;await render('tradesperson','jobs',()=>{returned=true;});
 assert.match(content(),/13 TEST JOBS/);
 for(const job of fixtures.jobs)assert.ok(button('Open test job '+job.title),job.title+' missing from Jobs');
 press('Open test job Replace patio door handle');
 assert.ok(button('Mark on the way'));await asyncPress('Mark on the way');assert.match(content(),/On the way/);
 press('Open linked test conversation');assert.match(content(),/Test status: On the way/);
 press('View test job');assert.match(content(),/Replace patio door handle/);
 press('Back');press('Leave admin sandbox');assert.equal(returned,false);act(()=>alertDialog[2][1].onPress());assert.equal(returned,true);unmount();
 await render('customer','inbox');assert.match(content(),/13 TEST CONVERSATIONS/);
 press('Open test conversation for Fit two bathroom extractor fans');
 act(()=>tree.root.findByType('TextInput').props.onChangeText('The reference on the invoice is correct.'));
 await asyncPress('Send test reply');
 assert.match(content(),/You · Customer The reference on the invoice is correct/);
 press('Tradesperson');
 assert.match(content(),/The reference on the invoice is correct/);
 assert.ok(tree.root.findAllByType('View').some(view=>view.findAllByType('Text').length===3
  && view.findAllByType('Text')[0].children.join('')===fixtures.jobs.find(j=>j.id==='TEST-2010').customer
  && view.findAllByType('Text')[1].children.join('')==='The reference on the invoice is correct.'),'same test reply is incoming to trade');
 press('Back');press('Open test conversation for Clean overflowing rear gutter');
 assert.match(content(),/read-only/);assert.ok(!labels().includes('Test reply'));
 press('Back');press('Open test conversation for Assess cracked garden wall');
 assert.match(content(),/read-only/);assert.ok(!labels().includes('Test reply'));
 press('Reset sandbox');await act(async()=>alertDialog[2][1].onPress());
 assert.match(content(),/13 TEST CONVERSATIONS/);
 press('Open test conversation for Fit two bathroom extractor fans');
 assert.doesNotMatch(content(),/The reference on the invoice is correct/);
 // Foreground revalidation hides all existing examples after staff is revoked.
 mode='ordinary';
 await act(async()=>{emitAppState('active');});assert.match(content(),/Owner access unavailable/);
 assert.doesNotMatch(content(),/Fit two bathroom extractor fans/);
 assert.ok(verificationCalls>=6);
 unmount();
 // Simulated website and app edit the same admin-owned sandbox, concurrently.
 mode='staff';await render('customer','inbox');
 press('Open test conversation for Fit two bathroom extractor fans');
 act(()=>tree.root.findByType('TextInput').props.onChangeText('My phone typed text'));
 state=structuredClone(state);state.jobs.find(row=>row.id==='TEST-2010').messages.push({from:'tradesperson',text:'From the website',time:'2026-12-05T10:01:00Z'});revision++;
 await asyncPress('Send test reply');
 assert.match(content(),/Changed on another device/);
 assert.match(content(),/From the website/);
 assert.equal(tree.root.findByType('TextInput').props.value,'My phone typed text');
 modeNetwork='lost-receipt';
 await asyncPress('Send test reply');
 const retryPayload=calls.at(-1);
 assert.match(content(),/Save not confirmed/);
 assert.equal(tree.root.findByType('TextInput').props.value,'My phone typed text');
 assert.doesNotMatch(content(),/My phone typed text/);
 assert.equal(button('Send test reply').props.disabled,true);
 const server=state.jobs.find(row=>row.id==='TEST-2010');
 assert.equal(server.messages.filter(row=>row.text==='My phone typed text').length,1);
 state=structuredClone(state);state.jobs.find(row=>row.id==='TEST-2010').messages.push({from:'tradesperson',text:'A newer browser reply',time:'2026-12-05T10:03:00Z'});revision++;
 act(()=>tree.root.findByType('TextInput').props.onChangeText('Unsent second edit'));
 await asyncPress('Retry save');
 assert.deepEqual(retryPayload,calls.at(-1),'lost ack must retry exact UUID, expected revision and payload');
 assert.match(content(),/A newer browser reply/);
 assert.match(content(),/My phone typed text/);
 assert.equal(tree.root.findByType('TextInput').props.value,'Unsent second edit','successful old ack must not clear newly typed text');
 const readsBefore=reads;
 state=structuredClone(state);state.jobs.find(row=>row.id==='TEST-2010').messages.push({from:'tradesperson',text:'Poll from website',time:'2026-12-05T10:05:00Z'});revision++;
 await act(async()=>{emitAppState('active');});
 assert.ok(reads>readsBefore);press('Open test conversation for Fit two bathroom extractor fans');
 assert.match(content(),/Poll from website/);
 assert.equal(tree.root.findByType('TextInput').props.value,'Unsent second edit','MFA foreground recheck does not destroy draft');
 modeNetwork='offline';await act(async()=>emitAppState('active'));
 press('Open test conversation for Fit two bathroom extractor fans');
 assert.equal(button('Send test reply').props.disabled,true);
 assert.match(content(),/Could not sync/);
 assert.ok(writes>0);
 modeNetwork=null;
 token='fixture-new-foreground-token';
 await act(async()=>{for(const receive of [...authEvents])receive('TOKEN_REFRESHED',{access_token:token,user:authClaims()});});
 press('Open test conversation for Fit two bathroom extractor fans');
 assert.equal(tree.root.findByType('TextInput').props.value,'Unsent second edit');
 modeNetwork='reject';await asyncPress('Send test reply');
 assert.match(content(),/save was rejected/);
 assert.equal(tree.root.findByType('TextInput').props.value,'Unsent second edit');
 assert.ok(!button('Retry save'),'invalid data must not be blindly repeated');
 modeNetwork=null;
 currentId='different-admin';const beforeSwitchWrites=writes;
 await asyncPress('Send test reply');
 assert.equal(writes,beforeSwitchWrites,'stale screen cannot run an RPC for a changed admin');
 assert.match(content(),/access could not be verified/);
 assert.doesNotMatch(content(),/Fit two bathroom extractor fans/);
 unmount();
 console.log('PASS native Jobs/Inbox buttons, verified staff AAL2, exact identity and token rotation guard, 13 jobs and threads, local two-role replies, status/continuation, closed guards, shared RPC conflict/write retry, stale reads, cap, rejection and foreground refresh; no production API calls.');
})().catch(error=>{console.error(error);if(tree)try{unmount();}catch{}process.exitCode=1;});

const scenarioSets=[{id:'mixed',jobs:fixtures.jobs},...fixtures.packs];
assert.equal(scenarioSets.length,6);
assert.equal(new Set(scenarioSets.flatMap(pack=>pack.jobs.map(job=>job.title))).size,78);
for(const pack of scenarioSets){
 assert.equal(pack.jobs.length,13);
 assert.deepEqual(pack.jobs.map(job=>job.id),fixtures.jobs.map(job=>job.id));
 assert.deepEqual(pack.jobs.map(job=>job.stage),fixtures.stages.map(stage=>stage.id));
 assert.ok(pack.jobs.every(job=>job.messages.length>=2&&job.messages.some(m=>m.from==='customer')&&job.messages.some(m=>m.from==='tradesperson')));
 assert.ok(pack.jobs.every(job=>job.amountPence===null||job.depositPence<=job.amountPence));
}

const {createSandboxPack,sandboxPackId}=load('lib/adminSandbox');
for(const pack of scenarioSets){const loaded=createSandboxPack(pack.id);assert.equal(sandboxPackId(loaded.jobs),pack.id);assert.deepEqual(loaded.jobs,pack.jobs);}

// Inbox redesign retains one conversation action, actual fixture stage and live refresh.
{const messageList=fs.readFileSync('UnifiedMessagesScreen.tsx','utf8'),entry=fs.readFileSync('TradarrInboxScreen.tsx','utf8');
 assert.ok(messageList.includes('jobStage:j.stage')&&messageList.includes('stageName(v.jobStage)')&&messageList.includes('v.jobTitle')&&messageList.includes('s.jobContext')&&messageList.includes('s.unreadDot')&&messageList.includes('s.previewLine')&&messageList.includes('setTestSeen(prev=>({...prev,[v.id]:true}))')&&messageList.includes('setSelectedId(v.id)')&&messageList.includes("(status?', '+status:'')"),'Current inbox rows preserve the correct test stage, job context, unread state and single open action');
 assert.ok(messageList.includes('<InboxEmptyMotion/>')&&messageList.includes('setUnreadOnly(value)')&&messageList.includes('[false,true].map(value=>')&&entry.includes('style={s.testToggle}'),'Inbox retains empty animation, filter reset and compact test toggle');}
