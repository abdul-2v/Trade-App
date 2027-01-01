// International inch = 25.4 mm exactly; foot = 304.8 mm exactly.
// Only explicitly labelled linear length fields can accept unit suffixes.
export function lengthUnitForLabel(label){
 return String(label??'').match(/\((mm|cm|m|in|ft)(?:\s*,\s*comma separated)?\)/i)?.[1]?.toLowerCase()??null;
}
const factors={mm:1000n,cm:10000n,m:1000000n,in:25400n,ft:304800n};
const aliases={mm:'mm',millimeter:'mm',millimeters:'mm',millimetre:'mm',millimetres:'mm',cm:'cm',centimeter:'cm',centimeters:'cm',centimetre:'cm',centimetres:'cm',m:'m',meter:'m',meters:'m',metre:'m',metres:'m',in:'in',inch:'in',inches:'in','"':'in',ft:'ft',foot:'ft',feet:'ft',"'":'ft'};
const number='(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
const quantity='(?:\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|'+number+')';
function magnitude(value){
 if(value.length>48)throw Error('Enter a shorter measurement.');
 const fraction=value.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
 if(fraction){
  const whole=BigInt(fraction[1]||0),numerator=BigInt(fraction[2]),denominator=BigInt(fraction[3]);
  if(!denominator||denominator>1000n||(fraction[1]&&numerator>=denominator))throw Error('Enter a valid fraction, for example 1/2 or 2 1/2 in.');
  return {n:whole*denominator+numerator,d:denominator};
 }
 const [whole,part='']=value.split('.');
 return {n:BigInt((whole||'0')+part),d:10n**BigInt(part.length)};
}
export function explicitLength(value,expected){
 const text=String(value??'').trim().toLowerCase().replace(/[′‘’]/g,"'").replace(/[″“”]/g,'"');
 if(!expected||!Object.hasOwn(factors,expected))return null;
 if(new RegExp('^-?'+number+'$').test(text))return null; // Bare numbers retain the displayed unit.
 const mixed=text.match(new RegExp('^(-?)('+number+')\\s*(?:ft|feet|foot|\')\\s*('+quantity+')\\s*(?:in|inch|inches|")$'));
 let numerator,denominator,negative;
 if(mixed){
  const feet=magnitude(mixed[2]),inch=magnitude(mixed[3]);
  if(feet.n%feet.d!==0n||inch.n>=12n*inch.d)throw Error('For feet and inches, use whole feet and fewer than 12 inches.');
  numerator=(feet.n/feet.d)*factors.ft*inch.d+inch.n*factors.in;denominator=inch.d;negative=!!mixed[1];
 }else{
  const match=text.match(new RegExp('^(-?)('+quantity+')\\s*([a-z]+|\'|")$'));
  const unit=match&&Object.hasOwn(aliases,match[3])?aliases[match[3]]:null;
  if(!unit)throw Error('Use the stated unit, or an explicit length such as 120 cm, 4 ft or 2 1/2 in.');
  const measured=magnitude(match[2]);numerator=measured.n*factors[unit];denominator=measured.d;negative=!!match[1];
 }
 // Exact rational conversion; round half away from zero at six decimal
 // places of the displayed unit, including half-micrometre metric ties.
 const divisor=denominator*factors[expected],scaled=(numerator*2000000n+divisor)/(divisor*2n);
 if(scaled>100000000000000n)throw Error('Converted length is out of range.');
 if(numerator!==0n&&scaled===0n)throw Error('This converted length is smaller than the calculator precision.');
 const whole=scaled/1000000n,part=String(scaled%1000000n).padStart(6,'0').replace(/0+$/,'');
 const display=(negative&&scaled!==0n?'-':'')+whole+(part?'.'+part:'');
 return {value:Number(display),display,unit:expected};
}
