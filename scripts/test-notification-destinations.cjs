const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync('lib/notificationDestination.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText;
const mod={exports:{}};
new Function('module','exports',code)(mod,mod.exports);
const {resolveNotificationTarget:resolve}=mod.exports;
const id='c884200a-3e39-4c15-8843-d2ceaa312999';
const eq=(actual,expected)=>assert.equal(actual,expected);
eq(resolve('customer','message',{conversationId:id}).screen,'messages');
eq(resolve('customer','message',{conversationId:id}).conversationId,id);
eq(resolve('tradesperson','message',{conversationId:id}).screen,'tradeMessages');
eq(resolve('customer','message',{conversationId:'https://example.com/phishing'}).conversationId,null);
eq(resolve('customer','admin_notice',{}).activity,true);
eq(resolve('tradesperson','admin_notice',{}).activity,true);
eq(resolve('customer','invoice_update',{}).screen,'customerInvoices');
eq(resolve('tradesperson','invoice_update',{}).screen,'tradeInvoices');
eq(resolve('customer','quote_update',{}).screen,'customerQuotes');
eq(resolve('tradesperson','invoice_update',{screen:'customerInvoices',invoiceId:id}).mode,'customer');
eq(resolve('tradesperson','payment_update',{screen:'customerInvoices',invoiceId:id}).screen,'customerInvoices');
eq(resolve('customer','payment_update',{screen:'tradeInvoices',invoiceId:id}).mode,'tradesperson');
eq(resolve('customer','payment_update',{screen:'tradeInvoices',referenceId:id}).mode,'tradesperson');
eq(resolve('tradesperson','quote_update',{screen:'quotes',quoteId:id}).screen,'customerQuotes');
eq(resolve('customer','quote_update',{screen:'tradeQuotes',quoteId:id}).mode,'tradesperson');
eq(resolve('customer','quote_update',{screen:'tradeInvoices',quoteId:id}).screen,'customerQuotes');
eq(resolve('tradesperson','invoice_update',{screen:'customerInvoices',invoiceId:'malformed'}).screen,'tradeInvoices');
eq(resolve('crew','invoice_update',{screen:'customerInvoices',invoiceId:id}).screen,'crew');
eq(resolve('tradesperson','quote_update',{}).screen,'tradeQuotes');
eq(resolve('tradesperson','appointment_reminder',{}).screen,'tradeDiary');
eq(resolve('tradesperson','route_match',{}).screen,'tradeRoutes');
eq(resolve('tradesperson','verification_update',{}).screen,'tradeTrust');
eq(resolve('tradesperson','crew_update',{}).screen,'tradeCrew');
eq(resolve('tradesperson','support_update',{}).screen,'tradeSupport');
eq(resolve('customer','support_update',{}).screen,'customerSupport');
eq(resolve('customer','job_accepted',{}).screen,'requests');
eq(resolve('tradesperson','job_offer',{}).screen,'tradeJobs');
eq(resolve('tradesperson','job_offer',{screen:'accountSafety'}).screen,'tradeSafety');
eq(resolve('crew','crew_update',{conversationId:id}).screen,'crew');
eq(resolve('crew','crew_update',{conversationId:id}).conversationId,null);
eq(resolve('tradesperson','grid_update',{screen:'grid',referenceId:id}).mode,'customer');
eq(resolve('customer','grid_update',{screen:'tradeGrid',referenceId:id}).mode,'tradesperson');
eq(resolve('customer','grid_update',{screen:'tradeGrid',referenceId:'malformed'}).mode,'customer');
for(const [kind,c,t] of [
 ['grid_update','grid','tradeGrid'],['scope_update','assurance','tradeAssurance'],
 ['handover_update','assurance','tradeAssurance'],['payment_update','customerInvoices','tradeInvoices'],
 ['safety_update','customerSafety','tradeSafety'],['support_ack','customerSupport','tradeSupport'],
 ['booking_lifecycle','requests','tradeDiary'],['billing_update','requests','tradePro'],
 ['review_update','requests','tradeProfile'],['job_lifecycle','requests','tradeJobs']
]){eq(resolve('customer',kind,{}).screen,c);eq(resolve('tradesperson',kind,{}).screen,t);}
const inbox=fs.readFileSync('TradarrNotificationsScreen.tsx','utf8');
assert(inbox.includes('const refreshVersion=useRef(0)'),
 'Newer notification refreshes must invalidate older results');
assert(inbox.includes('refreshVersion.current===run.version')&&inbox.includes('if(!active()||identity.current.uid!==userId)return'),
 'Out-of-order or cross-account responses must not overwrite fresh notifications');
assert(inbox.includes("setUid(next);setItems([]);setHasOlder(false);setTotalUnread(0)")&&inbox.includes("event!=='SIGNED_OUT'"),
 'Account changes and sign-out must clear previous notification contents');
assert(inbox.includes(".or(historyBefore(oldest))"),
 'Use keyset pagination to avoid missing alerts when new notifications arrive');
assert(!inbox.includes('.range(items.length,items.length+PAGE_SIZE-1)'),
 'Offset paging skips records under concurrent notification inserts');

console.log('Native notification destination tests passed (roles, quotes, chats, safety and malformed IDs).');
