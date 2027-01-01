import {timesheetSummary} from './documentTime.mjs';
// UK trade documents: original editable drafts, not official certificates or legally approved forms.
export const VERSION='2026-11-28.3';
const f=(key,label,multi=false,required=false,hint='')=>({key,label,multi,required,hint});
const date=(key,label,required=false)=>({key,label,date:true,required});
const choice=(key,label,options,required=true)=>({...f(key,label,false,required),options});
const amount=(key,label,required=true)=>({...f(key,label,false,required,'GBP, e.g. 125.00'),amount:true});
const group=(title,...fields)=>({title,fields});
export const common=group('Job & property',f('title','Job / document title',false,true),f('reference','Job reference'),f('address','Property / site address',true,true),date('date','Document date',true));
const existing={
 tradesperson:[
  {id:'job',title:'Job sheet',subtitle:'Work order, labour, materials and next steps',tag:'JOB RECORD',
   intro:'Record the work requested, attended and carried out.',groups:[common,
    {title:'People',fields:[f('customer','Customer / company'),f('trader','Tradesperson / business'),f('contact','Contact details')]},
    {title:'Work',fields:[f('scope','Work requested',true,true),f('work','Work carried out',true),
     f('time','Arrival / time on site'),f('materials','Materials / parts used',true),f('outstanding','Outstanding work and next actions',true)]},
    {title:'Handover',fields:[f('photos','Photo references / filenames',true),f('notes','Site notes / customer instructions',true),f('acknowledgement','Customer acknowledgement status')]}]},
  {id:'inspection',title:'Inspection report',subtitle:'Condition, findings and recommendations',tag:'INSPECTION REPORT',
   intro:'Keep observed findings separate from the recommended action.',groups:[common,
    {title:'Inspection details',fields:[f('customer','Customer / company'),f('inspector','Inspected by'),
      f('area','Area or equipment inspected',true,true),f('reason','Reason for inspection',true)]},
    {title:'Findings',fields:[f('findings','Observed findings',true,true),f('priority','Priority / urgency'),f('limitations','Areas not inspected / limitations',true),f('photos','Photograph references',true)]},
    {title:'Recommendations',fields:[f('recommendations','Recommended action',true),f('followup','Recommended follow-up'),f('notes','Other notes',true)]}]},
  {id:'completion',title:'Completion & handover report',subtitle:'Completed work, checks and aftercare',tag:'COMPLETION RECORD',
   intro:'Document what was completed and any outstanding work.',groups:[common,
    {title:'People & work',fields:[f('customer','Customer / company'),f('trader','Tradesperson / business'),f('completed','Work completed',true,true),f('materials','Products and parts installed',true)]},
    {title:'Checks & outstanding',fields:[f('checks','Checks or tests actually performed',true),f('limitations','Checks not completed / exclusions',true),f('outstanding','Outstanding items',true),f('photos','Before / after photograph references',true)]},
    {title:'Handover & aftercare',fields:[f('aftercare','Aftercare / maintenance advice',true),f('warranty','Agreed workmanship warranty (if any)',true),f('acknowledgement','Customer acknowledgement status')]}]},
  {id:'variation',title:'Extra work / variation',subtitle:'Agree additional scope, cost and time',tag:'PROPOSED CHANGE',
   intro:'This is a proposed change unless the customer has explicitly approved it.',groups:[common,
    {title:'Original agreement',fields:[f('customer','Customer / company'),f('trader','Tradesperson / business'),f('original','Original agreed work',true,true)]},
    {title:'Proposed variation',fields:[f('change','Additional or changed work',true,true),f('reason','Reason for change',true),
     f('cost','Additional cost / VAT treatment',false,true),f('timing','Impact on schedule'),f('exclusions','Exclusions or assumptions',true)]},
    {title:'Approval',fields:[f('approval','Customer approval status',false,true,'e.g. Awaiting customer approval'),
      date('approvalDate','Actual approval date (if approved)'),f('notes','Approval evidence / reference',true)]}]},
  {id:'service',title:'Service & maintenance record',subtitle:'Maintenance work, faults and next visit',tag:'SERVICE REPORT',
   intro:'Maintain a service history with observations and actions taken.',groups:[common,
    {title:'Service information',fields:[f('customer','Customer / company'),f('trader','Serviced by'),f('equipment','Equipment / installation details',true,true),f('previous','Previous service reference')]},
    {title:'Work & results',fields:[f('condition','Condition on arrival',true),f('work','Service tasks performed',true,true),
     f('parts','Parts / consumables',true),f('checks','Checks actually completed',true),f('faults','Faults / issues',true)]},
    {title:'Recommendations',fields:[f('recommendations','Recommended actions',true),date('nextVisit','Suggested next service'),f('notes','Customer advice',true)]}]},
  {id:'guarantee',title:'Workmanship guarantee record',subtitle:'Cover, dates, exclusions and claim process',tag:'GUARANTEE RECORD',
   intro:'Written record of workmanship cover actually offered by the business.',groups:[common,
    {title:'Provider & customer',fields:[f('trader','Guarantee provider',false,true),f('customer','Customer'),f('contact','Contact details'),f('original','Related job / invoice number')]},
    {title:'Terms of cover',fields:[f('covered','Workmanship covered',true,true),date('start','Start date',true),
      date('end','End date',true),f('exclusions','Exclusions / limits',true),f('claims','How to make a claim',true)]},
    {title:'Notes',fields:[f('products','Separate manufacturer warranties (if any)',true),f('notes','Terms actually agreed',true)]}]}
 ],
 customer:[
  {id:'brief',title:'Job request brief',subtitle:'Describe the problem, access and requirements',tag:'JOB BRIEF',
   intro:'A clear brief to share with the people quoting for your project.',groups:[common,
    {title:'The work required',fields:[f('problem','Problem / work required',true,true),f('trade','Type of trade'),f('priority','Urgency / priority'),date('preferred','Preferred visit date')]},
    {title:'Practical details',fields:[f('access','Access / parking information',true),f('known','Measurements or model details',true),
     f('photos','Photo references / filenames',true),f('budget','Budget guidance (optional)'),f('notes','Additional considerations',true)]}]},
  {id:'snagging',title:'Snagging & remedial report',subtitle:'Issues, supporting evidence and follow-up',tag:'SNAGGING REPORT',
   intro:'A record of reported issues, not an automatic finding of liability.',groups:[common,
    {title:'Project details',fields:[f('trader','Contractor / tradesperson'),f('customer','Customer'),date('completed','Original completion date')]},
    {title:'Items to review',fields:[f('issues','Numbered snagging / defect items',true,true),f('location','Locations affected',true),f('photos','Photograph references',true),f('impact','Impact / urgency',true)]},
    {title:'Next steps',fields:[f('remedy','Requested remedy',true),date('due','Requested response date'),
      f('status','Current status',false,false,'e.g. Reported, scheduled, resolved'),f('notes','Correspondence references',true)]}]},
  {id:'condition',title:'Property condition report',subtitle:'Record existing damage before work',tag:'CONDITION REPORT',
   intro:'A dated record of observed property condition.',groups:[common,
    {title:'Inspection details',fields:[f('area','Rooms / areas checked',true,true),f('inspectedBy','Recorded by'),f('work','Planned work',true)]},
    {title:'Condition',fields:[f('condition','Existing condition and visible damage',true,true),f('photos','Dated photograph references',true),
      f('protection','Items to protect during work',true),f('limitations','Areas not inspected',true)]},
    {title:'Notes',fields:[f('notes','Agreed precautions / other observations',true),f('acknowledgement','Acknowledgement status (if any)')]}]},
  {id:'handover',title:'Property handover checklist',subtitle:'Keys, manuals, warranties and open items',tag:'HANDOVER CHECKLIST',
   intro:'Record what was actually handed over and what remains open.',groups:[common,
    {title:'Project handover',fields:[f('project','Completed project',true,true),f('trader','Handed over by'),f('customer','Received by'),f('keys','Keys / access details received',true)]},
    {title:'Records supplied',fields:[f('docs','Manuals, receipts and applicable certificates supplied',true),f('warranties','Warranty documents supplied',true),f('demonstration','Equipment instructions / demonstration',true)]},
    {title:'Outstanding items',fields:[f('outstanding','Outstanding items',true),f('actions','Who is responsible and next dates',true),f('acknowledgement','Acknowledgement status')]}]}
 ]
};

