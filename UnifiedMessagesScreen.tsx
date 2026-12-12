import {testId,type InlinePreview} from './lib/inlineTestJobs';
import {useSwipeActions} from './SwipeNavigation';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Platform,ScrollView,
 StyleSheet,Text,TextInput,View,Image,Linking} from 'react-native';
import {ArrowLeft,ArrowUp,Check,CheckCheck,FileText,ImagePlus,MessageCircle,Paperclip,RotateCw,Search,X,Droplet,KeyRound,Zap,Flame,Hammer,Wrench} from 'lucide-react-native';
import {activityStage,activityTrade} from './lib/customerActivity';
import {stageName} from './lib/adminSandbox';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {chatDocumentMime,chatDocumentPath,readChatDocument,safeChatDocumentName} from './lib/chatDocument';
import type {ChatDocumentMime} from './lib/chatDocument';
import ConversationJobCards from './ConversationJobCards';
import {chatPhotoPath,decodeChatPhotoBase64,detectChatPhotoMime} from './lib/chatPhoto';
import type {ChatPhotoMime} from './lib/chatPhoto';
import {supabase} from './lib/supabase';
import {historyBefore} from './lib/historyCursor.mjs';
import {confirmedWrite,createSingleFlight,makeClientWriteId,runOptionalWrite} from './lib/confirmedWrite.mjs';
import {appendOlderMessages,applyMessageUpdate,coalesceAsyncWork,createConversationJournal,messageMatchesRetry} from './lib/messageSync.mjs';
import {theme} from './theme';
import {MotionPressable} from './Motion';
import InboxEmptyMotion from './InboxEmptyMotion';
import {PhoneKeyboardFrame,usePhoneKeyboard,usePhoneViewport} from './PhoneLayout';
import {chatAttachmentLayout} from './lib/phoneLayout.mjs';

type Role='customer'|'tradesperson';
type Inbox={id:string;otherName:string;otherTrade:string;avatar:string|null;
 lastMessage:string;updatedAt:string;unread:number;trade?:string;jobTitle?:string;jobStage?:string};
type Message={id:number;conversation_id:string;sender_id:string;body:string;
 read_at:string|null;created_at:string;client_token?:string|null;
 attachment_path?:string|null;attachment_mime?:string|null};
type Props={role:Role;onClose?:()=>void;embedded?:boolean;
 onThreadChange?:(open:boolean)=>void;onUnreadCountChange?:(count:number)=>void;resetRequest?:number;
 targetConversationId?:string|null;onOpenJob?:(jobId:string)=>void;inlinePreview?:InlinePreview;};

