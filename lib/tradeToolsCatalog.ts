import type {BusinessFeature} from '../TradeBusinessSuiteScreen';
import type {NextFeature} from '../NextWorkflowScreen';
import type {NativeDocumentKind} from '../TradarrDocumentBuilderScreen';
import {innovationCatalog} from './innovation.mjs';

export type ToolRoute='tradeInvoices'|'tradeQuotes'|'tradeProfit'|'tradeReceiptScanner'|'tradeDiary'|'tradeHours'|'tradeRoutes'|'tradeGrid'|'tradeDocuments'|'tradeMaterials'|'tradeCameraMeasure'|'tradeInnovation'|'tradeCustomers'|'tradeCollective'|'tradeCrew'|'tradeCrewManager'|'tradePro';
type IconKey='invoice'|'quote'|'money'|'profit'|'insights'|'voice'|'diary'|'radar'|'tasks'|'clock'|'route'|'compass'|'folder'|'messages'|'search'|'box'|'assistant'|'spark'|'people'|'repeat'|'bell'|'profile'|'crew'|'ruler'|'receipt';
export type ToolDestination={route:ToolRoute;create?:boolean;crewEntry?:'browse'|'post'|'available';innovationId?:string}|{suite:BusinessFeature}|{next:NextFeature}|{document:NativeDocumentKind};
export type Tool={id:string;title:string;detail:string;icon:IconKey;keywords:string;destination:ToolDestination};
export type ToolGroup={id:string;title:string;detail:string;icon:IconKey;tools:Tool[]};
const tool=(id:string,title:string,detail:string,icon:IconKey,keywords:string,destination:ToolDestination):Tool=>({id,title,detail,icon,keywords,destination});
const innovationEntries=(ids:string[]):Tool[]=>innovationCatalog.filter(x=>ids.includes(x.id)).map(x=>tool('innovation-'+x.id,x.title,x.summary,'spark',x.title+' '+x.summary,{route:'tradeInnovation',innovationId:x.id}));
export const toolGroups:ToolGroup[]=[
 {id:'finance',title:'Quotes & money',detail:'Price jobs, get paid and check your margin.',icon:'money',tools:[
  ...innovationEntries(["supplier"]),
  tool('invoices','Invoices & payments','Build a PDF, see the balance and record payment.','invoice','billing outstanding overdue bank details paid receipt VAT',{route:'tradeInvoices'}),
  tool('quotes','Quotes & estimates','Price labour and materials, then share a quote.','quote','estimate pricing customer draft VAT',{route:'tradeQuotes'}),
  tool('money','Money Hub','Review invoice balances, costs and money due.','money','cashflow outstanding overdue payments',{suite:'moneyHub'}),
  tool('profit','Job profit & expenses','Record spend and see what a job actually earned.','profit','receipts fuel costs margin labour expenses VAT',{route:'tradeProfit'}),
  tool('receipt-scanner','Receipt & invoice reader','Scan receipts and supplier invoices, review details and record expenses.','receipt','scan OCR photograph photo PDF document reader receipt supplier invoice capture expense VAT',{route:'tradeReceiptScanner'}),
  tool('insights','Business Insights','Review quote acceptance and trading figures.','insights','analytics performance conversion sales turnover',{suite:'insights'}),
  tool('voice','Tradarr Voice','Turn dictated job details into an editable invoice.','voice','speech microphone dictation billing',{next:'voice'}),
  tool('accounting','Accounting Centre','Export invoice and expense records for your accountant.','money','CSV tax bookkeeping VAT export HMRC',{next:'accounting'})
 ]},
 {id:'jobs',title:'Jobs & scheduling',detail:'Turn an enquiry into a visit and run the job.',icon:'diary',tools:[
  ...innovationEntries(["relay","live","weather"]),
  tool('bookings','Bookings & diary','Open your diary to plan or review appointments.','diary','calendar new appointment schedule visits',{route:'tradeDiary'}),
  tool('radar','Opportunity Radar','Review available work offers and narrow the list.','radar','new leads local jobs nearby offers bidding',{suite:'radar'}),
  tool('command','Job Command Centre','Run a checklist against an accepted job.','tasks','checklists task snag list progress active jobs site',{suite:'commandCentre'}),
  tool('diary','Smart Diary','Spot possible gaps before agreeing another visit.','diary','calendar gap filler free slot scheduling',{suite:'smartDiary'}),
  tool('hours','Working hours & availability','Set the hours customers can book.','clock','business opening times calendar schedule',{route:'tradeHours'}),
  tool('routes','On My Way & Street Run','Plan visits and review work near a route.','route','journey directions driving traffic travel ETA arrival',{route:'tradeRoutes'}),
  tool('grid','Grid availability','Publish openings and review customer enquiries.','diary','booking slots appointments timetable openings',{route:'tradeGrid'}),
  tool('smartday','Smart Day','Review today’s visits, schedule gaps and open material lists.','compass','today planner itinerary schedule shopping',{next:'smartDay'})
 ]},
 {id:'paperwork',title:'Documents & records',detail:'Create paperwork and find what you saved.',icon:'folder',tools:[
  ...innovationEntries(["cover","instrument","recall"]),
  tool('documents','Job documents','Build job sheets, inspections and customer handovers.','quote','risk assessment method statement RAMS certificates service report inspection variation completion contract job sheet PDF',{route:'tradeDocuments'}),
  tool('vault','Document Vault','Store and retrieve private business documents.','folder','upload file insurance warranty certificate PDF attachments',{suite:'documentVault'}),
  tool('studio','Smart Quote Studio','Save reusable scopes and turn them into quote drafts.','tasks','estimate template scope work pricing labour materials',{suite:'quoteStudio'}),
  tool('templates','Business templates','Keep follow-up and review request drafts ready to reuse.','messages','growth customer message reviews email marketing template',{suite:'growthKit'}),
  tool('record-search','Search business records','Find saved jobs, invoices, documents and contacts.','search','find records history names project lookup',{next:'search'})
 ]},
 {id:'materials',title:'Materials & suppliers',detail:'Build a shopping list and compare prices.',icon:'box',tools:[
  ...innovationEntries(["part","room","fit","stock","van","finish"]),
  tool('innovation','Smart workspace','PartLens, RoomBuild, StockLock, Trade Relay and more.','spark','innovation partlens room build scanner tools supplier van recall weather fit instrument finish surplus relay live circle stocklock',{route:'tradeInnovation'}),
  tool('camera-measure','Camera Measure','Mark two points live or estimate from a photo.','ruler','photo ruler distance measurement tape measure dimensions length site',{route:'tradeCameraMeasure'}),
  tool('materials','Materials planner','Build and reuse kits for jobs and merchant runs.','box','stock shopping list quantities supplies purchase order merchants',{route:'tradeMaterials'}),
  tool('assistant','Business Assistant','Find follow-up priorities in your existing records.','assistant','recommendations questions reminders customers analysis',{suite:'assistant'}),
  tool('merchant','Merchant comparison','Compare supplier prices you’ve confirmed for a basket.','box','compare merchant branch supplies prices suppliers shopping budget',{next:'supply'}),
  tool('memory','Business Memory','Review learned prices and typical planned durations.','spark','history past jobs labour estimator smart defaults time',{next:'memory'})
 ]},
 {id:'people',title:'Customers & crew',detail:'Manage contacts, helpers and repeat work.',icon:'people',tools:[
  ...innovationEntries(["circle","surplus"]),
  tool('crew','Tradar Crew','Hire help or publish your availability.','crew','subcontractor apprentice hiring team workers labourer',{route:'tradeCrew'}),
  tool('collective','Collective group offers','Post a group offer or review local enquiries.','people','neighbourhood team group buying nearby',{route:'tradeCollective'}),
  tool('crewops','Crew Operations','Record agreed helper hours and rates.','clock','timesheets payroll time wages staff contractor',{suite:'crewOps'}),
  tool('crewmanager','Crew manager','Manage your team, work assignments and apprentice training.','people','team staff apprentice planning dashboard roster task training hours',{route:'tradeCrewManager'}),
  tool('customers','Customer book','Find contact details and keep job history together.','people','CRM address phone client email notes contacts',{route:'tradeCustomers'}),
  tool('repeat','Repeat Customer Engine','Set reminders for repeat services and follow-ups.','repeat','recurring service annual maintenance reminders retention',{suite:'repeatEngine'}),
  tool('followups','Autopilot review','Review due invoices, reminders and renewals before acting.','bell','chaser unpaid overdue review collections follow up renewals',{next:'followUps'}),
  tool('profile','Business Booking Profile','Prepare your business and booking details to share.','profile','website page booking link public share profile contact',{suite:'bookingProfile'}),
  tool('pro','Tradarr Pro','See membership and available upgrades.','spark','subscriptions premium membership plan',{route:'tradePro'})
 ]}
];
export const allTools=toolGroups.flatMap(group=>group.tools);
export const toolById=Object.fromEntries(allTools.map(item=>[item.id,item])) as Record<string,Tool>;
export const quickTools=[
 {id:'invoices',label:'New invoice',create:true},{id:'bookings',label:'New booking',create:true},
 {id:'quotes',label:'New quote',create:true},{id:'vault',label:'Upload file',create:false}
] as const;

