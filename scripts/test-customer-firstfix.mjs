import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as confirmedWrite from '../lib/confirmedWrite.mjs';
import * as requestDeadline from '../lib/requestDeadline.mjs';
import * as safetyCue from '../lib/firstFixSafetyCue.mjs';

const root=new URL('../',import.meta.url);
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('CustomerFirstFixScreen.tsx',root),'utf8'),{
 compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}
});
let stored=null, authOutage=false, saveOutage=false, lostAttachmentResponse=false, lostSaveResponse=false, receiptOutage=false, uncertainAttachment=false, pickerPermission=false, picked=null;
const calls=[],signed=[],uploads=[],removals=[],share=[],alerts=[],callsToMake=[],map=[];
const table='customer_firstfix_briefs';
const uid='customer-A';
const storage={
 async createSignedUrl(path,ttl){signed.push([path,ttl]);return {data:{signedUrl:'https://storage.invalid/signedPath'}};},
 async upload(path,body,meta){uploads.push({path,body,meta});return {error:null};},
 async remove(paths){removals.push(paths);return {error:null};}
};
let authListener;
const supabase={
 auth:{async getUser(){if(authOutage)throw Error('fixture auth offline');return {data:{user:{id:uid}}};},onAuthStateChange(fn){authListener=fn;return {data:{subscription:{unsubscribe(){}}}}}},
 storage:{from(bucket){assert.equal(bucket,'tradarr-firstfix');return storage;}},
 from(name){
  assert.equal(name,table);
  let action='read',payload;
  const filter={};
  const exec=async(single)=>{
   calls.push({action,filter,payload});
   if(action==='read'){
    if(filter.id&&receiptOutage)throw Error('fixture receipt offline');
    const found=stored&&Object.entries(filter).every(([k,v])=>stored[k]===v)?structuredClone(stored):null;
    return {data:single?found:found?[found]:[]};
   }
   if(action==='insert'){
    if(saveOutage)throw Error('fixture network fault');
    assert.equal(payload.customer_id,uid);
    assert.match(payload.id,/^[a-f0-9-]{36}$/i);
    if(stored?.id===payload.id)return {error:{code:'23505'}};
    stored={...structuredClone(payload),created_at:'2026-12-04T19:10:00Z',updated_at:'2026-12-04T19:10:00Z',photo_paths:[]};
    if(lostSaveResponse)throw Error('fixture lost save acknowledgement');
    return {data:structuredClone(stored)};
   }
   assert.equal(filter.customer_id,uid);
   if(!stored||Object.keys(filter).some(k=>filter[k]!==stored[k]))return {data:null};
   if(action==='update'){
    if(uncertainAttachment)throw Error('fixture timeout with no visible update yet');
    stored={...stored,...structuredClone(payload)};
    if(lostAttachmentResponse)throw Error('fixture lost acknowledgement');
    return {data:structuredClone(stored)};
   }
   stored=null;return {data:{id:filter.id}};
  };
  const builder={select(){return builder;},eq(k,v){filter[k]=v;return builder;},order(){return builder;},limit(){return builder;},
   insert(x){action='insert';payload=x;return builder;},update(x){action='update';payload=x;return builder;},delete(){action='delete';return builder;},
   single:()=>exec(true),maybeSingle:()=>exec(true),then:(ok,fail)=>exec(false).then(ok,fail)};
  return builder;
 },
};
function mount(){
 let slot=0,back=0;
 const hooks=[],effects=[],leaveGuard={current:null};
 const React={
  createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},
  useState(initial){
   const i=slot++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;
   return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];
  },
  useRef(initial){const i=slot++;return hooks[i]??(hooks[i]={current:initial});},
  useEffect(effect,deps){
   const i=slot++,old=hooks[i];if(old&&deps.every((value,j)=>value===old.deps[j]))return;
   effects.push(()=>{old?.clean?.();hooks[i]={deps,clean:effect()};});
  }
 };
 const sources={'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},
  react:{__esModule:true,default:React,...React},'react-native':new Proxy({
   StyleSheet:{create:s=>s},Alert:{alert:(...a)=>alerts.push(a)},
   Linking:{openURL:async url=>callsToMake.push(url)},Share:{share:async content=>share.push(content)}
  },{get:(o,k)=>o[k]??String(k)}),
  'expo-image-picker':{requestMediaLibraryPermissionsAsync:async()=>({granted:pickerPermission}),launchImageLibraryAsync:async()=>picked},
  'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),'./Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase},
  './theme':{theme:{colors:{},shadow:{}}},'./lib/confirmedWrite.mjs':confirmedWrite,'./lib/requestDeadline.mjs':requestDeadline,
 };
 const guidanceJs=ts.transpileModule(fs.readFileSync(new URL('../lib/firstFixGuidance.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const guidance={};new Function('exports',guidanceJs)(guidance);sources['./lib/firstFixGuidance']=guidance;sources['./lib/firstFixSafetyCue.mjs']=safetyCue;
 sources['./ToolWorkspaceSummary']=loadToolWorkspace(sources);
 const exports={};
 new Function('exports','require',outputText)(exports,name=>{assert.ok(name in sources,name);return sources[name];});
 const all=n=>!n?.children?[]:typeof n.type==='function'?all(n.type(n.props)):[n,...n.children.flatMap(all)];
 const render=()=>{slot=0;const view=exports.default({goBack:()=>back++,onUseBrief:(...args)=>map.push(args),leaveGuard});effects.splice(0).forEach(fn=>fn());return all(view);};
 const control=(label)=>render().find(n=>n.props.accessibilityLabel===label)?.props;
 return {render,control,press(label){const x=control(label);assert.ok(x,'Missing: '+label);assert.notEqual(x.disabled,true,label);return x.onPress();},
  edit(label,value){const x=control(label);assert.ok(x,'Missing: '+label);assert.equal(x.editable,true);x.onChangeText(value);},
  text(){return render().flatMap(n=>n.children.filter(c=>['string','number'].includes(typeof c))).join(' ');},leaveGuard,back:()=>back};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
authOutage=true;
const page=mount();
page.render();await tick();
assert.match(page.text(),/Check your connection/);
authOutage=false;
page.press('Retry loading briefs');page.render();await tick();
assert.deepEqual(calls.at(-1).filter,{customer_id:uid});
page.press('Prepare a repair brief');
page.press('Suspected gas or carbon monoxide');
assert.equal(page.control('Save repair brief'),undefined);
page.press('Call 0800 111 999');await tick();
assert.deepEqual(callsToMake,['tel:0800111999']);
page.press('Fire or immediate danger');page.press('Call 999');await tick();
assert.equal(callsToMake.at(-1),'tel:999');
page.press('Return to routine repair');
page.press('Mechanic');assert.ok(page.control('Warning light or message'));assert.match(page.text(),/Do not drive to reproduce the fault/);page.press('Heating');
page.press('No heating or hot water');
page.edit('Repair title','Private address and boiler issue');
page.edit('What did you observe?','There is a smell of gas and smoke coming out.');
assert.match(page.text(),/possible emergency/);assert(page.control('Review emergency help gas'));assert(page.control('Review emergency help immediate'));
const prior= calls.filter(x=>x.action==='insert').length;await page.press('Save repair brief');assert.equal(calls.filter(x=>x.action==='insert').length,prior);assert.match(page.text(),/Review the emergency reminder/);
page.press('Reviewed: not a current emergency');
page.edit('What did you observe?','Unexpected hot water issue, not a gas emergency.');
assert.equal(page.control('Reviewed: not a current emergency').accessibilityState.checked,false);
page.press('Reviewed: not a current emergency');

page.edit('Room or area (optional)','Private utility room');
page.press('Last few days');
page.press('Intermittent');
page.press('Add helpful optional details');
page.edit('Appliance make / model (optional)','Example Appliance X');
page.edit('Private access or site notes (optional)','Rear access notes');
page.leaveGuard.current(()=>{throw Error('Did not guard draft');});
assert.equal(alerts.at(-1)[0],'Discard unsaved changes?');
saveOutage=true;
await page.press('Save repair brief');
assert.match(page.text(),/Your notes are still here/);
assert.equal(page.control('Room or area (optional)').value,'Private utility room');
saveOutage=false;lostSaveResponse=true;receiptOutage=true;
const save=page.control('Save repair brief').onPress;
await Promise.all([save(),save()]);
assert.equal(calls.filter(x=>x.action==='insert').length,2);
assert.match(page.text(),/retry this same draft/);
const id=stored.id;
lostSaveResponse=false;receiptOutage=false;
await page.press('Save repair brief');
assert.deepEqual(calls.filter(x=>x.action==='insert').map(x=>x.payload.id),[id,id,id]);
assert.deepEqual(calls.at(-1).filter,{id,customer_id:uid});
assert.match(stored.symptoms,/Issue category: No heating or hot water/);
assert.match(stored.symptoms,/Area: Private utility room/);
assert.match(stored.symptoms,/Started: Last few days/);
assert.match(stored.symptoms,/Pattern: Intermittent/);
assert.equal(stored.access_notes,'Rear access notes');
assert.equal(stored.appliance_model,'Example Appliance X');
const count=calls.length;
page.press('Find a trade on the map');
assert.deepEqual(map,[['Heating','No heating or hot water']]);
assert.equal(calls.length,count,'map handoff did not write or request');
assert.equal(share.length,0);
page.press('Write text to share');
assert.equal(page.control('Text to share').value,'');
assert.equal(page.control('Open share sheet').disabled,true);
page.press('Use a general repair message');assert.match(page.control('Text to share').value,/no heating or hot water/);assert.doesNotMatch(page.control('Text to share').value,/Private|Example Appliance|Rear access/);assert.equal(share.length,0);
page.edit('Text to share','Is anyone free to look at the heating on Friday?');
await page.press('Open share sheet');
assert.deepEqual(share,[{message:'Is anyone free to look at the heating on Friday?'}]);
page.press('Go back');
alerts.at(-1)[2].find(x=>x.text==='Discard changes').onPress();

await page.press('Add a photo');
assert.match(page.text(),/Allow photo library access/);
pickerPermission=true;
picked={assets:[{base64:'AAAA'}]};
await page.press('Add a photo');
assert.match(page.text(),/Choose a JPEG or PNG/);
assert.equal(uploads.length,0);
picked={assets:[{base64:Buffer.from([255,216,255,224,0,0]).toString('base64')}]};
lostAttachmentResponse=true;
await page.press('Add a photo');
lostAttachmentResponse=false;
assert.equal(uploads.length,1);
assert.equal(stored.photo_paths.length,1);
assert.equal(removals.length,0,'do not delete a successfully attached image after a lost acknowledgement');
page.render();await tick();
assert.deepEqual(signed.at(-1),[stored.photo_paths[0],300]);
uncertainAttachment=true;
await page.press('Add a photo');
uncertainAttachment=false;
assert.equal(uploads.length,2);
assert.equal(stored.photo_paths.length,1);
assert.match(page.text(),/Refresh the brief before retrying/);
assert.equal(removals.length,0,'do not delete an image after a transport error that could still commit');

const reopened=mount();
reopened.render();await tick();
reopened.press('Open repair brief Private address and boiler issue');
assert.match(reopened.text(),/Intermittent/);
assert.match(reopened.text(),/Rear access notes/);
reopened.press('Remove repair photo 1');
await alerts.at(-1)[2].find(x=>x.text==='Remove').onPress();
assert.equal(stored.photo_paths.length,0);
assert.equal(removals.length,1);
assert.equal(calls.filter(r=>r.action==='update').at(-1).filter.id,id);
console.log('PASS FirstFix: official emergency referrals, scoped retry, structured brief persistence, private map/share handoffs, and lost brief/photo acknowledgement recovery');

const helperJs=ts.transpileModule(fs.readFileSync(new URL('../lib/firstFixGuidance.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const helpers={};new Function('exports',helperJs)(helpers);
assert.match(uploads[0].path,/^[^/]+\/[0-9a-f-]{36}\.jpg$/i);
const legacy=uid+'/1798761600000-abc123.jpg',canonical=uid+'/75c09f94-ddf9-4e3c-8bac-7a16ee4c5e78.png';
assert(helpers.firstFixPhotoPath(uid,legacy));assert(helpers.firstFixPhotoPath(uid,canonical));
assert(!helpers.firstFixPhotoPath(uid,'other/'+canonical.split('/')[1]));assert(!helpers.firstFixPhotoPath(uid,uid+'/../secret.jpg'));
assert(!helpers.firstFixPhotoPaths(uid,[legacy,legacy]));assert(helpers.firstFixPhotoPaths(uid,[legacy,canonical]));
assert.equal(helpers.firstFixImageType(Uint8Array.from([137,80,78,71,13,10,26,10])),'image/png');
assert.equal(helpers.firstFixImageType(Uint8Array.from([1,2,3])),null);
assert.throws(()=>helpers.firstFixDescription({observation:'There is an urgent issue',trade:'Heating',hazard:'gas'}),/emergency help/);
assert.throws(()=>helpers.firstFixDescription({observation:'An observed fault',trade:'Heating',kind:'Roof leak'}),/category/);
assert.match(helpers.firstFixDescription({observation:'An observed issue',trade:'Heating',kind:'No heating or hot water',started:'Last few days'}),/Started: Last few days/);
assert.equal(helpers.firstFixSafeCategory('Heating','Issue category: Private postcode'),undefined);
authListener('SIGNED_IN',{user:{id:'other-customer'}});assert.doesNotMatch(reopened.text(),/Rear access notes|Private address and boiler issue/);assert.match(reopened.text(),/Your account changed/);
console.log('FirstFix cross-platform private photo paths, safety-gated observation, valid category, MIME signature and account isolation passed.');

await import('./test-firstfix-safety-cue.mjs');
