import {useEffect,useRef,useState} from 'react';
import {supabase} from './supabase';
import {withRequestDeadline} from './requestDeadline.mjs';
import {pendingJobQuotes} from './jobQuoteSignals.mjs';
import {useWorkspaceRefresh} from './useWorkspaceRefresh';

type Role='customer'|'tradesperson';
const none:ReadonlyMap<string,number>=new Map();
export function usePendingJobQuotes(owner:string,role:Role){
 const key=owner?role+':'+owner:'';
 const latest=useRef(key);latest.current=key;
 const version=useRef(0);
 const [state,setState]=useState<{key:string;counts:ReadonlyMap<string,number>}>();
 const refresh=async()=>{
  if(!key||latest.current!==key)return;
  const request=++version.current;
  const current=()=>latest.current===key&&version.current===request;
  try {
   const field=role==='customer'?'customer_id':'tradesperson_id';
   const {data,error}=await withRequestDeadline(()=>supabase.from('trade_customer_proposals')
    .select('id,job_id,urgent_request_id,customer_id,tradesperson_id,decision')
    .eq(field,owner).eq('decision','pending').order('delivered_at',{ascending:false}).limit(250),
    8000,'Quotation status did not respond.');
   if(current())setState(error?undefined:{key,counts:pendingJobQuotes(data,role,owner)});
  }catch{
   if(current())setState(undefined);
  }
 };
 useEffect(()=>{void refresh();return()=>{version.current++;};},[key]);
 useWorkspaceRefresh(owner,'job-quote-signals-'+role,refresh,false,true);
 return state?.key===key?state.counts:none;
}
