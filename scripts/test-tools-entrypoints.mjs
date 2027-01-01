/* Execute the actual Tool/Discover menu JSX callbacks with minimal host components.
 * This is deterministic routing and overflow-state QA, not a device layout render. */
import assert from 'node:assert/strict';
import './test-tool-interface-typography.cjs';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import * as specialistTools from '../lib/specialistTools.mjs';
import * as automotive from '../lib/automotive.mjs';
import * as innovation from '../lib/innovation.mjs';
import {overflowCanScroll,phoneViewport} from '../lib/phoneLayout.mjs';

const root=process.env.TRADARR_NATIVE_QA_ROOT||fileURLToPath(new URL('../',import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const source=read('App.tsx');
const ast=ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const fragment=name=>{
 const node=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name);
 assert.ok(node,name+' exists');
 return node.getText(ast);
};
const icons=new Proxy({}, {get:(_,k)=>String(k)});
function mount(name,viewport,props={}){
 const code=fragment(name);
 const state=[];
 let cursor=0;
 const scope=Object.fromEntries([...new Set(code.match(/\b[A-Z][a-zA-Z0-9]+\b/g))].map(k=>[k,k]));
 // Empty host component models carry real props/children only.
 Object.assign(scope,{
  React:{createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)})},
  styles:icons,theme:{colors:icons,font:icons},overflowCanScroll,
  StyleSheet:{create:x=>x,flatten:x=>x},Math,Array,innovationApplicable:innovation.applicable,
  usePhoneViewport:()=>viewport,useState(initial){
   const index=cursor++;
   if(!(index in state))state[index]=typeof initial==='function'?initial():initial;
   return [state[index],next=>{state[index]=typeof next==='function'?next(state[index]):next;}];
  },
 });
 const js=ts.transpileModule(code+'\nresult='+name+';',{
  compilerOptions:{module:ts.ModuleKind.None,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}
 }).outputText;
 vm.runInNewContext(js,scope);
 const render=()=>{cursor=0;return scope.result(props);};
 setupNames(name,render());
 return render;
}
function descendants(node){
 if(!node||typeof node!=='object'||!('type'in node))return [];
 return [node,...node.children.flatMap(descendants)];
}
function setupNames(name,tree){assert.ok(tree&&tree.type,name+' renders a shell/frame');}
function control(tree,label){
 const found=descendants(tree).filter(x=>typeof x.props.onPress==='function'&&
  (typeof label==='string'?x.props.accessibilityLabel===label:label.test(x.props.accessibilityLabel||'')));
 assert.equal(found.length,1,String(label)+' resolves to exactly one visible control');
 return found[0];
}
function compile(code,modules={},context=[]){
 const exports={};
 const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,
  target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('exports','require',...context.map(x=>x[0]),js)(exports,k=>{
  assert.ok(k in modules,'Unexpected module '+k);return modules[k];
 },...context.map(x=>x[1]));
 return exports;
}
const catalog=compile(read('lib/tradeToolsCatalog.ts'),{'./innovation.mjs':innovation});
const toolCatalogSearch=await import('../lib/toolCatalogSearch.mjs');
function mountHub(screen,props){
 const state=[];let cursor=0;
 const runtime={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
  useRef(initial){return {current:initial};},useMemo(f){return f();},useState(initial){
   const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;
   return [state[i],next=>{state[i]=typeof next==='function'?next(state[i]):next;}];
  }};
 const hosts=Object.fromEntries(['ScrollView','Text','TextInput','View'].map(x=>[x,x]));
 Object.assign(hosts,{Keyboard:{dismiss(){}},StyleSheet:{create:x=>x,hairlineWidth:1}});
 const Hub=compile(read('TradeToolsHub.tsx'),{react:{__esModule:true,default:runtime,...runtime},
  'react-native':hosts,'lucide-react-native':icons,'./Motion':{FadeSlideIn:'FadeSlideIn',MotionPressable:'MotionPressable'},
  './ToolMotionArt':{ToolMotionArt:'ToolMotionArt',ToolMotionProvider:'ToolMotionProvider'},
  './TradarGuide':{__esModule:true,default:'GuideButton'},'./PhoneLayout':{usePhoneViewport:()=>screen},'./lib/phoneLayout.mjs':{overflowCanScroll},
  './lib/tradeToolsCatalog':catalog,'./lib/toolCatalogSearch.mjs':toolCatalogSearch,'./lib/specialistTools.mjs':specialistTools,'./lib/automotive.mjs':automotive,'./SpecialistToolsScreen':{__esModule:true,default:'SpecialistToolsScreen'},'./theme':{theme:{colors:icons,font:icons}}
 }).default;
 return ()=>{cursor=0;return Hub(props);};
}
const knownTraderDestinations=[
 ['innovation-supplier','tradeInvoices','tradeQuotes','moneyHub','tradeProfit','tradeReceiptScanner','insights','voice','accounting'],
 ['innovation-relay','innovation-live','innovation-weather','tradeDiary','radar','commandCentre','smartDiary','tradeHours','tradeRoutes','tradeGrid','smartDay'],
 ['innovation-cover','innovation-recall','innovation-instrument','tradeDocuments','documentVault','quoteStudio','growthKit','search'],
 ['innovation-stock','innovation-part','innovation-room','innovation-fit','innovation-van','innovation-finish','tradeInnovation','tradeCameraMeasure','tradeMaterials','assistant','supply','memory'],
 ['innovation-circle','innovation-surplus','tradeCrew','tradeCollective','crewOps','tradeCrewManager','tradeCustomers','repeatEngine','followUps','bookingProfile','tradePro']
];
const destinationId=v=>v.innovationId?'innovation-'+v.innovationId:(v.route??v.suite??v.next??v.document);
const customer={
 'Plan & price work':['cameraMeasure','innovation-part','innovation-room','innovation-fit','innovation-weather','innovation-finish','innovation','oneJob','firstFix','priceLens','customerBudget','quoteIntelligence'],
 'Booking & opportunities':['grid','innovation-relay','innovation-stock','innovation-live','innovation-surplus','rescue','collective','timeline'],
 'Documents & home':['innovation-cover','innovation-recall','customerReceiptReader','customerDocuments','myHome','homeHealth','warranties'],
 'Hire & finish well':['innovation-circle','customerHireCheck','customerSnags']
};
const profiles=[
 {name:'small Android',width:320,height:568,insets:{top:24,bottom:24},pixelRatio:2.25},
 {name:'modern iPhone',width:393,height:852,insets:{top:59,bottom:34},pixelRatio:3},
 {name:'large iPhone',width:440,height:956,insets:{top:59,bottom:34},pixelRatio:3},
 {name:'large text',width:393,height:852,fontScale:1.65,insets:{top:59,bottom:34},pixelRatio:3},
 {name:'landscape',width:852,height:393,insets:{left:59,right:59,bottom:21},pixelRatio:3},
];
for(const profile of profiles){
 const view=phoneViewport(profile);
 const hits=[];
 const hub={view:{section:'overview'},onChange:next=>{hub.view=next;},onOpen:next=>hits.push(next)};
 const trade=mountHub(view,hub);
 const arts=descendants(trade()).filter(n=>n.type==='ToolMotionArt');
 assert.deepEqual(arts.filter(n=>n.props.kind!=='hero').map(n=>n.props.kind),['finance','jobs','paperwork','materials','people','specialist']);
 control(trade(),'Open Specialist tools, 145 tools').props.onPress();
 assert.equal(hub.view.section,'specialist');
 trade().props.onBack();
 assert.equal(hub.view.section,'overview');
 const customerRender=mount('CustomerDiscoverScreen',view,{navigate:s=>hits.push(s)});
 // Simulate a sized native scroll viewport, then inspect the actual row styles.
 const landingFrame=descendants(customerRender()).find(n=>n.type==='CompactDashboardFrame');
 assert.ok(landingFrame,'Discover has a measured scroll frame');
 landingFrame.props.onViewport(Math.max(0,view.height-77));
 const fillsScreen=view.width>=350&&view.fontScale<=1.2;
 for(const label of [...Object.entries(customer).map(([title,routes])=>'Open '+title+', '+routes.length+' tools'),'Open My Garage, 17 tools']){
  const row=control(customerRender(),label);
  assert.equal(row.props.style.includes('customerDiscoverFill'),fillsScreen,profile.name+' distributes spare height only on standard layouts');
 }
 assert.equal(descendants(customerRender()).find(n=>n.type==='FadeSlideIn').props.style==='customerDiscoverFill',fillsScreen,'Animation wrapper follows the landing layout');
 control(customerRender(),'Open My Garage, 17 tools').props.onPress();assert.equal(hits.at(-1),'myGarage');
 catalog.toolGroups.forEach(({title,label,tools},i)=>{
  label='Open '+title+', '+tools.length+' tools';
  control(trade(),label).props.onPress();
  const first=trade();
  const categorySearch=descendants(first).find(x=>x.props.accessibilityLabel==='Search tools in this category');
  assert.ok(categorySearch,title+' has a category-specific search');
  categorySearch.props.onChangeText('no-real-tool-matches-zzq');
  assert.ok(descendants(trade()).some(n=>n.children.includes('No matching tools')));
  control(trade(),'Clear category search').props.onPress();
  categorySearch.props.onChangeText(tools[0].title);
  assert.ok(descendants(trade()).some(n=>n.props.accessibilityLabel==='Open '+tools[0].title));
  control(trade(),'Clear category search').props.onPress();
  const firstCards=descendants(trade()).filter(n=>n.props.onPress&&Array.isArray(n.props.style)&&n.props.style[0]?.minHeight===78);
  assert.ok(firstCards.length,'Featured card layout is visible');
  assert.ok(firstCards.every(n=>n.props.style[0].flexDirection==='row'),'Featured cards must use readable horizontal icon-and-copy layout');
  assert.ok(descendants(trade()).some(n=>n.type==='Text'&&n.props.style?.fontSize===14&&n.children.some(x=>typeof x==='string')),'Category descriptions keep readable body size');
  assert.equal(trade().props.scrollEnabled,true,'Category overflow remains accessible without shrinking text');
  const before=hits.length;let pages=0;
  for(let page=0;page<15;page++){
   const tree=trade();
   const rows=descendants(tree).filter(x=>String(x.props.accessibilityLabel).startsWith('Open ')&&x.props.onPress);
   assert.ok(rows.length>0,title+' must have visible tools on page '+page);
   if(profile.name==='small Android')assert.ok(rows.length<=4,'short small screen must paginate rows');
   pages++;
   for(const row of rows)row.props.onPress();
   const next=descendants(tree).find(x=>x.props.accessibilityLabel==='Next tools page');
   if(!next||next.props.disabled)break;
   next.props.onPress();
  }
  assert.deepEqual(hits.slice(before).map(destinationId),knownTraderDestinations[i],profile.name+' '+title);
  if(profile.name==='small Android')assert.ok(pages>=2);
  control(trade(),'Back to all tools').props.onPress();
 });
  for(const [label,expected] of Object.entries(customer)){
  control(customerRender(),'Open '+label+', '+expected.length+' tools').props.onPress();
  const before=hits.length;
  for(const row of descendants(customerRender()).filter(x=>x.props.onPress&&String(x.props.accessibilityLabel).includes(': ')))row.props.onPress();
  assert.deepEqual(hits.slice(before),expected,profile.name+' '+label);
  control(customerRender(),'Back to tool categories').props.onPress();
 }
 for(const [label,type,route,create] of [['New invoice','route','tradeInvoices',true],['New booking','route','tradeDiary',true],['New quote','route','tradeQuotes',true],['Upload file','feature','documentVault',false]]){
  control(trade(),label).props.onPress();
  assert.equal(destinationId(hits.at(-1)),route);
  assert.equal(Boolean(hits.at(-1).create),create);
 }
 for(const [label,route] of [['Camera Measure','cameraMeasure'],['Compare quotes','priceLens'],['Plan budget','customerBudget'],['My home','myHome']]){
  control(customerRender(),label).props.onPress();
  assert.equal(hits.at(-1),route);
 }
 control(trade(),'Find a tool').props.onPress();
 assert.equal(trade().props.scrollEnabled,true,'search results may scroll');
 const suggestions=[['Risk assessment','tradeDocuments'],['Overdue invoices','tradeInvoices'],['Timesheets','crewOps'],['Supplier prices','supply'],['Appointment','tradeDiary']];
 for(const [term,target] of suggestions){
  control(trade(),'Find '+term).props.onPress();
  const index=hits.length;
  // Ordinary catalog results call onOpen; specialist results intentionally
  // enter their own screen and no longer expose the search controls.
  // Exercise those separately instead of pressing stale controls after a
  // real screen transition.
  const results=descendants(trade()).filter(x=>x.props.onPress&&String(x.props.accessibilityLabel).startsWith('Open '));
  for(const row of results.filter(x=>x.props.accessibilityHint))row.props.onPress();
  assert.ok(hits.slice(index).some(item=>destinationId(item)===target),term+' should reach '+target);
  assert.equal(hub.view.section,'search');
  const specialist=results.find(x=>!x.props.accessibilityHint);
  if(specialist){
   specialist.props.onPress();
   assert.equal(hub.view.section,'specialist','A specialist result opens its own tool');
   assert.ok(hub.view.specialist?.tool||hub.view.specialist?.automotiveTool);
   trade().props.onBack();
   control(trade(),'Find a tool').props.onPress();
  }else control(trade(),'Clear tool search').props.onPress();
 }
 const search=descendants(trade()).find(n=>n.props.accessibilityLabel==='Search tools');
 search.props.onChangeText('how do i compare tyer size');
 assert.ok(descendants(trade()).some(n=>n.props.accessibilityLabel==='Open Tyre size calculator'));
 search.props.onChangeText('how many bags of plaster needed');
 assert.ok(descendants(trade()).some(n=>n.props.accessibilityLabel==='Open Plaster bag calculator'));
 search.props.onChangeText('no-real-tool-matches-zzq');
 assert.ok(descendants(trade()).some(n=>n.children.includes('No matching tools')));
 search.props.onChangeText('RAMS');
 const beforeSubmit=hits.length;
 descendants(trade()).find(n=>n.props.accessibilityLabel==='Search tools').props.onSubmitEditing();
 assert.equal(hits.length,beforeSubmit,'ambiguous RAMS must not choose one template automatically');
 for(const [label,kind] of [['Risk assessment','risk-assessment'],['Method statement','method-statement']]){
  control(trade(),'Open '+label).props.onPress();assert.equal(destinationId(hits.at(-1)),kind);
 }
 search.props.onChangeText('Tradarr Pro');
 descendants(trade()).find(n=>n.props.accessibilityLabel==='Search tools').props.onSubmitEditing();
 assert.equal(destinationId(hits.at(-1)),'tradePro','single search result opens directly');
 control(trade(),'Back to all tools').props.onPress();
 // The restored dashboard keeps playbooks accessible through tool search.
 control(trade(),'Find a tool').props.onPress();
 control(trade(),'Open job playbooks').props.onPress();
 for(const [playbook,steps] of [
  ['Price an enquiry',['quoteStudio','tradeMaterials','tradeQuotes']],
  ['Get ready for site',['smartDay','commandCentre','tradeRoutes']],
  ['Close out a job',['tradeDocuments','tradeInvoices','tradeProfit']]]){
  control(trade(),playbook).props.onPress();
  assert.equal(control(trade(),playbook).props.accessibilityState.selected,true);
  const before=hits.length;
  for(const row of descendants(trade()).filter(n=>n.props.onPress&&/^Open [1-3]\./.test(n.props.accessibilityLabel||'')))row.props.onPress();
  assert.deepEqual(hits.slice(before).map(destinationId),steps);
 }
 control(trade(),'Back to all tools').props.onPress();
 trade().props.onLayout({nativeEvent:{layout:{height:500}}});
 trade().props.onContentSizeChange(300,500);
 assert.equal(trade().props.scrollEnabled,false);
 trade().props.onContentSizeChange(300,800);
 assert.equal(trade().props.scrollEnabled,true);
  const frame=mount('CompactDashboardFrame',view,{children:[],contentStyle:{},backgroundColor:'#fff'});
 frame().props.onLayout({nativeEvent:{layout:{height:500}}});
 frame().props.onContentSizeChange(300,500);
 assert.equal(frame().props.scrollEnabled,false,'fitted content must never scroll');
 frame().props.onContentSizeChange(300,800);
 assert.equal(frame().props.scrollEnabled,true,'measured overflow must not make tools inaccessible');
 console.log('PASS',profile.name,'51 trade entries, 30 customer entries, 8 shortcuts, search, playbooks, pagination, overflow-state transitions');
}


