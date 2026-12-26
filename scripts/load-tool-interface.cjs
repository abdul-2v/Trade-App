// Load real shared presentation styles into synthetic native-screen fixtures.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
module.exports=function loadToolInterface(deps,root=path.resolve(__dirname,'..')){
 const source=fs.readFileSync(path.join(root,'ToolInterface.ts'),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 new Function('exports','require',js)(exports,name=>{if(Object.hasOwn(deps,name))return deps[name];throw Error('Tool style dependency: '+name);});
 return exports;
};
