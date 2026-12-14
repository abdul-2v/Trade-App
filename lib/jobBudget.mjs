// Customer proposed budget, not an agreed quote or payment.
export function parseJobBudget(value){
 const text=String(value??'').trim();
 if(!text)return null;
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(text))throw new Error('Enter a valid proposed price in pounds, with up to two decimal places.');
 const amount=Number(text);
 if(!Number.isFinite(amount)||amount<0.01||amount>1000000)throw new Error('Proposed price must be between £0.01 and £1,000,000.');
 return amount;
}

 // Budget choices are distinct from the exact amount used for a price proposal.
export const JOB_BUDGET_RANGES=Object.freeze(['Under £100','£100–£250','£250–£500','£500+',"Not sure, I'd like quotes"]);
const marker="Customer's budget, not an agreed price: ";
export function budgetRangeFromIssue(issue){
 const text=String(issue??'').trim();
 return JOB_BUDGET_RANGES.find(range=>text.endsWith(' — '+marker+range)||text.endsWith('\n'+marker+range))??null;
}
export function withBudgetRange(issue,range){
 let text=String(issue??'').trim();
 const existing=budgetRangeFromIssue(text);
 if(existing){const end=marker+existing; text=text.slice(0,-end.length).replace(/(?: — |\n)$/,'').trim();}
 if(!range)return text;
 if(!JOB_BUDGET_RANGES.includes(range))throw new Error('Choose a valid budget range.');
 const result=text+(text.includes(' — ')?'\n':' — ')+marker+range;
 if(result.length>1000)throw new Error('Shorten your job description slightly to include your budget.');
 return result;
}
/** @param {string|null|undefined} range @param {number|string|null|undefined} legacy */
export function budgetCeiling(range,legacy=null){
 if(range==='Under £100')return 100;
 if(range==='£100–£250')return 250;
 if(range==='£250–£500')return 500;
 if(range)return null;
 return legacy!=null&&Number.isFinite(Number(legacy))?Number(legacy):null;
}
/** @param {number|string|null|undefined} amount @param {string|null|undefined} range @param {number|string|null|undefined} legacy */
export function isAboveBudget(amount,range,legacy=null){
 const max=budgetCeiling(range,legacy);
 return amount!=null&&Number.isFinite(Number(amount))&&max!=null&&(range==='Under £100'?Number(amount)>=max:Number(amount)>max);
}
/** @param {string|null|undefined} range @param {number|string|null|undefined} legacy */
export function customerBudgetLabel(range,legacy=null){
 if(range)return range;
 return legacy!=null&&Number.isFinite(Number(legacy))?'£'+Number(legacy).toLocaleString('en-GB',{maximumFractionDigits:2}):'Not specified';
}
export function jobPriceGuide(description){
 const text=String(description??'').toLowerCase();
 if(/\bradiator\b/.test(text)&&/repair|fix|leak/.test(text))return 'Illustrative guide: radiator repairs £80–£200. Actual quotes depend on scope, parts and access.';
 return 'Costs vary by job scope, materials, access and location. Choose “Not sure” if you would prefer quotes first.';
}
