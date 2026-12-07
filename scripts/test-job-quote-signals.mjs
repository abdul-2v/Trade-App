import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as rules from '../lib/jobQuoteSignals.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {create,act}=TestRenderer;
const fixture=[
 {id:'exact-main',job_id:'same-j',customer_id:'customer-A',tradesperson_id:'trade-A',decision:'pending'},
 {id:'exact-urgent',urgent_request_id:'same-j',customer_id:'customer-A',tradesperson_id:'trade-A',decision:'pending'},
 {id:'same-role-B',job_id:'same-j',customer_id:'customer-B',tradesperson_id:'trade-B',decision:'pending'},
 {id:'accepted',job_id:'same-j',customer_id:'customer-A',tradesperson_id:'trade-A',decision:'accepted'},
 {id:'unlinked',customer_id:'customer-A',tradesperson_id:'trade-A',decision:'pending'},
 {id:'ambiguous',job_id:'same-j',urgent_request_id:'same-j',customer_id:'customer-A',tradesperson_id:'trade-A',decision:'pending'},
];
fixture.push(fixture[0]);
assert.deepEqual([...rules.pendingJobQuotes(fixture,'customer','customer-A')],[['job:same-j',1],['urgent:same-j',1]]);
assert.deepEqual([...rules.pendingJobQuotes(fixture,'tradesperson','trade-B')],[['job:same-j',1]]);
assert.equal(rules.jobQuoteCopy(2,'tradesperson'),'2 quotes awaiting replies');
assert.equal(rules.canShowJobQuote('Expired'),false);
let next=fixture,error=null,block;
const calls=[];
const client={from(table){assert.equal(table,'trade_customer_proposals');const where={};
 const q={select(fields){assert.match(fields,/id,job_id,urgent_request_id,customer_id,tradesperson_id,decision/);return q;},
 eq(k,v){where[k]=v;return q;},order(key,options){assert.equal(key,'delivered_at');assert.equal(options.ascending,false);return q;},
 limit(cap){assert.equal(cap,250);return q;},
 then(ok,fail){calls.push(where);const result={data:next,error};return (block||Promise.resolve()).then(()=>result).then(ok,fail);}};
 return q;}};
let refreshCurrent;
const deps={react:React,'./supabase':{supabase:client},'./requestDeadline.mjs':{withRequestDeadline:fn=>withRequestDeadline(fn,400,'slow')},'./jobQuoteSignals.mjs':rules,
 './useWorkspaceRefresh':{useWorkspaceRefresh:(uid,scope,refresh,_block,onNotice)=>{assert.equal(onNotice,true);if(uid)refreshCurrent=refresh;assert.match(scope,/job-quote-signals-(customer|tradesperson)/);}}};
const code=ts.transpileModule(readFileSync(new URL('../lib/usePendingJobQuotes.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const o={};new Function('exports','require',code)(o,n=>deps[n]);
function View(props){const count=o.usePendingJobQuotes(props.owner,props.role);return React.createElement('Count',{values:[...count]});}
let tree;
const result=()=>tree.root.findByType('Count').props.values;
await act(async()=>{tree=create(React.createElement(View,{owner:'customer-A',role:'customer'}));});
assert.deepEqual(result(),[['job:same-j',1],['urgent:same-j',1]]);
assert.deepEqual(calls.at(-1),{customer_id:'customer-A',decision:'pending'});
let release;block=new Promise(r=>{release=r});
await act(async()=>{void refreshCurrent();});
block=null;
await act(async()=>tree.update(React.createElement(View,{owner:'trade-B',role:'tradesperson'})));
assert.deepEqual(calls.at(-1),{tradesperson_id:'trade-B',decision:'pending'});
assert.deepEqual(result(),[['job:same-j',1]]);
await act(async()=>release());
assert.deepEqual(result(),[['job:same-j',1]],'Late customer response cannot overwrite trader badges');
next=[{...fixture[2],decision:'accepted'}];
await act(async()=>{await refreshCurrent();});
assert.deepEqual(result(),[],'Quote current on the other client clears the badge after refresh');
next=fixture;
await act(async()=>{await refreshCurrent();});
assert.equal(result().length,1);
error={message:'offline'};
await act(async()=>{await refreshCurrent();});
assert.deepEqual(result(),[],'Do not present a pending badge as freshly confirmed on read failure');
await act(async()=>tree.unmount());
console.log('PASS exact customer/trade pending badges, type-colliding job IDs, owner isolation, workspace refresh and approval catch-up.');