const consumers=['domestic-contract','maintenance-contract','callout-contract'];
const parties=group('Contract parties',f('trader','Full legal business name / trading name',false,true),choice('entity','Business structure',['Sole trader','Limited company','Partnership','Other']),f('traderAddress','Business address for correspondence and complaints',true,true),f('companyNumber','Company registration number (if applicable)'),f('traderEmail','Business email',false,true),f('traderPhone','Business telephone',false,true),f('customer','Customer full name',false,true),f('customerAddress','Customer correspondence address',true,true),f('customerContact','Customer contact details',false,true),choice('jurisdiction','Work location / legal jurisdiction',['England and Wales','Scotland']));
const scope=group('Scope & specification',f('scope','Work included — each item, location and quantity',true,true,'List numbered tasks, drawings and agreed specifications'),f('exclusions','Work excluded / assumptions',true,true,'State none only if genuinely none'),f('materials','Products, quality, finishes, quantities and who supplies them',true,true),f('attachments','Quote number, version, drawings and specification references',true,true),f('permissions','Planning, building control, landlord and access permissions; responsible party',true,true));
const price=group('Price & payments',choice('priceBasis','Pricing basis',['Fixed quotation','Estimate / agreed rates']),amount('total','Total fixed price / estimated total including applicable VAT'),choice('vatTreatment','VAT treatment',['Not VAT registered','VAT included at applicable rate','Mixed / other VAT treatment']),f('vatBreakdown','VAT breakdown, registration number if applicable',true,true),amount('deposit','Deposit included in total (0 if none)'),f('paymentSchedule','Payment stages, amounts, milestones and due dates',true,true,'Include deposit and remaining balance; explain any allowance or agreed rate'),f('paymentMethod','Accepted payment methods and payment contact',true,true));
const paymentStages=group('Payment schedule amounts',f('depositDue','When the deposit becomes due (or no deposit)',true,true),...Array.from({length:4},(_,i)=>{const n=i+1;return [amount('stage'+n+'Amount','Stage '+n+' amount including applicable VAT',false),f('stage'+n+'Trigger','Stage '+n+' milestone / due date',true)];}).flat(),amount('finalAmount','Final payment including applicable VAT'),f('finalTrigger','Final payment milestone / due date',true,true));
const programme=group('Programme & responsibilities',date('start','Proposed start date',true),date('end','Target completion date',true),f('programme','Working hours, access, dependencies and milestones',true,true),f('customerDuties','Customer arrangements: access, utilities, belongings and pets',true,true),f('siteDuties','Protection, supervision, safety, waste and making good',true,true),f('insurance','Insurance provider / policy reference and relevant qualifications',true,true),f('handover','Inspection, snagging, manuals and required certificates',true,true));
const cancel=group('Cancellation & early start',choice('salesChannel','How the agreement is made',['At business premises','Distance (online / phone)','Off premises (e.g. customer home)']),choice('supplyType','Contract supply',['Services only','Goods with installation / services']),choice('earlyStart','Starting within any applicable cancellation period',['Not requested — wait until applicable period ends','Customer request to be obtained separately']),f('returnArrangements','Goods collection / return arrangements and costs if applicable; otherwise explain',true,true),f('cancellationContact','Cancellation email and postal address',true,true));
const remedies=group('Changes, complaints & aftercare',f('changeProcedure','Who may approve changes and how price/time approval is recorded',true,true),f('cover','Workmanship guarantee offered, duration, claim contact and terms (or none)',true,true),f('complaints','Complaints contact and response process; applicable ADR scheme if any',true,true),f('termination','Agreed notice, payment for work properly performed and fair cancellation arrangements',true,true),f('additional','Other agreed terms; cannot override statutory rights',true));
const acceptance=group('Agreement & signatures',f('traderSignatory','Business representative and position',false,true),f('customerSignatory','Customer name for signature',false,true),f('agreementVersion','Agreement / revision number',false,true));
function doc(id,title,subtitle,tag,intro,groups,signature=false){return {id,title,subtitle,tag,intro,groups:[common,...groups],signature};}
function contract(id,title,subtitle,extra=[]){return {...doc(id,title,subtitle,'PROPOSED CONTRACT','Editable consumer agreement for straightforward domestic work in Great Britain. Complex construction, new builds and substantial conversions need specialist legal terms.',[parties,scope,...extra,price,paymentStages,programme,cancel,remedies,acceptance],true),contract:true};}
const specialist=[
 contract('domestic-contract','Domestic repairs & installation contract','Scope, price, payment stages, changes and handover'),
 contract('maintenance-contract','Maintenance service agreement','Scheduled visits, exclusions, frequency and renewal',[
 group('Service schedule',f('assets','Equipment / assets and serial numbers',true,true),f('frequency','Visit frequency, planned dates and service duration',true,true),f('includedService','Included servicing, parts and consumables',true,true),f('response','Breakdown response targets, call-out charges and limits',true,true),f('renewal','Term, expiry, renewal and notice arrangements',true,true))]),
 contract('callout-contract','Call-out & fault-finding agreement','Attendance, diagnostic charges and repair approval',[
 group('Attendance & authority',f('fault','Reported fault and requested attendance',true,true),amount('calloutFee','Attendance / diagnostic fee including applicable VAT'),f('chargeBasis','Included diagnostic time, hourly rates, parts and out-of-hours charges',true,true),f('authority','Authorised spending limit and further approval procedure',true,true),f('urgentRequest','If relying on urgent repair exception: specific customer request and essential scope; otherwise state not relied on',true,true))]),
 doc('commercial-work-order','Commercial / subcontract work order','Scope schedule for an existing business-to-business contract','WORK ORDER DRAFT','Schedule to an existing signed contract, not a standalone construction contract. Payment notices, adjudication, CIS, retention and statutory obligations require specialist review.',[
 group('Parties & parent contract',f('trader','Supplier / subcontractor legal name and address',true,true),f('customer','Main contractor / business legal name and address',true,true),f('original','Signed parent contract reference, date and precedence',true,true),f('siteContact','Site manager and authorised contact',false,true)),scope,
 group('Commercial details',amount('total','Order value / estimate excluding VAT'),f('tax','VAT / reverse charge and CIS treatment to be checked',true,true),f('paymentSchedule','Parent contract payment applications, notices, due dates and retention',true,true),f('changeProcedure','Variation authority under parent agreement',true,true)),programme,acceptance],true),
 doc('early-start','Customer request to start work early','Separate express early-start request','CUSTOMER REQUEST','Use only where the customer freely requests an early start after receiving cancellation information. Not a blanket waiver of consumer rights.',[
 group('Agreement & parties',f('trader','Business and cancellation contact',true,true),f('customer','Customer name and address',true,true),f('original','Contract reference and version',false,true),date('contractDate','Contract date',true),choice('supplyType','Contract supply',['Services only','Goods with installation / services'])),
 group('Customer request',date('start','Requested early start date',true),f('scope','Specific services requested within cancellation period',true,true),f('chargeBasis','Agreed basis for proportionate charges if cancellation occurs',true,true),f('notice','Reference / date of cancellation information supplied on a durable medium',true,true),f('customerSignatory','Customer name for signature',false,true),f('traderSignatory','Business representative',false,true))],true),
 doc('cancellation-notice','Consumer cancellation notice & form','Pre-contract information and printable cancellation form','CANCELLATION INFORMATION','For ordinary consumer distance / off-premises contracts with a cancellation right. Obtain specialist advice for exceptions and unusual supplies.',[
 group('Trader & agreement',f('trader','Business legal name',false,true),f('traderAddress','Postal cancellation address',true,true),f('traderEmail','Cancellation email',false,true),f('original','Contract / quote reference',false,true),choice('supplyType','Contract supply',['Services only','Goods with installation / services']),f('returnArrangements','Goods return address, collection method and return costs where applicable',true,true),f('chargeBasis','Proportionate service charges if early work requested (or not applicable)',true,true))]),
 doc('risk-assessment','Site risk assessment','Hazards, people at risk, controls and action owners','RISK ASSESSMENT DRAFT','A competent person must complete and review this site-specific assessment; prompts are not safety approval.',[
 group('Assessment details',f('trader','Employer / contractor',false,true),f('assessor','Competent assessor and role',false,true),f('scope','Tasks, equipment, areas and people exposed',true,true),f('consulted','Workers / other contractors consulted',true,true),date('review','Next review date',true)),
 ...Array.from({length:4},(_,i)=>{const n=i+1;return group('Hazard '+n+(i?' (if applicable)':''),f('hazard'+n,'Hazard and possible harm',true,!i),f('people'+n,'Who may be harmed and how',true,!i),f('controls'+n,'Existing controls; eliminate or reduce risk',true,!i),f('action'+n,'Further action, owner and deadline (or none)',true,!i),choice('residual'+n,'Remaining risk',['Low — reviewed','Medium — further review','High / unacceptable — stop work'],!i))}),
 group('Review & emergency',f('otherHazards','Additional hazards, people, controls, owners and deadlines; attach additional assessment if required',true),f('emergency','Emergency arrangements, first aid, isolation and escalation',true,true),f('monitor','How controls will be checked and communicated',true,true),f('traderSignatory','Competent assessor / reviewer',false,true))],true),
 doc('method-statement','Method statement / safe system of work','Sequence, supervision, controls and emergency plan','METHOD STATEMENT DRAFT','Site-specific plan for competent review before work. Does not authorise work or replace a risk assessment.',[
 group('Work & responsibility',f('trader','Contractor / employer',false,true),f('assessor','Prepared by and competent reviewer',false,true),f('scope','Exact task and boundaries',true,true),f('original','Linked risk assessment reference and revision',false,true),f('competence','Skills, training, supervision, permits and authorisations',true,true)),
 group('Site arrangements',f('equipment','Tools, plant, inspection status and PPE requirements',true,true),f('access','Access, barriers, occupiers and other trade interfaces',true,true),f('controls','Specific controls and verification before work starts',true,true)),
 group('Work sequence',f('sequence','Numbered task sequence and task-specific controls',true,true),f('holdPoints','Hold points, stop-work conditions and who may release them',true,true),f('checks','Completion checks and safe handover',true,true)),
 group('Emergency & review',f('emergency','First aid, emergency contacts, evacuation and incident reporting',true,true),f('waste','Waste, environmental and end-of-shift arrangements',true,true),f('briefing','Worker briefing, acknowledgement and change review',true,true),f('traderSignatory','Competent reviewer',false,true))],true),
 doc('construction-plan','Construction phase plan','Project arrangements, site rules and significant risks','CDM PLAN DRAFT','For construction work in Great Britain; the responsible contractor must ensure the plan is suitable before work. Northern Ireland requirements differ.',[
 group('Project & dutyholders',f('scope','Description, programme and key phases',true,true),f('customer','Client and contact',false,true),f('trader','Contractor / principal contractor',false,true),f('designer','Designer / principal designer and responsibilities if applicable',true,true),f('siteContact','Site supervisor and contact',false,true)),
 group('Management',f('siteRules','Site rules, induction, consultation and coordination',true,true),f('welfare','Welfare, access and occupied-property arrangements',true,true),f('competence','Competence checks and supervision',true,true),f('emergency','Emergency, fire, first aid and reporting arrangements',true,true)),
 group('Significant risks',f('risks','Site-specific risks including applicable Schedule 3 risks and controls',true,true),f('assessments','Linked risk assessments, methods, surveys and permits',true,true),f('monitor','Inspection, monitoring, plan review and changes',true,true),f('handover','Handover safety information / file where required',true,true),f('traderSignatory','Responsible contractor',false,true))],true),
 doc('payment-receipt','Payment receipt','Payment received, invoice, method and balance','PAYMENT RECORD','Record money actually received. Not a VAT invoice or independent proof of cleared funds.',[
 group('Payer & payee',f('trader','Business legal name and address',true,true),f('customer','Payer name',false,true),f('original','Related invoice number',false,true),f('receiptNo','Unique receipt number',false,true)),
 group('Payment',date('paidDate','Date received',true),amount('paidAmount','Amount received'),amount('balance','Remaining balance (0 if fully paid)'),choice('method','Payment method',['Bank transfer','Card','Cash','Cheque','Other']),f('paymentRef','Payment reference (never full card details)'),f('notes','What payment relates to',true,true))]),
 doc('timesheet','Site timesheet','Hours, breaks, approval and agreed rates','TIME RECORD','Record actual hours; approval is not assumed. Does not determine employment status or tax treatment.',[
 group('Worker & supervisor',f('trader','Business / contractor',false,true),f('worker','Worker name',false,true),f('supervisor','Supervisor / approver',false,true),date('start','Period start',true),date('end','Period end',true)),
 group('Time & tasks',f('entries','Dated entries — start, finish, break, net hours and task per day',true,true),f('hours','Total net hours (decimal)',false,true),f('rate','Agreed rate / overtime basis',true,true),f('approval','Approval status / evidence',true,true),f('traderSignatory','Supervisor name for signature',false,true),f('customerSignatory','Worker name for signature',false,true))],true),
 doc('materials-schedule','Materials & procurement schedule','Specification, supplier, quantity and delivery','MATERIALS SCHEDULE','Specify materials and purchasing responsibility before ordering.',[
 group('Procurement',f('trader','Prepared by',false,true),f('scope','Linked specification / drawing revision',true,true),f('materials','Each item: specification, quantity, unit, supplier, price and VAT',true,true),f('delivery','Delivery dates, location, unloading and storage',true,true),f('alternatives','Permitted substitutions and approval',true,true),f('checks','Goods-in inspection, defects and returns',true,true),f('waste','Surplus / disposal responsibilities',true,true))]),
 doc('certificate-register','Certificate & compliance register','Authentic certificates and outstanding documents','REGISTER — NOT A CERTIFICATE','Track documents actually issued by appropriately qualified people. Cannot issue a gas safety record, EIC, EICR, minor works or building compliance certificate.',[
 group('Certificate details',f('trader','Issuer / registered business',false,true),f('customer','Responsible customer / dutyholder',false,true),choice('certificateType','Certificate being tracked',['Landlord gas safety record','Electrical installation certificate','Minor electrical installation works certificate','Electrical installation condition report','Building regulations compliance','Other']),f('certificateRef','Authentic certificate number / file reference',false,true),f('competence','Issuer qualification, registration and verification reference',true,true),date('issued','Actual issue date',true),date('review','Next inspection / review if applicable'),f('outstanding','Limitations, outstanding actions or missing documents',true,true))])
];
const schedules=[
 ['plumbing-spec','Plumbing & heating specification','Pipework, fixtures, system details and checks','Existing system, appliance / fixture models, pipe routes, sizes and condition','Isolation, supply, drainage, commissioning and qualified work requirements'],
 ['electrical-spec','Electrical work specification','Circuits, accessories and certification responsibilities','Existing installation, circuit references, load / design requirements and equipment','Competent electrical design, isolation, inspection, testing and applicable certificates'],
 ['roofing-spec','Roofing & exterior specification','Roof area, covering, access and protection','Roof type, area, covering, substrate, flashing and drainage condition','Scaffold / access, weather protection, waste, making good and inspection'],
 ['decorating-spec','Painting & decorating specification','Preparation, finish, colours and coats','Rooms, surfaces, condition, preparation, product, colour and sheen','Protection, coats, drying constraints, finish checks and cleanup'],
 ['kitchen-bath-spec','Kitchen & bathroom specification','Layouts, fixtures, services and finishes','Drawings, units, fixtures, waterproofing, finishes and product schedule','Service connections, competent specialist responsibilities, tolerances, testing and handover'],
 ['landscape-spec','Landscaping & groundwork specification','Levels, materials, drainage and boundaries','Measurements, boundaries, levels, surfacing, plants and material specification','Underground services, access, drainage, disposal and aftercare']
].map(([id,title,subtitle,details,checks])=>doc(id,title,subtitle,'TRADE SPECIFICATION','Schedule to a suitable contract. Do not infer site conditions or certify regulated work.',[
 group('Parties & reference',f('trader','Business',false,true),f('customer','Customer',false,true),f('original','Related agreement / drawing reference',false,true)),
 group('Specialist details',f('specification',details,true,true),f('scope','Included work and quantities',true,true),f('exclusions','Exclusions and assumptions',true,true),f('materials','Product schedule and supply responsibilities',true,true),f('checks',checks,true,true)),
 group('Agreement & handover',f('programme','Timescale, access and dependencies',true,true),f('acceptanceCriteria','Agreed finish, inspection and snagging criteria',true,true),f('traderSignatory','Business representative',false,true),f('customerSignatory','Customer representative',false,true))],true));
