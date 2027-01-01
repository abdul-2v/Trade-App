const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const ts = require('typescript');
const React = require('react');
const {act,create} = require('react-test-renderer');

global.IS_REACT_ACT_ENVIRONMENT = true;
const viewport = {padding:16,maxWidth:420,tight:true,stackFields:true,stackRoles:true};
const alerts = [];
const calls = [];
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((done,fail) => {resolve=done;reject=fail;});
  return {promise,resolve,reject};
};
let nextSignup, nextSignin;
const auth = {
  signUp: data => {calls.push(['signup',data]);return nextSignup.promise;},
  signInWithPassword: data => {calls.push(['signin',data]);return nextSignin.promise;},
  resend: async data => {calls.push(['resend',data]);return {error:null};},
};
const native = {
  Alert:{alert:(...args)=>alerts.push(args)},
  StyleSheet:{create: styles => styles},
  ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View',
};
const requireMock = name => {
  if(name==='react') return React;
  if(name==='react-native') return native;
  if(name==='react-native-safe-area-context') return {SafeAreaView:'SafeAreaView'};
  if(name==='./PhoneLayout') return {PhoneKeyboardFrame:'PhoneKeyboardFrame',usePhoneViewport:()=>({width:320,height:568,fontScale:1.4})};
  if(name==='./lib/phoneLayout.mjs') return {authLayout:()=>viewport};
  if(name==='./lib/supabase') return {supabase:{auth}};
  if(name==='./TradarMark') return {__esModule:true,default:'TradarMark'};
  if(name==='./Motion') return {MotionPressable:'MotionPressable',FadeSlideIn:'FadeSlideIn'};
  if(name==='lucide-react-native') return new Proxy({}, {get:(_,key)=>String(key)});
  if(name==='./theme') return {theme:{colors:{},font:{},shadow:{}}};
  throw new Error('Unexpected AuthScreen dependency '+name);
};
const {outputText} = ts.transpileModule(readFileSync('AuthScreen.tsx','utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true},
});
const exportsMock = {};
const timers = new Map();
let nextTimer = 0;
new Function('exports','require','setInterval','clearInterval',outputText)(
  exportsMock,requireMock, fn => {timers.set(++nextTimer,fn);return nextTimer;}, id => timers.delete(id),
);
const AuthScreen = exportsMock.default;
const labelText = node => node.children.map(child=>typeof child==='string'?child:labelText(child)).join('');
const finder = (tree,label) => {
  const node = tree.root.findAllByType('MotionPressable').find(node =>
    node.props.accessibilityLabel===label||node.findAllByType('Text').some(text=>labelText(text)===label),
  );
  assert.ok(node,'Missing auth button: '+label);
  return node;
};
const input = (tree,label) => {
  const node = tree.root.findByProps({accessibilityLabel:label});
  assert.equal(node.type,'TextInput');
  return node;
};
const content = tree => tree.root.findAllByType('Text').map(labelText).join(' ');
const click = (tree,label) => act(()=>{void finder(tree,label).props.onPress()});
const complete = async (request, result) => act(async()=>{request.resolve(result);await request.promise;});
const fail = async (request,error) => act(async()=>{request.reject(error);await request.promise.catch(()=>{});});

