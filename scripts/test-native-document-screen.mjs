// Optional screen fixture. Use a react-test-renderer matching the app React version in an isolated folder.
// TRADARR_TEST_RENDERER=/tmp/.../node_modules node scripts/test-native-document-screen.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import * as documentValues from '../lib/professionalDocuments.mjs';
import * as htmlModule from '../lib/professionalDocumentHtml.mjs';
import * as guide from '../lib/nativeDocumentGuide.mjs';
import * as documentMoney from '../lib/documentMoney.mjs';

const rendererDir=process.env.TRADARR_TEST_RENDERER;
const rnRequire=rendererDir?createRequire(resolve(rendererDir,'..','application.cjs')):createRequire(import.meta.url);
const React=rnRequire('react'),{act,create}=rnRequire('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let hardwareBack,scrollCount=0,shareBroken=false,sharingAvailable=true,generated=0,prints=0,shared=[],written=[],listCount=0;
let authId='qa-fixture-user',alerts=[],drafts=[];
const metrics={width:320,height:568,fontScale:1.45,short:true};
const platform={OS:'android'}; let browserPrints=0;
const ScrollView=React.forwardRef((props,ref)=>{
 React.useImperativeHandle(ref,()=>({scrollTo:()=>{scrollCount++;}}),[]);
 return React.createElement('ScrollView',props,props.children);
});
class Directory{constructor(parent,name){this.uri=parent.uri+'/'+name;}create(){}}
class File{constructor(parent,name){this.uri=name?parent.uri+'/'+name:parent;}async move(named){this.uri=named.uri;}}
const componentCache=new Map(),stubs={
 'react':React,'react/jsx-runtime':rnRequire('react/jsx-runtime'),
 'react-native':Object.fromEntries(['ActivityIndicator','Pressable','Text','TextInput','View','Modal'].map(k=>[k,k]).concat(Object.entries({
  ScrollView,StyleSheet:{create:x=>x},Alert:{alert:(...args)=>alerts.push(args)},Keyboard:{dismiss:()=>{}},
  BackHandler:{addEventListener:(_,fn)=>{hardwareBack=fn;return {remove:()=>{hardwareBack=undefined;}};}},
  Platform:platform,useWindowDimensions:()=>metrics
 }))),
 'lucide-react-native':new Proxy({}, {get:(_,key)=>key==='__esModule'?false:()=>null}),
 'expo-print':{printToFileAsync:async({html,width,height})=>{generated++;written.push(html);
   assert.ok(Math.abs(width-595.28)<1&&Math.abs(height-841.89)<1);
   return {uri:'file:///fixture/a.pdf',numberOfPages:2};
  },
  printAsync:async({uri})=>{assert.equal(uri,'file:///fixture/a.pdf');prints++;}},
 'expo-sharing':{isAvailableAsync:async()=>sharingAvailable,shareAsync:async(uri,opts)=>{
  if(shareBroken)throw Error('fixture: unavailable device share service');
  shared.push({uri,opts});
 }},
 'expo-file-system':{File,Directory,Paths:{cache:{uri:'file:///fixture'}}},
 'react-native-webview':{WebView:'WebView'},
 './PhoneLayout':{ModalSafeArea:'ModalSafeArea',usePhoneViewport:()=>metrics,usePhoneKeyboard:()=>({shown:false})},
 './SavedWorkLibrary':{DocumentPresetBar:'DocumentPresetBar'},
 './SwipeNavigation':{useSwipeActions:()=>{}},
 './lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:authId?{id:authId}:null}})}}},
 './lib/workspaceSync':{watchWorkspace:(_,fn)=>{let active=true;void fn(()=>active);return ()=>{active=false;};}},
 './lib/professionalDocuments.mjs':documentValues,
 './lib/professionalDocumentHtml.mjs':htmlModule,'./lib/nativeDocumentGuide.mjs':guide,'./lib/documentMoney.mjs':documentMoney,'./NativeTimesheetEntry':{default:'NativeTimesheetEntry'},
 './lib/documentDrafts.mjs':{
  listDrafts:async()=>{listCount++;if(listCount===1)throw Error('fixture offline');return drafts;},
  readDraft:async(_db,owner,role,id)=>drafts.find(d=>d.owner===owner&&d.workspace_role===role&&d.id===id),
  saveDraft:async(_db,owner,role,template,values,prior)=>{
   assert.equal(owner,'qa-fixture-user');
   const d={id:prior?.id??'fixture-draft',owner,workspace_role:role,template_id:template.id,template_version:documentValues.VERSION,
    title:values.title,revision:(prior?.revision??0)+1,payload:values};
   drafts=[d];return d;
  },
  deleteDraft:async()=>{drafts=[];},
 }
};
const appPath=new URL('../',import.meta.url).pathname;
function loadModule(path){
 const existing=componentCache.get(path);if(existing)return existing.exports;
 const source=readFileSync(path,'utf8'),{outputText}=ts.transpileModule(source,{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,
 }});
 const context={exports:{}};componentCache.set(path,context);
 new Function('require','module','exports',outputText)(id=>{
  if(Object.hasOwn(stubs,id))return stubs[id];
  for(const ext of ['.tsx','.ts']){try{return loadModule(resolve(dirname(path),id+ext));}catch(error){if(error.code!=='ENOENT')throw error;}}
  throw Error('Unexpected fixture dependency '+id);
 },context,context.exports);
 return context.exports;
}
const Builder=loadModule(join(appPath,'TradarrDocumentBuilderScreen.tsx')).default;
const entrySrc=readFileSync(join(appPath,'App.tsx'),'utf8');
assert.match(entrySrc,/tradeScreen === 'tradeDocuments'[\s\S]*?<TradarrDocumentBuilderScreen\s+role="tradesperson"/);
const flatten=child=>typeof child==='string'?child:Array.isArray(child)?child.map(flatten).join(' '):'';
let root;
const text=()=>root.root.findAllByType('Text').map(node=>flatten(node.props.children)).join('\n');
const button=label=>root.root.findAllByType('Pressable').find(node=>node.props.accessibilityLabel===label||node.findAllByType('Text').some(t=>flatten(t.props.children)===label));
const press=async label=>{const item=button(label);assert.ok(item,'Button missing: '+label);await act(async()=>{await item.props.onPress();});};
const edit=async(label,value)=>{
 const field=root.root.findAllByType('TextInput').find(node=>node.props.accessibilityLabel===label);
 assert.ok(field,'Field missing: '+label);await act(async()=>{field.props.onChangeText(value);});
};
let backed=0;
const mount=async (role='tradesperson',initialKind)=>{await act(async()=>{root=create(React.createElement(Builder,{role,initialKind,goBack:()=>{backed++;}}),{
 createNodeMock:node=>node.type==='iframe'?{contentDocument:{readyState:'complete'},contentWindow:{focus(){},print(){browserPrints++;}}}:null,
 });});};
