import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {historyBefore} from '../lib/historyCursor.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';
const requireLocal=createRequire(import.meta.url);
const React=requireLocal('react');
const {act,create}=requireLocal('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const rows=new Map();
const make=(id,title)=>({id,kind:'message',title,body:'Synthetic notification',data:{},created_at:'2026-12-06T12:00:00Z',read_at:null});
rows.set('owner-a',[make('a-1','First alert'),make('a-2','Second alert')]);
rows.set('owner-b',[make('b-1','New account alert')]);
let owner='owner-a',authCallback,rtCallback,appCallback,readFailure=false,authFailure=false,writeStep,headCountMissing=false,deadlineOverride=null,reportedOwner,nextRead;
const requests=[],opened=[],counts=[];
const channel={
 on(_evt,options,fn){assert.equal(options.filter,'recipient_id=eq.'+owner);rtCallback=fn;return channel;},
 subscribe(){return channel;},
};
const supabase={
 auth:{
  async getUser(){if(authFailure)throw Error('synthetic offline');const id=reportedOwner??owner;return {data:{user:id?{id}:null},error:id?null:{name:'AuthSessionMissingError'}};},
  onAuthStateChange(fn){authCallback=fn;return {data:{subscription:{unsubscribe(){authCallback=undefined;}}}};},
 },
 channel(name){assert.equal(name,'tradarr-notifications-'+owner);return channel;},
 async removeChannel(){},
 from(table){
  assert.equal(table,'tradarr_notifications');
  const d={table,kind:'rows',filters:{},pendingOnly:false};
  const q={
   select(_columns,options){if(options?.head)d.kind='count';return q;},
   update(value){d.kind='write';d.value=value;return q;},
   eq(field,value){d.filters[field]=value;return q;},is(field,v){assert.equal(field,'read_at');assert.equal(v,null);d.pendingOnly=true;return q;},
   order(){return q;},limit(n){d.limit=n;return q;},or(expr){d.cursor=expr;return q;},
   then(resolve,reject){
    requests.push(d);
    return Promise.resolve().then(async()=>{
     assert.ok(d.filters.recipient_id,'Every query must constrain its owner.');
     if(d.kind==='write'){
      assert.ok(d.pendingOnly,'Writes must only apply to unread rows.');
      const fn=writeStep;writeStep=undefined;
      if(fn)return fn(d);
      const own=rows.get(d.filters.recipient_id)??[];
      own.filter(x=>!d.filters.id||x.id===d.filters.id).forEach(x=>{x.read_at||=d.value.read_at;});
      return {error:null};
     }
     if(readFailure)throw Error('synthetic offline');
     const own=rows.get(d.filters.recipient_id)??[];
     if(d.kind==='count')return {count:headCountMissing?null:own.filter(x=>!x.read_at).length,error:null};
     if(nextRead){const saved=nextRead;nextRead=undefined;return saved.promise;}
     return {data:own.slice(0,d.limit).map(x=>({...x})),error:null};
    }).then(resolve,reject);
   },
  };
  return q;
 },
};
const mocks={
 react:React,'react/jsx-runtime':requireLocal('react/jsx-runtime'),
 'react-native':{
  ActivityIndicator:'ActivityIndicator',AppState:{addEventListener(_,fn){appCallback=fn;return {remove(){appCallback=undefined;}};}},
  ScrollView:'ScrollView',Text:'Text',View:'View',StyleSheet:{create:x=>x},
 },
 'lucide-react-native':new Proxy({}, {get:(_,key)=>typeof key==='string'?()=>null:undefined}),
 './Motion':{MotionPressable:'Button'},'./TradarrPushControl':{__esModule:true,default:'PushSettings'},
 './TradarrEmailPreferences':{__esModule:true,default:'EmailSettings'},
 './lib/supabase':{supabase},'./lib/historyCursor.mjs':{historyBefore},
 './lib/requestDeadline.mjs':{withRequestDeadline:(work,ms,msg)=>withRequestDeadline(work,deadlineOverride??ms,msg)},
 './theme':{theme:{colors:{}}},
};
const source=readFileSync(new URL('../TradarrNotificationsScreen.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,
}}).outputText;
const c={exports:{}};
new Function('require','module','exports',compiled)(id=>{
 if(id in mocks)return mocks[id];
 throw Error('Unexpected import '+id);
},c,c.exports);
const Screen=c.exports.default;
const flat=value=>Array.isArray(value)?value.map(flat).join(''):String(value??'');
let root;
const text=()=>root.root.findAllByType('Text').map(t=>flat(t.props.children)).join('\n');
const button=label=>root.root.findAllByType('Button').find(t=>t.props.accessibilityLabel===label);
const mount=async()=>{await act(async()=>{root=create(React.createElement(Screen,{onBack(){},onOpen:n=>opened.push(n.id),onUnreadCountChange:n=>counts.push(n)}));});};
const unmount=async()=>{await act(async()=>root.unmount());};
const press=async label=>{const control=button(label);assert.ok(control,label);await act(async()=>control.props.onPress());};
const realtime=async()=>{await act(async()=>rtCallback());};
const bulk='Mark all notifications as read';
const writeCount=()=>requests.filter(x=>x.kind==='write').length;

