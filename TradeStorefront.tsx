import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Modal,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,Camera,Check,ChevronRight,Clock3,Image as ImageIcon,Layers,Plus,ShieldCheck,SlidersHorizontal,Trash2,Wrench,X} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import {MotionPressable,useAppForeground} from './Motion';
import {theme} from './theme';
import {supabase} from './lib/supabase';
import {decodeChatPhotoBase64,detectChatPhotoMime} from './lib/chatPhoto';
import {confirmedWrite,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {EMPTY_STOREFRONT,STOREFRONT_COLUMNS,STOREFRONT_LAYOUTS,STOREFRONT_THEMES,isStorefrontMediaPath,normalizeStorefront,storefrontMedia,storefrontPatch} from './lib/tradeStorefront.mjs';
import type {Storefront,StorefrontRow,StorefrontService} from './lib/tradeStorefront.mjs';
const C=theme.colors;
const table='tradarr_trade_storefronts';
const mediaBucket='tradarr-avatars';
type DraftAsset={uri:string;base64:string;mime:'image/jpeg'|'image/png'|'image/webp';path:string;uploaded?:boolean};
type Identity={name:string;role:string;image?:string|null;about?:string;area?:string};
const mediaUrl=(path:string|null,owner:string,local?:Record<string,DraftAsset>)=>{
 if(!isStorefrontMediaPath(path,owner))return null;
 return local?.[path]?.uri||supabase.storage.from(mediaBucket).getPublicUrl(path).data.publicUrl;
};
const labelTheme={signature:'Tradar',forest:'Forest',navy:'Navy',clay:'Terracotta',slate:'Slate'};
export function useTradeStorefront(owner:string|null){
 const [snapshot,setSnapshot]=useState<{owner:string;value:Storefront|null;error:boolean}|null>(null);
 const foreground=useAppForeground();
 useEffect(()=>{
  if(!owner||!foreground)return;
  let active=true;
  const load=async()=>{try{
   const {data,error}=await supabase.from(table).select(STOREFRONT_COLUMNS).eq('user_id',owner).maybeSingle();
   if(active)setSnapshot({owner,value:error||!data?null:normalizeStorefront(data,owner),error:!!error});
  }catch{if(active)setSnapshot({owner,value:null,error:true});}};
  void load();return()=>{active=false};
 },[owner,foreground]);
 return snapshot?.owner===owner?snapshot:null;
}
export function StorefrontHero({identity,storefront,owner,actions,badges,local}:{identity:Identity;storefront:Storefront|null;owner:string;actions?:React.ReactNode;badges?:React.ReactNode;local?:Record<string,DraftAsset>}){
 const colour=STOREFRONT_THEMES[storefront?.accent||'signature'];
 const cover=mediaUrl(storefront?.cover_path||null,owner,local);
 return <View style={s.hero}>
  <View style={[s.cover,{backgroundColor:colour},!cover&&{height:112}]}>
   {cover?<Image source={{uri:cover}} resizeMode="cover" style={[StyleSheet.absoluteFill,{width:"100%",height:"100%"}]} accessibilityLabel="Business cover photo"/>:<><View style={s.patternOne}/><View style={s.patternTwo}/><View style={s.patternThree}/></>}
   {actions?<View style={s.heroActions}>{actions}</View>:null}
  </View>
  <View style={s.heroBody}>
   <View style={s.identityRow}>
    {identity.image?<Image source={{uri:identity.image}} style={s.avatar}/>:<View style={[s.avatar,s.initials,{backgroundColor:colour}]}><Text style={s.initialText}>{identity.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'T'}</Text></View>}
    <View style={s.flex}><Text accessibilityRole="header" style={s.businessName}>{identity.name}</Text><Text style={s.role}>{identity.role}</Text></View>
   </View>
   {storefront?.headline?<Text style={s.headline}>{storefront.headline}</Text>:null}
   {identity.area?<Text style={s.area}>{identity.area}</Text>:null}
   {badges}
  </View>
 </View>;
}
function Section({title,sub,children}:{title:string;sub?:string;children:React.ReactNode}){
 return <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>{sub?<Text style={s.muted}>{sub}</Text>:null}{children}</View>
}
export function StorefrontSections({identity,storefront,owner,suggestions=[],local,preview=false,onRequestService}:{identity:Identity;storefront:Storefront|null;owner:string;suggestions?:string[];local?:Record<string,DraftAsset>;preview?:boolean;onRequestService?:(name:string)=>void}){
 const [viewPhoto,setViewPhoto]=useState<{url:string;caption:string}|null>(null);
 const services=storefront?.services||[];
 const commonServices=storefront?[]:suggestions;
 const gallery=storefront?.gallery||[];
 const tone=STOREFRONT_THEMES[storefront?.accent||'signature'];
 const portfolio=gallery.length>0?<Section title="Recent work" sub="Photos shared by this business.">
  <View style={s.galleryGrid}>{gallery.map(photo=>{const url=mediaUrl(photo.path,owner,local);return url?<MotionPressable key={photo.path} style={s.galleryTile} onPress={()=>setViewPhoto({url,caption:photo.caption})} accessibilityRole="button" accessibilityLabel={photo.caption||'View work photo'}><Image source={{uri:url}} style={s.workPhoto}/>{photo.caption?<Text style={s.photoCaption}>{photo.caption}</Text>:null}</MotionPressable>:null})}</View>
 </Section>:null;
 return <>
  {storefront?.layout==='showcase'?portfolio:null}
  <Section title="About the business">
   <Text style={s.body}>{identity.about?.trim()||'This business has not added a description yet.'}</Text>
   {!!storefront&&storefront.experience_years!==null?<View style={s.experience}><Clock3 size={19} color={tone}/><Text style={s.body}>{storefront.experience_years===0?'New to the trade':storefront.experience_years+' years of experience'} <Text style={s.muted}>· business-provided</Text></Text></View>:null}
  </Section>
  <Section title="Services" sub={services.length?'Services listed by this business. Confirm scope and pricing when requesting a quote.':commonServices.length?'Common services for this trade. Ask the business to confirm.':preview?'Add your own services in the editor.':'No specific services listed yet.'}>
   {services.length?services.map((service,i)=>{const content=<><View style={s.serviceGlyph}><Wrench size={19} color={tone}/></View><View style={s.flex}><Text style={s.serviceName}>{service.name}</Text>{service.detail?<Text style={s.muted}>{service.detail}</Text>:null}{service.price?<Text style={[s.price,{color:tone}]}>{service.price} · guide price</Text>:null}</View>{onRequestService?<ChevronRight size={20} color={tone}/>:null}</>;return onRequestService?<MotionPressable key={i} accessibilityRole="button" accessibilityLabel={'Request quote for '+service.name} style={s.serviceRow} onPress={()=>onRequestService(service.name)}>{content}</MotionPressable>:<View key={i} style={s.serviceRow}>{content}</View>}):commonServices.length?<View style={s.chips}>{commonServices.map((service,i)=><View key={i} style={s.suggestion}><Text style={s.serviceName}>{service}</Text></View>)}</View>:null}
  </Section>
  {storefront?.layout!=='showcase'?portfolio:null}
  <Modal visible={!!viewPhoto} animationType="fade" transparent onRequestClose={()=>setViewPhoto(null)}><View style={s.photoModal}><MotionPressable style={s.modalClose} accessibilityRole="button" accessibilityLabel="Close work photo" onPress={()=>setViewPhoto(null)}><X size={24} color="#fff"/></MotionPressable>{viewPhoto?<><Image source={{uri:viewPhoto.url}} resizeMode="contain" style={{width:'100%',flex:1}}/><Text style={{color:'#fff',fontSize:15,padding:16,textAlign:'center'}}>{viewPhoto.caption}</Text></>:null}</View></Modal>
 </>;
}
function SmallButton({label,onPress,Icon,disabled=false,danger=false}:{label:string;onPress:()=>void;Icon?:any;disabled?:boolean;danger?:boolean}){
 return <MotionPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={[s.smallButton,disabled&&{opacity:.4}]}>{Icon?<Icon size={17} color={danger?C.coralDark:C.teal}/>:null}<Text style={[s.smallLabel,danger&&{color:C.coralDark}]}>{label}</Text></MotionPressable>
}
function Field({label,value,onChange,placeholder,maxLength,multiline=false,number=false,disabled=false}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;maxLength:number;multiline?:boolean;number?:boolean;disabled?:boolean}){
 return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label} editable={!disabled} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.muted} maxLength={maxLength} multiline={multiline} keyboardType={number?'number-pad':'default'} style={[s.input,multiline&&{minHeight:80,textAlignVertical:'top'}]}/></View>
}
export function TradeStorefrontStudio({identity,onBack,onIdentity,initialPreview=false,onBusyChange,onDirtyChange}:{identity:Identity;onBack:()=>void;onIdentity:()=>void;initialPreview?:boolean;onBusyChange?:(v:boolean)=>void;onDirtyChange?:(v:boolean)=>void}){
 const [owner,setOwner]=useState('');
 const [base,setBase]=useState<StorefrontRow|null>(null);
 const [draft,setDraft]=useState<Storefront>(EMPTY_STOREFRONT);
 const [assets,setAssets]=useState<Record<string,DraftAsset>>({});
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [preview,setPreview]=useState(initialPreview);
 const [published,setPublished]=useState(false);
 const [reload,setReload]=useState(0);
 const flight=useRef(createSingleFlight()).current;
 const alive=useRef(true);
 const dirty=!!owner&&JSON.stringify(normalizeStorefront(base,owner))!==JSON.stringify(normalizeStorefront(draft,owner));
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false)},[busy,onBusyChange]);
 useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false)},[dirty,onDirtyChange]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  let active=true;setLoading(true);setError('');
  (async()=>{try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||!user)throw Error('Sign in again to edit your storefront.');
   const {data,error}=await supabase.from(table).select(STOREFRONT_COLUMNS).eq('user_id',user.id).maybeSingle();
   if(error)throw error;
   if(active){setOwner(user.id);setBase(data as StorefrontRow|null);setDraft(normalizeStorefront(data,user.id));setAssets({});setPublished(false);}
  }catch(e:any){if(active)setError(e?.code==='42P01'||e?.code==='PGRST205'?'Storefront publishing is not enabled on the server yet. Your existing profile is unchanged.':e?.message||'Could not load your storefront.');}
  finally{if(active)setLoading(false)}})();
  return()=>{active=false};
 },[reload]);
 const set=(patch:Partial<Storefront>)=>{if(!busy){const next={...draft,...patch};setDraft(next);const kept=new Set(storefrontMedia(next));setAssets(old=>Object.fromEntries(Object.entries(old).filter(([path,asset])=>kept.has(path)||asset.uploaded)));setPublished(false)}};
 const changeService=(index:number,patch:Partial<StorefrontService>)=>set({services:draft.services.map((v,i)=>i===index?{...v,...patch}:v)});
 const moveService=(i:number,direction:number)=>{const next=[...draft.services],j=i+direction;if(j<0||j>=next.length)return;[next[i],next[j]]=[next[j],next[i]];set({services:next})};
 const movePhoto=(i:number,direction:number)=>{const next=[...draft.gallery],j=i+direction;if(j<0||j>=next.length)return;[next[i],next[j]]=[next[j],next[i]];set({gallery:next})};
 const pick=async(kind:'cover'|'gallery')=>{
  if(!owner||busy||kind==='gallery'&&draft.gallery.length>=6)return;
  const finish=flight.start();if(!finish)return;setBusy(true);setError('');
  try{
   const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:kind==='cover'?[16,9]:[4,3],quality:.7,base64:true});
   const photo=result.assets?.[0];if(result.canceled||!photo)return;
   if(!photo.base64)throw Error('Choose a readable photo.');
   const mime=detectChatPhotoMime(photo.base64);const bytes=decodeChatPhotoBase64(photo.base64);
   if(bytes.length>2*1024*1024)throw Error('Choose a photo smaller than 2 MB.');
   const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':'webp';
   const path=owner+'/storefront_'+makeClientWriteId().replace(/-/g,'')+'.'+ext;
   if(!alive.current)return;
   setAssets(prev=>({...Object.fromEntries(Object.entries(prev).filter(([k,a])=>kind!=='cover'||k!==draft.cover_path||a.uploaded)),[path]:{uri:photo.uri,base64:photo.base64!,mime,path}}));
   setDraft(prev=>kind==='cover'?{...prev,cover_path:path}:{...prev,gallery:[...prev.gallery,{path,caption:''}]});
   setPublished(false);
  }catch(e:any){if(alive.current) setError(e?.message||'Could not select photo.');}
  finally{finish();if(alive.current)setBusy(false)}
 };
 const publish=async()=>{
  if(!owner||busy||loading)return;
  if(draft.services.some(x=>!x.name.trim())){setError('Give each service a name, or remove the empty service.');return;}
  const finish=flight.start();if(!finish)return;
  setBusy(true);setError('');
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||user?.id!==owner)throw Error('Your account changed. Reopen the studio before publishing.');
   const read=()=>supabase.from(table).select(STOREFRONT_COLUMNS).eq('user_id',owner).maybeSingle();
   const {data:current,error:readError}=await read();if(readError)throw readError;
   const patch=storefrontPatch(base,current,draft,owner);
   // No media is uploaded until the owner chooses Publish. Uploads use unique
   // owned paths; retry with the same path after a lost acknowledgement.
   const next={...normalizeStorefront(current,owner),...patch};
   for(const path of storefrontMedia(next)){
    const asset=assets[path];if(!asset||asset.uploaded)continue;
    const {error:uploadError}=await supabase.storage.from(mediaBucket).upload(path,decodeChatPhotoBase64(asset.base64),{contentType:asset.mime,cacheControl:'3600',upsert:false});
    if(uploadError){
     const {data:list,error:listError}=await supabase.storage.from(mediaBucket).list(owner,{search:path.split('/')[1]});
     if(listError||!list?.some(v=>v.name===path.split('/')[1]))throw uploadError;
    }
    asset.uploaded=true;
   }
   let saved=current as StorefrontRow|null;
   if(!current||Object.keys(patch).length){
    const matches=(row:any)=>!!row&&row.user_id===owner&&Object.entries(current?patch:next).every(([key,value])=>JSON.stringify((normalizeStorefront(row,owner) as any)[key])===JSON.stringify(value));
    saved=await confirmedWrite({write:()=>current?supabase.from(table).update(patch).eq('user_id',owner).eq('updated_at',current.updated_at).select(STOREFRONT_COLUMNS).maybeSingle():supabase.from(table).insert({user_id:owner,...next}).select(STOREFRONT_COLUMNS).maybeSingle(),verify:read,matches});
   }
   if(!saved)throw Error('Publishing could not be confirmed.');
   const savedDesign=normalizeStorefront(saved,owner),kept=new Set(storefrontMedia(savedDesign));
   // Only remove our storefront assets after a confirmed publish. Never touch
   // an avatar or any different account's object.
   const removed=[...new Set([...storefrontMedia(current),...Object.keys(assets).filter(k=>assets[k].uploaded)])].filter(path=>isStorefrontMediaPath(path,owner)&&!kept.has(path));
   if(removed.length){try{await supabase.storage.from(mediaBucket).remove(removed)}catch{}}
   if(alive.current){setBase(saved);setDraft(savedDesign);setAssets({});setPublished(true);}
  }catch(e:any){if(alive.current)setError(e?.message||'Could not publish. Your changes are still here.');}
  finally{finish();if(alive.current)setBusy(false)}
 };
 const leave=(action:()=>void)=>{if(busy)return;if(dirty)Alert.alert('Unpublished changes','Leave without publishing your edits?',[{text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:action}]);else action()};
 return <View style={s.studio}>
  <View style={s.studioHeader}><SmallButton label="Back" Icon={ArrowLeft} onPress={()=>leave(onBack)} disabled={busy}/><View style={s.flex}><Text style={s.eyebrow}>YOUR BUSINESS</Text><Text accessibilityRole="header" style={s.studioTitle}>Profile studio</Text></View></View>
  <Text style={s.muted}>Make your public profile your own. Customers see your published design, not your draft.</Text>
  {loading?<ActivityIndicator color={C.teal}/>:null}
  {error?<View style={s.notice}><Text style={s.body}>{error}</Text>{!owner?<SmallButton label="Retry" onPress={()=>setReload(v=>v+1)}/>:null}</View>:null}
  {!loading&&owner?<><View style={s.switcher}>{[false,true].map((show,i)=><MotionPressable key={i} style={[s.switchButton,preview===show&&s.switchSelected]} onPress={()=>setPreview(show)} accessibilityRole="tab" accessibilityState={{selected:preview===show}}><Text style={[s.smallLabel,preview===show&&{color:'#fff'}]}>{show?'Customer preview':'Edit design'}</Text></MotionPressable>)}</View>
   {preview?<><StorefrontHero identity={identity} storefront={draft} owner={owner} local={assets}/><StorefrontSections identity={identity} storefront={draft} owner={owner} local={assets} preview/><Text style={s.muted}>Preview of your design and content. Actual ratings, availability and verification are managed by Tradar.</Text></>:<>
    <View style={s.editorCard}><Text style={s.sectionTitle}>Brand & appearance</Text><StorefrontHero identity={identity} storefront={draft} owner={owner} local={assets}/><View style={s.chips}><SmallButton label={draft.cover_path?'Change cover':'Add cover photo'} Icon={Camera} onPress={()=>void pick('cover')} disabled={busy}/>{draft.cover_path?<SmallButton label="Remove cover" Icon={Trash2} onPress={()=>set({cover_path:null})} disabled={busy} danger/>:null}</View>
     <Text style={s.fieldLabel}>Brand colour</Text><View style={s.chips}>{Object.entries(STOREFRONT_THEMES).map(([key,value])=><MotionPressable key={key} style={[s.swatch,draft.accent===key&&{borderColor:value,borderWidth:2}]} onPress={()=>set({accent:key as Storefront['accent']})} accessibilityRole="radio" accessibilityLabel={labelTheme[key as keyof typeof labelTheme]} accessibilityState={{selected:draft.accent===key}}><View style={[s.swatchDot,{backgroundColor:value}]}>{draft.accent===key?<Check size={17} color="#fff"/>:null}</View><Text style={s.smallLabel}>{labelTheme[key as keyof typeof labelTheme]}</Text></MotionPressable>)}</View>
     <Text style={s.fieldLabel}>Layout</Text><View style={s.chips}>{STOREFRONT_LAYOUTS.map(layout=><MotionPressable key={layout} accessibilityRole="radio" accessibilityState={{selected:draft.layout===layout}} onPress={()=>set({layout})} style={[s.layoutOption,draft.layout===layout&&{borderColor:C.teal,backgroundColor:C.tealTint}]}><Layers size={20} color={C.teal}/><Text style={s.serviceName}>{layout==='classic'?'Classic':'Portfolio first'}</Text><Text style={s.muted}>{layout==='classic'?'About and services first':'Show your recent work first'}</Text></MotionPressable>)}</View>
     <Field label="Business headline" value={draft.headline} onChange={v=>set({headline:v})} maxLength={100} placeholder="e.g. Reliable plumbing, done properly" disabled={busy}/>
     <Field label="Years of experience (optional)" value={draft.experience_years===null?'':String(draft.experience_years)} onChange={v=>{if(v===''||/^\d{1,2}$/.test(v)&&Number(v)<=80)set({experience_years:v===''?null:Number(v)})}} maxLength={2} number disabled={busy}/>
     <SmallButton label="Edit business name, trade, about & photo" Icon={SlidersHorizontal} onPress={()=>leave(onIdentity)} disabled={busy}/>
    </View>
    <View style={s.editorCard}><Text style={s.sectionTitle}>Services & guide prices</Text><Text style={s.muted}>List up to 12 services. Add a description or optional guide price; do not guarantee a final quote.</Text>
     {draft.services.map((service,i)=><View key={i} style={s.listEditor}><View style={s.editorRow}><Text style={s.serviceName}>Service {i+1}</Text><MotionPressable accessibilityRole="button" accessibilityLabel={'Move service '+(i+1)+' up'} disabled={busy||i===0} onPress={()=>moveService(i,-1)} style={s.iconButton}><ArrowUp size={18} color={i===0?'#AAB7B3':C.teal}/></MotionPressable><MotionPressable accessibilityRole="button" accessibilityLabel={'Move service '+(i+1)+' down'} disabled={busy||i===draft.services.length-1} onPress={()=>moveService(i,1)} style={s.iconButton}><ArrowDown size={18} color={i===draft.services.length-1?'#AAB7B3':C.teal}/></MotionPressable><MotionPressable accessibilityRole="button" accessibilityLabel={'Remove service '+(i+1)} disabled={busy} onPress={()=>set({services:draft.services.filter((_,j)=>i!==j)})} style={s.iconButton}><Trash2 size={18} color={C.coralDark}/></MotionPressable></View><Field label="Service name" value={service.name} onChange={v=>changeService(i,{name:v})} maxLength={64} placeholder="e.g. Bathroom installations" disabled={busy}/><Field label="Description" value={service.detail} onChange={v=>changeService(i,{detail:v})} maxLength={220} multiline disabled={busy}/><Field label="Guide price (optional)" value={service.price} onChange={v=>changeService(i,{price:v})} maxLength={40} placeholder="e.g. From £80" disabled={busy}/></View>)}
     <SmallButton label="Add a service" Icon={Plus} disabled={busy||draft.services.length>=12} onPress={()=>set({services:[...draft.services,{name:'',detail:'',price:''}]})}/>
    </View>
    <View style={s.editorCard}><Text style={s.sectionTitle}>Portfolio</Text><Text style={s.muted}>Show up to six real examples of your work. Only publish images you have permission to share publicly; avoid customer's faces, addresses or documents.</Text>
     {draft.gallery.map((photo,i)=><View key={photo.path} style={s.listEditor}><Image source={{uri:mediaUrl(photo.path,owner,assets)||''}} style={s.workPhoto}/><Field label={'Photo '+(i+1)+' caption'} value={photo.caption} onChange={v=>set({gallery:draft.gallery.map((x,j)=>i===j?{...x,caption:v}:x)})} maxLength={120} disabled={busy}/><View style={s.chips}><SmallButton label="Move earlier" Icon={ArrowUp} onPress={()=>movePhoto(i,-1)} disabled={busy||i===0}/><SmallButton label="Move later" Icon={ArrowDown} onPress={()=>movePhoto(i,1)} disabled={busy||i===draft.gallery.length-1}/><SmallButton label="Remove photo" Icon={Trash2} onPress={()=>set({gallery:draft.gallery.filter((_,j)=>i!==j)})} disabled={busy} danger/></View></View>)}
     <SmallButton label="Add work photo" Icon={ImageIcon} onPress={()=>void pick('gallery')} disabled={busy||draft.gallery.length>=6}/>
    </View>
   </>}
   <View style={s.publishCard}>{published?<View style={s.editorRow}><Check size={20} color={C.teal}/><Text style={s.serviceName}>Published successfully</Text></View>:null}<Text style={s.muted}>{dirty?'Unpublished changes · review them before publishing.':'Your latest saved design is ready to view.'}</Text><MotionPressable accessibilityRole="button" accessibilityLabel="Publish storefront" disabled={busy||!dirty} onPress={()=>void publish()} style={[s.publishButton,(busy||!dirty)&&{opacity:.55}]}>{busy?<ActivityIndicator color="#fff"/>:<Check size={19} color="#fff"/>}<Text style={s.publishLabel}>{busy?'Saving…':'Publish profile'}</Text></MotionPressable></View>
  </>:null}
 </View>
}
const s=StyleSheet.create({
 flex:{flex:1,minWidth:0,gap:4},studio:{gap:16,paddingBottom:16},studioHeader:{flexDirection:'row',alignItems:'center',gap:12},eyebrow:{fontSize:11,fontWeight:'600',letterSpacing:1.2,color:C.teal},studioTitle:{fontSize:27,fontWeight:'700',letterSpacing:-.6,color:C.ink},
 hero:{borderRadius:24,overflow:'hidden',backgroundColor:'#fff',borderWidth:1,borderColor:C.line},cover:{height:152,overflow:'hidden',justifyContent:'flex-start'},heroActions:{padding:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},patternOne:{position:'absolute',right:-38,top:-74,width:230,height:230,borderColor:'#FFFFFF26',borderWidth:34,borderRadius:115},patternTwo:{position:'absolute',left:-25,bottom:-105,width:240,height:240,borderColor:'#FFFFFF1A',borderWidth:34,borderRadius:120},patternThree:{position:'absolute',right:40,top:32,width:58,height:58,borderColor:'#FFFFFF20',borderWidth:2,borderRadius:29},
 heroBody:{paddingHorizontal:16,paddingBottom:20,gap:10},identityRow:{flexDirection:'row',alignItems:'flex-end',gap:12,marginTop:-28},avatar:{height:76,width:76,borderRadius:22,borderWidth:4,borderColor:'#fff',backgroundColor:C.tealTint},initials:{justifyContent:'center',alignItems:'center'},initialText:{fontSize:26,fontWeight:'700',color:'#fff'},businessName:{color:C.ink,fontSize:26,fontWeight:'700',letterSpacing:-.6},role:{fontSize:14,fontWeight:'500',color:C.muted},headline:{fontSize:17,lineHeight:24,fontWeight:'500',color:C.ink},area:{fontSize:13,lineHeight:19,color:C.teal},
 section:{marginTop:20,gap:12,paddingHorizontal:0},sectionTitle:{fontSize:20,fontWeight:'700',letterSpacing:-.35,color:C.ink},body:{fontSize:15,lineHeight:23,color:C.ink,flexShrink:1},muted:{fontSize:13,lineHeight:19,color:C.muted,flexShrink:1},experience:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8},
 serviceRow:{flexDirection:'row',alignItems:'flex-start',padding:12,gap:12,backgroundColor:'#fff',borderWidth:1,borderColor:C.line,borderRadius:16},serviceGlyph:{height:38,width:38,borderRadius:12,backgroundColor:C.tealTint,justifyContent:'center',alignItems:'center'},serviceName:{fontSize:15,fontWeight:'600',color:C.ink,flexShrink:1},price:{fontSize:13,fontWeight:'500'},chips:{flexDirection:'row',gap:8,flexWrap:'wrap'},suggestion:{borderWidth:1,borderColor:C.line,borderRadius:14,paddingHorizontal:12,paddingVertical:10},galleryGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},galleryTile:{flexGrow:1,flexBasis:'46%',minWidth:125,borderRadius:16,borderWidth:1,borderColor:C.line,overflow:'hidden'},workPhoto:{width:'100%',aspectRatio:4/3,backgroundColor:C.soft,borderRadius:10},photoCaption:{fontSize:13,color:C.muted,padding:10},photoModal:{flex:1,backgroundColor:'#0A161A',paddingTop:48,paddingBottom:24},modalClose:{alignSelf:'flex-end',width:48,height:48,alignItems:'center',justifyContent:'center'},
 editorCard:{padding:16,borderRadius:20,borderWidth:1,borderColor:C.line,backgroundColor:'#fff',gap:12},field:{gap:6},fieldLabel:{fontSize:13,fontWeight:'600',color:C.ink},input:{minHeight:46,borderWidth:1,borderColor:C.line,borderRadius:12,padding:12,fontSize:15,color:C.ink,backgroundColor:'#FAFBFA'},smallButton:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderWidth:1,borderColor:C.line,borderRadius:12,paddingHorizontal:10,paddingVertical:8,backgroundColor:'#fff',flexShrink:1},smallLabel:{fontSize:13,fontWeight:'600',color:C.teal,flexShrink:1},swatch:{alignItems:'center',padding:8,gap:6,minWidth:72,borderWidth:1,borderColor:C.line,borderRadius:12},swatchDot:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center'},layoutOption:{flex:1,minWidth:112,minHeight:100,padding:12,gap:8,borderRadius:14,borderWidth:1,borderColor:C.line},switcher:{flexDirection:'row',borderRadius:16,padding:4,gap:4,backgroundColor:C.soft},switchButton:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',borderRadius:12,padding:8},switchSelected:{backgroundColor:C.darkTeal},listEditor:{backgroundColor:'#F5F7F6',borderRadius:16,padding:12,gap:12},editorRow:{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'},iconButton:{width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:'#fff',borderRadius:12},publishCard:{padding:16,gap:12,borderRadius:20,backgroundColor:C.tealTint},publishButton:{backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',minHeight:52,borderRadius:16,gap:8,padding:12},publishLabel:{fontSize:16,fontWeight:'600',color:'#fff'},notice:{borderRadius:14,backgroundColor:C.coralTint,padding:12,gap:8}
});