// Execute the App dispatch closures and the actual Pro route branch in
// isolation. Both Tools-origin and Profile-origin must keep their Back target.
const routeStart=source.indexOf('  const navigateTrade =');
const listener=source.indexOf('  // Listener only in native builds.',routeStart);
const proStart=source.indexOf("    if (tradeScreen === 'tradePro') {");
const proEnd=source.indexOf("    if (tradeScreen === 'tradeSupport')",proStart);
assert.ok(routeStart>=0&&listener>routeStart&&proStart>=0&&proEnd>proStart,'Both App routing branches are present');
const hoursStart=source.indexOf("    if (tradeScreen === 'tradeHours') {");
const hoursEnd=source.indexOf("    if (tradeScreen === 'tradeRoutes')",hoursStart);
assert.ok(hoursStart>=0&&hoursEnd>hoursStart);
let hoursFromTools=false;const hoursGuard={current:null};
let documentKind=null,invoiceOrigin=null,invoiceFocus=null,restoredCustomer=null;
let entry=null,crewEntry='browse',createEntry=null,innovationEntry='';
const accountSettingsReturn={current:null},accountSettingsEntry={current:null},profileFromHome={current:false};
let fromTools=false,screen='',hub={section:'search',query:'premium'};
const dispatch=compile('let tradeJobLink=null;const setTradeJobLink=x=>tradeJobLink=x;let jobsDiaryEntry=null;const setJobsDiaryEntry=x=>jobsDiaryEntry=x;'+source.slice(routeStart,listener)+'\n'+
 'exports.openTradeTool=openTradeTool;exports.navigateTrade=navigateTrade;exports.openTradeWorkPreferences=openTradeWorkPreferences;exports.navigateFromAccountSettings=navigateFromAccountSettings;exports.openStoredInvoice=openStoredInvoice;exports.openTradeJobTool=openTradeJobTool;exports.returnToTradeTools=returnToTradeTools;exports.getTradeJobLink=()=>tradeJobLink;exports.openJobsDiary=openJobsDiary;exports.savedJobsDiary=savedJobsDiary;exports.getJobsDiaryEntry=()=>jobsDiaryEntry;'+
 'exports.renderPro=(tradeScreen,proFromTools)=>{'+source.slice(proStart,proEnd)+'};'+
 'exports.renderHours=(tradeScreen,hoursFromTools)=>{'+source.slice(hoursStart,hoursEnd)+'};',{},[
 ['overviewHub',{section:'overview'}],['accountSettingsReturn',accountSettingsReturn],['accountSettingsEntry',accountSettingsEntry],['profileFromHome',profileFromHome],['setTradeHub',x=>hub=x],['setProFromTools',x=>fromTools=x],
 ['setHoursFromTools',x=>hoursFromTools=x],['setToolDocument',kind=>documentKind=kind],['session',{user:{id:'fixture'}}],
 ['workingHoursLeaveGuard',hoursGuard],['TradeWorkingHoursScreen','TradeWorkingHoursScreen'],['setTradeCreateEntry',x=>createEntry=x],['setCrewEntry',x=>crewEntry=x],['setBusinessQuoteDraft',()=>{}],['setTradeJobsEntry',x=>entry=x],
 ['setInvoicePreviewId',id=>invoiceFocus=id],['setReturnInvoiceToCustomer',id=>invoiceOrigin=id],['setRestoreCustomerBook',id=>restoredCustomer=id],
 ['setInnovationEntry',x=>innovationEntry=x],['setSmartGridDraft',()=>{}],['setVoiceInvoiceDraft',()=>{}],['setMaterialKitPreviewId',()=>{}],
 ['ukDayKey',s=>s.slice(0,10)],['setTradeScreen',x=>screen=x],['TradeShell','TradeShell'],['TradarrProScreen','TradarrProScreen'],
 ['React',{createElement:(type,props,...children)=>({type,props,children})}],
]);
dispatch.openTradeTool({route:'tradeInnovation',innovationId:'part'});assert.equal(screen,'tradeInnovation');assert.equal(innovationEntry,'part');dispatch.openTradeTool({route:'tradeInnovation'});assert.equal(innovationEntry,'');
dispatch.openTradeTool({route:'tradeCrew',create:true});assert.equal(screen,'tradeCrew');assert.equal(crewEntry,'post');
dispatch.openTradeTool({route:'tradeCrew',crewEntry:'available'});assert.equal(screen,'tradeCrew');assert.equal(crewEntry,'available');
dispatch.openTradeTool({route:'tradeCollective',create:true});assert.equal(screen,'tradeCollective');assert.equal(createEntry,'tradeCollective');
dispatch.openTradeTool({route:'tradeCrewManager',create:true});assert.equal(screen,'tradeCrewManager');assert.equal(createEntry,'tradeCrewManager');
dispatch.returnToTradeTools();assert.equal(screen,'tradeTools');assert.equal(createEntry,null);
console.log('PASS Crew posting, availability, group publishing and manager direct routes');
dispatch.openTradeTool({route:'tradePro'});
assert.equal(screen,'tradePro');assert.equal(fromTools,true);
const viaTools=dispatch.renderPro(screen,fromTools);
assert.equal(viaTools.props.current,'tradePro');
viaTools.props.swipeActions.back();
assert.equal(screen,'tradeTools');assert.deepEqual(hub,{section:'search',query:'premium'},'return preserves original Tools view');
dispatch.navigateTrade('tradePro');
assert.equal(screen,'tradePro');assert.equal(fromTools,false);
const viaProfile=dispatch.renderPro(screen,fromTools);
assert.equal(viaProfile.props.current,'tradeProfile');
viaProfile.children[0].props.goBack();
assert.equal(screen,'tradeProfile');
dispatch.navigateTrade('tradeTools');
assert.deepEqual(hub,{section:'overview'},'explicit tab selection resets the hub');
console.log('PASS actual App Pro route/screen and Back actions respect Tools vs Profile entry');

