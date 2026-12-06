import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const transpile = source => ts.transpileModule(source, {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;
const edits = {};
new Function('exports', transpile(read('lib/customerProfileEdits.ts')))(edits);
const {CUSTOMER_PROFILE_FIELDS,customerProfileChanges,customerProfileValues} = edits;

const component = read('App.tsx').split('function CustomerProfileScreen(')[1].split('function TradeShell(')[0];
const body = transpile(component.slice(component.indexOf('  const saveProfile ='),component.indexOf('  const saveDisabled =')));
const prepare = new Function('bindings', 'const {supabase,Alert,editMode,profile,draft,profileLoaded,profileOwner,profileReadInFlight,profileSaveInFlight,customerProfileChanges,customerProfileValues,CUSTOMER_PROFILE_FIELDS,setSaving,setEditMode,setProfile}=bindings;'+body+'\nreturn saveProfile;');
const previous = customerProfileValues({first_name:'Al',last_name:'Test',phone:'07111111111',default_address:'Old address',notifications_enabled:true});
const mode = (editMode, draft, {auth = 'customer1', outcome} = {}) => {
  let database = {id:'customer1',...previous,default_address:'New website address',notifications_enabled:false,first_name:'Alice'};
  const calls = [], alerts = [], progress = [], closed = [], profileChanges = [];
  let complete;
  const chain = {
    eq(field,value) {assert.deepEqual([field,value],['id','customer1']); return this;},
    select(fields) {assert.equal(fields,CUSTOMER_PROFILE_FIELDS); return this;},
    single() {return new Promise(resolve => {complete = () => {
      if (outcome === 'no-row') return resolve({data:null,error:null});
      if (outcome === 'network') return resolve(Promise.reject(new Error('offline')));
      database = {...database,...calls.at(-1)};
      return resolve({data:database,error:null});
    };});},
  };
  const save = prepare({
    supabase:{auth:{async getUser(){return {data:{user:{id:auth}},error:null};}}, from(name){assert.equal(name,'profiles');return {update(data){calls.push(data);return chain;}};}},
    Alert:{alert:(...args)=>alerts.push(args)},editMode,profile:previous,draft,
    profileLoaded:true,profileOwner:{current:'customer1'},profileReadInFlight:{current:false},profileSaveInFlight:{current:false},
    customerProfileChanges,customerProfileValues,CUSTOMER_PROFILE_FIELDS,
    setSaving:v=>progress.push(v),setEditMode:v=>closed.push(v),setProfile:v=>profileChanges.push(v),
  });
  return {save,calls,alerts,progress,closed,profileChanges,finish:()=>complete()};
};

assert.deepEqual(customerProfileChanges('address',previous,{...previous,default_address:'  '}),{default_address:null});
assert.deepEqual(customerProfileChanges('notifications',previous,{...previous,phone:'edited elsewhere',notifications_enabled:false}),{notifications_enabled:false});
assert.deepEqual(customerProfileChanges('details',previous,{...previous,first_name:' Al ',notifications_enabled:false}),{});

const details = mode('details',{...previous,phone:'07222222222'});
const attempt = details.save();
await details.save(); // React has not rendered the disabled state yet.
assert.equal(details.calls.length,1);
assert.deepEqual(Object.keys(details.calls[0]).sort(),['phone','updated_at']);
details.finish();
await attempt;
assert.deepEqual(details.profileChanges[0],{...previous,first_name:'Alice',phone:'07222222222',default_address:'New website address',notifications_enabled:false});
assert.deepEqual(details.closed,[null]);
assert.deepEqual(details.progress,[true,false]);

for (const outcome of ['no-row','network']) {
  const address=mode('address',{...previous,default_address:'Edited on phone'},{outcome});
  for (let i=0;i<2;i++) {
    const attempt=address.save();
    await Promise.resolve();
    address.finish();
    await attempt;
  }
  assert.deepEqual(address.calls.map(({default_address})=>default_address),['Edited on phone','Edited on phone']);
  assert.deepEqual(address.closed,[]);
  assert.deepEqual(address.profileChanges,[]);
  assert.deepEqual(address.progress,[true,false,true,false]);
  assert.equal(address.alerts.length,2);
}
const wrongAccount=mode('address',{...previous,default_address:'Do not save'},{auth:'customer2'});
await wrongAccount.save();
assert.deepEqual(wrongAccount.calls,[]);
assert.deepEqual(wrongAccount.closed,[]);
assert.deepEqual(wrongAccount.progress,[true,false]);

const unchanged=mode('details',previous);
await unchanged.save();
assert.deepEqual(unchanged.calls,[]);
assert.deepEqual(unchanged.closed,[null]);
const closeBody=transpile(component.slice(component.indexOf('  const closeProfileEditor ='),component.indexOf('  const loadProfile =')));
const close=new Function('profileSaveInFlight','sendingSupport','setEditMode',closeBody+'\nreturn closeProfileEditor');
for (const [saving,support,expected] of [[true,false,[]],[false,true,[]],[false,false,[null]]]) {
  const transitions=[];
  close({current:saving},support,value=>transitions.push(value))();
  assert.deepEqual(transitions,expected);
}
assert.match(component,/value=\{draft\.default_address\}/);
assert.match(component,/editable=\{profileLoaded && !saving\}/);
console.log('PASS account settings write only edited fields, preserve simultaneous website edits, and keep drafts after failed or unconfirmed saves.');
