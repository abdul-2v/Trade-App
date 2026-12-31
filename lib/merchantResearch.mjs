// Curated merchant facts are a separate dataset; never attach a chain's general
// phone or hours to an individual branch. Branch overrides are exact-id scoped.
const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g,'');
const postcode = value => String(value || '').toUpperCase().match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/)?.[0].replace(/\s/g,'') || '';
const canonical = value => String(value || '').replace(/^osm-(node|way|relation)-/,'$1/');
const fields = ['brand','address','phone','email','website','openingHours','description','delivery'];
const present = value => typeof value === 'string' && !!value.trim() && value !== 'Address not listed';
export function mergeMerchantMissing(primary, fallback) {
 const result={...primary};
 // Same mapped object: use the snapshot only to fill missing data.
 // Never copy data from approximate/fuzzy neighbouring pins.
 for(const field of fields) if(!present(result[field]) && present(fallback[field])) result[field]=fallback[field];
 return result;
}
export function createMerchantResearch(data) {
 const branches=new Map(),branchUrls=new Map();
 const urlKey = value => {try{const u=new URL(value);return u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/$/,'').toLowerCase();}catch{return '';}};
 for (const branch of data.branches || []) {for (const id of branch.ids) branches.set(canonical(id),branch);if(branch.website&&urlKey(branch.website))branchUrls.set(urlKey(branch.website),branch);}
 const brands=new Map(Object.entries(data.brands || {}).map(([name,profile])=>[normalize(name),profile]));
 const brandAliases=new Map([['selco','selcobuilderswarehouse'],['howdens','howdensjoinery'],['tapi','tapicarpets'],['johnstonesdecoratingcentre','johnstones'],['brewersdecoratorcentre','brewers'],['wolseleyplumbparts','wolseley'],['cityelectricalfactors','cef'],['mkm','mkmbuildingsupplies'],['hiq','hiqtyresautocare'],['nationaltyres','nationaltyresandautocare'],['nationaltyresautocare','nationaltyresandautocare'],['crowndecoratingcentres','crowndecoratingcentre'],['electriccentre','electriccenter'],['ststyrepros','tyrepros'],['denmanselectricalsupplies','denmans'],['denmanselectricalwholesalers','denmans'],['denmanselectrical','denmans'],['formula1autocentre','formulaoneautocentres'],['f1autocentre','formulaoneautocentres']]);
 const brandFor = value => brands.get(brandAliases.get(normalize(value)) || normalize(value));
 return function profile(supplier) {
  const direct=branches.get(canonical(supplier.id));
  const pc=postcode(supplier.address);
  const urlMatch=branchUrls.get(urlKey(supplier.website));
  const candidate=direct||(pc&&pc===postcode(urlMatch?.postcode)?urlMatch:null);
  // A changed OSM object may be repurposed; refuse if name or postcode conflicts.
  const name=normalize(supplier.name);
  const branchName=normalize(candidate?.name);
  const matchingName=name===branchName || (candidate?.nameAliases||[]).some(alias=>normalize(alias)===name) || ((direct||pc===postcode(candidate?.postcode)) && name.startsWith(branchName) && branchName.length>=5);
  const matchingPostcode=!pc||pc===postcode(candidate?.postcode)||Boolean(direct&&(candidate?.legacyPostcodes||[]).some(previous=>postcode(previous)===pc));
  const branch=candidate&&matchingName&&matchingPostcode?candidate:null;
  const brand=brandFor(supplier.name)||brandFor(supplier.brand)||brandFor(branch?.name);
  const result={...supplier};
  if(branch) for(const field of fields) if(present(branch[field])) result[field]=branch[field];
  if(brand) {
   if(!present(result.description)) result.description=brand.description;
   if(!present(result.website) && present(brand.website)) {result.website=brand.website;result.websiteScope='Brand website';}
   if(brand.statusNotice) {result.statusNotice=brand.statusNotice;result.statusSource=brand.source;}
  }
  if(branch?.statusNotice){result.statusNotice=branch.statusNotice;result.statusSource=branch.source;}
  if(branch?.isClosed){
   result.isClosed=true;
   // Do not advertise an old phone, email or usual hours for an officially closed location.
   result.phone=undefined;result.email=undefined;result.openingHours=undefined;result.delivery=undefined;
  }
  result.researchedProducts=[...new Set([...(branch?.products||[]),...(brand?.products||[])])];
  result.productScope=branch?.products&&brand?.products?'mixed':branch?.products?'branch':brand?.products?'brand':undefined;
  result.deliveryNote=result.isClosed?undefined:branch?.deliveryNote || (result.delivery?undefined:brand?.delivery);
  result.deliveryScope=branch?.deliveryNote?'branch':result.deliveryNote?'brand':undefined;
  result.branchSource=branch?.source;
  result.brandSource=brand?.source;
  result.researchDate=branch?.checkedAt || data.checkedAt;
  return result;
 };
}
