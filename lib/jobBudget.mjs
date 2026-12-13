// Customer proposed budget, not an agreed quote or payment.
export function parseJobBudget(value){
 const text=String(value??'').trim();
 if(!text)return null;
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(text))throw new Error('Enter a valid proposed price in pounds, with up to two decimal places.');
 const amount=Number(text);
 if(!Number.isFinite(amount)||amount<0.01||amount>1000000)throw new Error('Proposed price must be between £0.01 and £1,000,000.');
 return amount;
}
