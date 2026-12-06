type JobIdentity = {id:string;status:string;accepted_tradesperson_id:string|null};
type OfferIdentity = {id:string;status:string};

export const activeUrgentAssignmentStatuses = ['matched','en_route','arrived'];
export const activeMarketAssignmentStatuses = ['accepted','en_route','arrived','in_progress'];
export const assignedJobReadLimit = 100;

/**
 * The job, not an offer, is the source of truth for an active assignment.
 * Older or website-created assignments can exist without an offer row.
 */
export function mergeAssignedJobRows<Job extends JobIdentity, Offer extends OfferIdentity>({
  owner, statuses, offerableStatuses, assigned, offeredJobs, offers, reference,
}:{
  owner:string;statuses:readonly string[];offerableStatuses:readonly string[];assigned:readonly Job[];offeredJobs:readonly Job[];
  offers:readonly Offer[];reference:(offer:Offer)=>string;
}):Array<{job:Job;offer:Offer|null;offerStatus:string}> {
  const active = (job:Job) => job.accepted_tradesperson_id===owner && statuses.includes(job.status);
  const jobsById = new Map(assigned.filter(active).map(job=>[job.id,job]));
  // These were read after the assignment query. Prefer the later snapshot when
  // a job covered by an offer was updated or closed during reconciliation.
  for(const job of offeredJobs) jobsById.set(job.id,job);
  const result = new Map<string,{job:Job;offer:Offer|null;offerStatus:string}>();
  for(const offer of offers){
    const key=reference(offer),job=jobsById.get(key);
    if(!job)continue;
    const assignedHere=active(job);
    const otherTrader=job.accepted_tradesperson_id!=null&&job.accepted_tradesperson_id!==owner;
    const closed=['completed','cancelled','expired'].includes(job.status);
    if(otherTrader)continue;
    if(!assignedHere){
      if(closed){
        // Keep accepted history, plus the original unassigned closed offers.
        if(offer.status!=='accepted'&&job.status==='completed')continue;
      }else if(job.accepted_tradesperson_id!=null||offer.status!=='offered'||!offerableStatuses.includes(job.status)){
        continue;
      }
    }
    const prior=result.get(key);
    if(prior&&(prior.offer?.status==='accepted'||offer.status!=='accepted'))continue;
    result.set(key,{job,offer,offerStatus:assignedHere?'accepted':offer.status});
  }
  for(const assignment of assigned){
    if(!active(assignment)||result.has(assignment.id))continue;
    const job=jobsById.get(assignment.id);
    if(job&&active(job))result.set(job.id,{job,offer:null,offerStatus:'accepted'});
  }
  return [...result.values()];
}

/** Existing cards render non-finite values as unknown, not 0 miles or a guess. */
export function knownJobEstimate(value:unknown):number{
  if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return NaN;
  const number=Number(value);
  return Number.isFinite(number)&&number>=0?number:NaN;
}

/** Keep PostgREST URLs comfortably below proxy limits for long job histories. */
export async function readJobIdPages<Row, Failure>(
  ids:readonly string[],
  request:(chunk:string[])=>PromiseLike<{data:Row[]|null;error:Failure|null}>,
):Promise<{data:Row[];error:Failure|null}> {
  const rows:Row[]=[];
  for(let start=0;start<ids.length;start+=75){
    const {data,error}=await request(ids.slice(start,start+75));
    if(error)return {data:[],error};
    if(data)rows.push(...data);
  }
  return {data:rows,error:null};
}
