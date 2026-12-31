const fs=require('node:fs');
const assert=require('node:assert/strict');
const ts=require('typescript');
const vm=require('node:vm');
const source=fs.readFileSync('CustomerDesign.ts','utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
async function scenario(platform,initial,reject=false){
 let state,listener,cleanup,removed=false,calls=0,resolve,deny;
 const promise=new Promise((r,j)=>{resolve=r;deny=j;});
 const exports={};
 vm.runInNewContext(compiled,{exports,require:name=>{
  if(name==='react')return {useState:initial=>{state=initial;return [state,next=>{state=next}]},useEffect:f=>{cleanup=f()}};
  if(name==='react-native')return {Platform:{OS:platform},AccessibilityInfo:{addEventListener:(event,fn)=>{assert.equal(event,'reduceTransparencyChanged');listener=fn;return {remove:()=>{removed=true}}},isReduceTransparencyEnabled:()=>{calls++;return promise}}};
  if(name==='./theme')return {theme:{colors:{line:'#E4EAE8',ink:'#0C1F24',muted:'#52646A',darkTeal:'#0F2A30',coralDark:'#C4502B'}}};
  throw Error(name)
 }});
 assert.equal(exports.useCustomerMapGlass(),false,'Opaque until settings are confirmed');
 if(platform!=='ios'){assert.equal(calls,0);assert.equal(state,false);return;}
 if(reject)deny(Error('unavailable'));else resolve(initial);
 await new Promise(r=>setImmediate(r));
 assert.equal(state,!reject&&!initial);
 listener(true);assert.equal(state,false);
 listener(false);assert.equal(state,true);
 cleanup();assert.equal(removed,true);
 listener(true);assert.equal(state,true,'No updates after unmount');
}
(async()=>{
 await scenario('android',false);
 await scenario('ios',false);
 await scenario('ios',true);
 await scenario('ios',false,true);
 const app=fs.readFileSync('App.tsx','utf8'),hero=fs.readFileSync('CustomerHomeMapHero.tsx','utf8'),inbox=fs.readFileSync('TradarrInboxScreen.tsx','utf8');
 assert(app.includes('styles/positron')&&app.includes('OpenStreetMap'));
 assert(app.includes('useCustomerMapGlass()')&&app.includes('glass&&styles.customerMapGlass'));
 assert(app.includes('mapWidth<350||mapFontScale>1.3')&&app.includes("stackMapControls&&{flexWrap:'wrap'}"));
 assert(app.includes('accessibilityLabel="View tradesperson profile"')&&app.includes('accessibilityLabel="Call tradesperson"'));
 assert(hero.includes('CV.colors.mapGround')&&hero.includes('CV.colors.mapWater')&&hero.includes('onPress={onPost}')&&hero.includes('onPress={()=>onExplore()}'));
 assert(inbox.includes("const customer=role==='customer'")&&inbox.includes('customer&&s.customerSegment'));
 assert(!/BlurView|expo-blur|Math.random/.test(source),'No new native integration or random styling');
 console.log('Customer visual system: accessibility transparency, iOS/Android fallback, map controls, scoped Inbox and functional actions passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
