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
