// Compile the actual visual component against the same React/native hosts as each screen test.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
module.exports=function loadToolWorkspace(deps,root=path.resolve(__dirname,'..')){
 // Screens that use the shared summary also use the common form styles.
 // Real styles are evaluated against the fixture theme instead of a fake
 // style object, so visual changes cannot hide a missing dependency.
 deps['./ToolInterface']=require('./load-tool-interface.cjs')(deps,root);
 const source=fs.readFileSync(path.join(root,'ToolWorkspaceSummary.tsx'),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 const exports={};
 new Function('exports','require',js)(exports,name=>{if(Object.hasOwn(deps,name))return deps[name];throw new Error('Workspace component dependency: '+name);});
 return exports;
};
