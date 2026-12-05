const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const React=require('react');
const {act,create}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
const mockError=new Error('sandbox must never call Supabase data APIs');
let verificationCalls=0,mode='staff',assurance='aal2',verifyId='owner';
let token='fixture-original-session', currentId='owner', rotatedToken=null, changedId=null;
let alertDialog=null;
let appState;
const authClaims=()=>({id:verifyId,app_metadata:{tradarr_staff:mode==='staff'}});
const authCalls={async getUser(snapshot){verificationCalls++;assert.equal(snapshot,token);return {data:{user:authClaims()}};},
 async getSession(){return {data:{session:{access_token:token,user:{...authClaims(),id:currentId}}}};},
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
const proxy=new Proxy({auth:authCalls},{get(value,key){if(key==='auth')return value[key];throw mockError;}});
class Value{stopAnimation(){}setValue(){}interpolate(){return 1;}}
let inboxHarness=false;
const inboxSupabase={auth:{async getUser(){return {data:{user:null}}}},from(){throw mockError;},rpc(){throw mockError;}};
const modules=new Map();
const renderModules={
 react:React,
 'react-native':new Proxy({
  StyleSheet:{create:s=>s},BackHandler:{addEventListener:()=>({remove(){}})},
  Alert:{alert(...args){alertDialog=args;}},
  AppState:{addEventListener:(name,cb)=>{appState=cb;return {remove(){if(appState===cb)appState=undefined;}};},currentState:'active'},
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
  if(name==='./lib/supabase')return {supabase:inboxHarness?inboxSupabase:proxy};
  if(name==='./adminSandboxFixtures.json')return require('../lib/adminSandboxFixtures.json');
  assert.match(name,/^\.\/(lib\/(adminSandbox|jobStageTools)|AdminSandboxScreen|JobStageActions|TradarrAdminGateway)$/);
  return load(name);
 });
 return exports;
};
const fixtures=require('../lib/adminSandboxFixtures.json');
const {createSandbox,sendSandboxReply,advanceSandboxJob,sandboxStaffClaim,sandboxTransitions}=load('lib/adminSandbox');
assert.equal(new Set(fixtures.jobs.map(job=>job.title)).size,13);
assert.equal(new Set(fixtures.jobs.map(job=>job.stage)).size,13);
assert.ok(fixtures.jobs.every(job=>job.messages.length>=2));
assert.equal(sandboxStaffClaim({id:'owner',user_metadata:{tradarr_staff:true}}),false);
assert.equal(sandboxStaffClaim({id:'other',app_metadata:{tradarr_staff:true}},'owner'),false);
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
const render=async(role,view,goBack=()=>{})=>{await act(async()=>{tree=create(React.createElement(Session,{userId:'owner',role,view,goBack}));});};
const unmount=()=>act(()=>tree.unmount());
async function entryPointTests(){
 // Extract the actual JSX entry from the production Jobs dashboard,
 // exercising the same Pressable with and without the trusted callback.
 const app=fs.readFileSync('App.tsx','utf8');
 const trade=app.slice(app.indexOf('function TradeJobsScreen('),app.indexOf('function TradeMapScreen('));
 const point=trade.match(/\{onOpenSandbox\?<AdminSandboxEntry view="jobs" onOpen=\{onOpenSandbox\}\/>:null\}/);
 assert.ok(point,'Actual trader Jobs must have the guarded sandbox entry.');
 const inline=ts.transpileModule('function Entry({onOpenSandbox}){return <>{'+point[0].slice(1,-1)+'}</>;}',{
  compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React},}).outputText;
 const ActualJobsEntry=new Function('React','AdminSandboxEntry',inline+'\nreturn Entry;')(React,AdminSandboxEntry);
 let origin='';
 act(()=>{tree=create(React.createElement(ActualJobsEntry));});assert.ok(!button('Open Admin Sandbox Jobs'));unmount();
 act(()=>{tree=create(React.createElement(ActualJobsEntry,{onOpenSandbox:()=>{origin='jobs'}}));});press('Open Admin Sandbox Jobs');unmount();assert.equal(origin,'jobs');
 assert.match(app, /<TradeJobsScreen\s+\{\.\.\.tradeProps\}\s+onOpenSandbox=\{sandboxJobs\}/);
 assert.match(app, /<RequestsScreen\s+onOpenSandbox=\{sandboxJobs\}/);
 assert.match(app, /<MessagesScreen[^\n]+onOpenSandbox=\{sandboxInbox\}/);
 assert.match(app, /<TradeMessagesScreen[^\n]+onOpenSandbox=\{sandboxInbox\}/);
 assert.match(app, /if \(adminSandbox&&adminUser===adminSandbox.owner&&mode!=='crew'\)/);
 // Render the actual shared Inbox surface; its ordinary remote data calls are
 // stubbed as signed out, and this separate CTA does not open a live chat.
 inboxHarness=true;
 const {default:Inbox}=load('TradarrInboxScreen');
 await act(async()=>{tree=create(React.createElement(Inbox,{role:'customer',onOpenOther(){throw mockError;}}));});
 assert.ok(!button('Open Admin Sandbox Inbox'));unmount();
 await act(async()=>{tree=create(React.createElement(Inbox,{role:'customer',onOpenOther(){throw mockError;},onOpenSandbox:()=>{origin='inbox'}}));});
 // Inbox uses the same real Pressable supplied by AdminSandboxEntry.
 press('Open Admin Sandbox Inbox');assert.equal(origin,'inbox');unmount();
}
(async()=>{
 await entryPointTests();
 mode='ordinary';await render('customer','jobs');assert.match(content(),/Staff access unavailable/);assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 mode='staff';assurance='aal1';await render('customer','jobs');assert.match(content(),/Confirm it’s you/);assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 assurance='aal2';verifyId='wrong-user';await render('customer','jobs');assert.match(content(),/Staff access unavailable/);unmount();
 verifyId='owner';changedId='wrong-user';await render('customer','jobs');assert.match(content(),/Staff access unavailable/);unmount();
 changedId=null;currentId='owner';rotatedToken='fixture-rotated-token';await render('customer','jobs');assert.match(content(),/Staff access unavailable/);
 assert.doesNotMatch(content(),/Kitchen mixer dripping/);unmount();
 rotatedToken=null;let returned=false;await render('tradesperson','jobs',()=>{returned=true;});
 assert.match(content(),/13 TEST JOBS/);
 for(const job of fixtures.jobs)assert.ok(button('Open test job '+job.title),job.title+' missing from Jobs');
 press('Open test job Replace patio door handle');
 assert.ok(button('Mark on the way'));press('Mark on the way');assert.match(content(),/On the way/);
 press('Open linked test conversation');assert.match(content(),/Test status: On the way/);
 press('View test job');assert.match(content(),/Replace patio door handle/);
 press('Back');press('Leave admin sandbox');assert.equal(returned,false);act(()=>alertDialog[2][1].onPress());assert.equal(returned,true);unmount();
 await render('customer','inbox');assert.match(content(),/13 TEST CONVERSATIONS/);
 press('Open test conversation for Fit two bathroom extractor fans');
 act(()=>tree.root.findByType('TextInput').props.onChangeText('The reference on the invoice is correct.'));
 press('Send test reply');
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
 press('Reset sandbox');act(()=>alertDialog[2][1].onPress());
 press('Open test conversation for Fit two bathroom extractor fans');
 assert.doesNotMatch(content(),/The reference on the invoice is correct/);
 // Foreground revalidation hides all existing examples after staff is revoked.
 mode='ordinary';
 await act(async()=>{appState('active');});assert.match(content(),/Staff access unavailable/);
 assert.doesNotMatch(content(),/Fit two bathroom extractor fans/);
 assert.ok(verificationCalls>=6);
 unmount();
 console.log('PASS native Jobs/Inbox buttons, verified staff AAL2, exact identity and token rotation guard, 13 jobs and threads, local two-role replies, status/continuation, closed guards and reset; no remote reads or writes.');
})().catch(error=>{console.error(error);process.exitCode=1;});
