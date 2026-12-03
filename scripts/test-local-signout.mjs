import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';

// Exercise the pinned SDK against a simulated auth server and isolated
// storage adapters. Never use the live Tradarr URL, tokens, or accounts.
const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const routine=app.slice(app.indexOf('const signOutFromTradarr='),app.indexOf('const [businessFeature'));
assert.ok(routine.includes("supabase.auth.signOut({scope:'local'})"));
assert.ok(routine.indexOf('unregisterPhoneBeforeSignOut()')<routine.indexOf('supabase.auth.signOut'));
assert.ok(routine.includes('clearTimeout(timer)'));
assert.ok(app.includes("if(event==='SIGNED_OUT'){setRecoveringPassword(false);setRecoveryEmail('');}"));

const issued=new Set(['phone-access','web-access']);
const revoked=[];
const transport=async(url,options)=>{
 const address=new URL(url);
 if(address.pathname!=='/auth/v1/logout')throw new Error('Unexpected request: '+address.pathname);
 const headers=new Headers(options?.headers);
 const bearer=headers.get('authorization')?.slice('Bearer '.length);
 const scope=address.searchParams.get('scope');
 revoked.push({bearer,scope});
 if(scope==='global')issued.clear();else issued.delete(bearer);
 return new Response(null,{status:204});
};
const authKey='synthetic-tradarr-auth';
const makeClient=device=>{
 const session={
  access_token:device+'-access',refresh_token:device+'-refresh',token_type:'bearer',
  expires_at:Math.floor(Date.now()/1000)+3600,
  user:{id:'synthetic-user',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2027-01-01T00:00:00Z'},
 };
 const cache=new Map([[authKey,JSON.stringify(session)]]);
 const storage={getItem:key=>cache.get(key)??null,setItem:(key,value)=>{cache.set(key,value)},removeItem:key=>{cache.delete(key)}};
 return createClient('https://staged-qa.invalid','fictional-public-key',{
  auth:{storageKey:authKey,storage,autoRefreshToken:false,persistSession:true,detectSessionInUrl:false},
  global:{fetch:transport},
 });
};

const phone=makeClient('phone'),web=makeClient('web');
assert.equal((await phone.auth.getSession()).data.session.user.id,'synthetic-user');
assert.equal((await web.auth.getSession()).data.session.user.id,'synthetic-user');
const eventLog=[];
const {data:{subscription}}=phone.auth.onAuthStateChange(event=>eventLog.push(event));
try{
 const result=await phone.auth.signOut({scope:'local'});
 assert.equal(result.error,null);
 assert.deepEqual(revoked,[{bearer:'phone-access',scope:'local'}]);
 assert.equal((await phone.auth.getSession()).data.session,null);
 assert.equal((await web.auth.getSession()).data.session.access_token,'web-access');
 assert.equal(issued.has('web-access'),true);
 assert.ok(eventLog.includes('SIGNED_OUT'));
}finally{subscription.unsubscribe();}
console.log('PASS routine native sign-out ends the phone session only; sibling browser session remains active');