export const playbooks=[
 {id:'price',title:'Price an enquiry',detail:'Confirm the scope, check material costs, then build an editable quote.',steps:[
  {id:'studio',action:'Build a repeatable scope'},{id:'materials',action:'List the materials'},{id:'quotes',action:'Price and share the quote'}
 ]},
 {id:'site',title:'Get ready for site',detail:'Check today’s schedule, prepare the job and plan the drive.',steps:[
  {id:'smartday',action:'Check today’s schedule'},{id:'command',action:'Review the job checklist'},{id:'routes',action:'Plan the visits'}
 ]},
 {id:'finish',title:'Close out a job',detail:'Prepare the handover, invoice the work and check what you made.',steps:[
  {id:'documents',action:'Make the handover pack'},{id:'invoices',action:'Invoice or record payment'},{id:'profit',action:'Check the job margin'}
 ]}
] as const;

function normalize(value:string){return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
const filler=new Set(['a','an','the','to','my','can','i','how','do','for','and','of','some','me']);
function stems(word:string){return word.length>4&&word.endsWith('s')?[word,word.slice(0,-1)]:[word];}
const indexed=toolGroups.flatMap((group,groupIndex)=>group.tools.map((item,itemIndex)=>({
 item,groupIndex,itemIndex,title:normalize(item.title),detail:normalize(item.detail),keywords:normalize(item.keywords),group:normalize(group.title)
})));
export function searchTradeTools(query:string):Tool[]{
 const normalized=normalize(query);
 const tokens=[...new Set(normalized.split(' ').filter(token=>token&&!filler.has(token)))];
 if(!tokens.length)return [];
 const scored=indexed.flatMap(record=>{
  const weights=tokens.map(token=>{
   const match=(value:string)=>stems(token).some(stem=>value.split(' ').some(word=>word===stem||(stem.length>=3&&word.startsWith(stem))));
   return match(record.title)?8:match(record.keywords)?4:match(record.detail)?3:match(record.group)?1:0;
  });
  const matched=weights.filter(Boolean).length;
  if(matched!==tokens.length)return [];
  return [{...record,score:weights.reduce<number>((sum,n)=>sum+n,0)+((record.title===normalized||record.title.startsWith(normalized+' '))?12:0)}];
 });
 return scored.sort((a,b)=>b.score-a.score||a.groupIndex-b.groupIndex||a.itemIndex-b.itemIndex).map(record=>record.item);
}

// A matching paperwork search can offer the exact template without skipping its
// own validation or creating a draft. Generic searches still show the catalog.
const templateLinks:Array<{title:string;kind:NativeDocumentKind;terms:string[]}>= [
 {title:'Risk assessment',kind:'risk-assessment',terms:['risk assessment','ram','rams']},
 {title:'Method statement',kind:'method-statement',terms:['method statement','ram','rams']},
 {title:'Job sheet',kind:'job',terms:['job sheet','job card','work sheet']},
 {title:'Completion report',kind:'completion',terms:['completion','completion report','handover pack']},
 {title:'Inspection report',kind:'inspection',terms:['inspection','inspection report','snag inspection']},
 {title:'Service report',kind:'service',terms:['service report','service record']},
 {title:'Timesheet',kind:'timesheet',terms:['timesheet','timesheets','time sheet']},
 {title:'Payment receipt',kind:'payment-receipt',terms:['payment receipt','customer receipt']},
 {title:'Variation record',kind:'variation',terms:['variation','extra work','change order']},
 {title:'Certificate register',kind:'certificate-register',terms:['certificate register','certificates']},
];
export function searchDocumentTemplates(query:string):Tool[]{
 const term=normalize(query);
 if(term.length<3)return [];
 return templateLinks.filter(x=>x.terms.some(choice=>choice===term)).map(x=>tool(
  'template-'+x.kind,x.title,'Open this template in Job documents.','quote',x.terms.join(' '),{document:x.kind}
 ));
}