hub={section:'search',query:'hours'};
dispatch.openTradeTool({route:'tradeHours'});
assert.equal(screen,'tradeHours');assert.equal(hoursFromTools,true);
const hoursTools=dispatch.renderHours(screen,hoursFromTools);
assert.equal(hoursTools.props.current,'tradeTools');
hoursTools.children[0].props.goBack();assert.equal(screen,'tradeTools');
assert.deepEqual(hub,{section:'search',query:'hours'});
dispatch.navigateTrade('tradeHours');
assert.equal(hoursFromTools,false);
const hoursProfile=dispatch.renderHours(screen,hoursFromTools);
assert.equal(hoursProfile.props.current,'tradeProfile');
let leaveHours=null;hoursGuard.current=leave=>{leaveHours=leave;};
hoursProfile.props.navigate('tradeJobs');assert.equal(screen,'tradeHours','global tab choice goes through the registered leave guard');
assert.equal(typeof leaveHours,'function');
leaveHours();assert.equal(screen,'tradeJobs');
dispatch.navigateTrade('tradeHours');
dispatch.renderHours(screen,hoursFromTools).children[0].props.goBack();assert.equal(screen,'tradeProfile');
console.log('PASS native Working Hours preserves Tools vs Profile origin and honours the registered global tab leave guard');
dispatch.openTradeWorkPreferences();
assert.equal(screen,'tradeProfile');assert.equal(accountSettingsEntry.current,'preferences');assert.equal(profileFromHome.current,true);
dispatch.navigateFromAccountSettings('tradeHours','preferences');assert.equal(screen,'tradeHours');
dispatch.renderHours(screen,hoursFromTools).children[0].props.goBack();
assert.equal(screen,'tradeProfile');assert.equal(accountSettingsEntry.current,'preferences');assert.equal(profileFromHome.current,true);
dispatch.navigateTrade('tradeProfile');assert.equal(profileFromHome.current,false);assert.equal(accountSettingsEntry.current,null);
dispatch.navigateFromAccountSettings('tradeHours','setup');
dispatch.renderHours(screen,hoursFromTools).children[0].props.goBack();
assert.equal(accountSettingsEntry.current,'setup');
console.log('PASS dedicated preferences returns to the exact Home/Profile/setup route after Working Hours');