await mount();
assert.match(text(),/2 unread alerts/);
const individual=deferred();
writeStep=()=>individual.promise;
await press('First alert');
assert.deepEqual(opened,['a-1'],'Navigation must not wait for a stalled write.');
assert.equal(writeCount(),1);
rows.get(owner)[0].read_at='2026-12-06T12:04:00Z';
await realtime();
assert.match(text(),/1 unread alert/);
await act(async()=>{individual.resolve({error:null});});
assert.match(text(),/1 unread alert/,'The write result must not subtract from an already refreshed count.');
assert.equal(counts.at(-1),1);
assert.equal(requests.find(x=>x.kind==='write').filters.id,'a-1');

const staleRead=deferred();
nextRead=staleRead;
await press('Refresh notifications');
rows.get(owner)[1].title='Latest alert version';
await press('Refresh notifications');
assert.match(text(),/Latest alert version/);
await act(async()=>staleRead.resolve({data:[make('a-stale','Obsolete response')],error:null}));
assert.match(text(),/Latest alert version/);
assert.doesNotMatch(text(),/Obsolete response/);
rows.get(owner)[1].title='Second alert';
await press('Refresh notifications');

const failed=deferred();
writeStep=()=>failed.promise;
const trigger=button(bulk).props.onPress;
await act(async()=>{trigger();trigger();});
assert.equal(writeCount(),2,'Two taps before React renders can only start one bulk write.');
assert.equal(button(bulk).props.disabled,true);
await act(async()=>{failed.reject(Error('synthetic network failure'));});
assert.equal(button(bulk).props.disabled,false);
assert.match(text(),/Could not confirm that all notifications were marked read/);
await press('Refresh notification status');
assert.equal(writeCount(),2,'Refreshing the status must not replay a failed or uncertain bulk write.');
assert.doesNotMatch(text(),/Could not confirm/);

// An already rendered old-account button must do nothing when identity changes.
const hold=deferred();
writeStep=()=>hold.promise;
await press(bulk);
const oldPress=button('Second alert').props.onPress;
const beforeOwnerChange=requests.length;
await act(async()=>{
 owner='owner-b';reportedOwner='owner-a';authCallback('SIGNED_IN',{user:{id:'owner-b'}});
 oldPress();
 await wait(5);
});
assert.doesNotMatch(text(),/First alert|Second alert|New account alert/);
assert.equal(requests.length,beforeOwnerChange,'Do not query records using an auth result that contradicts the current session.');
reportedOwner=undefined;
await press('Retry loading notifications');
assert.match(text(),/New account alert/);
const countAfterSwitch=counts.at(-1);
await act(async()=>hold.resolve({error:null}));
assert.equal(counts.at(-1),countAfterSwitch,'Old account write completion must not alter the new badge.');
assert.deepEqual(opened,['a-1']);
assert.equal(requests.filter(x=>x.kind==='write').at(-1).filters.recipient_id,'owner-a');

deadlineOverride=20;
writeStep=()=>new Promise(()=>{});
await press(bulk);
assert.equal(button(bulk).props.disabled,true);
await act(async()=>wait(50));
assert.match(text(),/Could not confirm that all notifications were marked read/);
assert.equal(button(bulk).props.disabled,false,'A stalled request must not keep the control disabled.');
deadlineOverride=null;
headCountMissing=true;
await press('Refresh notifications');
assert.match(text(),/last loaded updates/);
assert.equal(counts.at(-1),1,'An unverified head count is not zero.');
headCountMissing=false;
readFailure=true;
await act(async()=>appCallback('active'));
assert.match(text(),/last loaded updates/);
readFailure=false;
await press('Refresh notifications');
assert.doesNotMatch(text(),/last loaded updates/);
await act(async()=>{owner=null;authCallback('SIGNED_OUT',null);});
assert.match(text(),/Sign in to see your notifications/);
assert.doesNotMatch(text(),/New account alert/);
await unmount();
await mount();assert.match(text(),/Sign in to see your notifications/);await unmount();

authFailure=true;
await mount();
assert.match(text(),/Could not load your notifications/);
assert.equal(root.root.findAllByType('ActivityIndicator').length,0);
await unmount();
console.log('PASS native notifications: immediate navigation, Realtime count reconciliation, double-tap guard, thrown and timed-out writes, read retry, account switch and signed-out handling');