const unmount=async()=>{await act(async()=>root.unmount());};

await mount();
assert.match(text(),/JOB DOCUMENT TEMPLATES/);
await edit('Search document templates','RAMS');
assert.match(text(),/2 templates found/);
assert.ok(button('Create Site risk assessment'));
assert.ok(button('Create Method statement / safe system of work'));
assert.equal(button('Create Job sheet'),undefined);
await edit('Search document templates','no such template');
assert.match(text(),/No matching templates/);
await press('Clear template search');
assert.match(text(),/JOB DOCUMENT TEMPLATES/);
await edit('Search document templates','change order');
assert.ok(button('Create Extra work / variation'));
await press('Clear template search');
await press('Create Job sheet');
assert.equal(button('Save or share PDF'),undefined);
await press('Preview document');
assert.match(text(),/Complete Job \/ document title/);
await edit('Job / document title, required','QA Kitchen Sink Visit');
await edit('Property / site address, required','2 Fixture Lane\nTest Town');
await press('Continue');await press('Continue');
await edit('Work requested, required','Investigate mock leak');
await edit('Work carried out','Fictional repair completed');
await press('Add structured entry to Materials / parts used');
await edit('Materials / parts used: Part or material, required','QA valve');
await press('Hide structured entry for Materials / parts used');
assert.match(text(),/Entry not added yet/);
await press('Continue');
assert.match(text(),/Add or cancel the open entry/);
await press('Resume structured entry for Materials / parts used');
assert.equal(root.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel==='Materials / parts used: Part or material, required').props.value,'QA valve');
await press('Add entry to Materials / parts used');
assert.match(text(),/Enter quantity/);
await edit('Materials / parts used: Quantity, required','2');
await press('Add entry to Materials / parts used');
assert.match(text(),/Entry added/);
await press('Continue');await press('Continue');
await edit('Attending technician, required','QA Technician');
await edit('Arrival / departure and chargeable hours, required','09:00–10:00; 1 hour');
await edit('Authorised scope / cost limit and reference, required','Mock authorisation from fixture');
await edit('Condition on arrival and limitations, required','Example initial condition');
await edit('Actual checks and outcome; further action, required','QA check completed');
await press('Preview document');
const preview=root.root.findByType('WebView');
const rendered=preview.props.source.html;
assert.match(rendered,/QA Kitchen Sink Visit/);assert.match(rendered,/Part or material: QA valve · Quantity: 2/);
assert.doesNotMatch(rendered,/e.g. 15 mm/);
await act(async()=>preview.props.onError({}));assert.match(text(),/Could not display the PDF preview/);
await press('Reload preview');assert.equal(root.root.findByType('WebView').props.source.html,rendered);
shareBroken=true;await press('Save or share PDF');assert.match(text(),/Could not export the PDF/);
shareBroken=false;await press('Save or share PDF');
assert.equal(generated,2);assert.equal(shared.length,1);assert.match(shared[0].uri,/\/QA-Kitchen-Sink-Visit.pdf$/);
assert.equal(shared[0].opts.mimeType,'application/pdf');assert.equal(written[1],rendered);
sharingAvailable=false;await press('Save or share PDF');assert.equal(prints,1);sharingAvailable=true;
await act(async()=>hardwareBack());assert.equal(root.root.findAllByType('WebView').length,0);
await act(async()=>hardwareBack());assert.ok(button('Save private draft'));
await press('Save private draft');assert.match(text(),/Private draft saved/);
assert.match(drafts[0].payload.materials,/Quantity: 2/);
assert.equal(scrollCount>0,true);
await press('Back to documents');await press('My saved drafts');assert.match(text(),/Could not load private drafts/);
await press('Retry loading drafts');assert.equal(listCount,2);
await press('QA Kitchen Sink Visit');assert.match(text(),/Saved draft opened/);
await press('Edit Work');assert.equal(root.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel==='Materials / parts used').props.value,drafts[0].payload.materials);
await unmount();
await mount('tradesperson','variation');await press('Edit Approval');assert.equal(button('Pending').props.accessibilityState.selected,true);await unmount();
await mount('customer','risk-assessment');assert.equal(button('Create Site risk assessment'),undefined);assert.ok(button('Create Job request brief'));await edit('Search document templates','RAMS');assert.match(text(),/0 templates found/);assert.equal(button('Create Site risk assessment'),undefined);await unmount();
await mount('customer','brief');assert.match(text(),/Job request brief/);await unmount();
authId=null;await mount();await press('My saved drafts');assert.match(text(),/Sign in to access private drafts/);await unmount();
authId='qa-fixture-user';platform.OS='web';await mount('customer','brief');
await press('Preview document');await edit('Job / document title, required','QA Browser brief');await edit('Property / site address, required','2 Fixture Lane');
await press('Continue');await edit('Problem / work required, required','Fictional brief description');await press('Preview document');
const frame=root.root.findByType('iframe');
assert.match(frame.props.srcDoc,/Fictional brief description/);
await press('Save or share PDF');assert.equal(browserPrints,1);assert.equal(prints,1);
await unmount();
assert.equal(backed,0);assert.equal(alerts.length,0);

