import {useEffect,useRef} from 'react';
import {AppState} from 'react-native';
import {supabase} from './supabase';

// One private, owner-filtered invalidation stream. Realtime events contain only
// revision numbers; actual records are always read through existing RLS queries.
export function useWorkspaceRefresh(uid:string,scope:string,refresh:()=>Promise<void>,blocked=false,includeNotifications=false){
 const latest=useRef(refresh);latest.current=refresh;
 const paused=useRef(blocked);paused.current=blocked;
 const wake=useRef<()=>void>(()=>{});
 useEffect(()=>{
  if(!uid)return;
  let alive=true,running=false,dirty=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const schedule=()=>{
   if(!alive)return;
   dirty=true;
   if(running||timer||paused.current||AppState.currentState!=='active')return;
   timer=setTimeout(()=>{
    timer=undefined;
    if(!alive||paused.current||AppState.currentState!=='active')return;
    dirty=false;running=true;
    void Promise.resolve().then(()=>latest.current()).catch(()=>{/* screen retains its error state */}).finally(()=>{
     running=false;if(alive&&dirty)schedule();
    });
   },400);
  };
  wake.current=()=>{if(dirty)schedule();};
  const channel=supabase.channel('workspace-'+scope+'-'+uid)
   .on('postgres_changes',{event:'*',schema:'public',table:'tradarr_workspace_revision',filter:'user_id=eq.'+uid},schedule);
  if(includeNotifications)channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'tradarr_notifications',filter:'recipient_id=eq.'+uid},schedule);
  channel.subscribe(status=>{if(status==='SUBSCRIBED')schedule();});
  const app=AppState.addEventListener('change',state=>{if(state==='active')schedule();});
  return()=>{alive=false;wake.current=()=>{};if(timer)clearTimeout(timer);app.remove();void supabase.removeChannel(channel);};
 },[uid,scope,includeNotifications]);
 useEffect(()=>{if(!blocked)wake.current();},[blocked]);
}
