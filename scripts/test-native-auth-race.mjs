// Exercise the actual native auth effect with synthetic identities and controlled reads.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const begin=source.indexOf('  useEffect(() => {',source.indexOf('const signedInUserIdRef'));
const end=source.indexOf('  }, [sessionCheckNonce]);',begin);
assert.ok(begin>=0&&end>begin);
const code=ts.transpileModule(source.slice(begin,end)+'  }, [sessionCheckNonce]);',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const session=id=>({user:{id}});
const account=id=>({data:{session:id?session(id):null},error:null});
const role=(account_type,onboarding_completed_at=null)=>({data:{account_type,onboarding_completed_at},error:null});
const initial=deferred(),reads=new Map();
let callback,cleanup,actual=null;
const state={session:null,mode:'customer',loading:true,error:'',onboardingOwner:null};
const events=[];
let first=true;
const context={
 sessionCheckNonce:0,signedInUserIdRef:{current:null},
 useEffect(fn){cleanup=fn();},setTimeout,clearTimeout,
 withRequestDeadline:work=>Promise.resolve().then(work),
 supabase:{
  auth:{getSession(){if(first){first=false;return initial.promise;}return Promise.resolve(account(actual));},onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){events.push('unsubscribed');}}}};}},
  from(table){assert.equal(table,'profiles');let id;return {select(){return this;},eq(_key,value){id=value;return this;},maybeSingle(){const d=deferred();reads.set(id,d);return d.promise;}};}
 },
 setSession:v=>{state.session=v;},setMode:v=>{state.mode=v;events.push('mode:'+v);},setAuthLoading:v=>{state.loading=v;},
 setOnboardingOwner:v=>{state.onboardingOwner=typeof v==='function'?v(state.onboardingOwner):v;},setAuthError:v=>{state.error=v;},setAccountType:v=>{state.accountType=v;},setRecoveringPassword(){},setRecoveryEmail(){},setNativeConversationId(){},setNativeActivity(){}
};
const change=(event,id)=>{actual=id;callback(event,id?session(id):null);};
const waitRead=async id=>{for(let i=0;i<30&&!reads.has(id);i++)await new Promise(r=>setTimeout(r,1));assert.ok(reads.has(id),'Profile read started: '+id);return reads.get(id);};
vm.runInNewContext(code,context);
await tick();
change('SIGNED_IN','A');const a=await waitRead('A');
change('SIGNED_OUT',null);a.resolve(role('tradesperson'));initial.resolve(account('A'));await tick();await tick();
assert.equal(state.session,null,'Late initial session must not restore a signed-out identity');
assert.equal(state.mode,'customer');assert.equal(state.loading,false);assert.equal(state.onboardingOwner,null);
change('SIGNED_IN','B');const b=await waitRead('B');
change('SIGNED_IN','C');const c=await waitRead('C');
b.resolve(role('tradesperson'));await tick();assert.equal(state.session.user.id,'C');assert.equal(state.loading,true);
c.resolve(role('crew'));await tick();await tick();
assert.equal(state.accountType,'crew');assert.equal(state.mode,'crew');assert.equal(state.loading,false);assert.equal(state.onboardingOwner,'C');
state.mode='customer';reads.delete('C');change('TOKEN_REFRESHED','C');const fresh=await waitRead('C');fresh.resolve(role('crew','2026-12-31T00:00:00Z'));await tick();await tick();
assert.equal(state.mode,'customer','Token refresh preserves the selected workspace');assert.equal(state.onboardingOwner,null,'Completed onboarding is cleared for that identity only');
cleanup();assert.ok(events.includes('unsubscribed'));
console.log('PASS native auth: stale restore, account switch, sign-out, role verification and token refresh');
