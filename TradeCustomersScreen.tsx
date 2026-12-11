import {WorkspaceSummary} from './ToolWorkspaceSummary';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ChevronRight, Plus, Search, Users, FileText, Receipt, CalendarDays, Pencil, Trash2, Phone, Mail, Lock } from 'lucide-react-native';
import { MotionPressable } from './Motion';
import { supabase } from './lib/supabase';
import { theme } from './theme';
import { confirmedWrite, createSingleFlight, makeClientWriteId } from './lib/confirmedWrite.mjs';
import { withRequestDeadline } from './lib/requestDeadline.mjs';
import { useSwipeActions } from './SwipeNavigation';

type Customer = {
  id: string; tradesperson_id: string; name: string; phone: string | null; email: string | null;
  address: string | null; notes: string | null; created_at: string; updated_at: string;
};
type HistoryKind='quotes'|'invoices'|'diary';
type History={customer:string;quotes:Doc[];invoices:Doc[];diary:Doc[];errors:HistoryKind[]};
type ContactDraft={name:string;phone:string|null;email:string|null;address:string|null;notes:string|null};
const kindTitles={quotes:'Quotes',invoices:'Invoices',diary:'Diary'};
const kindIcons={quotes:FileText,invoices:Receipt,diary:CalendarDays};
const errorText=(e:unknown)=>e&&typeof e==='object'&&'message' in e?String(e.message):'Check your connection and try again.';
const sameContact=(row:Customer|null,id:string,owner:string,draft:ContactDraft)=>Boolean(row&&row.id===id&&row.tradesperson_id===owner&&row.name===draft.name&&row.phone===draft.phone&&row.email===draft.email&&row.address===draft.address&&row.notes===draft.notes);
const recentDate=(stamp?:string)=>stamp&&Number.isFinite(Date.parse(stamp))?new Date(stamp).toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',year:'numeric'}):'';
type Doc = { id: string; customer_id: string | null; title?: string; customer_name?: string; total?: number; quote_no?: number; invoice_no?: number; status: string; created_at?: string; starts_at?: string };
const C = theme.colors;

function Field({ label, value, change, placeholder, multiline }: {
  label: string; value: string; change: (v: string) => void; placeholder?: string; multiline?: boolean;
}) {
  return <View style={s.field}>
    <Text style={s.fieldLabel}>{label}</Text>
    <TextInput value={value} onChangeText={change} style={[s.input, multiline && { minHeight: 92 }]}
      multiline={multiline} textAlignVertical={multiline ? 'top' : 'center'}
      placeholder={placeholder} placeholderTextColor="#687B7E" accessibilityLabel={label} autoCapitalize={label.startsWith('Email')?'none':'sentences'} keyboardType={label.startsWith('Email')?'email-address':label.startsWith('Phone')?'phone-pad':'default'} />
  </View>;
}