const fmt=(iso:string)=>new Date(iso).toLocaleString('en-GB',
 {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const inboxTradeIcons={plumbing:Droplet,locksmith:KeyRound,electrical:Zap,heating:Flame,carpentry:Hammer,garden:Wrench,general:Wrench};
const inboxTime=(iso:string,isTest:boolean)=>{
 const date=new Date(iso);
 if(!Number.isFinite(date.getTime()))return '';
 const today=new Date();
 return isTest||date.toDateString()===today.toDateString()?date.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):date.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
};
const quickCustomer=['Could you confirm your availability?','Can you provide an estimate?','Can we arrange a visit?'];
const quickTrade=['Thanks for reaching out. Can you send more details?',
 'What day works best for you?','I can discuss pricing after reviewing the job.'];
const messageFields='id,conversation_id,sender_id,body,read_at,created_at,client_token,attachment_path,attachment_mime';

export default function UnifiedMessagesScreen({role,onClose,embedded=false,
 onThreadChange,onUnreadCountChange,targetConversationId,onOpenJob,resetRequest=0,inlinePreview}:Props){
 const viewport=usePhoneViewport();
 const keyboard=usePhoneKeyboard();
 const fittedImage=chatAttachmentLayout(viewport.width);
 const crampedKeyboard=keyboard.shown&&(viewport.short||(Platform.OS==='ios'&&viewport.height-keyboard.height<355));

 const [uid,setUid]=useState('');
 const [inbox,setInbox]=useState<Inbox[]>([]);
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const testJob=inlinePreview?.jobs.find(j=>j.id===selectedId);
 const [testSeen,setTestSeen]=useState<Record<string,boolean>>({});
 useEffect(()=>{if(testId(selectedId)&&!testJob)setSelectedId(null)},[selectedId,testJob]);
 const [thread,setThread]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');
 const [query,setQuery]=useState('');
 const [unreadOnly,setUnreadOnly]=useState(false);
 const [loadingInbox,setLoadingInbox]=useState(true);
 const [loadingThread,setLoadingThread]=useState(false);
 const [loadingOlder,setLoadingOlder]=useState(false);
 const [hasOlder,setHasOlder]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [chatError,setChatError]=useState('');
 const [sendError,setSendError]=useState('');
 const [oldestKnown,setOldestKnown]=useState<number|null>(null);
 const [photo,setPhoto]=useState<{uri:string;base64:string;mime:ChatPhotoMime}|null>(null);
 const [document,setDocument]=useState<{uri:string;name:string;mime:ChatDocumentMime;size:number}|null>(null);
 const [otherTyping,setOtherTyping]=useState(false);
 const lastTypingSentRef=useRef(0);
 const [mediaUrls,setMediaUrls]=useState<Record<string,string>>({});
 const expiresRef=useRef<Record<string,number>>({});
 const uploadedAttachmentRef=useRef<{token:string;path:string}|null>(null);
 const scrollRef=useRef<any>(null);
 const stickToBottomRef=useRef(true);
 const selectedRef=useRef<string|null>(null);
 const threadLoadVersion=useRef(0);
 const inboxLoadVersion=useRef(0);
 const tokenRef=useRef<string|null>(null);
 const pendingDelivery=useRef<{
  conversation_id:string;sender_id:string;body:string;client_token:string;
  attachment_path:string|null;attachment_mime:string|null;
 }|null>(null);
 const finishDelivery=useCallback((token:string)=>{
  if(tokenRef.current!==token)return;
  setDraft('');setPhoto(null);setDocument(null);
  tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;setSendError('');
 },[]);
 const liveRef=useRef(false);
 const lastRows=useRef<Message[]>([]);
 const sendFlight=useRef(createSingleFlight());
 const olderFlight=useRef(createSingleFlight());
 const conversationEpoch=useRef(0);
 const journalRef=useRef(createConversationJournal<Message>());
 const queueInboxRefresh=useRef<()=>void>(()=>{});
 const canLoadOlder=hasOlder&&thread.length>0&&thread[0].id!==oldestKnown;
 lastRows.current=thread;
 selectedRef.current=selectedId;

 const signPhotos=useCallback(async(items:Message[])=>{
  const id=selectedRef.current,epoch=conversationEpoch.current;
  if(!id||!liveRef.current)return;
  const now=Date.now();
  const paths=[...new Set(items.filter(m=>m.conversation_id===id).map(m=>m.attachment_path)
    .filter((v):v is string=>Boolean(v)))]
    .filter(path=>!expiresRef.current[path]||expiresRef.current[path]<now+60000);
  if(!paths.length)return;
  try{
   const {data,error:signError}=await supabase.storage.from('tradarr-chat')
    .createSignedUrls(paths,1800);
   if(signError||!data||!liveRef.current||selectedRef.current!==id||conversationEpoch.current!==epoch)return;
   const next:Record<string,string>={};
   data.forEach(row=>{
    if(row.path&&row.signedUrl&&!row.error){
      next[row.path]=row.signedUrl;
      expiresRef.current[row.path]=Date.now()+25*60000;
    }
   });
   if(Object.keys(next).length)setMediaUrls(old=>({...old,...next}));
  }catch{/* A foreground refresh can retry signing on reconnect. */}
 },[]);

 const pickPhoto=async()=>{
  if(testId(selectedId)){Alert.alert('Test chat','Photo uploads are disabled for fictional conversations.');return;}
  if(sendFlight.current.busy())return;
  const epoch=conversationEpoch.current;
  try{
   const result=await ImagePicker.launchImageLibraryAsync({
     mediaTypes:['images'],quality:0.65,base64:true,exif:false,allowsEditing:false
   });
   if(result.canceled||!result.assets?.length||!liveRef.current||epoch!==conversationEpoch.current||sendFlight.current.busy())return;
   const asset=result.assets[0];
   const base64=asset.base64;
   if(!base64)throw new Error('This photo could not be prepared. Choose a different image.');
   if(asset.fileSize&&asset.fileSize>8*1024*1024)
      throw new Error('Choose a photo smaller than 8MB.');
   if(base64.length*0.75>8*1024*1024)
      throw new Error('Choose a smaller photo to send.');
   setPhoto({uri:asset.uri,base64,mime:detectChatPhotoMime(base64)});
   setDocument(null);
   tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;setSendError('');
  }catch(error:any){
   if(liveRef.current&&epoch===conversationEpoch.current)Alert.alert('Photo unavailable',error?.message||'Could not choose the photo.');
  }
 };

 const pickDocument=async()=>{
  if(testId(selectedId)){Alert.alert('Test chat','Document uploads are disabled for fictional conversations.');return;}
  if(sendFlight.current.busy())return;
  const epoch=conversationEpoch.current;
  try{
   const result=await DocumentPicker.getDocumentAsync({
    type:['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    copyToCacheDirectory:true,multiple:false
   });
   if(result.canceled||!result.assets.length||!liveRef.current||epoch!==conversationEpoch.current||sendFlight.current.busy())return;
   const file=result.assets[0];
   if((file.size||0)>8*1024*1024)throw new Error('Choose a document smaller than 8 MB.');
   const mime=chatDocumentMime(file.name);
   setDocument({uri:file.uri,name:safeChatDocumentName(file.name),mime,size:file.size||0});
   setPhoto(null);tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;setSendError('');
  }catch(e:any){if(liveRef.current&&epoch===conversationEpoch.current)Alert.alert('Document unavailable',e?.message||'Unable to select document.');}
 };
 const publishDraft=(value:string)=>{
  if(sendFlight.current.busy())return;
  setDraft(value);tokenRef.current=null;pendingDelivery.current=null;setSendError('');
  if(!selectedId||testId(selectedId)||!uid||!value.trim())return;
  const now=Date.now();
  if(now-lastTypingSentRef.current<2800)return;
  lastTypingSentRef.current=now;
  void runOptionalWrite(supabase.from('conversation_typing').upsert({
    conversation_id:selectedId,user_id:uid,
    expires_at:new Date(now+7000).toISOString(),
    updated_at:new Date(now).toISOString()
  },{onConflict:'conversation_id,user_id'}));
 };
 const loadInbox=useCallback(async()=>{
  if(!liveRef.current)return;
  const version=++inboxLoadVersion.current;
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError)throw authError;
   if(version!==inboxLoadVersion.current)return;
   if(!user){setLoadingInbox(false);setError('Please sign in to view messages.');return;}
   setUid(user.id);
   const {data:rows,error:readError}=await supabase.from('conversations')
    .select('id,customer_id,tradesperson_id,customer_display_name,tradesperson_display_name,tradesperson_trade,tradesperson_avatar_url,updated_at')
    .eq(role==='customer'?'customer_id':'tradesperson_id',user.id)
    .order('updated_at',{ascending:false}).limit(100);
   if(version!==inboxLoadVersion.current)return;
   if(readError){setError(readError.message);setLoadingInbox(false);return;}
   const ids=(rows||[]).map(x=>x.id);
   if(!ids.length){setInbox([]);setError('');setLoadingInbox(false);return;}
   const [{data:latest,error:lastErr},{data:counts,error:countErr}]=await Promise.all([
    supabase.from('messages').select('conversation_id,body,created_at')
      .in('conversation_id',ids).order('created_at',{ascending:false}).limit(500),
    supabase.rpc('tradarr_unread_conversation_counts')
   ]);
   if(version!==inboxLoadVersion.current)return;
   const last=new Map<string,{body:string;created_at:string}>();
   (latest||[]).forEach(m=>{if(!last.has(m.conversation_id))last.set(m.conversation_id,m);});
   if(version!==inboxLoadVersion.current)return;
   const unread=new Map<string,number>();
   if(!countErr)(counts||[]).forEach((v:any)=>unread.set(v.conversation_id,Number(v.unread_count)||0));
   const next:Inbox[]=(rows||[]).map(row=>{
    const mostRecent=last.get(row.id);
    return {
     id:row.id,
     otherName:role==='customer'
        ? row.tradesperson_display_name||'Tradesperson'
        : row.customer_display_name||'Customer',
     otherTrade:role==='customer'?row.tradesperson_trade||'Trade professional':'Customer conversation',
     trade:row.tradesperson_trade||undefined,
     avatar:role==='customer'?row.tradesperson_avatar_url||null:null,
     lastMessage:mostRecent?.body||'Conversation started · say hello',
     updatedAt:mostRecent?.created_at||row.updated_at,
     unread:unread.get(row.id)||0
    };
   }).sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
   setInbox(next);setLoadingInbox(false);setError(lastErr?.message||countErr?.message||'');
  }catch{
   if(version===inboxLoadVersion.current){setLoadingInbox(false);setError('Could not refresh your inbox. Check your connection.');}
  }
 },[role]);

 const markRead=useCallback(async(conversationId:string,userId:string)=>{
  if(testId(conversationId)||!userId||!liveRef.current||selectedRef.current!==conversationId||AppState.currentState!=='active')return;
  const epoch=conversationEpoch.current;
  try{
   const {error:readError}=await supabase.from('messages')
    .update({read_at:new Date().toISOString()})
    .eq('conversation_id',conversationId)
    .neq('sender_id',userId)
    .is('read_at',null);
   if(!readError&&liveRef.current&&selectedRef.current===conversationId&&epoch===conversationEpoch.current){
    setInbox(previous=>previous.map(i=>i.id===conversationId?{...i,unread:0}:i));
   }
  }catch{/* Leave as unread until a later confirmed receipt. */}
 },[]);

 const loadThread=useCallback(async(id:string,showSpinner=false)=>{
  if(testId(id)||!liveRef.current||selectedRef.current!==id)return;
  const version=++threadLoadVersion.current;
  const epoch=conversationEpoch.current,bookmark=journalRef.current.bookmark();
  const current=()=>liveRef.current&&selectedRef.current===id&&version===threadLoadVersion.current&&epoch===conversationEpoch.current;
  if(showSpinner)setLoadingThread(true);
  try{
   const {data,error:readError}=await supabase.from('messages').select(messageFields)
    .eq('conversation_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(50);
   if(!current())return;
   if(readError)throw readError;
   const next=((data||[]) as Message[]).reverse().filter(m=>m.conversation_id===id);
   setThread(previous=>journalRef.current.reconcile(bookmark,previous,next));
   setHasOlder(next.length===50);setChatError('');setLoadingThread(false);
   void signPhotos(next);
   try{
    const {data:{user}}=await supabase.auth.getUser();
    if(current()&&user&&AppState.currentState==='active')void markRead(id,user.id);
   }catch{/* Leave receipts unread until the next active refresh. */}
  }catch{
   if(current())setChatError('Could not refresh this conversation. Check your connection.');
  }finally{
   if(current())setLoadingThread(false);
  }
 },[markRead,signPhotos]);

 const loadOlder=async()=>{
  if(!selectedId||!canLoadOlder)return;
  const release=olderFlight.current.start();
  if(!release)return;
  stickToBottomRef.current=false;
  setLoadingOlder(true);
  const first=thread[0],requestId=selectedId,epoch=conversationEpoch.current;
  try{
   const {data,error:loadError}=await supabase.from('messages').select(messageFields)
    .eq('conversation_id',requestId).or(historyBefore(first))
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(50);
   if(selectedRef.current!==requestId||epoch!==conversationEpoch.current||!liveRef.current)return;
   if(loadError)throw loadError;
   const older=((data||[]) as Message[]).reverse().filter(m=>m.conversation_id===requestId);
   if(!lastRows.current.some(row=>row.conversation_id===requestId&&row.id===first.id))return;
   setThread(previous=>appendOlderMessages(previous,older,requestId,first.id));
   if(older.length<50)setOldestKnown(older[0]?.id??first.id);
   setChatError('');
   void signPhotos(older);
  }catch{
   if(selectedRef.current===requestId&&epoch===conversationEpoch.current&&liveRef.current)
    setChatError('Could not load earlier messages. Select Load earlier messages to retry.');
  }finally{
   release();
   if(selectedRef.current===requestId&&epoch===conversationEpoch.current&&liveRef.current)setLoadingOlder(false);
  }
 };

 useEffect(()=>{
  // Customer/tradesperson role changes must not retain the previous role's
  // selected conversation, even while earlier network responses are pending.
  setSelectedId(null);setThread([]);setInbox([]);setUnreadOnly(false);
  threadLoadVersion.current++;inboxLoadVersion.current++;
 },[role]);
 useEffect(()=>{
  let active=true;
  liveRef.current=true;
  const refreshQueue=coalesceAsyncWork(loadInbox);
  queueInboxRefresh.current=refreshQueue.schedule;
  const start=async()=>{
   await loadInbox();
   const {data:{user}}=await supabase.auth.getUser();
   if(!active||!user)return;
   const channel=supabase.channel('inbox-watch-'+role+'-'+user.id)
     .on('postgres_changes',{event:'*',schema:'public',table:'conversations',
       filter:(role==='customer'?'customer_id':'tradesperson_id')+'=eq.'+user.id},
      ()=>{if(active)refreshQueue.schedule()})
     .on('postgres_changes',{event:'INSERT',schema:'public',table:'tradarr_notifications',
       filter:'recipient_id=eq.'+user.id},payload=>{
        if(active&&payload.new.kind==='message')refreshQueue.schedule();
       })
     .subscribe(status=>{if(active&&status==='SUBSCRIBED')refreshQueue.schedule();});
   inboxChannel.current=channel;
  };
  const inboxChannel:{current:any}={current:null};
  void start().catch(()=>{if(active)refreshQueue.schedule();});
  const onState=AppState.addEventListener('change',state=>{
   if(state==='active'){void loadInbox();if(selectedRef.current)void loadThread(selectedRef.current);}
  });
  const interval=setInterval(()=>{
   if(AppState.currentState==='active'){
    void loadInbox();
    if(selectedRef.current)void loadThread(selectedRef.current);
   }
  },45000);
  return()=>{
   active=false;liveRef.current=false;inboxLoadVersion.current++;threadLoadVersion.current++;
   refreshQueue.dispose();queueInboxRefresh.current=()=>{};
   clearInterval(interval);onState.remove();
   if(inboxChannel.current)void supabase.removeChannel(inboxChannel.current);
  };
 },[role,loadInbox,loadThread]);

 useEffect(()=>{
  threadLoadVersion.current++;conversationEpoch.current++;
  journalRef.current.reset(selectedId);
  olderFlight.current=createSingleFlight();
  setThread([]);setHasOlder(false);setOldestKnown(null);setLoadingOlder(false);setChatError('');setSendError('');
  setMediaUrls({});expiresRef.current={};
  // Do not let a draft or retry token follow a notification to a new peer.
  setDraft('');setPhoto(null);setDocument(null);
  tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;
  lastTypingSentRef.current=0;stickToBottomRef.current=true;
  if(!selectedId||testId(selectedId)){setLoadingThread(false);return;}
  setLoadingThread(true);
  void loadThread(selectedId,true);
  return()=>{threadLoadVersion.current++;conversationEpoch.current++;journalRef.current.reset(null);};
 },[selectedId,role,loadThread]);

 useEffect(()=>{
  if(!selectedId||testId(selectedId)||!uid)return;
  let active=true;
  const channel=supabase.channel('messages-watch-'+selectedId)
   .on('postgres_changes',{event:'*',schema:'public',table:'messages',
    filter:'conversation_id=eq.'+selectedId},payload=>{
     if(!active||selectedRef.current!==selectedId)return;
     const incoming=payload.new as Message;
     if(payload.eventType==='INSERT'||payload.eventType==='UPDATE'){
      const event=payload.eventType==='INSERT'?'insert':'update';
      if(!journalRef.current.push(selectedId,event,incoming))return;
      setThread(old=>applyMessageUpdate(old,selectedId,event,incoming));
      if(event==='insert'){
       void signPhotos([incoming]);
       if(incoming.sender_id!==uid&&AppState.currentState==='active')void markRead(selectedId,uid);
      }
     }
     queueInboxRefresh.current();
   }).subscribe(status=>{
    if(active&&status==='SUBSCRIBED'&&AppState.currentState==='active')void loadThread(selectedId);
   });
  return()=>{active=false;void supabase.removeChannel(channel);};
 },[selectedId,uid,loadThread,markRead,signPhotos]);

 useEffect(()=>{
  if(!selectedId||testId(selectedId)||!uid){setOtherTyping(false);return;}
  let alive=true;
  const check=async()=>{
   if(!alive||AppState.currentState!=='active')return;
   try{
    const {data}=await supabase.from('conversation_typing').select('user_id,expires_at')
     .eq('conversation_id',selectedId).neq('user_id',uid)
     .gt('expires_at',new Date().toISOString()).limit(1);
    if(alive)setOtherTyping(Boolean(data?.length));
   }catch{if(alive)setOtherTyping(false);}
  };
  void check();
  const channel=supabase.channel('typing-watch-'+selectedId+'-'+uid)
   .on('postgres_changes',{event:'*',schema:'public',table:'conversation_typing',
    filter:'conversation_id=eq.'+selectedId},()=>{void check()}).subscribe();
  const timer=setInterval(()=>{if(AppState.currentState==='active')void check()},5000);
  return()=>{alive=false;clearInterval(timer);void supabase.removeChannel(channel)};
 },[selectedId,uid]);

 const send=async()=>{
  if(testId(selectedId)){if(testJob&&draft.trim()&&!['cancelled','expired'].includes(testJob.stage)){inlinePreview?.reply(testJob.id,role,draft.trim());setDraft('');}return;}
  const body=draft.trim()||(photo?'📷 Photo':document?'📄 '+safeChatDocumentName(document.name):'');
  if(!selectedId||!uid||!body||sendFlight.current.busy())return;
  const targetConversationId=selectedId;
  if(body.length>4000){
   Alert.alert('Message too long','Keep messages under 4000 characters.');return;
  }
  const release=sendFlight.current.start();
  if(!release)return;
  const epoch=conversationEpoch.current;
  const current=()=>liveRef.current&&selectedRef.current===targetConversationId&&conversationEpoch.current===epoch;
  const token=tokenRef.current||makeClientWriteId();
  tokenRef.current=token;
  setBusy(true);setSendError('');
  try{
   let attachmentPath:string|null=null;
   if(photo||document){
    const mime=photo?.mime||document!.mime;
    attachmentPath=photo?chatPhotoPath(targetConversationId,uid,token,photo.mime):
      chatDocumentPath(targetConversationId,uid,token,document!.mime);
    if(uploadedAttachmentRef.current?.token!==token ||
       uploadedAttachmentRef.current?.path!==attachmentPath){
      const bytes=photo?decodeChatPhotoBase64(photo.base64):await readChatDocument(document!.uri,document!.mime);
      const {error:uploadError}=await supabase.storage.from('tradarr-chat')
        .upload(attachmentPath,bytes,{contentType:mime,cacheControl:'3600',upsert:false});
      if(uploadError){
        // If the network failed after an upload actually succeeded, verify
        // the private object rather than uploading a duplicate.
        const {data:verified}=await supabase.storage.from('tradarr-chat')
          .createSignedUrl(attachmentPath,60);
        if(!verified?.signedUrl)throw uploadError;
      }
      if(current())uploadedAttachmentRef.current={token,path:attachmentPath};
    }
   }
   const payload={
    conversation_id:targetConversationId,sender_id:uid,body,client_token:token,
    attachment_path:attachmentPath,attachment_mime:attachmentPath?photo?.mime||document?.mime||'image/jpeg':null,
   };
   if(current())pendingDelivery.current=payload;
   const saved=await confirmedWrite<Message>({
    write:()=>supabase.from('messages').insert(payload).select(messageFields).single(),
    verify:()=>supabase.from('messages').select(messageFields)
     .eq('sender_id',uid).eq('conversation_id',targetConversationId).eq('client_token',token).maybeSingle(),
    matches:row=>messageMatchesRetry(row,payload),
   });
   if(current()){
     journalRef.current.push(targetConversationId,'insert',saved);
     setThread(old=>applyMessageUpdate(old,targetConversationId,'insert',saved));
     stickToBottomRef.current=true;
     void signPhotos([saved]);
     finishDelivery(token);
   }
   queueInboxRefresh.current();
  }catch{
   if(current()&&tokenRef.current===token)setSendError('Message not confirmed. Your draft is still here.');
   // Keep body, attachment and token until the server confirms delivery.
  }finally{release();if(liveRef.current)setBusy(false);}
 };

 // An authoritative read after reconnect may prove the earlier send succeeded.
 // Clear only that exact attempt, never a draft the user changed while offline.
 useEffect(()=>{
  const pending=pendingDelivery.current;
  if(!sendError||busy||!pending||pending.conversation_id!==selectedId||
     tokenRef.current!==pending.client_token)return;
  if(thread.some(row=>messageMatchesRetry(row,pending)))finishDelivery(pending.client_token);
 },[busy,sendError,selectedId,thread,finishDelivery]);

 const testInbox:Inbox[]=(inlinePreview?.jobs||[]).map((j,index)=>({id:j.id,otherName:'[TEST] '+(role==='customer'?j.business:j.customer),otherTrade:j.trade+' · '+j.title,trade:j.trade,jobTitle:j.title,jobStage:j.stage,avatar:null,lastMessage:j.messages[j.messages.length-1]?.text||'',updatedAt:new Date(Date.UTC(2026,11,5,9,index%60)).toISOString(),unread:testSeen[j.id]?0:j.messages.filter(m=>m.from!==role).length}));
 const combinedInbox=[...testInbox,...inbox];
 const selected=combinedInbox.find(x=>x.id===selectedId)||null;
 const visible=combinedInbox.filter(i=>(i.otherName+' '+i.otherTrade+' '+i.lastMessage).toLowerCase().includes(query.trim().toLowerCase())&&(!unreadOnly||i.unread>0));
 const shownThread:Message[]=testJob?testJob.messages.map((m,index)=>({id:index+1,conversation_id:testJob.id,sender_id:m.from===role?(uid||'test-self'):'test-peer',body:m.text,read_at:m.from===role?new Date().toISOString():null,created_at:m.time.includes('T')?m.time:'2026-12-05T'+m.time+':00Z'})):thread;
 const quick=role==='customer'?quickCustomer:quickTrade;
 const totalUnread=combinedInbox.reduce((sum,item)=>sum+item.unread,0);
 useEffect(()=>{onThreadChange?.(Boolean(selected));},[Boolean(selected),onThreadChange]);
 useEffect(()=>{onUnreadCountChange?.(totalUnread);},[totalUnread,onUnreadCountChange]);
 useEffect(()=>{
  if(targetConversationId&&(inbox.some(item=>item.id===targetConversationId)||inlinePreview?.jobs.some(j=>j.id===targetConversationId))){
    setSelectedId(targetConversationId);
  }
 },[targetConversationId,inbox,inlinePreview?.jobs]);
 // The normal list is limited to 100 recent threads. A valid notification
 // may refer to an older one, so fetch only that exact conversation with the
 // signed-in participant filter before attempting to open it.
 useEffect(()=>{
  if(!targetConversationId||testId(targetConversationId)||!uid||loadingInbox||
    inbox.some(item=>item.id===targetConversationId))return;
  let alive=true;
  void (async()=>{
    const {data,error:lookupError}=await supabase.from('conversations')
      .select('id,customer_id,tradesperson_id,customer_display_name,tradesperson_display_name,tradesperson_trade,tradesperson_avatar_url,updated_at')
      .eq('id',targetConversationId)
      .eq(role==='customer'?'customer_id':'tradesperson_id',uid).maybeSingle();
    if(!alive)return;
    if(lookupError||!data)return;
    const extra:Inbox={
      id:data.id,
      otherName:role==='customer'?data.tradesperson_display_name||'Tradesperson':
       data.customer_display_name||'Customer',
      otherTrade:role==='customer'?data.tradesperson_trade||'Trade professional':'Customer conversation',
      trade:data.tradesperson_trade||undefined,
      avatar:role==='customer'?data.tradesperson_avatar_url||null:null,
      lastMessage:'Open conversation to view messages',
      updatedAt:data.updated_at,unread:0
    };
    setInbox(old=>old.some(item=>item.id===extra.id)?old:[extra,...old]);
  })();
  return()=>{alive=false;};
 },[targetConversationId,uid,loadingInbox,role,inbox]);
 const closeThread=()=>{setSelectedId(null);setDraft('');setPhoto(null);setDocument(null);uploadedAttachmentRef.current=null;tokenRef.current=null;pendingDelivery.current=null;stickToBottomRef.current=true;};
 const requestCloseThread=()=>{if(sendFlight.current.busy())return;if(draft.trim()||photo||document)Alert.alert('Leave message?','Your unsent message or attachment will be discarded.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:closeThread}]);else closeThread();};
 const lastReset=useRef(resetRequest);
 useEffect(()=>{if(lastReset.current===resetRequest)return;lastReset.current=resetRequest;if(selected)requestCloseThread();else {setQuery('');setUnreadOnly(false);}},[resetRequest]);
 useSwipeActions(selected?(busy?{}:{back:requestCloseThread}):null,30);
 return <PhoneKeyboardFrame style={s.root}>
  {selected ? <>
    <View style={s.chatHeader}>
      <MotionPressable onPress={requestCloseThread} disabled={busy}
        style={s.back} accessibilityRole="button" accessibilityLabel="Back to inbox">
       <ArrowLeft size={21} color={theme.colors.ink}/>
      </MotionPressable>
      <View style={s.avatar}>
       <Text style={s.avatarText}>{selected.otherName.trim().split(' ')
         .slice(0,2).map(v=>v[0]).join('').toUpperCase()}</Text>
      </View>
      <View style={{flex:1,minWidth:0}}>
       <Text style={s.chatTitle}>{selected.otherName}</Text>
       <Text style={s.sub}>{selected.otherTrade}</Text>
      </View>
    </View>
    {testJob?<Text style={{padding:10,color:theme.colors.teal,fontWeight:'800'}}>TEST · {testJob.title} · {testJob.stage.replace(/_/g,' ')}</Text>:onOpenJob?<ConversationJobCards key={selected.id+':'+uid} viewerId={uid} conversationId={selected.id} role={role} onOpenJob={onOpenJob}/>:null}
    {sendError||chatError?<MotionPressable
     onPress={()=>{if(sendError)void send();else void loadThread(selected.id);}} style={s.errorBar}>
     <Text style={s.errorText}>{sendError?sendError+' Tap to retry.':chatError+' · Tap to refresh'}</Text>
    </MotionPressable>:null}
    <ScrollView ref={scrollRef} style={s.messages} contentContainerStyle={s.messagesContent}
      keyboardShouldPersistTaps="handled" scrollEventThrottle={100}
      onScroll={(event:any)=>{
        const {contentOffset,contentSize,layoutMeasurement}=event.nativeEvent;
        stickToBottomRef.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-95;
      }}
      onContentSizeChange={()=>{
        if(stickToBottomRef.current)scrollRef.current?.scrollToEnd({animated:true});
      }}>
      {canLoadOlder?<MotionPressable disabled={loadingOlder} style={s.more} onPress={()=>{void loadOlder()}}>
       <Text style={s.moreText}>{loadingOlder?'Loading…':'Load earlier messages'}</Text>
      </MotionPressable>:null}
      {loadingThread&&!testJob?<ActivityIndicator color={theme.colors.teal}/>:
       shownThread.length?shownThread.map(m=>{
        const mine=m.sender_id===(testJob?(uid||'test-self'):uid);
        return <View key={m.id} style={[s.bubble,mine?s.mine:s.theirs]}>
         {m.attachment_path&&mediaUrls[m.attachment_path]?(
           m.attachment_mime?.startsWith('image/')?
           <Image source={{uri:mediaUrls[m.attachment_path]}}
             style={[fittedImage,{borderRadius:13,backgroundColor:'#D7E4DF'}]}
             resizeMode="contain" accessibilityLabel="Photo attachment" />:
           <MotionPressable onPress={()=>{void Linking.openURL(mediaUrls[m.attachment_path!])
            .catch(()=>Alert.alert('Unable to open document','The attachment link expired. Refresh the conversation to retry.'))}}
             style={{flexDirection:'row',alignItems:'center',gap:7,paddingVertical:8}}
             accessibilityRole="button" accessibilityLabel="Open shared document">
             <FileText size={20} color={mine?'#FFFFFF':theme.colors.teal}/>
             <Text style={[s.body,mine&&s.mineText]}>Open shared document</Text>
           </MotionPressable>
          ):null}
         <Text style={[s.body,mine&&s.mineText]}>{m.body}</Text>
         <View style={s.messageMeta}>
          <Text style={[s.time,mine&&s.mineText]}>{fmt(m.created_at)}</Text>
          {mine?(m.read_at?<CheckCheck color="#C5F6DF" size={13}/>:<Check color="#D5ECE5" size={13}/>):null}
         </View>
        </View>;
       }):<View style={s.emptyChat}><MessageCircle size={30} color={theme.colors.teal}/>
        <Text style={s.emptyTitle}>Start the conversation</Text>
        <Text style={s.sub}>Messages are visible only to you and this person.</Text></View>}
    </ScrollView>
    {otherTyping?<Text style={s.typing}>Typing…</Text>:null}
    {!crampedKeyboard?<ScrollView horizontal style={[s.quickScroller,{maxHeight:Math.ceil(45+Math.max(0,viewport.fontScale-1)*21)}]} contentContainerStyle={s.quickRow}
      showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
     {quick.map(t=><MotionPressable key={t} disabled={busy} onPress={()=>publishDraft(t)}
      style={s.quickChip}><Text style={s.quickText} numberOfLines={1}>{t}</Text></MotionPressable>)}
    </ScrollView>:null}
    {photo?<View style={{paddingHorizontal:12,paddingVertical:9,
      backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',gap:12}}>
      <Image source={{uri:photo.uri}} style={{height:62,width:72,borderRadius:11}} resizeMode="cover"/>
      <View style={{flex:1}}>
        <Text style={{fontSize:13,fontWeight:'800',color:theme.colors.ink}}>Photo ready to send</Text>
        <Text style={{fontSize:11,color:theme.colors.muted}}>Private to this conversation · up to 8 MB</Text>
      </View>
      <MotionPressable accessibilityRole="button" accessibilityLabel="Remove attached photo" disabled={busy}
        onPress={()=>{if(!sendFlight.current.busy()){setPhoto(null);tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;setSendError('');}}}>
        <X size={20} color={theme.colors.muted}/>
      </MotionPressable>
    </View>:null}
    {document?<View style={s.documentPreview}>
      <FileText size={23} color={theme.colors.teal}/>
      <View style={{flex:1}}>
       <Text style={{fontSize:13,fontWeight:'800',color:theme.colors.ink}} numberOfLines={1}>{document.name}</Text>
       <Text style={{fontSize:11,color:theme.colors.muted}}>Private attachment · maximum 8 MB</Text>
      </View>
      <MotionPressable accessibilityRole="button" accessibilityLabel="Remove document" disabled={busy}
        onPress={()=>{if(!sendFlight.current.busy()){setDocument(null);tokenRef.current=null;uploadedAttachmentRef.current=null;pendingDelivery.current=null;setSendError('');}}}>
        <X size={20} color={theme.colors.muted}/>
      </MotionPressable>
    </View>:null}
    <View style={s.composer}>
     <MotionPressable onPress={()=>{void pickPhoto()}} disabled={busy}
      accessibilityRole="button" accessibilityLabel="Attach a photo"
      style={s.attachButton}>
       <ImagePlus size={22} color={theme.colors.teal}/>
     </MotionPressable>
     <MotionPressable onPress={()=>{void pickDocument()}} disabled={busy}
      accessibilityRole="button" accessibilityLabel="Attach a PDF or Word document"
      style={s.attachButton}>
      <Paperclip size={20} color={theme.colors.teal}/>
     </MotionPressable>
     <TextInput value={draft} multiline maxLength={4000} editable={!busy&&(!testJob||!['cancelled','expired'].includes(testJob.stage))}
      onChangeText={publishDraft}
      style={s.input} placeholder="Write your message…" placeholderTextColor={theme.colors.muted}
      accessibilityLabel="Message text" textAlignVertical="top"/>
     <MotionPressable style={[s.send,((!draft.trim()&&!photo&&!document)||busy)&&{opacity:.45}]}
       disabled={(!draft.trim()&&!photo&&!document)||busy}
       onPress={()=>{void send()}} accessibilityRole="button" accessibilityLabel="Send message">
      {busy?<ActivityIndicator size="small" color="#FFFFFF"/>:<ArrowUp color="#FFFFFF" size={20}/>}
     </MotionPressable>
    </View>
    {!crampedKeyboard?<Text style={s.privacy}>Sent messages cannot be edited. Double tick means read.</Text>:null}
  </>:<>
    {!embedded?<View style={s.head}>
     <View style={{flex:1}}><Text style={s.title}>Messages</Text>
      <Text style={s.sub}>{totalUnread?totalUnread+' unread messages':'Your conversations in one place'}</Text></View>
     <MotionPressable style={s.refresh} onPress={()=>{void loadInbox()}}
       accessibilityRole="button" accessibilityLabel="Refresh conversations">
      <RotateCw size={20} color={theme.colors.teal}/>
     </MotionPressable>
    </View>:null}
    <View style={[s.search,embedded&&{marginTop:6}]}>
     <Search size={19} color={theme.colors.muted}/>
     <TextInput value={query} onChangeText={setQuery} placeholder="Search conversations"
      style={{flex:1,minWidth:0,fontSize:15,color:theme.colors.ink}} accessibilityLabel="Search conversations" placeholderTextColor={theme.colors.muted}/>
     {embedded?<MotionPressable onPress={()=>{void loadInbox()}}
       accessibilityRole="button" accessibilityLabel="Refresh conversations"
       style={s.searchRefresh}>
      <RotateCw size={18} color={theme.colors.teal}/>
     </MotionPressable>:null}
    </View>
    <View style={s.inboxFilters}>{[false,true].map(value=><MotionPressable key={String(value)} onPress={()=>setUnreadOnly(value)} accessibilityRole="button" accessibilityState={{selected:unreadOnly===value}} style={[s.inboxFilter,unreadOnly===value&&s.inboxFilterSelected]}>{value&&<View style={s.filterDot}/>}<Text style={[s.inboxFilterText,unreadOnly===value&&{color:'white'}]}>{value?'Unread · '+combinedInbox.filter(v=>v.unread>0).length:'All messages'}</Text></MotionPressable>)}</View>
    {error ? <Text style={s.errorText}>{error}</Text> : null}
    {loadingInbox&&!testInbox.length?<ActivityIndicator style={{marginTop:40}} color={theme.colors.teal}/>:
     <ScrollView style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:20,paddingHorizontal:17,paddingTop:2}}>
      {visible.map(v=>{
       const isTest=testId(v.id),name=v.otherName.replace(/^\[TEST\]\s*/,'').trim()||'Conversation';
       const palette=activityTrade(v.trade),TradeIcon=inboxTradeIcons[palette.key as keyof typeof inboxTradeIcons]||Wrench;
       const stage=v.jobStage?activityStage(v.jobStage):null;
       const status=v.jobStage?(v.jobStage==='quote'?(role==='tradesperson'?'Quote sent':'Quote received'):v.jobStage==='visit'?'Visit proposed':v.jobStage==='booked'?'Visit booked':stageName(v.jobStage)):null;
       const tone=stage?.tone||theme.colors.muted;
       return <MotionPressable key={v.id} onPress={()=>{if(testId(v.id))setTestSeen(prev=>({...prev,[v.id]:true}));setSelectedId(v.id)}}
        style={s.inboxRow} accessibilityRole="button"
        accessibilityLabel={'Open conversation with '+v.otherName+(v.unread?', '+v.unread+' unread':'')+(status?', '+status:'')}>
        {v.unread>0&&<View pointerEvents="none" style={s.unreadStripe}/>}
        <View style={s.conversationTop}>
         <View style={[s.avatar,{backgroundColor:palette.bg}]}>
          {v.avatar?<Image source={{uri:v.avatar}} style={s.conversationAvatarPhoto}/>:<Text style={[s.avatarText,{color:palette.ink}]}>{name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}</Text>}
          {v.trade&&<View style={[s.tradeBadge,{backgroundColor:palette.ink}]}><TradeIcon size={11} color="white"/></View>}
         </View>
         <View style={s.conversationIdentity}>
          <View style={s.conversationNameRow}><Text style={[s.person,v.unread>0&&{fontWeight:'900'}]} numberOfLines={1}>{name}</Text>{isTest&&<Text style={s.testLabel}>TEST</Text>}</View>
          <View style={s.conversationMeta}>{v.trade?<Text style={[s.tradeText,{color:palette.ink}]} numberOfLines={1}>{v.trade}</Text>:null}{v.jobTitle?<Text style={s.jobTitle} numberOfLines={1}>{'· '+v.jobTitle}</Text>:!v.trade?<Text style={s.jobTitle} numberOfLines={1}>{v.otherTrade}</Text>:null}</View>
         </View>
         <Text style={[s.date,v.unread>0&&{color:theme.colors.coralDark,fontWeight:'800'}]}>{inboxTime(v.updatedAt,isTest)}</Text>
        </View>
        {status&&<View style={s.statusLine}><View style={[s.statusChip,{backgroundColor:tone+'16'}]}><View style={[s.statusDot,{backgroundColor:tone}]}/><Text style={[s.statusText,{color:tone}]}>{status}</Text></View></View>}
        <View style={s.previewBar}><Text style={s.preview} numberOfLines={1}>{v.lastMessage||'Conversation started'}</Text>{v.unread>0?<View style={s.unread}><Text style={s.unreadText}>{v.unread>99?'99+':v.unread}</Text></View>:null}</View>
       </MotionPressable>;
      })}
      {!visible.length?<View style={s.noMessages}>
       {query?<MessageCircle size={35} color={theme.colors.teal}/>:<InboxEmptyMotion/>}
       <Text style={s.emptyTitle}>{unreadOnly?'No unread conversations':query?'No matching conversations':'No messages yet'}</Text>
       <Text style={s.emptySubtitle}>{unreadOnly?'Choose All messages to see every conversation.':query
        ?'Try another name or clear the search to see all your conversations.'
        :'When you connect with someone, your conversations will appear here.'}</Text>
      </View>:null}
     </ScrollView>}
  </>}
 </PhoneKeyboardFrame>;
}
const s=StyleSheet.create({
 inboxFilters:{flexDirection:'row',flexWrap:'wrap',gap:8,paddingHorizontal:17,marginBottom:13},inboxFilter:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'white',borderWidth:1,borderColor:'#E5E3DD',borderRadius:22,paddingVertical:9,paddingHorizontal:14,minHeight:36,justifyContent:'center'},inboxFilterSelected:{backgroundColor:theme.colors.darkTeal,borderColor:theme.colors.darkTeal},inboxFilterText:{fontSize:14,fontWeight:'800',color:theme.colors.ink},filterDot:{width:7,height:7,borderRadius:4,backgroundColor:theme.colors.coral},
 root:{flex:1,minWidth:0,minHeight:0,width:'100%',alignSelf:'stretch',overflow:'hidden',backgroundColor:theme.colors.customerBackground},
 head:{paddingHorizontal:21,paddingTop:23,paddingBottom:18,flexDirection:'row',alignItems:'center'},
 title:{color:theme.colors.ink,fontSize:28,fontWeight:'900'},sub:{color:theme.colors.muted,fontSize:12,marginTop:4,lineHeight:18},
 refresh:{height:42,width:42,borderRadius:22,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 search:{marginHorizontal:17,marginBottom:11,backgroundColor:'#FFFFFF',borderRadius:28,minHeight:48,paddingLeft:15,paddingRight:5,
  flexDirection:'row',alignItems:'center',gap:9},
 searchRefresh:{width:39,height:39,borderRadius:21,backgroundColor:theme.colors.customerBackground,alignItems:'center',justifyContent:'center'},
 inboxRow:{position:'relative',borderRadius:23,backgroundColor:'#FFFFFF',padding:13,paddingLeft:15,marginBottom:9,gap:8,borderWidth:1,borderColor:'#ECEBE7',shadowColor:'#10272C',shadowOpacity:.04,shadowRadius:7,shadowOffset:{width:0,height:3},elevation:1},
 unreadStripe:{position:'absolute',left:0,top:15,bottom:15,width:4,borderTopRightRadius:4,borderBottomRightRadius:4,backgroundColor:theme.colors.coral},
 conversationTop:{flexDirection:'row',alignItems:'flex-start',gap:10,minWidth:0},
 avatar:{height:49,width:49,borderRadius:25,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center',flexShrink:0},
 conversationAvatarPhoto:{width:49,height:49,borderRadius:25},
 avatarText:{fontWeight:'900',color:theme.colors.teal,fontSize:16},
 tradeBadge:{position:'absolute',right:-3,bottom:-3,width:22,height:22,borderRadius:11,borderWidth:2,borderColor:'white',alignItems:'center',justifyContent:'center'},
 conversationIdentity:{flex:1,minWidth:0,gap:4,paddingTop:2},conversationNameRow:{flexDirection:'row',alignItems:'center',gap:5,minWidth:0},
 person:{flexShrink:1,color:theme.colors.ink,fontSize:17,lineHeight:21,fontWeight:'800',letterSpacing:-.35},
 testLabel:{fontSize:9,fontWeight:'800',letterSpacing:.4,color:theme.colors.muted,backgroundColor:'#EDF1EF',paddingHorizontal:5,paddingVertical:2,borderRadius:5,flexShrink:0},
 conversationMeta:{flexDirection:'row',alignItems:'center',gap:4,minWidth:0},tradeText:{fontSize:12,fontWeight:'800',flexShrink:1},jobTitle:{fontSize:12,color:theme.colors.muted,flexShrink:1},
 date:{fontSize:11,color:theme.colors.muted,paddingTop:4,flexShrink:0},
 statusLine:{alignItems:'flex-end',marginTop:-4},statusChip:{flexDirection:'row',alignItems:'center',gap:4,borderRadius:14,paddingHorizontal:8,paddingVertical:4,maxWidth:'100%'},
 statusDot:{width:5,height:5,borderRadius:3},statusText:{fontSize:11,fontWeight:'800',flexShrink:1},
 previewBar:{flexDirection:'row',alignItems:'center',gap:8,borderRadius:15,backgroundColor:'#F5F2ED',paddingHorizontal:11,paddingVertical:8,minHeight:37},preview:{flex:1,minWidth:0,fontSize:14,color:theme.colors.ink,lineHeight:19},
 unread:{borderRadius:15,minWidth:25,minHeight:25,backgroundColor:theme.colors.coral,alignItems:'center',
  justifyContent:'center',paddingHorizontal:5},
 unreadText:{color:'#FFFFFF',fontWeight:'900',fontSize:12},
 chatHeader:{width:'100%',minWidth:0,flexDirection:'row',alignItems:'center',gap:10,minHeight:69,paddingHorizontal:13,paddingVertical:6,
  backgroundColor:'#FFFFFF',borderBottomWidth:1,borderBottomColor:'#E9EDE8'},
 back:{width:39,height:39,borderRadius:20,alignItems:'center',justifyContent:'center',
  backgroundColor:'#F2F4F0'},
 chatTitle:{flexShrink:1,fontSize:16,fontWeight:'900',color:theme.colors.ink},
 messages:{flex:1,minWidth:0,width:'100%'},messagesContent:{width:'100%',minWidth:0,paddingHorizontal:14,paddingTop:15,paddingBottom:20,gap:9},
 bubble:{maxWidth:'87%',paddingHorizontal:14,paddingVertical:12,borderRadius:19,gap:6},
 mine:{backgroundColor:theme.colors.darkTeal,alignSelf:'flex-end',borderBottomRightRadius:5},
 theirs:{backgroundColor:'#FFFFFF',alignSelf:'flex-start',borderBottomLeftRadius:5,
  borderWidth:1,borderColor:'#E7EAE5'},
 body:{fontSize:14,lineHeight:21,color:theme.colors.ink},mineText:{color:'#FFFFFF'},
 messageMeta:{flexDirection:'row',justifyContent:'flex-end',gap:5,alignItems:'center'},
 time:{fontSize:10,color:theme.colors.muted},
 composer:{width:'100%',minWidth:0,flexDirection:'row',padding:12,paddingBottom:7,alignItems:'flex-end',gap:8,
  backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E6EBE7'},
 attachButton:{flexShrink:0,width:44,height:44,alignItems:'center',justifyContent:'center'},
 input:{flex:1,minWidth:0,maxHeight:115,minHeight:44,borderRadius:20,backgroundColor:'#F4F7F5',
  paddingHorizontal:15,paddingTop:11,paddingBottom:10,color:theme.colors.ink,fontSize:14},
 send:{flexShrink:0,width:44,height:44,borderRadius:22,backgroundColor:theme.colors.coral,justifyContent:'center',alignItems:'center'},
 typing:{color:theme.colors.teal,fontSize:11,paddingHorizontal:18,paddingVertical:5},
 documentPreview:{paddingHorizontal:12,paddingVertical:9,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',gap:12},
 privacy:{fontSize:10,color:theme.colors.muted,textAlign:'center',backgroundColor:'#FFFFFF',paddingBottom:6},
 quickScroller:{width:'100%',minWidth:0,maxHeight:45,flexGrow:0,backgroundColor:'#F3F6F3'},
 quickRow:{alignItems:'center',gap:7,paddingHorizontal:12,paddingVertical:7},
 quickChip:{paddingHorizontal:12,paddingVertical:7,borderRadius:18,backgroundColor:'#FFFFFF',
  borderWidth:1,borderColor:'#DAE7E0',maxWidth:265},
 quickText:{fontSize:11,fontWeight:'700',color:theme.colors.teal},
 noMessages:{paddingHorizontal:24,paddingVertical:22,marginTop:12,alignItems:'center',gap:9},
 emptySubtitle:{fontSize:13,lineHeight:20,color:theme.colors.muted,textAlign:'center',maxWidth:285},
 emptyChat:{alignItems:'center',gap:10,marginTop:70},
 emptyTitle:{fontSize:18,fontWeight:'900',color:theme.colors.ink},
 errorBar:{backgroundColor:'#FFF0EC',padding:10},
 errorText:{color:theme.colors.coralDark,fontWeight:'700',fontSize:12,paddingHorizontal:15,paddingVertical:7},
 more:{alignSelf:'center',padding:10,backgroundColor:'#FFFFFF',borderRadius:12},
 moreText:{fontSize:12,fontWeight:'800',color:theme.colors.teal}
});
