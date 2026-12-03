const progressRank={searching:0,matched:1,en_route:2,arrived:3,completed:4,cancelled:4,expired:4};
export const urgentLiveMaxAge=180000;
export function urgentStatusCanTrack(status){
 return status==='matched'||status==='en_route'||status==='arrived';
}
export function createUrgentObservation(requestId){
 let revision=0,latest=null,disposed=false;
 return {
  accept(row){
   if(disposed||row?.id!==requestId||!Object.hasOwn(progressRank,row.status))return null;
   const at=Date.parse(row.updated_at);
   if(latest){
    // A slower REST read can arrive after an advanced Realtime event.
    if((Number.isFinite(at)&&Number.isFinite(latest.at)&&at<latest.at)||
       progressRank[row.status]<progressRank[latest.status]||
       (progressRank[latest.status]===4&&latest.status!==row.status))return null;
   }
   latest={at,status:row.status};
   const token=++revision;
   return ()=>!disposed&&revision===token;
  },
  dispose(){disposed=true;revision++;}
 };
}
export function freshUrgentLocation(row,tradeId,now=Date.now()){
 if(!row||row.user_id!==tradeId)return null;
 const {latitude,longitude}=row;
 const updatedAt=Date.parse(row.updated_at);
 if(typeof latitude!=='number'||!Number.isFinite(latitude)||Math.abs(latitude)>90||
    typeof longitude!=='number'||!Number.isFinite(longitude)||Math.abs(longitude)>180||
    !Number.isFinite(updatedAt)||updatedAt>now+15000||now-updatedAt>=urgentLiveMaxAge)return null;
 return {latitude,longitude,updatedAt};
}
