// Only self-authored presentation content. Trust, rating and availability are
// deliberately absent: those remain server-backed fields on the trade profile.
export const STOREFRONT_THEMES={signature:'#0F2A30',forest:'#215744',navy:'#233F60',clay:'#863F2C',slate:'#434B58'};
export const STOREFRONT_LAYOUTS=['classic','showcase'];
export const EMPTY_STOREFRONT={headline:'',accent:'signature',layout:'classic',services:[],experience_years:null,cover_path:null,gallery:[]};
export const STOREFRONT_COLUMNS='user_id,headline,accent,layout,services,experience_years,cover_path,gallery,updated_at';
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
export function isStorefrontMediaPath(path,owner){
 return typeof owner==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner)&&typeof path==='string'&&path.startsWith(owner+'/')&&/^storefront_[a-zA-Z0-9_-]{8,45}\.(jpg|png|webp)$/.test(path.slice(owner.length+1));
}
export function normalizeStorefront(row,owner){
 const r=row??{};
 const services=Array.isArray(r.services)?r.services.slice(0,12).map(s=>({name:clean(s?.name,64),detail:clean(s?.detail,220),price:clean(s?.price,40)})).filter(s=>s.name):[];
 const seen=new Set();
 const gallery=Array.isArray(r.gallery)?r.gallery.slice(0,6).map(p=>({path:p?.path,caption:clean(p?.caption,120)})).filter(p=>isStorefrontMediaPath(p.path,owner)&&!seen.has(p.path)&&seen.add(p.path)):[];
 return {headline:clean(r.headline,100),accent:Object.prototype.hasOwnProperty.call(STOREFRONT_THEMES,r.accent)?r.accent:'signature',layout:STOREFRONT_LAYOUTS.includes(r.layout)?r.layout:'classic',services,experience_years:Number.isInteger(r.experience_years)&&r.experience_years>=0&&r.experience_years<=80?r.experience_years:null,cover_path:isStorefrontMediaPath(r.cover_path,owner)?r.cover_path:null,gallery};
}
export function storefrontPatch(base,current,draft,owner){
 const previous=normalizeStorefront(base,owner),latest=normalizeStorefront(current,owner),wanted=normalizeStorefront(draft,owner);
 const patch={};
 for(const key of Object.keys(wanted)){
  const old=JSON.stringify(previous[key]),before=JSON.stringify(latest[key]),after=JSON.stringify(wanted[key]);
  if(after===old||after===before)continue;
  if(old!==before)throw new Error('This section changed on another device. Reopen the studio and review the latest version before publishing.');
  patch[key]=wanted[key];
 }
 return patch;
}
export function storefrontMedia(row){return [row?.cover_path,...(Array.isArray(row?.gallery)?row.gallery.map(p=>p.path):[])].filter(Boolean);}
