import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {automotiveRepository} from './automotiveRepo.mjs';
import {AUTOMOTIVE_REFRESH_MS,browserAutomotiveActivity,createAutomotiveRefresh} from './automotiveRefresh.mjs';
import {groups,getTools,automotiveCalculate,recordText,dueItems,sumRunning,automotiveExamples} from './automotive.mjs';
const empty={uid:'',vehicles:[],records:[],reports:[],jobs:[]};
let revisionSubscriptionId=0;
export function useAutomotive(client,role,initialTool='',activity=browserAutomotiveActivity){
 const repo=useMemo(()=>client?automotiveRepository(client,role):null,[client,role]);
 const [state,setState]=useState(empty),[vehicleId,setVehicleId]=useState(''),[group,setGroup]=useState(''),[toolId,setToolId]=useState(''),[draft,setDraft]=useState({}),[entryId,setEntryId]=useState(''),[vehicleDraft,setVehicleDraft]=useState(null),[error,setError]=useState(''),[readError,setReadError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[jobKey,setJobKey]=useState(''),[notice,setNotice]=useState(''),[sampleMode,setSampleMode]=useState(false);
 const alive=useRef(true),lock=useRef(false),generation=useRef(0),controller=useRef(null),account=useRef(''),baseline=useRef({vehicle:null,record:null});
 const scope=useMemo(()=>({repo,role}),[repo,role]),currentScope=useRef(scope);currentScope.current=scope;
 const clearAccount=()=>{setState(empty);setVehicleId('');setDraft({});setSampleMode(false);setEntryId('');setVehicleDraft(null);setJobKey('');setNotice('');setError('');setReadError('');baseline.current={vehicle:null,record:null};};
 const reload=useCallback(()=>{if(!lock.current){setLoading(true);setError('');setReadError('');}controller.current?.request();},[]);
 useEffect(()=>{
  alive.current=true;account.current='';lock.current=false;setBusy(false);clearAccount();setLoading(true);
  let active=true;
  const isCurrent=()=>active&&currentScope.current===scope;
  const sync=createAutomotiveRefresh({
   canRead:()=>isCurrent()&&!lock.current&&activity.isActive(),
   read:async()=>{if(!repo)throw Error('Sign in to save vehicle records.');return repo.list();},
   commit:next=>{if(!isCurrent())return;if(account.current&&account.current!==next.uid)return;account.current=next.uid;setState(next);setVehicleId(old=>next.vehicles.some(v=>v.id===old)?old:next.vehicles[0]?.id||'');setReadError('');},
   failed:e=>{if(isCurrent())setReadError(e.message||'Could not load vehicle records.');},
   settled:()=>{if(isCurrent())setLoading(false);}
  });
  controller.current=sync;
  const auth=client?.auth?.onAuthStateChange?.((event,session)=>{
   if(!isCurrent())return;
   const uid=session?.user?.id||'';
   if(event==='SIGNED_OUT'||uid&&account.current&&uid!==account.current){
    generation.current++;lock.current=false;account.current=uid;sync.invalidate();clearAccount();setBusy(false);setLoading(Boolean(uid));
   }else if(uid){account.current=uid;}
   // Defer getUser/read until after the synchronous auth callback returns.
   if(uid)setTimeout(()=>{if(isCurrent())sync.request();},0);
  });
  const stopActivity=activity.subscribe(()=>sync.request());
  const timer=setInterval(()=>{if(activity.isActive())sync.request();},AUTOMOTIVE_REFRESH_MS);
  sync.request();
  return()=>{active=false;alive.current=false;generation.current++;sync.dispose();controller.current=null;clearInterval(timer);stopActivity();auth?.data?.subscription?.unsubscribe();};
 },[scope,client,activity,repo]);
 // The existing private owner revision stream is also useful when vehicle
 // invalidation triggers are enabled. Polling remains the fallback.
 useEffect(()=>{
  const uid=state.uid;if(!uid||!client?.channel)return;
  const wake=()=>{if(account.current===uid)controller.current?.request();};
  const channel=client.channel('automotive-revision-'+uid+'-'+(++revisionSubscriptionId))
   .on('postgres_changes',{event:'*',schema:'public',table:'tradarr_workspace_revision',filter:'user_id=eq.'+uid},wake)
   .subscribe(status=>{if(status==='SUBSCRIBED')wake();});
  return()=>{void client.removeChannel(channel);};
 },[client,state.uid]);

 useEffect(()=>{if(initialTool){const g=groups[role].find(x=>x.includes(initialTool));if(g){setGroup(g[0]);if(initialTool!=='vehicles')setToolId(initialTool);}}},[role,initialTool]);
 const vehicle=state.vehicles.find(v=>v.id===vehicleId);
 const vehicleData=vehicle?.data;
 const records=state.records.filter(r=>r.vehicle_id===vehicleId);
 const tool=getTools(role).find(t=>t.id===toolId);
 const entry=state.records.find(r=>r.id===entryId&&r.vehicle_id===vehicleId);
 const result=tool?.calc?automotiveCalculate(tool.calc,draft):null;
 const due=dueItems(vehicleData,records),spending=sumRunning(records);
 const perform=async fn=>{
  if(lock.current)return;
  const owner=state.uid,epoch=generation.current,valid=()=>alive.current&&currentScope.current===scope&&generation.current===epoch&&account.current===owner;
  if(!owner||account.current!==owner){setError('Your account changed. Refresh before saving.');return;}
  lock.current=true;controller.current?.invalidate();setBusy(true);setError('');setNotice('');
  try{await fn(owner,valid);}catch(e){if(valid())setError(e.message||'Could not complete that action.');}
  finally{if(valid()){lock.current=false;setBusy(false);controller.current?.request();}}
 };
 const reset=()=>{baseline.current.record=null;setSampleMode(false);setDraft({});setEntryId('');setJobKey('');setError('');setNotice('');};
 const openTool=id=>{reset();setVehicleDraft(null);setToolId(id);};
 const openGroup=id=>{reset();setToolId('');setVehicleDraft(null);setGroup(id);};
 const back=()=>{if(vehicleDraft){setVehicleDraft(null);return true;}if(toolId){setToolId('');reset();return true;}if(group){setGroup('');reset();return true;}return false;};
 const chooseVehicle=id=>{setVehicleId(id);reset();setVehicleDraft(null);};
 const editVehicle=v=>{baseline.current.vehicle=v?.data??null;setVehicleDraft(v?{...v.data,id:v.id}:{});setError('');setNotice('');};
 const changeVehicle=(key,value)=>setVehicleDraft(old=>({...old,[key]:value}));
 const saveVehicle=()=>perform(async(owner,valid)=>{if(!repo||!vehicleDraft)throw Error('Sign in first.');const saved=await repo.saveVehicle(vehicleDraft,vehicleDraft.id,owner,baseline.current.vehicle);if(!valid())return;setState(old=>({...old,vehicles:[saved,...old.vehicles.filter(v=>v.id!==saved.id)]}));setVehicleId(saved.id);setVehicleDraft(null);reset();setNotice('Vehicle saved to your account.');});
 const removeVehicle=()=>perform(async(owner,valid)=>{if(!repo||!vehicle) return;await repo.removeVehicle(vehicle.id,owner,baseline.current.vehicle??vehicle.data);if(!valid())return;setState(old=>({...old,vehicles:old.vehicles.filter(v=>v.id!==vehicle.id)}));setVehicleId(state.vehicles.find(v=>v.id!==vehicle.id)?.id||'');setVehicleDraft(null);reset();setNotice('Vehicle removed.');});
 const update=(key,value)=>setDraft(old=>{
  const next={...old,[key]:value};
  if(key==='powerMode'){
   const inactive=value==='Electric (mi/kWh)'?['mpg','price']:['efficiency','tariff','chargingOverhead'];
   for(const k of inactive)delete next[k];
  }
  return next;
 });
 const tryExample=()=>{if(!tool?.calc||!automotiveExamples[tool.calc])return;reset();setSampleMode(true);setDraft({...automotiveExamples[tool.calc]});};
 const toggleArea=area=>setDraft(old=>({...old,areas:(old.areas||[]).includes(area)?old.areas.filter(x=>x!==area):[...(old.areas||[]),area]}));
 const save=()=>perform(async(owner,valid)=>{if(sampleMode)throw Error('Clear example values before recording an actual result.');if(!repo||!tool||!vehicle)throw Error('Add or choose a vehicle first.');const saved=await repo.saveRecord(tool,vehicle.id,draft,entryId||undefined,owner,baseline.current.record);if(!valid())return;baseline.current.record=saved.data;setState(old=>({...old,records:[saved,...old.records.filter(r=>r.id!==saved.id)]}));setEntryId(saved.id);setNotice('Record saved to your account.');});
 const editRecord=r=>{setSampleMode(false);baseline.current.record=r.data;setDraft({...r.data});setEntryId(r.id);setJobKey('');setNotice('');setError('');};
 const removeRecord=r=>perform(async(owner,valid)=>{if(!repo)return;const deletion=await repo.removeRecord(r,owner);if(!valid())return;setState(old=>({...old,records:old.records.filter(x=>x.id!==r.id)}));if(entryId===r.id)reset();setNotice(deletion.cleanupConfirmed?'Record removed.':'Record removed. Private attachment cleanup could not be confirmed.');});
 const attach=file=>perform(async(owner,valid)=>{if(!repo||!entry)throw Error('Save the record first.');const saved=await repo.attach(entry,file,owner);if(!valid())return;setState(old=>({...old,records:old.records.map(r=>r.id===saved.id?saved:r)}));setNotice('Private attachment saved.');});
 const share=()=>perform(async(owner,valid)=>{if(!repo||!tool||!vehicle||!entry)throw Error('Save the record first.');const job=state.jobs.find(j=>j.type+':'+j.id===jobKey);if(!job)throw Error('Choose a mechanic job.');const report=await repo.share(tool,vehicle.data,entry.data,job,owner);if(!valid())return;setState(old=>({...old,reports:[report,...old.reports]}));setNotice('Report shared with the other assigned participant. Files remain private.');});
 const openFile=async path=>{const owner=state.uid,epoch=generation.current,valid=()=>alive.current&&currentScope.current===scope&&generation.current===epoch&&account.current===owner;try{if(!repo||!owner)throw Error('Sign in first.');const url=await repo.openFile(path,owner);return valid()?url:null;}catch(e){if(valid())setError(e.message);return null;}};
 return {state,vehicle,vehicleData,records,group,toolId,tool,draft,entry,vehicleDraft,error:error||readError,busy,loading,notice,jobKey,result,due,spending,reload,openTool,openGroup,back,chooseVehicle,editVehicle,changeVehicle,saveVehicle,removeVehicle,update,toggleArea,save,editRecord,removeRecord,attach,share,openFile,setJobKey,reset,sampleMode,tryExample,reportText:()=>tool&&!sampleMode?recordText(tool,vehicleData,draft):''};
}