dispatch.openTradeTool({document:'risk-assessment'});
assert.equal(screen,'tradeDocuments');
assert.equal(documentKind,'risk-assessment');
dispatch.openTradeTool({route:'tradeDocuments'});
assert.equal(screen,'tradeDocuments');
assert.equal(documentKind,undefined,'generic open must not inherit prior document kind');
console.log('PASS native paperwork search opens each exact template without making generic Tools entry sticky');

dispatch.openStoredInvoice('fixture-invoice','fixture-customer');
assert.equal(screen,'tradeInvoices');
assert.equal(invoiceFocus,'fixture-invoice');
assert.equal(invoiceOrigin,'fixture-customer');
dispatch.navigateTrade('tradeQuotes');
assert.equal(invoiceOrigin,null,'leaving a focused invoice clears its return origin');
dispatch.navigateTrade('tradeCustomers');
assert.equal(restoredCustomer,null,'normal directory entry does not reopen a prior private contact');
dispatch.openStoredInvoice('queue-invoice');
assert.equal(invoiceFocus,'queue-invoice');
assert.equal(invoiceOrigin,null,'collections opens invoices without a contact-specific return origin');
console.log('PASS linked invoices retain an exact source without leaking that origin to another tool');

const job={id:'fixture-job',kind:'job',title:'Kitchen tap replacement'};
const origin={view:'active',filter:'all',detailKey:'market:fixture-offer'};
dispatch.openTradeJobTool('invoice',job,origin);
assert.equal(screen,'tradeInvoices');assert.deepEqual(dispatch.getTradeJobLink(),{job,origin});
dispatch.returnToTradeTools();
assert.equal(screen,'tradeJobs');assert.deepEqual(entry,origin);
assert.equal(dispatch.getTradeJobLink(),null);
dispatch.openTradeJobTool('rams',job,origin);
assert.equal(documentKind,'risk-assessment');
dispatch.navigateTrade('tradeDocuments');
assert.equal(documentKind,undefined);
assert.equal(dispatch.getTradeJobLink(),null);
console.log('PASS exact live Job context and Back preserve the source record without sticking on normal Tools opens');

// Own calendar bookings preserve the chosen day and return to My jobs.
dispatch.openJobsDiary('2027-01-02');assert.equal(screen,'tradeDiary');assert.equal(createEntry,'tradeDiary');assert.equal(dispatch.getJobsDiaryEntry().day,'2027-01-02');
dispatch.returnToTradeTools();assert.equal(screen,'tradeJobs');assert.equal(entry.agendaDay,'2027-01-02');assert.equal(dispatch.getJobsDiaryEntry(),null);
dispatch.openJobsDiary('2027-01-02');dispatch.savedJobsDiary('2027-01-03T10:00:00Z');assert.equal(screen,'tradeJobs');assert.equal(entry.agendaDay,'2027-01-03');assert.equal(entry.view,'active');assert.equal(dispatch.getJobsDiaryEntry(),null);
console.log('PASS private booking creation and back restore My jobs and calendar date');
