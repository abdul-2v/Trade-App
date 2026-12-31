// Directory data is not a live merchant account. Never infer stock or driver availability.
const clean=(v,max=400)=>typeof v==='string'?v.trim().slice(0,max):'';
export function safeMerchantWebsite(value){
 try{const raw=clean(value);const candidate=/^(?:www\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:[/?#]|$)/i.test(raw)?'https://'+raw:raw;const url=new URL(candidate);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';}catch{return '';}
}
export function merchantPhone(value){
 const label=clean(value,80).split(';')[0].trim();
 const dial=label.replace(/[\s().-]/g,'');
 return /^\+?\d{7,18}$/.test(dial)?{label,href:'tel:'+dial}:null;
}
export function merchantEmail(value){
 const email=clean(value,160).split(';')[0].trim();
 return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)?email:'';
}
export function merchantFields(tags={}){
 return {
  phone:(merchantPhone(tags['contact:phone'])||merchantPhone(tags.phone))?.label||undefined,
  email:(merchantEmail(tags['contact:email'])||merchantEmail(tags.email))||undefined,
  website:(safeMerchantWebsite(tags['contact:website'])||safeMerchantWebsite(tags.website))||undefined,
  openingHours:clean(tags.opening_hours)||undefined,
  description:clean(tags.description,800)||undefined,
  delivery:tags.delivery==='yes'?'yes':tags.delivery==='no'?'no':undefined,
 };
}
const labels={
 Plumber:'Plumbing supplies',Heating:'Heating supplies','Gas Engineer':'Gas & heating supplies',
 Electrician:'Electrical supplies',Builder:'Building materials',Locksmith:'Locks & security',
 Carpenter:'Carpentry supplies',Roofer:'Roofing supplies','Multi-trade':'General trade supplies',
 Mechanic:'Vehicle parts & services',Engineer:'Engineering supplies',Handyman:'DIY & repair supplies',
 'Painter & Decorator':'Paint & decorating',Plasterer:'Plastering supplies',Tiler:'Tiling supplies',
 Bricklayer:'Brickwork supplies',Landscaper:'Landscaping supplies',Groundworker:'Groundworks supplies',
 Glazier:'Glazing supplies','Flooring Fitter':'Flooring supplies','Drainage Engineer':'Drainage supplies',
 'HVAC Engineer':'Ventilation & cooling',Welder:'Welding supplies',Joiner:'Joinery supplies',
 'Appliance Repair':'Appliance parts & repairs',Other:'Other trade supplies',
};
export function merchantCategories(kinds=[],general=false){
 const items=Array.isArray(kinds)?kinds.filter(k=>Object.prototype.hasOwnProperty.call(labels,k)).map(k=>labels[k]):[];
 // Broad general-purpose directory entries are not proof of stock in every category.
 return [...new Set(general&&items.length>10?['General trade supplies','Tools & hardware']:items.length?items:general?['General trade supplies']:['Specialist supplies'])];
}
export function merchantDelivery(value){
 return value==='yes'?'Delivery listed · contact branch to confirm':value==='no'?'Delivery listed as unavailable':'Delivery availability not published';
}
export function merchantOsmId(value){
 const match=String(value||'').match(/^(?:osm-)?(node|way|relation)[/-](\d{1,18})$/);
 return match?'osm-'+match[1]+'-'+match[2]:'';
}
