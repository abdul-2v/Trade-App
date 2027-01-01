// Non-diagnostic prompts: only record facts already visible and safe to report.
// Never ask customers to reproduce a fault, open equipment, climb or test it.
export const repairCategories:Record<string,readonly string[]>={
 'Multi-trade':['Several small repairs','Property maintenance','Installation or repair','Other issue'],
 Mechanic:['Warning light or message','Unusual noise or vibration','Fluid leak','Routine service','Other issue'],
 Engineer:['Equipment stopped working','Unusual noise or vibration','Service or inspection','Other issue'],
 'Gas Engineer':['Heating or hot water issue','Appliance display message','Routine service','Other issue'],
 Handyman:['Loose or broken fitting','Furniture assembly','Small property repair','Other issue'],
 'Painter & Decorator':['Peeling or flaking finish','Staining or discolouration','Decorating or repainting','Other issue'],
 Plasterer:['Cracked plaster','Damaged or uneven finish','New plastering work','Other issue'],
 Tiler:['Loose or cracked tile','Grout or sealant issue','New tiling work','Other issue'],
 Bricklayer:['Damaged brickwork','Mortar deterioration','New masonry work','Other issue'],
 Landscaper:['Garden or paving damage','Drainage or pooling water','New landscape work','Other issue'],
 Groundworker:['Surface settlement','Pooling or drainage issue','New groundworks','Other issue'],
 Glazier:['Cracked or damaged glazing','Condensation between panes','Window or glazing replacement','Other issue'],
 'Flooring Fitter':['Loose or damaged flooring','Uneven or lifting surface','New flooring work','Other issue'],
 'Drainage Engineer':['Slow or blocked drainage','Overflow or unusual smell','Drain inspection','Other issue'],
 'HVAC Engineer':['Heating or cooling issue','Unusual noise','Filter or scheduled maintenance','Other issue'],
 Welder:['Visible damage to metal item','Fabrication request','Inspection or repair request','Other issue'],
 Joiner:['Door or frame issue','Cabinet or furniture damage','New joinery work','Other issue'],
 'Appliance Repair':['Appliance stopped working','Display or error message','Unusual sound or visible leak','Routine service','Other issue'],
 Other:['Fault or damage','Maintenance or servicing','Installation or repair','Other issue']
};
export const repairPrompts:Record<string,readonly [string,string,string]>={
 Plumber:['Where is the visible leak or affected fixture?','Is it one fixture or several, from what you already noticed?','Any visible make/model or recent work?'],
 Heating:['Which areas or heating/hot water service are affected?','Any display message already visible?','Make and model if you already know them.'],
 Electrician:['Which lights, sockets or areas are affected?','Any visible damage or display message already observed?','When was the issue first noticed? Do not test or touch faulty equipment.'],
 Builder:['Where is the damage or proposed work?','What changed or was noticed, and approximately when?','Any existing photos or dimensions if safe to obtain?'],
 Locksmith:['Which door, window or lock type?','Is it stuck, damaged or a missing key?','Can the locksmith access the property lawfully? Do not share key codes.'],
 Carpenter:['Which door, frame or wooden item?','Where is it sticking, loose or damaged as already observed?','Approximate dimensions and material if known.'],
 Roofer:['Where inside or from ground level did you notice the issue?','Is it associated with weather from previous observations?','Building style or existing photos if known. Do not climb.'],
 Mechanic:['Vehicle make, model and year if known.','Which warning message or symptom was already noticed?','When did it happen? Do not drive to reproduce the fault.'],
 Engineer:['Equipment type and model if known.','Describe the observed symptom or visible code.','When was it first noticed? Do not operate faulty equipment.'],
 'Gas Engineer':['Appliance make/model if already known.','What service is affected and any display message already visible?','Do not open or test the appliance. Use emergency help for suspected gas or carbon monoxide.'],
 'Appliance Repair':['Appliance type, make/model and approximate age.','Any display code or symptom already observed?','Which part of its normal operation was affected? Do not run it to recreate a fault.'],
 'Drainage Engineer':['Which drain or area is affected?','Any overflow, slow drainage or smell already noticed?','Is one fixture or several affected? Do not open chambers.'],
 'HVAC Engineer':['Equipment make/model if known.','Which areas are affected?','What display message/noise was noticed without testing the equipment?'],
 'Painter & Decorator':['Which surfaces and approximate area?','Visible condition of existing paint or finish?','Desired finish or colour if already decided.'],
 Plasterer:['Which wall or ceiling, and approximate area?','Describe visible cracks or surface damage.','Any previous repair or recent work if known.'],
 Tiler:['Which room and surface area?','Where are affected tiles or joints?','Tile size and matching spare tiles if known.'],
 Bricklayer:['Where is the visible masonry issue or proposed work?','Describe visible condition without disturbing it.','Any existing safe photos or approximate dimensions.'],
 Landscaper:['Which outdoor area and approximate size?','What is currently there or visibly damaged?','What outcome are you looking for?'],
 Groundworker:['Where is the affected outdoor area?','What is visible from a safe location?','Are access or known existing underground services relevant? Do not dig to check.'],
 Glazier:['Which window, door or pane?','Describe damage from a safe distance.','Approximate dimensions if already known; avoid damaged glass.'],
 'Flooring Fitter':['Which rooms, floor type and approximate area?','Where is the visible damage?','Desired replacement finish if known.'],
 Welder:['What item or material is involved?','What damage or desired fabrication is already known?','Any drawings or dimensions already available? Do not load or test a damaged item.'],
 Joiner:['Which door, frame, cabinet or item?','What is the visible issue or desired result?','Existing dimensions and material if known.'],
 Handyman:['List the items or rooms involved.','Describe visible defects without testing faulty equipment.','Approximate size or desired work.'],
 'Multi-trade':['List the different jobs and areas.','What is the priority and desired result?','Any known dates, dimensions or access constraints?']
};
export function firstFixPrompts(trade:string){return repairPrompts[trade]??['Which area or item is affected?','What changed, and when did you notice it?','What outcome do you want?'];}
export function firstFixShareStarter(trade:string,category?:string){const known=category?.trim();return 'I am looking for help with '+(known?known.toLowerCase():trade.toLowerCase()+' work')+'. Please let me know what information would help you assess the job.';}

