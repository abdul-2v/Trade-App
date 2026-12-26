/* Render the shared native tool styling and summary through real TSX output.
 * These are design/semantic regressions; physical layout still needs a device. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const compile=(file,modules)=>{
 const output=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const exports={};new Function('exports','require',output)(exports,name=>{assert.ok(name in modules,name);return modules[name];});return exports;
};
const react={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)})};
const rn={View:'View',Text:'Text',StyleSheet:{create:x=>x}};
const icons=new Proxy({}, {get:(_,k)=>String(k)});
const flatten=s=>Array.isArray(s)?Object.assign({},...s.filter(Boolean).map(flatten)):s||{};
const nodes=n=>n&&typeof n==='object'&&'children'in n?[n,...n.children.flatMap(nodes)]:[];
for(const OS of ['ios','android']){
 const {theme}=compile('theme.ts',{'react-native':{Platform:{OS}}});
 const {toolInterface:ui}=compile('ToolInterface.ts',{'./theme':{theme}});
 assert.equal(ui.title.fontFamily,OS==='ios'?'System':'sans-serif');
 assert.equal(ui.label.fontFamily,ui.title.fontFamily);
 assert.equal(ui.input.fontFamily,ui.title.fontFamily);
 assert.equal(ui.title.fontWeight,'600');
 assert.equal(ui.section.fontWeight,'600');
 assert.equal(ui.label.fontWeight,'500');
 assert.equal(ui.kicker.fontWeight,'500');
 assert.equal(ui.input.fontWeight,'400');
 assert.equal(ui.primaryText.fontWeight,'600');
 assert.equal(ui.resultValue.fontWeight,'600');
 assert.ok(ui.title.fontSize>ui.section.fontSize&&ui.section.fontSize>ui.label.fontSize);
 assert.ok(ui.title.lineHeight>ui.title.fontSize&&ui.label.lineHeight>ui.label.fontSize);
 assert.equal(ui.input.backgroundColor,theme.colors.white);
 assert.ok(ui.input.borderWidth>=1&&ui.input.minHeight>=48&&ui.primary.minHeight>=48&&ui.smallAction.minHeight>=44);
 assert.equal(ui.panel.shadowOpacity,0);
 assert.equal(ui.panel.borderColor,theme.colors.line);
}
const {WorkspaceSummary,RecordProgress}=compile('ToolWorkspaceSummary.tsx',{
 react:{__esModule:true,default:react},'react-native':rn,'lucide-react-native':icons
});
for(const kind of ['repair','home','compare','project','rescue','slots','group','customers','materials','diary','finance','documents','insights','protection']){
 const summary=WorkspaceSummary({kind,kicker:'Your work',title:'Your working diary.',description:'Review confirmed appointments.',metrics:[{value:5,label:'Active bookings'},{value:0,label:'Pending'}]});
 assert.equal(flatten(summary.props.style).backgroundColor,'#FFFFFF');
 const text=nodes(summary).filter(n=>n.type==='Text');
 assert.ok(text.some(t=>t.children.includes('Your work')),'No forced uppercase in the summary');
 assert.ok(text.some(t=>t.children.includes(5))&&text.some(t=>t.children.includes(0)),'Live metric values are not lost');
 const title=text.find(t=>t.props.accessibilityRole==='header');
 assert.equal(flatten(title.props.style).fontWeight,'600');
 const label=text.find(t=>t.children.includes('Active bookings'));
 assert.equal(flatten(label.props.style).fontWeight,'400');
 for(const t of text)assert.ok(!['700','800','900'].includes(flatten(t.props.style).fontWeight));
}
const empty=WorkspaceSummary({kind:'diary',kicker:'Your work',title:'No bookings',description:'Create an appointment.'});
assert.equal(nodes(empty).filter(n=>n.type==='Text').length,3,'No invented metrics for an empty summary');
const progress=RecordProgress({done:15,total:10});
assert.equal(progress.props.accessibilityValue.now,10);
assert.equal(flatten(progress.children[0].props.style).width,'100%');
const screens=fs.readdirSync(root).filter(file=>file.endsWith('.tsx')&&read(file).includes("from './ToolInterface'")&&file!=='TradeWorkingHoursScreen.tsx');
assert.ok(screens.length>=27);
for(const file of screens){
 const ast=ts.createSourceFile(file,read(file),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(n){
  if(ts.isPropertyAssignment(n)&&n.name.getText(ast)==='fontWeight'&&ts.isStringLiteral(n.initializer))
   assert.ok(!['800','900'].includes(n.initializer.text),file+' reintroduced a heavy local text weight');
  ts.forEachChild(n,visit);
 }
 visit(ast);
 assert.ok(read(file).includes('toolInterface.'),file+' uses shared design');
}
console.log('Native iOS/Android typography, readable labels, white summary panels and live values passed across '+screens.length+' individual tool files.');
