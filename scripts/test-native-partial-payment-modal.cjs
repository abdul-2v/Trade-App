const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const {act}=React,{create}=require('react-test-renderer');global.IS_REACT_ACT_ENVIRONMENT=true;
const store=new Map();global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const old={id:'prior',invoice_id:'i',tradesperson_id:'owner',amount:15};let entries=[old],writes=[],hideReceipt=false,loseAck=false,user='owner',total=100,reloads=0,confirmed=[];
const query=table=>{let filters={},insert=null,single=false;const q={select(){return q;},eq(k,v){filters[k]=v;return q;},limit(){return q;},maybeSingle(){single=true;return q;},insert(row){insert=row;return q;},then(resolve,reject){let result;if(insert){writes.push(insert);entries.push(insert);if(loseAck)return Promise.reject(Error('lost ack')).then(resolve,reject);result={data:insert,error:null};}
 else if(table==='trade_invoices')result={data:{id:'i',status:'sent',total},error:null};
 else if(filters.id&&hideReceipt)result={data:null,error:{code:'503'}};
 else{const found=entries.filter(row=>Object.keys(filters).every(k=>row[k]===filters[k]));result={data:single?found[0]??null:found,error:null};}return Promise.resolve(result).then(resolve,reject);}};return q;};
const mocks={react:React,'react-native':{ActivityIndicator:'Spinner',Modal:'Modal',ScrollView:'Scroll',StyleSheet:{create:v=>v},Text:'Text',TextInput:'Input',View:'View'},'./PhoneLayout':{ModalSafeArea:'View'},'./Motion':{MotionPressable:'Button',useReducedMotion:()=>false},'./theme':{theme:{colors:{},shadow:{}}},'./lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:user}},error:null})},from:query}},'./lib/requestDeadline.mjs':{withRequestDeadline:fn=>fn()}};
const file=path.resolve(__dirname,'../InvoicePaymentModal.tsx'),compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const c={exports:{}};new Function('require','module','exports',compiled)(id=>mocks[id]??require(path.resolve(path.dirname(file),id)),c,c.exports);
const Screen=c.exports.default;let root;
const mount=async(remaining=85)=>{if(root)await act(async()=>root.unmount());await act(async()=>{root=create(React.createElement(Screen,{invoiceId:'i',ownerId:'owner',remaining,paidOn:'2027-01-01',onClose(){},onConfirmed:a=>confirmed.push(a),onReload:()=>reloads++}));});};
const button=label=>root.root.findAllByType('Button').find(n=>n.props.accessibilityLabel===label);
const change=async value=>act(async()=>root.root.findByType('Input').props.onChangeText(value));
const tap=async label=>{const found=button(label);assert(found&&!found.props.disabled);await act(async()=>{await found.props.onPress();});};
(async()=>{
 await mount();await change('85.01');assert(button('Record payment').props.disabled);await change('20.50');await tap('Record payment');assert.equal(writes[0].amount,20.5);assert.deepEqual(confirmed,[20.5]);assert.equal(store.size,0);
 await mount(64.5);await change('10');total=99;await tap('Record payment');assert.equal(writes.length,1);assert.equal(reloads,1);total=100;
 await mount(64.5);await change('11.25');loseAck=true;hideReceipt=true;await tap('Record payment');assert.equal(writes.length,2);assert.equal(store.size,1);const pending=writes[1];
 hideReceipt=false;loseAck=false;await mount(0);assert(button('Check payment'));await tap('Check payment');assert.equal(writes.length,2);assert.deepEqual(confirmed,[20.5,11.25]);assert.equal(store.size,0);assert.equal(entries.find(x=>x.id===pending.id).amount,11.25);
 await mount(53.25);await change('5');user='other';await tap('Record payment');assert.equal(writes.length,2);await act(async()=>root.unmount());console.log('PASS actual invoice modal: partial payment, changed balance, lost ACK recovery with same UUID, owner guard');
})().catch(async e=>{console.error(e);if(root)await act(async()=>root.unmount());process.exitCode=1;});
