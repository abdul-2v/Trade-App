import {useCallback,useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {supabase} from './supabase';
import {withRequestDeadline} from './requestDeadline.mjs';
import {makeClientWriteId} from './confirmedWrite.mjs';
import {createInlineTestReplication} from './inlineTestReplication.mjs';
import {stageName,sandboxStaffClaim} from './adminSandbox';
import {initialInlineJobs,type InlinePreview} from './inlineTestJobs';
export function useInlinePreview(owner:string|undefined, visible:boolean):InlinePreview|undefined{
 const replica=useMemo(()=>{
  const request=(name:string,args:Record<string,unknown>)=>withRequestDeadline(async()=>{
   const {data,error}=await supabase.auth.getSession();
   if(error)throw error;
   const session=data.session;
   if(!owner||!session?.access_token||!sandboxStaffClaim(session.user,owner))
    return {data:null,error:{code:'42501'}};
   return supabase.rpc(name,args).setHeader('Authorization','Bearer '+session.access_token);
  },8500,'Private test data sync timed out');
  return createInlineTestReplication({seeds:owner?initialInlineJobs():[],stageName,
   read:since=>request('tradarr_inline_test_read',{p_since:since}),
   write:input=>request('tradarr_inline_test_write',input),id:makeClientWriteId});
 },[owner]);
 const snapshot=useSyncExternalStore(replica.subscribe,replica.getSnapshot,replica.getSnapshot);
 const [visibility,setVisibility]=useState<{owner?:string;enabled:boolean}>({enabled:true});
 const enabled=(visibility.owner!==owner)||visibility.enabled;
 const toggle=useCallback(()=>setVisibility(old=>({owner,enabled:old.owner!==owner?false:!old.enabled})),[owner]);
 useEffect(()=>{
  if(!owner||!visible||!enabled)return;
  const refresh=()=>{if(!AppState.currentState||AppState.currentState==='active')void replica.refresh();};
  refresh();
  const timer=setInterval(refresh,4000);
  const listener=AppState.addEventListener('change',next=>{if(next==='active')refresh();});
  return ()=>{clearInterval(timer);listener.remove();};
 },[owner,visible,enabled,replica]);
 return useMemo(()=>owner?{...snapshot,enabled,jobs:enabled?snapshot.jobs:[],toggle,
  advance:(id,stage)=>replica.change(id,{kind:'stage',stage}),
  reply:(id,role,body)=>replica.change(id,{kind:'reply',role,body}),
  decline:id=>replica.change(id,{kind:'stage',stage:'cancelled'}),
  updateEta:(id,minutes)=>replica.change(id,{kind:'eta',minutes})
 }:undefined,[owner,enabled,replica,snapshot,toggle]);
}
