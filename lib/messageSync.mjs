import {compareHistory,mergeHistory} from './historyCursor.mjs';

export function messageMatchesRetry(row,expected){
 return Boolean(row&&row.conversation_id===expected.conversation_id&&
  row.sender_id===expected.sender_id&&row.body===expected.body&&row.client_token===expected.client_token&&
  (row.attachment_path??null)===(expected.attachment_path??null)&&
  (row.attachment_mime??null)===(expected.attachment_mime??null));
}

export function applyMessageUpdate(previous,scope,kind,row){
 if(!row||row.conversation_id!==scope)return previous;
 const id=String(row.id);
 const found=previous.findIndex(message=>String(message.id)===id);
 if(found<0)return kind==='insert'?[...previous,row].sort(compareHistory):previous;
 const old=previous[found];
 // A late insert acknowledgement must not undo a newer read receipt.
 const next={...old,...row,read_at:row.read_at??old.read_at};
 const result=previous.slice();
 result[found]=next;
 return result;
}

// A REST read may snapshot older data than a Realtime event already rendered
// while it is in flight. Replay only updates received after the read started.
export function createConversationJournal(capacity=600){
 let scope=null,revision=0,events=[];
 return {
  reset(id){scope=id;revision+=1;events=[];},
  bookmark(){return {scope,revision};},
  push(id,kind,row){
   if(scope!==id||row?.conversation_id!==id)return false;
   revision++;
   events.push({kind,row,revision});
   if(events.length>capacity)events.shift();
   return true;
  },
  reconcile(bookmark,previous,latest){
   if(bookmark.scope!==scope)return previous;
   if(events[0]&&bookmark.revision<events[0].revision-1)return previous;
   let next=mergeHistory(previous.filter(row=>row.conversation_id===scope),
    latest.filter(row=>row.conversation_id===scope)).rows;
   for(const event of events){
    if(event.revision>bookmark.revision)next=applyMessageUpdate(next,scope,event.kind,event.row);
   }
   return next;
  }
 };
}

export function appendOlderMessages(previous,older,scope,cursorId){
 const current=previous.filter(message=>message.conversation_id===scope);
 // A reconnect can replace the latest window with a non-overlapping page. In
 // that case a slow response using the old cursor must not stitch across a gap.
 if(!current.some(message=>String(message.id)===String(cursorId)))return previous;
 const seen=new Set(current.map(message=>String(message.id)));
 const additions=older.filter(message=>{
  const id=String(message.id);
  if(message.conversation_id!==scope||seen.has(id))return false;
  seen.add(id);return true;
 });
 return [...additions,...current].sort(compareHistory);
}

// Burst invalidations (including an entire batch of read receipts) trigger one
// inbox refresh, and a burst while it runs schedules at most one trailing read.
export function coalesceAsyncWork(work,delay=250){
 let disposed=false,running=false,dirty=false,timer=null;
 function schedule(){
  if(disposed)return;
  dirty=true;
  if(running||timer!==null)return;
  timer=setTimeout(async()=>{
   timer=null;
   if(disposed)return;
   dirty=false;running=true;
   try{await work();}catch{/* The screen exposes read errors separately. */}
   finally{running=false;if(dirty)schedule();}
  },delay);
 }
 return {schedule,dispose(){disposed=true;if(timer!==null)clearTimeout(timer);timer=null;}};
}