export default function TradeCustomersScreen({goBack,onOpenHistory,leaveGuard,initialCustomerId}:{goBack:()=>void;onOpenHistory?:(kind:HistoryKind,id:string,customerId:string)=>void;leaveGuard?:React.RefObject<((leave:()=>void)=>void)|null>;initialCustomerId?:string|null}){
  const [userId, setUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError,setLoadError]=useState('');
  const [history,setHistory]=useState<History|null>(null);
  const [historyKind,setHistoryKind]=useState<HistoryKind>('quotes');
  const [historyRetry,setHistoryRetry]=useState(0);
  const [loadKey,setLoadKey]=useState(0);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [screen, setScreen] = useState<'list' | 'edit' | 'detail'>('list');
  const [showContactExtras,setShowContactExtras]=useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const alive=useRef(false);
  const flight=useRef(createSingleFlight()).current;
  const createAttempt=useRef<{id:string;key:string}|null>(null);
  const initialDraft=useRef('');
  const currentDraft=JSON.stringify([name,phone,email,address,notes]);
  const selected = customers.find(c => c.id === selectedId) || null;
  const visible = useMemo(() => customers.filter(c =>
    (c.name + ' ' + (c.phone || '') + ' ' + (c.email || '') + ' ' + (c.address || '')).toLowerCase().includes(search.trim().toLowerCase())
  ), [customers, search]);

  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(() => {
    let active=true;
    (async()=>{
      const {data:auth,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your sign-in.');
      const uid=auth.user?.id;
      if(authError||!uid)throw new Error('Sign in to see your customer book.');
      const result=await withRequestDeadline(()=>supabase.from('trade_customers').select('*').eq('tradesperson_id',uid).order('name'),12000,'Loading customers timed out.');
      if(result.error||!result.data)throw result.error??new Error('Could not check your customer book.');
      if(!active)return;
      setUserId(uid);setCustomers(result.data as Customer[]);setLoadError('');
      if(initialCustomerId&&result.data.some(c=>c.id===initialCustomerId)){setSelectedId(initialCustomerId);setHistoryKind('invoices');setScreen('detail');}
    })().catch(e=>{if(active){setUserId('');setLoadError('Customer book unavailable: '+errorText(e));}})
    .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[loadKey]);
  useEffect(()=>{
    if(!userId||!selectedId||screen!=='detail')return;
    let active=true;
    const id=selectedId;
    const specs=[
      ['quotes','trade_quotes','id,customer_id,title,total,quote_no,status,created_at','created_at'],
      ['invoices','trade_invoices','id,customer_id,total,invoice_no,status,created_at','created_at'],
      ['diary','trade_appointments','id,customer_id,title,status,starts_at','starts_at'],
    ] as const;
    setHistory(null);
    void Promise.all(specs.map(async([kind,table,columns,order])=>{
      try{
        const result=await withRequestDeadline(()=>supabase.from(table).select(columns).eq('tradesperson_id',userId).eq('customer_id',id).order(order,{ascending:false}).limit(25),12000,'Loading work history timed out.');
        return {kind,error:Boolean(result.error),rows:(result.data??[]) as unknown as Doc[]};
      }catch{return {kind,error:true,rows:[] as Doc[]};}
    })).then(results=>{
      if(!active)return;
      const combined:History={customer:id,quotes:[],invoices:[],diary:[],errors:[]};
      for(const part of results){combined[part.kind]=part.rows;if(part.error)combined.errors.push(part.kind);}
      setHistory(combined);
    });
    return()=>{active=false;};
  },[userId,selectedId,screen,historyRetry]);

  const requestLeave=(leave:()=>void)=>{
    if(flight.busy()){Alert.alert('Saving customer','Wait until the change is confirmed.');return;}
    if(screen!=='edit'||currentDraft===initialDraft.current){leave();return;}
    Alert.alert('Discard customer changes?','The saved customer record won’t be changed.',[
      {text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:leave},
    ]);
  };
  useEffect(()=>{
    if(!leaveGuard)return;
    leaveGuard.current=requestLeave;
    return()=>{if(leaveGuard.current===requestLeave)leaveGuard.current=null;};
  },[leaveGuard,screen,currentDraft,flight]);

  const newCustomer = () => {
    if(loading||loadError||!userId)return;
    createAttempt.current=null;initialDraft.current=JSON.stringify(['','','','','']);
    setSelectedId(null); setName(''); setPhone(''); setEmail(''); setAddress(''); setNotes('');
    setShowContactExtras(false);setScreen('edit');
  };
  const editCustomer = (customer: Customer) => {
    initialDraft.current=JSON.stringify([customer.name,customer.phone||'',customer.email||'',customer.address||'',customer.notes||'']);
    setSelectedId(customer.id); setName(customer.name); setPhone(customer.phone || '');
    setEmail(customer.email || ''); setAddress(customer.address || ''); setNotes(customer.notes || '');
    setShowContactExtras(true);setScreen('edit');
  };
  const save = async () => {
    if (saving) return;
    if (!name.trim()) { Alert.alert('Customer name needed', 'Enter a name before saving.'); return; }
    if(name.trim().length>120){Alert.alert('Name too long','Please shorten the customer name.');return;}
    const normalisedEmail=email.trim().toLowerCase();
    if(normalisedEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalisedEmail)){
      Alert.alert('Check email address','Enter a valid customer email address or leave it blank.');return;
    }
    const normalisedPhone=phone.trim();
    if(normalisedPhone&&!/^\+?[\d ()-]{7,22}$/.test(normalisedPhone)){
      Alert.alert('Check phone number','Enter a valid phone number or leave it blank.');return;
    }
    if (!userId) { Alert.alert('Sign in required', 'Sign in to save customers.'); return; }
    const finish=flight.start();if(!finish)return;
    const owner=userId;
    const draft={name:name.trim(),phone:normalisedPhone||null,email:normalisedEmail||null,address:address.trim()||null,notes:notes.trim()||null};
    const key=JSON.stringify([owner,draft]);
    if(!selectedId&&createAttempt.current?.key!==key)createAttempt.current={key,id:makeClientWriteId()};
    const id=selectedId??createAttempt.current!.id;
    const revision=selected?.updated_at;
    setSaving(true);
    try{
      const verified=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your sign-in.');
      if(verified.error||verified.data.user?.id!==owner||!alive.current)throw new Error('Sign in to the original account before saving.');
      const payload={tradesperson_id:owner,...draft,updated_at:new Date().toISOString()};
      const write=()=>selectedId
        ?supabase.from('trade_customers').update(payload).eq('id',id).eq('tradesperson_id',owner).eq('updated_at',revision??'').select('*').maybeSingle()
        :supabase.from('trade_customers').insert({id,...payload}).select('*').single();
      const item=await confirmedWrite<Customer>({
        write:()=>withRequestDeadline(()=>write(),12000,'The save was not confirmed.'),
        verify:()=>withRequestDeadline(()=>supabase.from('trade_customers').select('*').eq('id',id).eq('tradesperson_id',owner).maybeSingle(),10000,'Could not verify the saved contact.'),
        matches:row=>sameContact(row,id,owner,draft),
      });
      if(!alive.current)return;
      createAttempt.current=null;
      setCustomers(old=>[...old.filter(c=>c.id!==item.id),item].sort((a,b)=>a.name.localeCompare(b.name)));
      setSelectedId(item.id);setHistoryKind('quotes');setScreen('detail');
    }catch(e){if(alive.current)Alert.alert('Could not confirm customer save',errorText(e)+' Your edits are still here.');}
    finally{finish();if(alive.current)setSaving(false);}
  };
  const removeCustomer=(customer:Customer)=>Alert.alert('Delete this customer?',
   'The contact leaves your book. Existing quotes and invoices remain, but won’t be linked to this contact.',[
    {text:'Cancel',style:'cancel'},
    {text:'Delete',style:'destructive',onPress:async()=>{
      const finish=flight.start();if(!finish)return;
      setSaving(true);
      try{
        const read=()=>supabase.from('trade_customers').select('id').eq('id',customer.id).eq('tradesperson_id',userId).maybeSingle();
        const removed=await withRequestDeadline(()=>supabase.from('trade_customers').delete().eq('id',customer.id)
          .eq('tradesperson_id',userId).eq('updated_at',customer.updated_at).select('id').maybeSingle(),12000,'The delete was not confirmed.').catch(()=>null);
        if(removed?.data?.id!==customer.id){
          if(removed?.error)throw removed.error;
          const result=await withRequestDeadline(()=>read(),10000,'Could not check the contact after deletion.');
          if(result.error||result.data)throw result.error??new Error('The contact may have changed. Reload before deleting it.');
        }
        if(alive.current){setCustomers(old=>old.filter(c=>c.id!==customer.id));setSelectedId(null);setScreen('list');}
      }catch(e){if(alive.current)Alert.alert('Could not confirm deletion',errorText(e));}
      finally{finish();if(alive.current)setSaving(false);}
    }},
   ]);
  const back=()=>requestLeave(()=>{
    if(screen==='detail')setScreen('list');
    else if(screen==='edit')setScreen(selectedId?'detail':'list');
    else goBack();
  });
  useSwipeActions({back},20);
  const displayed=history?.customer===selectedId?history:null;
  const contactLink=async(kind:'phone'|'email',value:string)=>{
    // Only open the operating system's dialler or composer on an explicit tap.
    const target=kind==='phone'?value.replace(/[^+\d]/g,''):value.trim();
    if(kind==='phone'?!/^\+?\d{7,18}$/.test(target):!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))return;
    try{await Linking.openURL(kind==='phone'?'tel:'+target:'mailto:'+encodeURIComponent(target));}
    catch{Alert.alert(kind==='phone'?'Phone app unavailable':'Email app unavailable','You can still use the contact details shown here.');}
  };
  return <View style={s.root}>
    <View style={s.header}>
      <MotionPressable onPress={back} style={s.back} accessibilityRole="button" accessibilityLabel="Back">
        <ArrowLeft size={23} color={C.ink} />
      </MotionPressable>
      <View style={{ flex: 1 }}>
        <Text style={s.eyebrow}>BUSINESS TOOLS</Text>
        <Text style={s.title}>{screen === 'edit' ? (selectedId ? 'Edit customer' : 'New customer') :
          screen === 'detail' ? 'Customer' : 'Customer book'}</Text>
      </View>
      {screen === 'list' && !loading && !loadError ? <MotionPressable onPress={newCustomer} style={s.new} accessibilityLabel="New customer">
        <Plus size={20} color="#FFFFFF"/><Text style={s.newText}>New</Text>
      </MotionPressable> : null}
    </View>
    {loading ? <ActivityIndicator size="large" color={C.teal} style={{ marginTop: 60 }}/> :
      loadError?<View style={s.errorPanel}>
        <Users color={C.coralDark} size={32}/>
        <Text style={s.emptyTitle}>Customer book unavailable</Text>
        <Text style={s.emptySub}>{loadError}</Text>
        <MotionPressable style={s.action} onPress={()=>{setLoadError('');setLoading(true);setLoadKey(x=>x+1);}}
          accessibilityRole="button" accessibilityLabel="Retry loading customers">
          <Text style={s.actionText}>Try again</Text>
        </MotionPressable>
      </View>:
      screen === 'list' ? <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <WorkspaceSummary kind="customers" kicker="Private customer directory" title="Your customer book." description="Find the right contact, property and work history when preparing a job." metrics={[{value:customers.length,label:'Saved contacts'},{value:customers.filter(c=>!!c.phone||!!c.email).length,label:'With contact details'}]}/>
        <View style={s.searchRow}><Search size={19} color={C.muted}/>
          <TextInput value={search} onChangeText={setSearch} placeholder="Search customers"
            style={s.searchInput} accessibilityLabel="Search customer book" placeholderTextColor="#8C999C" />
        </View>
        {visible.length ? visible.map(item => <MotionPressable key={item.id} onPress={() => { setHistory(null);setHistoryKind('quotes');setSelectedId(item.id); setScreen('detail'); }}
          style={s.customerCard} accessibilityRole="button" accessibilityLabel={'Open '+item.name}>
          <View style={s.avatar}><Text style={s.avatarText}>{item.name.slice(0,1).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>{item.name}</Text>
            <Text style={s.cardSub} numberOfLines={2}>{item.address || 'No property address recorded'}</Text><Text style={{color:C.teal,fontSize:11,fontWeight:'700',marginTop:4}}>{[item.phone?'Phone':null,item.email?'Email':null].filter(Boolean).join(' · ')||'No phone or email recorded'}</Text>
          </View><ChevronRight color={C.teal} size={20}/>
        </MotionPressable>) :
          <View style={s.empty}><Users size={33} color={C.teal}/>
            <Text style={s.emptyTitle}>{search.trim() ? 'No matching customers' : 'Start your customer book'}</Text>
            <Text style={s.emptySub}>{search.trim() ? 'Try a different name or address.' : 'Add the customers you work for outside Tradarr, and use them when creating quotes.'}</Text>
            {!search.trim() ? <MotionPressable onPress={newCustomer} style={s.action}><Plus color="#FFFFFF" size={19}/><Text style={s.actionText}>Add a customer</Text></MotionPressable> : null}
          </View>}
      </ScrollView> :
      screen === 'edit' ? <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <Text style={s.intro}>Save a contact once, then select them when preparing a quote or appointment.</Text>
        <View style={s.panel}>
          <Field label="Customer or company name *" value={name} change={setName} placeholder="e.g. Sarah Williams"/>
          <MotionPressable style={s.extraToggle} onPress={()=>setShowContactExtras(v=>!v)}
            accessibilityRole="button" accessibilityLabel="Additional customer information" accessibilityState={{expanded:showContactExtras}}>
           <View style={{flex:1}}><Text style={s.extraToggleTitle}>Contact & property details</Text>
            <Text style={s.extraToggleNote}>Phone, email, address and private notes · optional</Text></View>
           <ChevronRight size={19} color={C.teal} style={showContactExtras?{transform:[{rotate:'90deg'}]}:undefined}/>
          </MotionPressable>
          {showContactExtras?<View>
           <Field label="Phone (optional)" value={phone} change={setPhone} placeholder="e.g. 07..."/>
           <Field label="Email (optional)" value={email} change={setEmail} placeholder="e.g. customer@email.co.uk"/>
           <Field label="Address (optional)" value={address} change={setAddress} multiline placeholder="Street, town, postcode"/>
           <Field label="Private notes (optional)" value={notes} change={setNotes} multiline placeholder="Access instructions, property details, preferences"/>
          </View>:null}
        </View>
        <MotionPressable onPress={save} disabled={saving} style={s.action}>
          {saving ? <ActivityIndicator color="#FFFFFF"/> : <Text style={s.actionText}>Save customer</Text>}
        </MotionPressable>
      </ScrollView> : selected ? <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page}>
        <View style={s.detailCard}>
          <View style={s.detailTop}>
            <View style={s.avatar}><Text style={s.avatarText}>{selected.name.slice(0,1).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}><Text style={s.detailName}>{selected.name}</Text>
              <Text style={s.cardSub}>Saved customer</Text></View>
            <MotionPressable onPress={() => editCustomer(selected)} style={s.editButton} accessibilityRole="button" accessibilityLabel="Edit customer">
              <Pencil size={19} color={C.teal}/></MotionPressable>
          </View>
          {selected.phone ? <View style={s.detailLine}><Text style={s.detailLabel}>Phone</Text><Text style={s.detailValue}>{selected.phone}</Text></View> : null}
          {selected.email ? <View style={s.detailLine}><Text style={s.detailLabel}>Email</Text><Text style={s.detailValue}>{selected.email}</Text></View> : null}
          {selected.address ? <View style={s.detailLine}><Text style={s.detailLabel}>Address</Text><Text style={s.detailValue}>{selected.address}</Text></View> : null}
          {selected.notes ? <View style={s.privateNote}><View style={s.privateHead}><Lock size={14} color={C.teal}/><Text style={s.detailLabel}>Private job notes</Text></View><Text style={s.detailValue}>{selected.notes}</Text></View> : null}
          {(selected.phone||selected.email)&&<View style={s.contactActions}>
           {selected.phone&&<MotionPressable onPress={()=>void contactLink('phone',selected.phone!)} accessibilityLabel="Open phone dialler" style={s.contactButton}><Phone size={17} color={C.teal}/><Text style={s.contactText}>Call</Text></MotionPressable>}
           {selected.email&&<MotionPressable onPress={()=>void contactLink('email',selected.email!)} accessibilityLabel="Open email draft" style={s.contactButton}><Mail size={18} color={C.teal}/><Text style={s.contactText}>Email</Text></MotionPressable>}
          </View>}
        </View>
        <Text accessibilityRole="header" style={s.section}>Work history</Text>
        <View style={s.stats}>{(['quotes','invoices','diary'] as const).map(kind=>{
          const Icon=kindIcons[kind],count=displayed&&!displayed.errors.includes(kind)?displayed[kind].length:null;
          return <MotionPressable onPress={()=>setHistoryKind(kind)} accessibilityLabel={kindTitles[kind]+' history'} accessibilityState={{selected:historyKind===kind}} key={kind} style={[s.stat,{backgroundColor:kind==='quotes'?'#F5E6D4':kind==='invoices'?'#FBE7DF':'#DCEEE6'},historyKind===kind&&s.statSelected]}>
            <Icon size={19} color={C.teal}/><Text style={s.statN}>{count===null?'·':count===25?'25+':count}</Text><Text style={s.statLabel}>{kindTitles[kind]}</Text>
          </MotionPressable>;
        })}</View>
        {!displayed?<ActivityIndicator accessibilityLabel="Loading linked customer records" color={C.teal} style={{marginVertical:20}}/>:
         displayed.errors.includes(historyKind)?<View style={s.history}><Text style={s.cardTitle}>Couldn’t load {kindTitles[historyKind].toLowerCase()}</Text>
          <MotionPressable onPress={()=>setHistoryRetry(x=>x+1)} accessibilityLabel="Retry customer history" style={s.contactButton}><Text style={s.contactText}>Try again</Text></MotionPressable>
         </View>:displayed[historyKind].length?<>
          <Text style={s.helper}>Up to 25 of this contact’s most recent linked records.</Text>
          {displayed[historyKind].map(item=>{
           const title=historyKind==='quotes'?'Quote '+item.quote_no+' · '+(item.title||'Untitled'):
             historyKind==='invoices'?'Invoice '+item.invoice_no:item.title||'Appointment';
           const cost=item.total==null?'':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(Number(item.total));
           const sub=[cost,recentDate(item.starts_at??item.created_at),item.status].filter(Boolean).join(' · ');
           const open=historyKind==='invoices'&&!!onOpenHistory;
           const summary=<View style={s.flex}><Text style={s.cardTitle}>{title}</Text><Text style={s.cardSub}>{sub}</Text></View>;
           return open?<MotionPressable key={item.id} onPress={()=>onOpenHistory?.(historyKind,item.id,selected.id)} style={[s.history,s.historyRow]} accessibilityLabel={'Open '+title}>{summary}<ChevronRight size={18} color={C.teal}/></MotionPressable>:<View key={item.id} style={s.history}>{summary}</View>;
          })}
         </>:<View style={s.history}><Text style={s.cardTitle}>No linked {kindTitles[historyKind].toLowerCase()} yet</Text>
          <Text style={s.cardSub}>Select this customer when creating the record to link it here.</Text></View>}
        <MotionPressable disabled={saving} onPress={() => removeCustomer(selected)} style={s.delete} accessibilityLabel="Delete saved customer">
          <Trash2 size={17} color={C.coralDark}/><Text style={s.deleteText}>Delete customer</Text>
        </MotionPressable>
      </ScrollView> : <Text style={s.emptySub}>This customer is no longer available.</Text>}
  </View>;
}
const s=StyleSheet.create({
  flex:{flex:1,minWidth:0},
  root:{ flex:1,backgroundColor:theme.colors.proBackground },
  extraToggle:{flexDirection:'row',alignItems:'center',gap:10,minHeight:65,padding:14,backgroundColor:theme.colors.tealTint,borderRadius:16,marginBottom:14},
  extraToggleTitle:{fontSize:13,fontWeight:'800',color:theme.colors.teal},
  extraToggleNote:{fontSize:11,color:theme.colors.muted,lineHeight:17,marginTop:4},
  header:{paddingHorizontal:20,paddingTop:17,paddingBottom:14,flexDirection:'row',gap:13,alignItems:'center'},
  back:{width:45,height:45,borderRadius:25,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.5,color:theme.colors.teal},
  title:{fontSize:27,fontWeight:'800',color:theme.colors.ink,letterSpacing:-0.8,marginTop:3},
  new:{backgroundColor:theme.colors.darkTeal,borderRadius:23,minHeight:45,paddingHorizontal:15,flexDirection:'row',gap:5,alignItems:'center'},
  newText:{color:'#FFFFFF',fontSize:14,fontWeight:'800'},
  page:{paddingHorizontal:20,paddingTop:8,paddingBottom:36},
  intro:{color:theme.colors.muted,fontSize:13,lineHeight:21,marginBottom:17},
  searchRow:{flexDirection:'row',alignItems:'center',gap:9,borderRadius:16,backgroundColor:'#FFFFFF',paddingHorizontal:15,minHeight:50,marginBottom:17},
  searchInput:{flex:1,color:theme.colors.ink,fontSize:14},
  customerCard:{backgroundColor:'#FFFFFF',borderRadius:22,minHeight:83,flexDirection:'row',alignItems:'center',gap:13,padding:16,marginBottom:11,...theme.shadow},
  avatar:{width:49,height:49,borderRadius:17,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  avatarText:{fontWeight:'800',fontSize:21,color:theme.colors.teal},
  cardTitle:{fontSize:15,fontWeight:'800',color:theme.colors.ink},
  cardSub:{fontSize:12,color:theme.colors.muted,marginTop:5,lineHeight:18},
  empty:{backgroundColor:'#FFFFFF',borderRadius:25,padding:25,alignItems:'center',gap:11,...theme.shadow},
  emptyTitle:{fontSize:18,fontWeight:'800',color:theme.colors.ink,textAlign:'center'},
  emptySub:{fontSize:13,color:theme.colors.muted,lineHeight:20,textAlign:'center'},
  action:{minHeight:54,backgroundColor:theme.colors.darkTeal,borderRadius:27,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:24,marginTop:12},
  actionText:{color:'#FFFFFF',fontSize:14,fontWeight:'800'},
  panel:{padding:18,backgroundColor:'#FFFFFF',borderRadius:24,...theme.shadow},
  field:{marginBottom:15},
  fieldLabel:{color:theme.colors.ink,fontWeight:'700',fontSize:12,marginBottom:8},
  input:{backgroundColor:'#F9FBFA',borderWidth:1,borderColor:theme.colors.line,borderRadius:13,minHeight:47,paddingHorizontal:13,paddingVertical:10,fontSize:14,color:theme.colors.ink},
  detailCard:{backgroundColor:'#FFFFFF',borderRadius:25,padding:20,...theme.shadow},
  detailTop:{flexDirection:'row',alignItems:'center',gap:13,marginBottom:18},
  detailName:{fontSize:20,fontWeight:'800',color:theme.colors.ink},
  editButton:{width:43,height:43,borderRadius:15,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  privateNote:{backgroundColor:C.tealTint,borderRadius:12,padding:11,gap:7,marginTop:5},privateHead:{flexDirection:'row',alignItems:'center',gap:6},
  contactActions:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:9},contactButton:{minHeight:44,paddingHorizontal:11,flexDirection:'row',alignItems:'center',gap:6,borderRadius:12,backgroundColor:C.tealTint,alignSelf:'flex-start'},contactText:{fontSize:13,fontWeight:'800',color:C.teal},
  detailLine:{paddingVertical:11,borderTopWidth:1,borderColor:theme.colors.line,gap:5},
  detailLabel:{fontSize:11,fontWeight:'800',color:theme.colors.muted},
  detailValue:{fontSize:14,color:theme.colors.ink,lineHeight:21},
  section:{fontSize:19,fontWeight:'800',color:theme.colors.ink,marginTop:23,marginBottom:13},
  stats:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:8},
  stat:{flex:1,minWidth:66,backgroundColor:'#FFFFFF',borderRadius:15,padding:8,alignItems:'center',gap:5,borderWidth:1,borderColor:C.line},
  statSelected:{backgroundColor:C.tealTint,borderColor:'#9AB8B2'},
  historyRow:{flexDirection:'row',alignItems:'center',gap:7},
  statN:{fontSize:19,fontWeight:'800',color:theme.colors.ink},
  statLabel:{fontSize:11,color:theme.colors.muted},
  helper:{fontSize:11,color:theme.colors.muted,lineHeight:17,marginTop:12,marginBottom:10},
  history:{backgroundColor:'#FFFFFF',borderRadius:16,padding:15,marginBottom:8},
  errorPanel:{margin:20,padding:24,backgroundColor:'#FFFFFF',borderRadius:23,
    alignItems:'center',gap:12,...theme.shadow},
  warning:{fontSize:12,color:theme.colors.coralDark,backgroundColor:'#FFF1E9',
    borderRadius:14,padding:12,lineHeight:19,marginBottom:13},
  delete:{alignSelf:'center',padding:14,flexDirection:'row',alignItems:'center',gap:7,marginTop:15},
  deleteText:{color:theme.colors.coralDark,fontWeight:'800',fontSize:12},
});
