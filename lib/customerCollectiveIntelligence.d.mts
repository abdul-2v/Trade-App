type GroupDraft={trade:string;service:string;area:string;window:string;target:string};
type Group={status:string;closes_at:string;member_count:number;target_homes:number};
type Offer={price_per_home:unknown;includes_vat:boolean;earliest_date?:string|null;status:string;terms:string};
export function validateCustomerCollective(draft:GroupDraft,owner:string):{organiser_id:string;trade:string;service:string;area_label:string;desired_window:string|null;target_homes:number};
export function groupProgress(group:Group,now?:number):{valid:boolean;remaining:number|null;percent:number|null;open:boolean};
export function groupStatus(group:{status:string;closes_at:string},now?:number):string;
export function collectiveCustomerOffer(offer:Offer,today?:string):{pence:number|null;active:boolean;priceKnown:boolean;vatKnown:boolean;dateState:string;canEnquire:boolean};
export function draftCollectiveEnquiry(group:{service:string;area_label:string},offer:Offer):string;

export function containsCollectivePrivateDetails(value:string):boolean;

export function collectiveMessageFingerprint(text:string):string;
