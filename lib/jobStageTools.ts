export const stages=[
 ['posted','Request posted','Looking for a tradesperson'],
 ['offer','Offer received','An offer is ready to inspect'],
 ['quote','Quote awaiting decision','Scope and price are ready for review'],
 ['visit','Visit time proposed','The suggested time still needs confirming'],
 ['booked','Booked','An appointment is confirmed'],
 ['en_route','On the way','An estimated arrival has been shared'],
 ['arrived','Arrived','Site access and the agreed scope are next'],
 ['in_progress','In progress','Work is underway'],
 ['completed','Completed','Work is ready for handover'],
 ['invoice','Invoice due','Deposit received; balance outstanding'],
 ['paid','Paid / aftercare','A receipt and aftercare information are available'],
 ['cancelled','Cancelled','The request was closed before work started'],
 ['expired','Expired','The offer window closed without a booking'],
] as const;
export type JobStage=(typeof stages)[number][0];
export type JobDocumentTarget={id:string;kind:'job'|'urgent';title:string;appointmentStart?:string};
export type JobRole='customer'|'tradesperson';
export type StageTool='firstFix'|'offers'|'quotes'|'appointment'|'scope'|'materials'|'handover'|'invoice'|'review'|'diary'|'route'|'rams'|'followup'|'request';
type Action={key:StageTool;label:string;hint:string};
const copy:Record<StageTool,[string,string]> = {
 firstFix:['FirstFix repair brief','Prepare the issue, photos and access notes.'],
 offers:['Job offer','Read the trade, scope and offer details.'],
 quotes:['Quotes','Review scope, pricing and the deposit.'],
 appointment:['Appointment','Check confirmed time and access notes.'],
 scope:['Agreed scope','Review included work and exclusions.'],
 materials:['Materials checklist','Check what is ready and what is still needed.'],
 handover:['Handover / snag list','Record checks and anything still to sort.'],
 invoice:['Invoice / receipt','Check the invoice breakdown and payment status.'],
 review:['Review the work','See the completed job and aftercare notes.'],
 diary:['Diary','Check the slot and plan the next visit.'],
 route:['Journey details','Check ETA, site access and the example route.'],
 rams:['Job paperwork','Review the job-specific risk assessment and handover.'],
 followup:['Follow-up','Review the next action, without sending anything.'],
 request:['Job brief','Look at the previous scope before making another request.'],
};
const roleTools:Record<JobRole,Record<JobStage,StageTool[]>>={
 customer:{
  posted:['firstFix','request'],offer:['offers','quotes'],quote:['quotes','scope'],visit:['appointment','quotes'],booked:['appointment','firstFix','quotes'],
  en_route:['route','appointment'],arrived:['appointment','scope'],in_progress:['scope','handover'],
  completed:['handover','review','invoice'],invoice:['invoice','handover'],paid:['invoice','review'],
  cancelled:['request','firstFix'],expired:['request','firstFix'],
 },
 tradesperson:{
  posted:['request','quotes'],offer:['offers','quotes'],quote:['quotes','materials'],visit:['diary','scope'],booked:['diary','materials'],
  en_route:['route','diary'],arrived:['scope','rams'],in_progress:['materials','rams'],
  completed:['handover','invoice'],invoice:['invoice','followup'],paid:['invoice','followup'],
  cancelled:['request','diary'],expired:['request','quotes'],
 },
};
export function stageActions(role:JobRole,stage:JobStage):Action[]{
 return roleTools[role][stage].map(key=>{
  const [label,hint]=copy[key];
  return {key,label,hint};
 });
}
// only real, reachable destinations are advertised in live details
export function liveStage(status:string):JobStage|null {
 switch(status){
  case 'accepted':case 'matched':return 'booked';
  case 'searching':return 'posted';
  case 'posted':case 'en_route':case 'arrived':case 'in_progress':case 'completed':case 'cancelled':case 'expired':return status;
  case 'offered':return 'offer';
  default:return null;
 }
}
export const demoJob={reference:'DEMO-1042',title:'Kitchen tap replacement',location:'Leicester',customer:'Sam Taylor',trade:'Cedar Plumbing',slot:'Tue 15 December · 10:00–11:30 GMT',estimate:'Approximately 18 min',labour:15000,parts:1995,quantity:2,vatRate:20,deposit:5000} as const;
export const subtotal=demoJob.labour+demoJob.parts*demoJob.quantity;
export const vat=Math.round(subtotal*demoJob.vatRate/100);
export const total=subtotal+vat;
export const balance=total-demoJob.deposit;
export const gbp=(pence:number)=>'£'+(pence/100).toFixed(2);
