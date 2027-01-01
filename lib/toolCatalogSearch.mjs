// Small local tool index. No external search, telemetry, or guessed results.
export const normalizeToolText=value=>String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const filler=new Set(['a','an','the','to','my','can','i','how','do','for','and','of','some','me','much','many','need','needed','want','please','help','find','show','tool','tools','what','is','does','it','with','could','would','should','get','using']);
const synonyms={tyre:['tyre','tire'],tire:['tyre','tire'],car:['car','vehicle','automotive'],vehicle:['car','vehicle','automotive'],bill:['bill','invoice'],invoicing:['invoice','invoicing'],quotation:['quote','quotation'],quotations:['quotes','quote','quotation'],receipt:['receipt','expense'],measure:['measure','measurement','distance'],measurement:['measure','measurement','distance'],mpg:['mpg','fuel','economy'],mileage:['mileage','miles'],mot:['mot','maintenance','reminder'],parts:['parts','part'],materials:['materials','supplies','material'],crew:['crew','team'],schedule:['schedule','diary','booking'],calendar:['calendar','diary','booking']};
export function toolQueryWords(query){
 return [...new Set(normalizeToolText(String(query??'').slice(0,180)).split(' ').filter(w=>w&&!filler.has(w)&&!/^\d+(?:mm|cm|m|m2|m3|in|ft|l|kg|kwh)?$/.test(w)))].slice(0,12);
}
const terms=w=>[...new Set([w,...(w.length>3&&w.endsWith('s')?[w.slice(0,-1)]:[]),...(synonyms[w]||[])])];
const matches=(field,words)=>words.some(term=>field.some(w=>w===term||term.length>=3&&w.startsWith(term)));
const oneEdit=(a,b)=>{
 if(a===b||Math.abs(a.length-b.length)>1)return false;
 if(a.length===b.length){const d=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])d.push(i);return d.length===1||d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]];}
 const [short,long]=a.length<b.length?[a,b]:[b,a];let i=0;while(i<short.length&&short[i]===long[i])i++;return short.slice(i)===long.slice(i+1);
};
// fields(item) returns ordered title, keywords/aliases, description, category.
// Exact all-word matches take priority. Fall back to at most one typo in a
// title or alias; unrelated phrases still yield no result.
export function rankToolCatalog(items,query,fields){
 const words=toolQueryWords(query);if(!words.length)return [];
 const rows=items.map((item,index)=>({item,index,fields:fields(item).map(value=>normalizeToolText(value).split(' ').filter(Boolean))}));
 const rank=allowTypo=>rows.flatMap(row=>{
  let score=0,typos=0;
  for(const word of words){
   const expanded=terms(word);let n=0;
   for(let i=0;i<row.fields.length;i++){if(matches(row.fields[i],[word])){n=[12,8,5,2][i]??1;break;}if(matches(row.fields[i],expanded)){n=[10,6,4,1][i]??1;break;}}
   if(!n&&allowTypo&&word.length>=(words.length>1?4:5)&&word.length<=24&&row.fields.slice(0,2).some(field=>field.some(v=>v.length>=4&&(word[0]===v[0]||word.length>=7)&&oneEdit(word,v)))){n=3;typos++;}
   if(!n||typos>1)return [];
   score+=n;
  }
  return [{...row,score}];
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(row=>row.item);
 const exact=rank(false);return exact.length?exact:rank(true);
}