(async()=>{
  let tree;
  const recovered = [];
  act(()=>{tree=create(React.createElement(AuthScreen,{onForgotPassword:email=>recovered.push(email)}));});
  assert.equal(finder(tree,'Customer').props.accessibilityState.checked,true);
  click(tree,'Tradesperson');
  assert.equal(finder(tree,'Tradesperson').props.accessibilityState.checked,true);
  click(tree,'Primary trade: Plumber');
  click(tree,'Electrician');
  assert.equal(finder(tree,'Primary trade: Electrician').props.accessibilityState.expanded,false);
  click(tree,'Continue');assert.match(content(tree),/Tell us about yourself/);
  const fields = {
    'First name':'Example','Last name':'Trader','Mobile number':'+44 7911 123456',
    Email:' TEST@example.invalid ',
  };
  act(()=>Object.entries(fields).forEach(([label,value])=>input(tree,label).props.onChangeText(value)));
  click(tree,'Continue');assert.match(content(tree),/Secure your account/);
  act(()=>{input(tree,'Password').props.onChangeText('ExamplePassword12');input(tree,'Confirm password').props.onChangeText('ExamplePassword12');});
  const acknowledgement = tree.root.findByProps({accessibilityRole:'checkbox'});
  assert.equal(acknowledgement.props.accessibilityState.checked,false);
  act(()=>acknowledgement.props.onPress());
  assert.equal(acknowledgement.props.accessibilityState.checked,true);
  nextSignup = deferred();
  const createAccount = finder(tree,'Create account').props.onPress;
  const staleModeSwitch = finder(tree,'Already have an account? Sign in').props.onPress;
  const stalePasswordInput = input(tree,'Password').props.onChangeText;
  act(()=>{
    void createAccount();
    void createAccount();
    staleModeSwitch();
    // Queued OS input can arrive before editable=false has rendered.
    stalePasswordInput('unsubmitted password');
  });
  assert.deepEqual(calls,[['signup',{
    email:'test@example.invalid',password:'ExamplePassword12',options:{data:{
      first_name:'Example',last_name:'Trader',phone:'07911123456',account_type:'tradesperson',primary_trade:'Electrician',secondary_trades:[],
    }},
  }]]);
  assert.equal(finder(tree,'Already have an account? Sign in').props.disabled,true);
  assert.equal(input(tree,'Password').props.editable,false);
  assert.equal(finder(tree,'Please wait…').props.accessibilityState.busy,true);
  await complete(nextSignup,{data:{session:null},error:null});
  act(()=>{staleModeSwitch();void createAccount();});
  assert.equal(calls.filter(([kind])=>kind==='signup').length,1);
  assert.match(content(tree),/Verify your email/);
  assert.match(content(tree),/test@example\.invalid/);
  nextSignin = deferred();
  const verify = finder(tree,"I've verified my email").props.onPress;
  const differentEmail = finder(tree,'Use a different email').props.onPress;
  act(()=>{void verify();void verify();differentEmail();});
  assert.deepEqual(calls.at(-1),['signin',{email:'test@example.invalid',password:'ExamplePassword12'}]);
  assert.equal(calls.filter(([kind])=>kind==='signin').length,1);
  assert.equal(finder(tree,'Use a different email').props.disabled,true);
  await fail(nextSignin,new Error('Email not confirmed'));
  assert.equal(alerts.at(-1)[0],'Email not verified yet');
  assert.equal(finder(tree,'Use a different email').props.disabled,false);

  click(tree,'Use a different email');
  assert.match(content(tree),/Tell us about yourself/);click(tree,'Continue');
  assert.equal(input(tree,'Password').props.value,'');
  assert.equal(input(tree,'Confirm password').props.value,'');
  click(tree,'Already have an account? Sign in');
  act(()=>input(tree,'Password').props.onChangeText('ExamplePassword12'));
  nextSignin=deferred();
  const recover = finder(tree,'Reset forgotten password').props.onPress;
  const signIn = finder(tree,'Sign in').props.onPress;
  const signup = finder(tree,"Don't have an account? Create one").props.onPress;
  act(()=>{void signIn();void signIn();recover();signup();});
  assert.deepEqual(recovered,[]);
  assert.equal(calls.filter(([kind])=>kind==='signin').length,2);
  assert.equal(finder(tree,'Reset forgotten password').props.disabled,true);
  await fail(nextSignin,new Error('connection unavailable'));
  assert.equal(alerts.at(-1)[0],'Could not sign in');
  click(tree,'Reset forgotten password');
  assert.deepEqual(recovered,[' TEST@example.invalid ']);

  act(()=>tree.unmount());
  act(()=>{tree=create(React.createElement(AuthScreen,{initialMode:'signin'}));});
  assert.match(content(tree),/Welcome back/);
  click(tree,"Don't have an account? Create one");
  assert.match(content(tree),/Create your account/);
  act(()=>tree.unmount());
  assert.equal(timers.size,0);
  console.log('PASS actual native auth screen: same-frame duplicate taps, delayed verification, draft credential continuity, recovery race, and accessible selections.');
})().catch(error=>{console.error(error);process.exitCode=1;});