export const firstFixCategories:Record<string,readonly string[]>={
 Plumber:['Leak or drip','Drainage problem','Water pressure','General plumbing repair'],
 Heating:['No heating or hot water','Heating making a noise','Heating controls','General heating repair'],
 Electrician:['No power','Light or socket not working','General electrical repair'],
 Builder:['Wall or ceiling damage','Door or window opening','General building repair'],
 Locksmith:['Lock not working','Lost keys or lockout','General lock repair'],
 Carpenter:['Door or frame issue','Flooring issue','General carpentry repair'],
 Roofer:['Roof leak','Damaged roof covering','Guttering issue','General roof repair'],
 ...repairCategories
};
export const firstFixAppearances=['Not sure','Just started','Last few days','Longer than a week'] as const;
export const firstFixPatterns=['Not sure','Constant','Intermittent','When in use'] as const;
export const firstFixEmergency={gas:{number:'0800 111 999',message:'If you suspect gas or carbon monoxide in Great Britain, call the National Gas Emergency Service immediately on 0800 111 999. If someone may have been exposed to carbon monoxide, seek immediate medical help. If there is fire or immediate danger to life, call 999.'},immediate:{number:'999',message:'In the UK, call emergency services on 999. Do not wait to fill in a brief or book a trade.'}} as const;
export function firstFixDescription(input:{observation:string;trade:string;kind?:string;where?:string;started?:string;pattern?:string;hazard?:'gas'|'immediate'|null}){
 if(input.hazard)throw Error('Get emergency help first. Do not wait to complete a repair brief.');
 const observation=input.observation.trim();
 if(observation.length<8)throw Error('Describe what you already observed (at least 8 characters).');
 const kind=input.kind?.trim()||'',where=input.where?.trim()||'',started=input.started?.trim()||'',pattern=input.pattern?.trim()||'';
 if(kind&&!firstFixCategories[input.trade]?.includes(kind))throw Error('Choose an issue category for this trade or leave it blank.');
 if(where.length>100||started&&!firstFixAppearances.some(s=>s===started)||pattern&&!firstFixPatterns.some(s=>s===pattern))throw Error('Check the optional room, timing and pattern details.');
 const description=[observation,kind?'Issue category: '+kind:null,where?'Area: '+where:null,started?'Started: '+started:null,pattern?'Pattern: '+pattern:null].filter(Boolean).join('\n');
 if(description.length>1200)throw Error('Shorten the description and observations to 1,200 characters total.');
 return description;
}
export function firstFixSafeCategory(trade:string,symptoms:unknown){
 if(typeof symptoms!=='string')return undefined;
 const value=symptoms.split('\n').reverse().find(line=>line.startsWith('Issue category: '))?.slice('Issue category: '.length);
 return value&&firstFixCategories[trade]?.includes(value)?value:undefined;
}
// Existing native uploads had a timestamp/random basename; newer mobile and
// web uploads use UUIDs. Both must remain readable by the exact owner only.
export function firstFixPhotoPath(owner:unknown,path:unknown){
 if(typeof owner!=='string'||!owner||owner.includes('/')||typeof path!=='string'||!path.startsWith(owner+'/'))return false;
 return /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{10,17}-[a-z0-9]{1,12})\.(?:jpg|png)$/i.test(path.slice(owner.length+1));
}
export function firstFixPhotoPaths(owner:unknown,paths:unknown):paths is string[]{
 return Array.isArray(paths)&&paths.length<=3&&new Set(paths).size===paths.length&&paths.every(p=>firstFixPhotoPath(owner,p));
}
export function firstFixImageType(bytes:Uint8Array){
 if([137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value))return 'image/png';
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 return null;
}
