import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import TestRenderer,{act} from 'react-test-renderer';
import ts from 'typescript';
import * as model from '../lib/tradeStorefront.mjs';
import * as confirmed from '../lib/confirmedWrite.mjs';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
let row=null,writes=0,uploads=0,request=null;
const theme={colors:{ink:'#0C1F24',muted:'#52646A',darkTeal:'#0F2A30',teal:'#245758',tealTint:'#E8F0EF',white:'#fff',line:'#E4EAE8',soft:'#EEF2F1',coralDark:'#C4502B',coralTint:'#FCE8E0'}};
const stub={
 auth:{getUser:async()=>({data:{user:{id:owner}},error:null})},
 from(table){assert.equal(table,'tradarr_trade_storefronts');let op='read',payload,filters={};const q={
 select(){return q},eq(k,v){filters[k]=v;return q},insert(v){op='insert';payload=v;return q},update(v){op='update';payload=v;return q},
 async maybeSingle(){if(op==='read'){assert.equal(filters.user_id,owner);return {data:row,error:null}}writes++;
 if(op==='insert'){assert.equal(payload.user_id,owner);assert.equal(row,null);row={...payload,updated_at:'rev-1'};}
 else{assert.equal(filters.user_id,owner);assert.equal(filters.updated_at,row.updated_at);row={...row,...payload,updated_at:'rev-'+writes};}
 // Simulate Postgres jsonb key order (row differs in serialization ordering).
 row.services=row.services.map(x=>({detail:x.detail,price:x.price,name:x.name}));
 return {data:row,error:null};}
 };return q;},
 storage:{from(bucket){assert.equal(bucket,'tradarr-avatars');return {getPublicUrl:path=>({data:{publicUrl:'https://example.test/'+path}}),upload:async(path)=>{assert(path.startsWith(owner+'/storefront_'));uploads++;return {error:null}},remove:async()=>({error:null})};}}
};
const hosts=Object.fromEntries(['View','Text','TextInput','Image','ScrollView','Modal','ActivityIndicator'].map(n=>[n,n]));
hosts.StyleSheet={create:x=>x,absoluteFill:{position:'absolute',top:0,left:0,right:0,bottom:0}};hosts.Alert={alert(){}};
const icons=new Proxy({},{get:(_,k)=>String(k)});
const modules={react:{__esModule:true,default:React,...React},'react-native':hosts,'lucide-react-native':icons,'expo-image-picker':{launchImageLibraryAsync:async()=>({canceled:false,assets:[{uri:'file://sample.jpg',base64:'/9j/AAAA'}]})},'./Motion':{MotionPressable:'MotionPressable',useAppForeground:()=>true},'./theme':{theme},'./lib/supabase':{supabase:stub},'./lib/chatPhoto':{detectChatPhotoMime:()=> 'image/jpeg',decodeChatPhotoBase64:()=>new Uint8Array([1,2,3])},'./lib/confirmedWrite.mjs':confirmed,'./lib/tradeStorefront.mjs':model};
const js=ts.transpileModule(fs.readFileSync(new URL('../TradeStorefront.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const exp={};new Function('exports','require',js)(exp,k=>{assert(k in modules,k);return modules[k]});
let render;const identity={name:'Test plumbing',role:'Plumber',about:'Local service'};
await act(async()=>{render=TestRenderer.create(React.createElement(exp.TradeStorefrontStudio,{identity,onBack(){},onIdentity(){}}));});
const button=label=>{const controls=render.root.findAll(x=>x.type==='MotionPressable'&&x.props.accessibilityLabel===label);assert.equal(controls.length,1,'Button '+label);return controls[0];};
const field=label=>{const controls=render.root.findAll(x=>x.type==='TextInput'&&x.props.accessibilityLabel===label);assert.equal(controls.length,1,'Field '+label);return controls[0];};
const press=async label=>await act(async()=>{await button(label).props.onPress();});
await act(async()=>field('Business headline').props.onChangeText('Local plumbing specialists'));
await press('Forest');
await press('Add a service');
await act(async()=>field('Service name').props.onChangeText('Leak repairs'));
await act(async()=>field('Guide price (optional)').props.onChangeText('From £80'));
await press('Add cover photo');
assert.equal(uploads,0,'Local drafts must not publish media until explicitly published');
await press('Publish storefront');
assert(row);assert.equal(row.headline,'Local plumbing specialists');assert.equal(row.accent,'forest');assert.equal(row.services[0].name,'Leak repairs');assert.equal(row.services[0].price,'From £80');assert.equal(uploads,1);
assert.equal(button('Publish storefront').props.disabled,true);
await act(async()=>{render.unmount()});
await act(async()=>{render=TestRenderer.create(React.createElement(exp.StorefrontSections,{identity,owner,storefront:model.normalizeStorefront(row,owner),onRequestService:s=>request=s}));});
await press('Request quote for Leak repairs');assert.equal(request,'Leak repairs');
await act(async()=>{render.unmount()});
console.log('PASS actual studio UI draft editing, publish-only photo upload, readback with JSONB key ordering, public service-specific quote action.');
