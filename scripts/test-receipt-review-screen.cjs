const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const {receiptExpenseMatches}=require('../lib/receiptExpenseMatch.mjs');
assert.deepEqual(receiptExpenseMatches({supplier:'Northfield Timber Ltd',reference:'INV-77'},[
{id:'same',description:'NORTHFIELD TIMBER LTD · Supplier invoice · Ref INV-77 · Printed VAT £20.00'},
{id:'other',description:'Northfield Timber Ltd · Supplier invoice · Ref INV-78'},
{id:'possible',description:'Northfield Timber Ltd · Supplier invoice · Ref INV77'},
{id:'manual',description:'Northfield Timber Ltd'},
{id:'unrelated',description:'Southfield Timber Ltd · Supplier invoice · Ref INV-77'}]),{same:['same'],possible:['manual','possible']});
const {act}=React,{create}=require('react-test-renderer');global.IS_REACT_ACT_ENVIRONMENT=true;
const writes=[];let user='owner',loseAck=false,hide=false;const records=new Map();
const query=()=>{let filters={},insert=null,single=false;const q={select(){return q;},eq(k,v){filters[k]=v;return q;},limit(){return q;},single(){single=true;return q;},maybeSingle(){single=true;return q;},insert(row){insert=row;return q;},then(resolve,reject){let result;if(insert){writes.push(insert);records.set(insert.id,insert);if(loseAck)return Promise.reject(Error('lost acknowledgement')).then(resolve,reject);result={data:insert,error:null};}else{const found=[...records.values()].filter(row=>Object.entries(filters).every(([k,v])=>row[k]===v));result={data:single?(hide?null:found[0]??null):found,error:hide?{code:'503'}:null};}return Promise.resolve(result).then(resolve,reject);}};return q;};
let nativeResult=null,nativeError=false,alternateResult=[],fallbackCalls=0,pdfPreviewCalls=0;
const rn={Modal:'Modal',ActivityIndicator:'Spinner',Alert:{alert(){}},Animated:{Value:class{setValue(){}},View:'View'},BackHandler:{addEventListener:()=>({remove(){}})},Easing:{},Image:'Image',Keyboard:{dismiss(){}},ScrollView:'Scroll',StyleSheet:{create:v=>v},Text:'Text',TextInput:'Input',View:'View'};
const mocks={react:React,'react-native':rn,'expo':{requireNativeModule(){if(nativeResult===null&&!nativeError)throw Error('no native module');return {recognize:async()=>{if(nativeError)throw Error('native failed');return nativeResult;}};}},'./ReceiptPhotoOcr':{__esModule:true,default:props=>{React.useEffect(()=>{fallbackCalls++;props.onResult(alternateResult);},[]);return null;}},'expo-image-picker':{launchImageLibraryAsync:async()=>({canceled:false,assets:[{uri:'file:///receipt.jpg',fileName:'receipt.jpg',width:1000,height:1800,fileSize:100}]})},'expo-file-system':{File:class{exists=true;size=100;async base64(){return '/9j/';}async canPreview(){return true;}async preview(){pdfPreviewCalls++;}}},'expo-document-picker':{getDocumentAsync:async()=>({canceled:false,assets:[{uri:'file:///invoice.pdf',name:'invoice.pdf',size:100}]})},'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),'./Motion':{FadeSlideIn:'View',MotionPressable:'Button',useAppForeground:()=>true,useReducedMotion:()=>true},'./PhoneLayout':{usePhoneViewport:()=>({width:390,height:850}),ModalSafeArea:'View'},'./theme':{theme:{colors:{},shadow:{},font:{}}},'./lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:user}},error:null})},from:query}}};
const archiveRecords=new Map(),exportsSent=[],archiveCreates=[],archiveUpdates=[];const {makeReceiptArchiveRecord}=require('../lib/receiptArchive.mjs');const vaultKey=(owner,role)=>owner+':'+role;
mocks['./lib/nativeReceiptArchive']={readReceiptArchive:async(owner,role)=>archiveRecords.get(vaultKey(owner,role))??[],persistReceiptArchive:async(owner,role,input)=>{archiveCreates.push(input.id);const record=makeReceiptArchiveRecord(owner,role,input);archiveRecords.set(vaultKey(owner,role),[record,...archiveRecords.get(vaultKey(owner,role))??[]]);return {record,reused:false};},updateReceiptArchive:async(owner,role,id,draft,expenseId)=>{const old=archiveRecords.get(vaultKey(owner,role)),before=old.find(r=>r.id===id),record=makeReceiptArchiveRecord(owner,role,{...before,draft,expenseId:before.expenseId??expenseId});archiveUpdates.push(id);archiveRecords.set(vaultKey(owner,role),old.map(r=>r.id===id?record:r));return record;},deleteReceiptArchive:async()=>{},receiptArchiveUri:()=>null,openReceiptArchive:async()=>{},shareReceiptArchiveCsv:async(owner,role,ids,current)=>{if(current())exportsSent.push({owner,role,ids});}};
mocks['./ToolInterface']=require('./load-tool-interface.cjs')(mocks);
const file=path.resolve(__dirname,'../ReceiptScannerScreen.tsx'),code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const c={exports:{}};new Function('require','module','exports',code)(id=>mocks[id]??require(path.resolve(path.dirname(file),id)),c,c.exports);
const Screen=c.exports.default;let root;
const mount=async(owner='owner',role='trade')=>{if(root)await act(async()=>root.unmount());await act(async()=>{root=create(React.createElement(Screen,{userId:owner,role,goBack(){},openExpenses(){}}));});};
const text=n=>n.findAllByType('Text').map(t=>t.children.join('')).join('\n');
const button=label=>root.root.findAllByType('Button').find(n=>n.props.accessibilityLabel===label||text(n)===label);
const tap=async label=>{const b=button(label);assert(b,'Missing '+label);assert(!b.props.disabled,'Disabled '+label);await act(async()=>{await b.props.onPress();});};
const input=label=>root.root.findAllByType('Input').find(n=>n.props.accessibilityLabel===label);
const change=async(label,v)=>{assert(input(label),'Missing '+label);await act(async()=>input(label).props.onChangeText(v));};
(async()=>{
 await mount();await tap('Paste text');await change('Document text','NORTHFIELD TIMBER LTD\nTax invoice\nInvoice date: 2026-12-20\nGrand total £120.00\nVAT £20.00');await tap('Read text');
 assert.equal(input('Actual amount paid (£)').props.value,'');assert.equal(input('Actual payment date (YYYY-MM-DD)').props.value,'');assert(button('Save expense').props.disabled);
 await change('Actual amount paid (£)','40');await change('Actual payment date (YYYY-MM-DD)','2026-12-21');await tap('Confirm actual paid expense');assert(!button('Save expense').props.disabled);
 await change('Actual amount paid (£)','41');assert(button('Save expense').props.disabled);await tap('Confirm actual paid expense');
 loseAck=true;hide=true; // duplicate preflight must succeed before hiding the acknowledgement.
 hide=false;const oldQuery=mocks['./lib/supabase'].supabase.from;
 mocks['./lib/supabase'].supabase.from=()=>{const q=oldQuery();const orig=q.insert;q.insert=p=>{hide=true;return orig(p)};return q;};
 await tap('Save expense');assert.equal(writes.length,1);assert.equal(writes[0].amount,41);assert.equal(writes[0].spent_on,'2026-12-21');assert(button('Retry same expense'));
 hide=false;loseAck=false;mocks['./lib/supabase'].supabase.from=oldQuery;await tap('Retry same expense');assert.equal(writes[0].id,writes[1].id);
 await mount();await tap('Paste text');await change('Document text','NORTHFIELD TIMBER LTD\nTax invoice\nInvoice date: 2026-12-20\nGrand total £120.00\nVAT £20.00');await tap('Read text');
 await change('Actual amount paid (£)','41');await change('Actual payment date (YYYY-MM-DD)','2026-12-21');await tap('Confirm actual paid expense');
 const priorCount=writes.length;await tap('Save expense');assert.equal(writes.length,priorCount);assert.match(text(root.root),/similar payment already exists/);assert(button('Save expense').props.disabled);
 await tap('Confirm distinct transaction');await tap('Save expense');assert.equal(writes.length,priorCount+1);
 // A deferred duplicate check must not initiate a write after account replacement.
 await mount();await tap('Paste text');await change('Document text','PRIVATE SUPPLIER\nReceipt date: 2026-12-20\nTOTAL £7.00');await tap('Read text');await tap('Confirm actual paid expense');
 let release;const lookup=new Promise(r=>release=r);const originalFrom=mocks['./lib/supabase'].supabase.from;
 mocks['./lib/supabase'].supabase.from=()=>{const q=originalFrom();q.limit=()=>lookup;return q;};
 const beforeWrites=writes.length;await act(async()=>{button('Save expense').props.onPress();await new Promise(r=>setImmediate(r));});
 user='new-owner';await act(async()=>root.update(React.createElement(Screen,{userId:user,goBack(){},openExpenses(){}})));
 await act(async()=>{release({data:[],error:null});await lookup;await new Promise(r=>setImmediate(r));});assert.equal(writes.length,beforeWrites);
 mocks['./lib/supabase'].supabase.from=originalFrom;user='owner';
 // An account switch cannot carry private scan content or a pending expense to another account.
 await mount();await tap('Paste text');await change('Document text','PRIVATE SUPPLIER\nReceipt date: 2026-12-20\nTOTAL £7.00');await tap('Read text');assert.equal(input('Supplier').props.value,'PRIVATE SUPPLIER');
 user='new-owner';await act(async()=>root.update(React.createElement(Screen,{userId:user,goBack(){},openExpenses(){}})));assert.doesNotMatch(text(root.root),/PRIVATE SUPPLIER/);assert(!input('Supplier'));assert(button('Paste text'));user='owner';
 await mount();await tap('Paste text');await change('Document text','NORTHFIELD\nCredit note\n01/01/2027\nTOTAL £12.00');await tap('Read text');assert(button('Confirm actual paid expense').props.disabled);assert(button('Save expense').props.disabled);
 // Customer reader archives unpaid documents without business expense controls or writes.
 const paidWrites=writes.length;await mount('owner','customer');await tap('Paste text');await change('Document text','CUSTOMER PRIVATE SUPPLIER\nTax invoice\nInvoice no: C-202\nInvoice date: 2026-12-20\nGrand total £120.00');await tap('Read text');assert(!input('Actual amount paid (£)'));assert(!button('Save expense'));await tap('Save document');assert.equal(writes.length,paidWrites);assert(button('Document saved').props.disabled);assert.equal(archiveRecords.get('owner:customer').length,1);assert.equal(archiveRecords.get('owner:customer')[0].draft.paidAmount,'');
 await change('Supplier','CORRECTED CUSTOMER SUPPLIER');assert(button('Update saved details'));await tap('Update saved details');assert.equal(archiveRecords.get('owner:customer')[0].draft.supplier,'CORRECTED CUSTOMER SUPPLIER');assert.equal(archiveRecords.get('owner:customer').length,1);await tap('Scan another document');await tap('Export 1 document as CSV');assert.equal(exportsSent.length,1);assert.equal(exportsSent[0].role,'customer');await tap('View saved document CORRECTED CUSTOMER SUPPLIER');assert.match(text(root.root),/Invoice · 2026-12-20/);await tap('Edit saved details');assert.equal(input('Supplier').props.value,'CORRECTED CUSTOMER SUPPLIER');
 await mount('owner','trade');await tap('Show saved documents');assert.doesNotMatch(text(root.root),/CORRECTED CUSTOMER SUPPLIER/);await mount('other','customer');await tap('Show saved documents');assert.doesNotMatch(text(root.root),/CORRECTED CUSTOMER SUPPLIER/);assert.equal(writes.length,paidWrites);
 // Reparse in edit mode, not a fresh scan. Archived text and PDFs must keep
 // their identity; linked expenses are untouched and saving stays explicit.
 const priorCreates=archiveCreates.length,priorUpdates=archiveUpdates.length;
 const correction='CORRECTED CUSTOMER SUPPLIER\nTax invoice\nInvoice no: C-202\nInvoice date: 2026-12-20\nGrand total £121.00';
 await mount('owner','customer');await tap('Show saved documents');await tap('View saved document CORRECTED CUSTOMER SUPPLIER');await tap('Edit saved details');
 const beforeText=archiveRecords.get('owner:customer')[0];
 await tap('Paste text from this document');await change('Document text',correction);await tap('Read text');
 assert.equal(input('Document total').props.value,'121.00');assert(button('Update saved details'));assert.deepEqual(archiveRecords.get('owner:customer'),[beforeText]);
 await tap('Update saved details');assert.equal(archiveRecords.get('owner:customer').length,1);assert.equal(archiveRecords.get('owner:customer')[0].id,beforeText.id);assert.equal(archiveRecords.get('owner:customer')[0].draft.total,'121.00');
 // Seed a synthetic saved PDF with its original digest and existing expense link.
 const attachment={extension:'pdf',mime:'application/pdf',size:100,digest:'a'.repeat(64)};
 const pdfDraft={...beforeText.draft,supplier:'SYNTHETIC PDF SUPPLIER'};
 const pdfRecord=makeReceiptArchiveRecord('owner','trade',{id:'synthetic-pdf',createdAt:'2027-01-01T12:00:00Z',draft:pdfDraft,source:{kind:'pdf',name:'invoice.pdf'},attachment,expenseId:'existing-expense'});
 archiveRecords.set('owner:trade',[pdfRecord]);
 await mount('owner','trade');await tap('Show saved documents');await tap('View saved document SYNTHETIC PDF SUPPLIER');await tap('Edit saved details');
 await tap('Paste text from this document');await change('Document text',('line\n').repeat(1001));await tap('Read text');assert.match(text(root.root),/too much text/);assert.equal(input('Supplier').props.value,'SYNTHETIC PDF SUPPLIER');assert(button('Document saved').props.disabled);
 await change('Document text','SYNTHETIC PDF SUPPLIER\nTax invoice\nInvoice no: PDF-001\nInvoice date: 2026-12-20\nGrand total £125.00');await tap('Read text');
 assert.equal(input('Document total').props.value,'125.00');assert.deepEqual(archiveRecords.get('owner:trade'),[pdfRecord]);assert(button('Update saved details'));assert(button('Save expense').props.disabled);
 await tap('Update saved details');const pdfAfter=archiveRecords.get('owner:trade')[0];
 assert.equal(archiveRecords.get('owner:trade').length,1);assert.equal(pdfAfter.id,pdfRecord.id);assert.deepEqual(pdfAfter.source,pdfRecord.source);assert.deepEqual(pdfAfter.attachment,pdfRecord.attachment);assert.equal(pdfAfter.expenseId,pdfRecord.expenseId);assert.equal(pdfAfter.draft.total,'125.00');
 await mount('owner','trade');await tap('Show saved documents');await tap('View saved document SYNTHETIC PDF SUPPLIER');await tap('Edit saved details');assert.equal(input('Document total').props.value,'125.00');
 assert.equal(archiveCreates.length,priorCreates);assert.equal(archiveUpdates.length,priorUpdates+2);assert.equal(writes.length,paidWrites);
 // Test the live native -> local-reader fallback and actual original viewer.
 const sampleLine=(text,y)=>({text,page:0,x:.1,y,width:.8,height:.03});
 nativeResult=[sampleLine('Supplier: TIMBER CO',.1),sampleLine('Date: 01/01/2027',.2)];
 alternateResult=[...nativeResult,sampleLine('TOTAL £24.00',.4)];fallbackCalls=0;
 await mount('owner','customer');await tap('Choose photo');await act(async()=>{await new Promise(r=>setImmediate(r));});
 assert.equal(fallbackCalls,1);assert.equal(input('Document total').props.value,'24.00');assert.match(text(root.root),/Ready for your review/);assert.match(text(root.root),/4\/4 core fields/);
 await tap('Inspect original document');assert(root.root.findAllByType('Modal').length===1);
 assert(button('Zoom in original'));await tap('Zoom in original');assert.match(text(root.root),/150%/);await tap('Toggle recognised text highlights');assert(button('Toggle recognised text highlights').props.accessibilityState.selected);
 await tap('Close original document');assert.equal(root.root.findAllByType('Modal').length,0);assert.equal(input('Document total').props.value,'24.00');
 nativeResult=[sampleLine('Supplier: TIMBER CO',.1),sampleLine('Date: 01/01/2027',.2),sampleLine('TOTAL £24.00',.4)];fallbackCalls=0;
 await mount('owner','customer');await tap('Choose photo');await act(async()=>{await new Promise(r=>setImmediate(r));});assert.equal(fallbackCalls,0);
 await mount('owner','customer');await tap('Upload PDF');await act(async()=>{await new Promise(r=>setImmediate(r));});assert(button('Open original PDF'));await tap('Open original PDF');assert.equal(pdfPreviewCalls,1);
 nativeResult=[sampleLine('Supplier: TIMBER CO',.1),sampleLine('Subtotal £20.00',.2),sampleLine('VAT £4.00',.3),sampleLine('TOTAL £42.00',.4)];fallbackCalls=0;
 await mount('owner','customer');await tap('Choose photo');await act(async()=>{await new Promise(r=>setImmediate(r));});assert.equal(fallbackCalls,1);assert.equal(input('Document total').props.value,'');assert.match(text(root.root),/Review first/);
 await tap('Inspect original document');await act(async()=>root.update(React.createElement(Screen,{userId:'other',role:'customer',goBack(){},openExpenses(){}})));assert.equal(root.root.findAllByType('Modal').length,0);
 assert.equal(writes.length,paidWrites);
 nativeResult=null;
 await act(async()=>root.unmount());console.log('PASS receipt review: invoice payment date/amount not assumed, explicit confirmation, lost ACK retains UUID, duplicate review and owner switch, credit note blocked');
})().catch(async e=>{console.error(e);if(root)await act(async()=>root.unmount());process.exitCode=1;});