// The same trade schedule can be attached to an existing agreement or included in a full consumer contract.
const tradeFields={
 'plumbing-spec':[f('systemType','System type, existing condition and compatibility requirements',true,true),f('fixtures','Fixture schedule by room: make, model, size, finish and responsibility',true,true),f('connections','Water, heating, drainage and isolation boundaries; exclusions for concealed services',true,true),f('commissioning','Agreed flushing, testing, commissioning and handover records where applicable',true,true),f('regulatedWork','Gas, unvented hot water or other regulated work — qualified person and evidence, or not in scope',true,true)],
 'electrical-spec':[f('circuits','Circuit / distribution board schedule, locations and accessories required',true,true),f('design','Design responsibility, load requirements and existing supply limitations',true,true),f('accessoryFinish','Accessory make, rating, finish and customer approval',true,true),f('testing','Inspection, testing and applicable BS 7671 / building regulation documents to be issued by competent person',true,true),f('makingGood','Chasing, making good, decoration and excluded circuits / equipment',true,true)],
 'roofing-spec':[f('roofAreas','Roof elevations, dimensions, covering type, substrate and affected areas',true,true),f('weatherproofing','Coverings, flashings, gutters, ventilation and weatherproofing specification',true,true),f('temporary','Scaffold / access responsibility, temporary protection and weather delays',true,true),f('concealed','Treatment of concealed damage, structural defects or asbestos concerns; variation required',true,true),f('inspectionEvidence','Inspection evidence, workmanship / manufacturer cover and handover',true,true)],
 'decorating-spec':[f('surfaces','Rooms / surfaces, measurements and condition by area',true,true),f('preparation','Agreed preparation, repairs, sanding / protection and excluded defects',true,true),f('finishSchedule','Product, colour code, sheen and agreed coats by surface',true,true),f('sample','Sample approval, drying time and access restrictions',true,true),f('finishCheck','Agreed finish inspection, cleanup and touch-up arrangements',true,true)],
 'kitchen-bath-spec':[f('layout','Approved layout / drawing revision, measurements and tolerances',true,true),f('productSchedule','Units, appliances, sanitaryware, surfaces and finishes; supplier responsibility',true,true),f('services','Plumbing, drainage, electrical, ventilation and gas specialist responsibilities',true,true),f('wetArea','Wet area waterproofing, tiling, preparation and making good requirements',true,true),f('handoverChecks','Testing, demonstrations, product warranties and applicable certificates',true,true)],
 'landscape-spec':[f('survey','Site measurements, boundaries, existing features, levels and survey references',true,true),f('groundworks','Excavation, sub-base, drainage, concealed services and disposal responsibilities',true,true),f('surfaces','Paving / fencing / planting specification, quantities and finish',true,true),f('permissionsDetail','Boundary, access, planning and drainage permissions; responsible party',true,true),f('aftercareDetail','Establishment, settlement, maintenance, inspection and agreed aftercare',true,true)]
};
for(const schedule of schedules)schedule.groups.splice(3,0,group('Detailed trade schedule',...tradeFields[schedule.id]));
const specialisedContracts=schedules.map(schedule=>{
 const id=schedule.id.replace(/-spec$/,'-contract');
 consumers.push(id);
 const fields=schedule.groups[2].fields.filter(f=>['specification','checks'].includes(f.key));
 return contract(id,schedule.title.replace(/specification$/,'contract'),schedule.subtitle,[group('Trade-specific schedule',...fields,...tradeFields[schedule.id],
  f('tradeAcceptance','Agreed finish, testing and acceptance criteria; documents to supply',true,true),
  f('tradeDependencies','Other trades, access, site assumptions and items needing specialist approval',true,true))]);
});
export const templates={tradesperson:[...specialist,...specialisedContracts,...schedules,...existing.tradesperson],customer:existing.customer};

