import {toolInterface} from './ToolInterface';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import {ArrowLeft,Check,ClipboardCheck,HandCoins,Plus,Share2,ShieldCheck,Trash2} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import {moneyPence,budgetSummary,budgetForecast,budgetInsights,hireCheckGuides,snagSummary,openSnags,snagShareLines,initialPlan,parsePlan,type Plan,type PlanMode,type PlanRow} from './lib/customerPlanning';
const C=theme.colors;
const copy={
 budget:{title:'Budget planner',sub:'Set your own budget, estimate costs and track what you have spent.',Icon:HandCoins},
 hire:{title:'Hire checklist',sub:'Check the essentials before agreeing to work. This is your own record, not a Tradarr verification.',Icon:ShieldCheck},
 snags:{title:'Snag list',sub:'Record unfinished or faulty work, track fixes and share the remaining list.',Icon:ClipboardCheck}
};
const currency=(p:number)=>'£'+(p/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function CustomerPlanningScreen({userId,mode,goBack,leaveGuard,jobTarget}:{userId:string;mode:PlanMode;goBack:()=>void;jobTarget?:import('./lib/jobStageTools').JobDocumentTarget|null;leaveGuard:React.RefObject<((leave:()=>void)=>void)|null>}){
 const [plan,setPlan]=useState<Plan>(()=>initialPlan(mode));
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[dirty,setDirty]=useState(false);
 const [newItem,setNewItem]=useState('');
 const [expanded,setExpanded]=useState<string|null>(null);
 const [snagFilter,setSnagFilter]=useState<'open'|'all'>('all');
 const busy=useRef(false);
 const key='tradarr:customer-planning:v1:'+userId+':'+mode+(jobTarget?':'+jobTarget.kind+':'+jobTarget.id:'');
 const currentKey=useRef(key);currentKey.current=key;
 const [readyKey,setReadyKey]=useState('');
 const ready=readyKey===key;
 const accessible=()=>currentKey.current===key&&ready;
 const empty=()=>({...initialPlan(mode),...(jobTarget?{title:jobTarget.title.slice(0,100)}:{})});
 const config=copy[mode];
 const [reloadKey,setReloadKey]=useState(0);
 const load=()=>{setLoading(true);setReloadKey(n=>n+1);};
 useEffect(()=>{
  let active=true;
  const read=async()=>{
   setLoading(true);setReadyKey('');setError('');setExpanded(null);setSnagFilter('all');
   try{if(!userId)throw Error('Sign in to save a plan.');const raw=await Storage.getItem(key);if(active&&currentKey.current===key){setPlan(raw?parsePlan(raw,mode):empty());setDirty(false);setNewItem('');setReadyKey(key);}}
   catch{if(active)setError('Could not read your saved plan. Retry before editing.');}
   finally{if(active)setLoading(false);}
  };
  void read();return()=>{active=false;};
 },[key,reloadKey]);
 const update=(fn:(p:Plan)=>Plan)=>{if(accessible()&&!busy.current){setPlan(fn);setDirty(true);}};
 const editRow=(id:string,patch:Partial<PlanRow>)=>update(p=>({...p,rows:p.rows.map(r=>r.id===id?{...r,...patch}:r)}));
 const add=()=>{const label=newItem.trim();if(!accessible()||busy.current||!label||plan.rows.length>=100)return;const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);update(p=>({...p,rows:[...p.rows,{id,label,estimated:'',paid:'',done:false}]}));setNewItem('');if(mode==='snags')setExpanded(id);};
 const remove=(id:string)=>Alert.alert('Remove this item?','This removes it from your plan.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>update(p=>({...p,rows:p.rows.filter(r=>r.id!==id)}))}]);
 const total=budgetSummary(plan);
 const forecast=budgetForecast(plan);
 const insights=mode==='budget'?budgetInsights(plan):null;
 const snagStats=mode==='snags'?snagSummary(plan.rows):null;
 const hasPending=!!newItem.trim();
 const changes=dirty||hasPending;
 const open=mode==='snags'?openSnags(plan.rows):[];
 const visible=mode==='snags'?[...open,...(snagFilter==='all'?plan.rows.filter(r=>r.done):[])]:plan.rows;
 const invalid=mode==='budget'&&(!total||[plan.limit,...plan.rows.flatMap(r=>[r.estimated,r.paid])].some(v=>v!==''&&moneyPence(v)===null));
 const save=async()=>{
  if(!accessible()||busy.current||loading||error||invalid||!userId)return;
  if(hasPending){Alert.alert('Item not added','Tap the plus button to add the item before saving.');return;}
  busy.current=true;setSaving(true);
  try{await Storage.setItem(key,JSON.stringify(plan));if(currentKey.current===key)setDirty(false);}
  catch{if(currentKey.current===key)Alert.alert('Could not save','Your changes are still here. Try again before leaving.');}
  finally{busy.current=false;setSaving(false);}
 };
 const requestLeave=(leave:()=>void)=>{if(busy.current)return;if(accessible()&&changes)Alert.alert('Unsaved changes','Save your plan before leaving or discard the changes.',[{text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:leave}]);else leave();};
 useEffect(()=>{
  leaveGuard.current=requestLeave;
  return()=>{leaveGuard.current=null;};
 },[key,ready,changes,leaveGuard]);
 const back=()=>requestLeave(goBack);
 const reset=()=>Alert.alert('Reset this plan?','This will clear the saved plan on this device.',[{text:'Cancel',style:'cancel'},{text:'Reset',style:'destructive',onPress:async()=>{
  if(!accessible()||busy.current)return;busy.current=true;setSaving(true);
  try{await Storage.removeItem(key);if(currentKey.current===key){setPlan(empty());setNewItem('');setExpanded(null);setSnagFilter('all');setDirty(false);}}
  catch{if(currentKey.current===key)Alert.alert('Could not reset','Your existing plan has been kept.');}
  finally{busy.current=false;setSaving(false);}
 }}]);
 const share=async()=>{
  if(!accessible()||invalid||busy.current||hasPending)return;
  const heading=plan.title.trim()||config.title;
  const lines=mode==='budget'&&total&&forecast?[heading,'Budget: '+(plan.limit.trim()?currency(total.limit):'Not stated'),'Forecast incl. reserve (known figures): '+currency(forecast.withReserve),'Recorded spend: '+currency(total.paid),...(insights&&!insights.complete?['Incomplete costs: '+[...new Set([...insights.missingEstimate,...insights.unsettledPaidUnknown,...insights.openPaidUnknown])].join(', ')]:[]),...plan.rows.map(r=>r.label+': estimate '+(r.estimated.trim()?currency(moneyPence(r.estimated)||0):'not entered')+' / spent '+(r.paid.trim()?currency(moneyPence(r.paid)||0):'not entered')+(r.done?' (settled)':''))]:
   mode==='snags'?snagShareLines(heading,plan.rows):[heading,...plan.rows.map(r=>(r.done?'[Done] ':'[Open] ')+r.label)];
  try{await Share.share({message:lines.join('\n')});}catch{Alert.alert('Could not share','Please try again.');}
 };
 const done=plan.rows.filter(r=>r.done).length;
 return <View style={s.root}>
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   <View style={s.header}><MotionPressable onPress={back} style={s.back} accessibilityLabel={jobTarget?'Back to job':'Back to Discover'}><ArrowLeft size={23} color={C.ink}/></MotionPressable><View style={{flex:1,minWidth:0}}><Text style={s.eyebrow}>YOUR CUSTOMER TOOLKIT</Text><Text style={s.title}>{config.title}</Text></View></View>
   <Text style={s.sub}>{config.sub}</Text>
   {loading||(!ready&&!error)?<ActivityIndicator color={C.teal} style={{margin:20}}/>:error?<View style={s.card}><Text style={s.text}>{error}</Text><MotionPressable style={s.button} onPress={load}><Text style={s.buttonText}>Retry</Text></MotionPressable></View>:<>
    <View style={s.card}><Text style={s.label}>Project or job name (optional)</Text><TextInput value={plan.title} maxLength={100} editable={!saving} onChangeText={title=>update(p=>({...p,title}))} placeholder="e.g. Bathroom renovation" style={s.input} accessibilityLabel="Project or job name"/>
     <Text style={s.note}>Saved on this device for this account. Do not enter passwords, payment details or sensitive personal information.</Text></View>
    {mode==='budget'?<>
     <View style={s.card}><Text style={s.label}>Total budget (£)</Text><TextInput value={plan.limit} keyboardType="decimal-pad" maxLength={12} editable={!saving} onChangeText={limit=>update(p=>({...p,limit}))} style={s.input} placeholder="0.00" accessibilityLabel="Total budget in pounds"/>
      <Text style={s.label}>Contingency reserve</Text><View style={s.chips}>{[0,5,10,15,20].map(n=><MotionPressable key={n} onPress={()=>update(p=>({...p,contingency:n}))} accessibilityRole="radio" accessibilityState={{checked:plan.contingency===n}} style={[s.chip,plan.contingency===n&&s.chipOn]}><Text style={[s.chipText,plan.contingency===n&&{color:C.white}]}>{n}%</Text></MotionPressable>)}</View></View>
     <View style={s.summary}><Text style={s.summaryLabel}>{insights&&!insights.complete?'Partial forecast including reserve':'Forecast including reserve'}</Text><Text style={s.amount}>{forecast?currency(forecast.withReserve):'—'}</Text><Text style={s.summaryLabel}>{total&&forecast?'Recorded spend '+currency(total.paid)+' · Estimated still to pay '+currency(forecast.outstanding)+' · Reserve '+currency(total.reserve):'Enter valid amounts'}</Text>{total&&forecast&&insights?.budgetSet&&insights?.complete?<Text style={s.summaryLabel}>{forecast.headroom>=0?currency(forecast.headroom)+' left against budget':currency(-forecast.headroom)+' over budget at this forecast'}</Text>:null}</View>
     {insights&&!insights.complete?<View style={s.card}><Text style={s.text}>Complete your estimate</Text>{insights.missingEstimate.length?<Text style={s.note}>Unpriced open items: {insights.missingEstimate.join(', ')}</Text>:null}{insights.openPaidUnknown.length?<Text style={s.note}>Open items with no recorded spend: {insights.openPaidUnknown.join(', ')}. Enter 0 if nothing has been paid.</Text>:null}{insights.unsettledPaidUnknown.length?<Text style={s.note}>Settled items with no recorded spend: {insights.unsettledPaidUnknown.join(', ')}. Enter 0 if nothing was paid.</Text>:null}<Text style={s.note}>These blanks are not included as real zero costs. Your final cost may be higher.</Text></View>:null}
     {insights?.overruns.length?<View style={s.card}><Text style={s.text}>Costs above estimate</Text>{insights.overruns.slice(0,3).map(r=><Text key={r.id} style={s.error}>{r.label}: {currency(r.pence)} above estimate</Text>)}</View>:null}
     {insights?.complete&&forecast&&forecast.outstanding>0?<View style={s.card}><Text style={s.text}>What if the remaining costs increase?</Text><Text style={s.note}>Illustrations, not predictions. Uses only the known unpaid estimates; reserve is compared with the extra cost, not counted twice.</Text>{insights.scenarios.map(row=><View key={row.percent} style={s.row}><View style={{flex:1}}><Text style={s.label}>+{row.percent}% remaining costs · {currency(row.final)} final</Text><Text style={s.note}>{row.reserveLeft>=0?currency(row.reserveLeft)+' reserve still available':currency(-row.reserveLeft)+' beyond reserve'}{total&&insights.budgetSet?' · '+(row.headroom>=0?currency(row.headroom)+' under budget':currency(-row.headroom)+' over budget'):''}</Text></View></View>)}</View>:null}
     {insights&&!insights.budgetSet?<Text style={s.note}>Set a total budget to see remaining headroom. You can still record costs without one.</Text>:null}<Text style={s.note}>The forecast adds money spent to the remaining estimates for unsettled items. Mark an item settled once you know nothing else is due.</Text>
    </>:<View style={s.summary}><Text style={s.summaryLabel}>{mode==='hire'?'Checks completed':'Items resolved'}</Text><Text style={s.amount}>{done} / {plan.rows.length}</Text><View style={s.track}><View style={[s.fill,{width:(plan.rows.length?done/plan.rows.length*100:0)+'%'}]}/></View><Text style={s.summaryLabel}>{mode==='hire'?'Tick a check only when you have reviewed it yourself.':'Mark an item complete after reviewing the fix.'}</Text></View>}
    <Text style={s.section}>{mode==='budget'?'Cost breakdown':mode==='hire'?'Before you agree':'Snag list'}</Text>
    {mode==='snags'?<><View style={s.chips}>{(['all','open'] as const).map(filter=><MotionPressable key={filter} onPress={()=>setSnagFilter(filter)} accessibilityRole="radio" accessibilityState={{checked:snagFilter===filter}} accessibilityLabel={filter==='all'?'Show all snags':'Show open snags'} style={[s.chip,snagFilter===filter&&s.chipOn]}><Text style={[s.chipText,snagFilter===filter&&{color:C.white}]}>{filter==='all'?'All ('+plan.rows.length+')':'Open ('+open.length+')'}</Text></MotionPressable>)}</View>
    {!visible.length?<Text style={s.note}>{plan.rows.length?'No open snags.':'Add a snag to track what needs fixing and where.'}</Text>:null}</>:null}
    {mode==='hire'&&done<plan.rows.length?<View style={s.card}><Text style={s.text}>Next check: {plan.rows.find(r=>!r.done)?.label}</Text><Text style={s.note}>{hireCheckGuides[plan.rows.find(r=>!r.done)?.id||'']}</Text></View>:null}
    {snagStats&&snagStats.open>0?<Text style={s.note}>{snagStats.priority} priority outstanding · {snagStats.missingLocation} without a location. Add a room or area so the fix is easier to find.</Text>:null}
    {visible.map(row=><View key={row.id} style={s.card}>
     <View style={s.row}>
      {mode!=='budget'?<MotionPressable style={[s.check,row.done&&s.checkOn]} onPress={()=>editRow(row.id,{done:!row.done})} accessibilityRole="checkbox" accessibilityLabel={row.label} accessibilityState={{checked:row.done}}>{row.done?<Check size={20} color={C.white}/>:null}</MotionPressable>:null}
      <View style={{flex:1,minWidth:0}}><Text style={s.text}>{row.label}</Text>{mode==='snags'&&(row.location||row.priority==='priority')?<Text style={s.note}>{[row.priority==='priority'?'Priority':'',row.location?.trim()].filter(Boolean).join(' · ')}</Text>:null}</View>
      {mode!=='hire'?<MotionPressable onPress={()=>remove(row.id)} style={s.back} accessibilityLabel={'Remove '+row.label}><Trash2 size={18} color={C.coralDark}/></MotionPressable>:null}
     </View>
     {mode==='snags'?<><MotionPressable onPress={()=>setExpanded(id=>id===row.id?null:row.id)} accessibilityRole="button" accessibilityState={{expanded:expanded===row.id}} accessibilityLabel={'Edit snag '+row.label} style={s.inline}><Text style={s.link}>{expanded===row.id?'Hide snag details':'Edit snag details'}</Text></MotionPressable>
     {expanded===row.id?<View style={s.details}>
      <Text style={s.label}>Location (included when shared)</Text><TextInput value={row.location||''} editable={!saving} onChangeText={location=>editRow(row.id,{location})} maxLength={100} placeholder="e.g. Downstairs bathroom" accessibilityLabel="Snag location" style={s.input}/>
      <Text style={s.label}>Priority</Text><View style={s.chips}>{(['standard','priority'] as const).map(priority=><MotionPressable key={priority} onPress={()=>editRow(row.id,{priority})} accessibilityRole="radio" accessibilityState={{checked:(row.priority||'standard')===priority}} accessibilityLabel={priority==='priority'?'Mark snag as priority':'Mark snag as standard'} style={[s.chip,(row.priority||'standard')===priority&&s.chipOn]}><Text style={[s.chipText,(row.priority||'standard')===priority&&{color:C.white}]}>{priority==='priority'?'Priority':'Standard'}</Text></MotionPressable>)}</View>
      <Text style={s.label}>Private note (not shared)</Text><TextInput value={row.privateNote||''} editable={!saving} onChangeText={privateNote=>editRow(row.id,{privateNote})} maxLength={500} multiline textAlignVertical="top" placeholder="e.g. Check the fix before closing" accessibilityLabel="Private snag note" style={[s.input,{minHeight:75}]}/>
     </View>:null}</>:null}
     {mode==='budget'?<><View style={s.row}>{(['estimated','paid'] as const).map(field=><View key={field} style={{flex:1,minWidth:0}}><Text style={s.label}>{field==='estimated'?'Estimated (£)':'Spent (£)'}</Text><TextInput value={row[field]} maxLength={12} editable={!saving} keyboardType="decimal-pad" onChangeText={v=>editRow(row.id,{[field]:v})} placeholder="0.00" accessibilityLabel={row.label+' '+field} style={s.input}/></View>)}</View>
      <MotionPressable style={s.inline} disabled={saving} onPress={()=>editRow(row.id,{done:!row.done})} accessibilityRole="checkbox" accessibilityState={{checked:row.done}} accessibilityLabel={'Mark '+row.label+' as settled'}><Text style={s.link}>{row.done?'Settled · tap to reopen':'Mark as settled'}</Text></MotionPressable>
     </>:null}
    </View>)}
    {mode!=='hire'?<View style={s.card}><Text style={s.label}>{mode==='budget'?'Add cost item':'Add a snag'}</Text><View style={s.row}><TextInput value={newItem} editable={!saving} onChangeText={setNewItem} maxLength={180} placeholder={mode==='budget'?'e.g. Flooring':'e.g. Door does not close'} style={[s.input,{flex:1}]} accessibilityLabel="New item"/><MotionPressable onPress={add} disabled={!newItem.trim()||saving||plan.rows.length>=100} style={[s.back,{backgroundColor:C.tealTint}]} accessibilityLabel="Add item"><Plus size={24} color={C.teal}/></MotionPressable></View></View>:null}
    {invalid?<Text style={s.error}>Enter non-negative amounts in pounds with up to two decimal places.</Text>:null}
    <View style={s.row}><MotionPressable disabled={invalid||saving} onPress={save} style={[s.button,{flex:1},(invalid||saving)&&{opacity:.5}]} accessibilityLabel="Save plan">{saving?<ActivityIndicator color={C.white}/>:<Text style={s.buttonText}>{changes?'Save plan':'Save'}</Text>}</MotionPressable><MotionPressable disabled={invalid||saving||hasPending||(mode==='snags'&&!open.length)} onPress={share} style={[s.share,(invalid||saving||hasPending||(mode==='snags'&&!open.length))&&{opacity:.5}]} accessibilityLabel={mode==='snags'?'Share open snags':'Share plan'}><Share2 size={18} color={C.teal}/><Text style={s.text}>{mode==='snags'?'Share open':'Share'}</Text></MotionPressable></View>
    {mode==='snags'?<Text style={s.note}>Sharing includes the project name, open snag titles, locations and priority. Private notes and resolved items are left out.</Text>:null}
    <Text style={s.note}>{hasPending?'Tap + to add the item before saving.':dirty?'Unsaved changes. Use Save to keep your edits.':'Plans are separate from official bookings, payments and approvals.'}</Text>
    <MotionPressable onPress={reset} disabled={saving} style={s.reset} accessibilityLabel="Reset this saved plan"><Trash2 size={16} color={C.coralText}/><Text style={s.error}>Reset plan</Text></MotionPressable>
   </>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},page:{padding:18,paddingBottom:35,gap:11,...toolInterface.content},details:{gap:8},inline:{minHeight:44,justifyContent:'center'},link:{color:C.teal,fontSize:13,fontWeight:'600'},header:{flexDirection:'row',alignItems:'center',gap:10},back:{alignItems:'center',justifyContent:'center',...toolInterface.back},eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,...toolInterface.title},sub:{fontSize:14,lineHeight:21,color:C.muted,marginBottom:4},card:{backgroundColor:C.white,padding:13,gap:8,...toolInterface.panel},label:{color:C.ink,...toolInterface.label},input:{color:C.ink,...toolInterface.input},note:{fontSize:11,lineHeight:17,color:C.muted},summary:{backgroundColor:C.darkTeal,borderRadius:22,padding:17,gap:6},summaryLabel:{fontSize:12,lineHeight:18,color:'#C0D1D2'},amount:{fontFamily:theme.font.numeric,fontSize:29,fontWeight:'600',color:C.white},track:{height:6,borderRadius:3,backgroundColor:'#355258',overflow:'hidden'},fill:{height:6,backgroundColor:'#B8DBCC'},chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{minHeight:36,paddingHorizontal:12,borderRadius:18,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},chipOn:{backgroundColor:C.darkTeal},chipText:{fontSize:12,fontWeight:'500',color:C.teal},section:{color:C.ink,marginTop:4,...toolInterface.section},row:{flexDirection:'row',alignItems:'center',gap:10},text:{fontSize:14,fontWeight:'600',color:C.ink},check:{width:44,height:44,borderRadius:13,borderWidth:1,borderColor:C.line,backgroundColor:C.soft,alignItems:'center',justifyContent:'center'},checkOn:{backgroundColor:C.teal},button:{backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',paddingHorizontal:16,...toolInterface.primary},buttonText:{color:C.white,...toolInterface.primaryText},share:{minHeight:49,borderRadius:24,backgroundColor:C.white,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:16},reset:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},error:{fontSize:12,color:C.coralText}
});