if(process.env.TRADARR_SCREEN_ONLY==='1'){
 console.log('PASS native document screen interactions; skipped Chromium PDF print by explicit request');
 process.exit(0);
}
const dir=mkdtempSync(join(tmpdir(),'tradarr-native-doc-'));
try{
 const input=join(dir,'job.html'),output=join(dir,'job.pdf');
 writeFileSync(input,written[1]);
 execFileSync(process.env.CHROME_BIN||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--user-data-dir='+join(dir,'chrome'),'--no-pdf-header-footer','--print-to-pdf='+output,pathToFileURL(input).href],{stdio:'pipe',timeout:45_000});
 const info=execFileSync('pdfinfo',[output],{encoding:'utf8'}),copy=execFileSync('pdftotext',[output,'-'],{encoding:'utf8'});
 const size=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);
 assert.ok(size&&Math.abs(Number(size[1])-595.28)<1&&Math.abs(Number(size[2])-841.89)<1,info);
 for(const marker of ['QA Kitchen Sink Visit','QA valve','Quantity: 2','QA Technician','QA check completed'])assert.ok(copy.match(new RegExp(marker)),marker);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('PASS actual native screen in renderer: template picker, required fields, structured entries, draft retry/save/reopen, role deep links, back navigation, export failure/retry, print fallback, and real PDF layout');
