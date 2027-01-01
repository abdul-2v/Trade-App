// Local text prompts, not a diagnostic model. No match never implies safety.
// Historical/negated wording can trigger; the user reviews context explicitly.
const gas=/\b(?:carbon[\s-]*monoxide|co\s+(?:alarm|detector)|gas\s+(?:leak|escape|smell|odou?r|emergency)|(?:smell|smells|smelling|smelt|odor|odour)\s+(?:of\s+|like\s+)?gas|suspect(?:ed)?\s+gas)\b/iu;
const immediate=/\b(?:on\s+fire|fire\s+(?:in\s+(?:the|my|our)|at\s+(?:the|my|our)|has\s+started)|smoke\s+(?:coming|pouring|billowing)|(?:electrical|electric)\s+fire|immediate\s+danger\s+to\s+(?:life|people))\b/iu;
export function firstFixSafetyCue(title,observation){
 const key=[title,observation].map(v=>typeof v==='string'?v.trim():'').join('\n');
 const flags=[];
 if(gas.test(key))flags.push('gas');
 if(immediate.test(key))flags.push('immediate');
 return {key,flags};
}