export function note(id){
 if(consumers.includes(id))return 'Proposed agreement only; statutory consumer rights unaffected. Obtain UK legal review before business use.';
 if(id==='commercial-work-order')return 'Schedule only: does not replace the signed parent contract or statutory payment and adjudication requirements.';
 if(['early-start','cancellation-notice'].includes(id))return 'Cancellation rules depend on actual contract. Provide applicable information before agreement and retain evidence of genuine consent.';
 if(['risk-assessment','method-statement','construction-plan'].includes(id))return 'Competent site-specific review required before starting work. No automatic approval.';
 if(id==='variation')return 'No change authorised merely by generating this document. Retain actual customer approval evidence.';
 if(id==='guarantee')return 'Voluntary guarantee is additional to statutory consumer rights; those rights are not restricted.';
 if(['inspection','completion','service','certificate-register'].includes(id))return 'General record only — not a statutory safety or compliance certificate.';
 return 'Verify details, supporting records and actual approvals before relying on this document.';
}
export function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
const str=(v,k)=>typeof v?.[k]==='string'?v[k].trim():'';
const cents=s=>/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):null;
export function validateDocument(t,values,onlyGroup=null){
 if(!t)return ['Choose a document.'];
 const errors=[],v=k=>str(values,k);
 for(const g of onlyGroup?[onlyGroup]:t.groups)for(const f of g.fields){
  const s=v(f.key);if(f.required&&!s){errors.push('Complete '+f.label);continue;}if(!s)continue;
  if(s.length>(f.multi?4000:500))errors.push(f.label+' is too long');
  if(f.date&&!validDate(s))errors.push('Enter a real date for '+f.label+' (YYYY-MM-DD)');
  if(f.options&&!f.options.includes(s))errors.push('Choose an option for '+f.label);
  if(f.amount&&cents(s)===null)errors.push('Enter a non-negative GBP amount for '+f.label);
 }
 if(onlyGroup)return errors;
 if(v('start')&&v('end')&&v('end')<v('start'))errors.push('End date must not precede start date.');
 if(v('deposit')&&v('total')&&cents(v('deposit'))>cents(v('total')))errors.push('Deposit cannot exceed total.');
 if(consumers.includes(t.id)){
  if(v('entity')==='Limited company'&&!v('companyNumber'))errors.push('Enter company registration number.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('traderEmail')))errors.push('Enter valid business email.');
  for(let i=1;i<=4;i++){const a=v('stage'+i+'Amount'),trigger=v('stage'+i+'Trigger');if(Boolean(a)!==Boolean(trigger))errors.push('Complete both amount and milestone for payment stage '+i+'.');}
  const amounts=['deposit','stage1Amount','stage2Amount','stage3Amount','stage4Amount','finalAmount'].map(k=>v(k)?cents(v(k)):0);
  if(v('priceBasis')==='Fixed quotation'&&cents(v('total'))!==null&&amounts.every(x=>x!==null)&&amounts.reduce((a,b)=>a+b,0)!==cents(v('total')))errors.push('Deposit, staged and final payments must add up exactly to the fixed total.');
  if(v('priceBasis')==='Estimate / agreed rates'&&!v('paymentSchedule'))errors.push('Explain how estimated payments and the final account will be calculated.');

 }
 if(t.id==='callout-contract'&&cents(v('calloutFee'))>cents(v('total')))errors.push('Attendance fee cannot exceed total.');
 if(t.id==='early-start'&&v('start')&&v('contractDate')&&v('start')<v('contractDate'))errors.push('Requested start must not precede agreement date.');
 if(t.id==='variation'&&v('approval')==='Approved'&&(!v('approvalDate')||!v('notes')))errors.push('Record actual approval date and evidence or keep variation pending.');
 if(t.id==='risk-assessment')for(let i=1;i<=4;i++){const ks=['hazard','people','controls','action','residual'].map(k=>k+i);if(ks.some(k=>v(k))&&ks.some(k=>!v(k)))errors.push('Complete every field for hazard '+i+' or leave it blank.');}
 if(t.id==='payment-receipt'&&cents(v('paidAmount'))===0)errors.push('Receipt must record a positive payment received.');
 if(t.id==='timesheet'&&(!/^\d+(?:\.\d{1,2})?$/.test(v('hours'))||Number(v('hours'))<=0||Number(v('hours'))>24*366+1))errors.push('Enter valid total net hours.');
 const chronology=[['payment-receipt','paidDate','date','Received date cannot follow document date.'],['completion','completionDate','date','Actual completion date cannot follow document date.'],['certificate-register','issued','date','Certificate issue date cannot follow document date.'],['certificate-register','issued','review','Next review date cannot precede certificate issue date.'],['risk-assessment','date','review','Next review date cannot precede assessment date.'],['service','date','nextVisit','Suggested next service cannot precede document date.'],['variation','approvalDate','date','Actual approval date cannot follow document date.']];
 for(const [id,earlier,later,message] of chronology)if(t.id===id&&validDate(v(earlier))&&validDate(v(later))&&v(earlier)>v(later))errors.push(message);
 if(t.id==='timesheet'){
  const calculated=timesheetSummary(v('entries'),v('start'),v('end'));
  if(calculated.periodMinutes!==null&&Number(v('hours'))>Math.round(calculated.periodMinutes*100/60)/100)errors.push('Total net hours exceed actual elapsed time in the UK calendar period.');
  if(!calculated.invalidCalculated&&!calculated.overlap&&!calculated.outside&&calculated.entries.length&&calculated.unverified&&Number(v('hours'))<calculated.hours)errors.push('Total net hours cannot be below the calculated shifts. Review your manual rows.');
  if(calculated.invalidCalculated)errors.push('Review invalid calculated time entries before preparing this timesheet.');
  if(calculated.overlap)errors.push('Recorded timesheet shifts overlap.');if(calculated.outside)errors.push('Recorded shifts fall outside the timesheet period.');
  if(calculated.complete&&Number(v('hours'))!==calculated.hours)errors.push('Total net hours do not match the calculated entries.');
 }

 return [...new Set(errors)];
}
export function restoreValues(t,payload,today){
 const input=payload&&typeof payload==='object'?payload:{},out={date:today},aliases={title:'job',cost:'addedCost',work:'activities',priority:'severity'};
 for(const field of t.groups.flatMap(g=>g.fields)){const val=input[field.key]??input[aliases[field.key]];if(typeof val==='string'&&field.key!=='date')out[field.key]=val.slice(0,field.multi?4000:500);}
 if(t.id==='variation'){out.approval='Pending';delete out.approvalDate;delete out.notes;}
 return out;
}
export const webPresetId=id=>id==='job'?'job-sheet':id==='brief'?'job-brief':id;
const cancellationTerms=v=>[
 {title:'Cancellation information',body:[
 'Where a statutory cancellation right applies to a distance or off-premises agreement, you may cancel without giving a reason within the applicable period. For services only this is normally 14 days after the agreement is made. For goods supplied with installation it normally runs until 14 days after receipt of the last goods. Exceptions and extended periods may apply.',
 'Send a clear cancellation statement to the business at the cancellation contact in this document. You may use the form below, but it is not compulsory.',
 'Where applicable, reimbursement is made without undue delay and normally within 14 days of the relevant cancellation or return event, using the original payment method unless otherwise agreed. Goods return obligations and lawful deductions depend on the circumstances and information provided.',
 'Work within the cancellation period requires a separate express customer request. Where legally permitted, cancellation after that request may require proportionate payment for services actually supplied. A services-only contract may lose its cancellation right after full performance only if statutory conditions, including the required acknowledgement, are met. This does not remove goods cancellation rights.',
 'The specifically requested urgent repair or maintenance exception is limited to that urgent work and necessary replacement parts. Additional work or goods may retain cancellation rights. A call-out is not automatically exempt.']},
 {title:'Cancellation form (optional)',body:['To: '+(str(v,'cancellationContact')||[str(v,'trader'),str(v,'traderAddress'),str(v,'traderEmail')].filter(Boolean).join(', ')),'I/We give notice that I/we cancel my/our contract for the following goods or services: __________________________','Ordered on / received on: __________________________','Consumer name(s): __________________________','Consumer address: __________________________','Signature (only if sent on paper): __________________________','Date: __________________________']}
];
export function clauses(t,v){
 if(consumers.includes(t.id))return [
 {title:'Core agreement terms',body:[
 'The contractor will carry out the agreed scope with reasonable care and skill, supply agreed goods of the required quality and comply with applicable legal requirements. The customer will provide agreed access and pay the agreed price in accordance with the payment schedule.',
 'An estimate is not a fixed quotation. Explain the basis of any revision and obtain the customer’s agreement to changes in scope, price or programme before additional chargeable work. A variation document alone does not authorise extra charges.',
 'If concealed or unsafe conditions, supply delays or events outside either party’s reasonable control affect work, notify the other party promptly, explain the effect and agree a fair revised programme or scope. Do not proceed with unsafe work.',
 'At completion explain outstanding items, supply agreed records and arrange reasonable remedial work where required. Voluntary guarantees are additional to legal rights. Nothing excludes statutory consumer remedies, including applicable repeat performance or price reduction, or liability that cannot lawfully be excluded.',
 'Raise concerns promptly and allow a reasonable opportunity to resolve them. Ending the agreement and payments or refunds must comply with applicable law. No automatic deposit forfeiture or blanket non-refundable charge applies.']},...(str(v,'salesChannel')==='At business premises'?[]:cancellationTerms(v))];
 if(t.id==='early-start')return [{title:'Customer declaration — sign only if freely requested',body:['I expressly request that the specific services described above begin before the applicable cancellation period ends. I have received applicable cancellation information and understand that, if I cancel, I may be liable for a proportionate amount for services supplied where the law permits. For a services-only contract I acknowledge that the cancellation right may be lost once the service is fully performed if statutory conditions are met. This is not a waiver of other statutory rights or goods cancellation rights.']}];
 if(t.id==='cancellation-notice')return cancellationTerms(v);
 if(t.id==='risk-assessment'&&[1,2,3,4].some(i=>str(v,'residual'+i)==='High / unacceptable — stop work'))return [{title:'STOP WORK — review required',body:['One or more residual risks are unacceptable. Do not start or continue affected work until suitable controls are implemented and a competent person reassesses the risks.']}];
 if(t.id==='guarantee')return [{title:'Statutory rights',body:['This voluntary workmanship guarantee does not affect statutory rights or remedies.']}];
 return [];
}
export function signatureLabels(t){if(!t.signature)return [];if(['risk-assessment','method-statement','construction-plan'].includes(t.id))return ['Competent reviewer — signature and date'];if(t.id==='timesheet')return ['Worker — signature and date','Supervisor — signature and date'];return ['Business representative — signature and date','Customer / other party — signature and date'];}
const byId=id=>templates.tradesperson.find(t=>t.id===id);
const add=(id,title,...fields)=>byId(id).groups.push(group(title,...fields));
add('job','Attendance & authorisation',f('technician','Attending technician',false,true),f('arrival','Arrival / departure and chargeable hours',false,true),f('authority','Authorised scope / cost limit and reference',true,true),f('condition','Condition on arrival and limitations',true,true),f('checks','Actual checks and outcome; further action',true,true));
add('inspection','Inspection basis & evidence',f('method','Inspection method and scope limits',true,true),f('equipment','Instrument ID and calibration if relevant',true),f('defectRefs','Defect reference, location, severity, evidence and recommended action per item',true,true),f('unsafe','Immediate safety concerns and action actually taken',true,true));
add('completion','Completion details',date('completionDate','Actual completion date',true),f('documents','Documents, instructions and authentic certificate references supplied',true,true),f('actions','Outstanding actions, owner and target date (or none)',true,true));
add('service','Asset & service history',f('model','Make, model, serial and asset location',true,true),f('measurements','Actual readings / checks, limits and reference procedure; no invented results',true,true),f('unsafe','Defects, unsafe conditions and action taken (or none observed)',true,true));
const variation=byId('variation');variation.groups[3].fields=variation.groups[3].fields.map(x=>x.key==='approval'?choice('approval','Customer approval status',['Pending','Approved','Declined']):x);
add('variation','Price & programme record',f('variationNo','Variation number / revision',false,true),f('beforePrice','Original contract price including VAT status',false,true),f('afterPrice','Revised contract price including VAT status',false,true),f('changeDates','Revised milestones / completion and impact on other trades',true,true));
add('guarantee','Guarantee administration',f('providerAddress','Provider correspondence address',true,true),f('territory','Territorial scope and transferability',true,true),f('response','Claim evidence, response arrangements and remedy offered',true,true));

export const documentCategories=['Contracts & agreements','Safety & compliance','Trade specifications','Job & business records'];
export function documentCategory(id){
 if(['domestic-contract','maintenance-contract','callout-contract','commercial-work-order','early-start','cancellation-notice','variation','guarantee'].includes(id))return documentCategories[0];
 if(['risk-assessment','method-statement','construction-plan','certificate-register'].includes(id))return documentCategories[1];
 if(id.endsWith('-spec'))return documentCategories[2];
 if(id.endsWith('-contract'))return documentCategories[0];
 return documentCategories[3];
}
export function presetKinds(id){return id==='job'||id==='job-sheet'?['job','job-sheet']:id==='brief'||id==='job-brief'?['brief','job-brief']:[id];}
export function documentFieldText(field,values){
 const value=str(values,field.key);
 if(field.amount&&cents(value)!==null)return '£'+(cents(value)/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
 if(field.date&&validDate(value))return new Date(value+'T12:00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:'UTC'});
 return value;
}
export function documentText(t,v){
 return [t.title,'DRAFT — REVIEW BEFORE SHARING',t.intro,...t.groups.flatMap(g=>[g.title,...g.fields.filter(f=>str(v,f.key)).map(f=>f.label+': '+documentFieldText(f,v))]),...clauses(t,v).flatMap(s=>[s.title,...s.body]),...signatureLabels(t).map(s=>s+' __________________________'),note(t.id),'Template '+VERSION].join('\n\n');
}

export function paymentProgress(t,v){
 if(!t?.contract)return null;
 const total=cents(str(v,'total'));if(total===null)return null;
 const keys=['deposit','stage1Amount','stage2Amount','stage3Amount','stage4Amount','finalAmount'];
 const amounts=keys.map(k=>str(v,k)?cents(str(v,k)):0);
 if(amounts.some(x=>x===null))return null;
 const allocated=amounts.reduce((a,b)=>a+b,0);
 return {total:total/100,allocated:allocated/100,remaining:(total-allocated)/100,fixed:str(v,'priceBasis')==='Fixed quotation'};
}
export function cleanDraftValues(t,payload){
 const input=payload&&typeof payload==='object'?payload:{},out={};
 for(const field of t.groups.flatMap(g=>g.fields)){
  const val=input[field.key];
  if(typeof val==='string')out[field.key]=val.slice(0,field.multi?4000:500);
 }
 return out;
}
