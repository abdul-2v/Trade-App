import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Plus} from 'lucide-react-native';
import {theme} from './theme';
import {appendDocumentEntry,type DocumentEntryColumn} from './lib/nativeDocumentGuide.mjs';

export default function NativeDocumentEntry({label,value,columns,onChange,onEditing}:{
 label:string;value:string;columns:DocumentEntryColumn[];onChange:(value:string)=>void;onEditing:(editing:boolean)=>void;
}){
 const [open,setOpen]=useState(false);
 const [parts,setParts]=useState<string[]>([]);
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const hasPending=parts.some(part=>Boolean(part?.trim()));
 const add=()=>{
  const result=appendDocumentEntry(value,columns,parts);
  if(result.value===undefined){setError(result.error);return;}
  onChange(result.value);
  setParts([]);setError('');setStatus('Entry added to '+label+'.');
  onEditing(false);
 };
 return <View style={s.wrapper}>
  <Pressable accessibilityRole="button" accessibilityLabel={(open?'Hide structured entry for ':hasPending?'Resume structured entry for ':'Add structured entry to ')+label} accessibilityState={{expanded:open}} onPress={()=>{setOpen(!open);setStatus('');}} style={s.toggle}>
   <Plus size={17} color={theme.colors.teal}/><Text style={s.action}>{open?'Hide entry fields':hasPending?'Resume unfinished entry':'Add structured entry'}</Text>
  </Pressable>
  {!open&&hasPending?<Text accessibilityLiveRegion="polite" style={s.pending}>Entry not added yet. Reopen it to add or cancel.</Text>:null}
  {open?<View style={s.editor}>
   <View style={s.intro}><Text style={s.title}>New entry</Text><Text style={s.guidance}>Add it here to include it in the document. Fields marked * are required.</Text></View>
   {columns.map((column,i)=><View key={column.label}><Text style={s.label}>{column.label}{column.required?' *':''}</Text><TextInput
     accessibilityLabel={label+': '+column.label+(column.required?', required':'')}
     placeholder={column.hint} placeholderTextColor="#6b8078" value={parts[i]??''}
     onChangeText={text=>{const draft=[...parts];draft[i]=text;setParts(draft);setError('');setStatus('');
      onEditing(draft.some(part=>Boolean(part?.trim())));}}
     maxLength={260} style={s.input}/></View>)}
   {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
   <View style={s.actions}>
    <Pressable accessibilityRole="button" onPress={()=>{setParts([]);setError('');setStatus('');onEditing(false);setOpen(false);}} style={s.toggle}><Text style={s.action}>Cancel entry</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={'Add entry to '+label} style={[s.toggle,s.submit]} onPress={add}><Text style={s.submitText}>Add entry</Text></Pressable>
   </View>
  </View>:null}
  {status?<Text accessibilityLiveRegion="polite" style={s.label}>{status}</Text>:null}
 </View>;
}
const s=StyleSheet.create({
 intro:{gap:4},title:{fontFamily:theme.font.heading,fontWeight:'800',fontSize:15,color:theme.colors.ink},
 guidance:{fontSize:12,color:theme.colors.muted},pending:{color:theme.colors.ink,fontSize:12,paddingHorizontal:10},
 wrapper:{marginTop:5,gap:5},editor:{borderColor:theme.colors.line,borderWidth:1,borderRadius:16,padding:12,gap:12,backgroundColor:theme.colors.proBackground},
 toggle:{flexDirection:'row',alignItems:'center',gap:6,minHeight:48,alignSelf:'flex-start',paddingHorizontal:10,borderRadius:10},
 actions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:5},
 action:{fontWeight:'800',color:theme.colors.teal,fontSize:13,flexShrink:1},
 submit:{backgroundColor:theme.colors.darkTeal},submitText:{color:'#fff',fontWeight:'800',fontSize:12},
 label:{fontSize:12,fontWeight:'700',color:theme.colors.ink,marginBottom:4},
 input:{color:theme.colors.ink,paddingHorizontal:10,paddingVertical:9,borderColor:theme.colors.line,borderWidth:1,borderRadius:10,minHeight:48,backgroundColor:'#FFFFFF'},
 error:{color:'#AB493B',fontSize:12,lineHeight:17},
});
