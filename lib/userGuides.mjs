// Shared, role-aware Tradar guide content.
export const guides = [
  {
    "id": "start-trade",
    "role": "tradesperson",
    "topic": "home",
    "title": "Getting started as a tradesperson",
    "description": "Set up your profile and start receiving local work.",
    "steps": [
      "Open Profile and add your trade, service area and business details.",
      "On Home, check your saved work area. Press Go online when you can respond to urgent offers.",
      "Open Jobs to review offers. Check the work, distance and price information before accepting.",
      "Use Inbox for customer conversations and Tools for quotes, invoices and specialist calculators."
    ],
    "note": "Going online does not guarantee requests. Only accept work you can safely and properly carry out.",
    "keywords": "setup onboarding first time profile",
    "stepTitles": [
      "Set up your profile",
      "Go online when available",
      "Review new offers",
      "Manage your business"
    ]
  },
  {
    "id": "start-customer",
    "role": "customer",
    "topic": "home",
    "title": "Getting started as a customer",
    "description": "Find the right trade, request work and keep track of it.",
    "steps": [
      "Choose your address on Home so searches and requests use the right area.",
      "Pick Help ASAP for urgent assistance or plan flexible work. You can also browse tradespeople in Explore.",
      "Once you post a request, check Activity for offers and updates, and Inbox for conversations.",
      "Review any quote and proposed visit before agreeing. Keep the job details and documents in Activity."
    ],
    "note": "Posting a request does not mean a tradesperson has accepted it or a visit is confirmed.",
    "keywords": "setup onboarding first time",
    "stepTitles": [
      "Set your address",
      "Choose how to get help",
      "Track your request",
      "Agree the details"
    ]
  },
  {
    "id": "availability",
    "role": "tradesperson",
    "topic": "home",
    "title": "Go online and manage your work area",
    "description": "Control when you receive urgent job offers.",
    "steps": [
      "Set your trade and coverage area in Profile or Home work settings.",
      "On Home, press Go online when you are ready to receive urgent job offers. Wait until your saved status says Online.",
      "Check Home and Jobs for incoming offers. Review the distance and scope before accepting.",
      "Press Go offline on Home when you are no longer available for urgent work. Continue managing existing jobs in Active."
    ],
    "note": "A match reflects factors such as trade and distance; it is not a qualification check or a guaranteed booking.",
    "keywords": "offline online availability location radius matching score",
    "stepTitles": [
      "Set your work area",
      "Press Go online",
      "Review incoming jobs",
      "Press Go offline"
    ]
  },
  {
    "id": "request",
    "role": "customer",
    "topic": "jobs",
    "title": "Post a job request",
    "description": "Explain the work so tradespeople can respond accurately.",
    "steps": [
      "Choose the trade and describe the problem or work needed.",
      "Add useful details about the location, access and timing; include photos where the form allows.",
      "Choose urgency or flexible timing and give a budget if you know it.",
      "Submit the request and open Activity to follow responses."
    ],
    "note": "A customer budget is a guide, not an agreed price. Only share personal information needed for the job.",
    "keywords": "post new request budget",
    "stepTitles": [
      "Describe the job",
      "Add useful details",
      "Choose your timing",
      "Post and track"
    ]
  },
  {
    "id": "urgent-offers",
    "role": "tradesperson",
    "topic": "jobs",
    "title": "Urgent call-outs",
    "description": "Fast-response work for customers who need help as soon as possible.",
    "stepTitles": [
      "When to use Urgent",
      "How offers reach you",
      "Read the countdown and location",
      "Agree the call-out fee",
      "Accept or decline",
      "Keep the customer updated",
      "Example"
    ],
    "steps": [
      "Choose Urgent if you can respond promptly and have the correct skills, equipment and time to do the job safely. Typical requests include a leaking tap or loss of heating.",
      "Set your trade and work area in Profile. Go online when available, then check Home or Jobs → Find work → Urgent for matching requests. Going offline stops your availability for new urgent offers but does not remove jobs you have already accepted.",
      "Open the request to see the problem, approximate area, any travel estimate and the remaining response time. A live urgent request has a one-hour response window from posting. This is not a promise that you will arrive within one hour.",
      "If the offer says Confirm fee or Price to agree, do not assume a fixed price. Use the job-linked price or quote controls to explain the call-out fee, expected work, materials and any extra charges. The customer must agree the applicable price and scope.",
      "Accept job only if you can genuinely attend. An offer can expire or be accepted by someone else first. If you cannot take it, Decline. Once accepted, go to My jobs to review the visit and the exact address when available.",
      "Use Start journey, arrival and completion actions as appropriate; message the customer if your estimated arrival or work changes. Agree any additional work or price changes before doing it.",
      "You are free this afternoon and a nearby customer reports a dripping kitchen mixer. Review the distance, confirm your call-out terms, accept if available, then start the journey when ready."
    ],
    "note": "Urgent describes the customer’s requested response, not a guaranteed arrival time, booking, price or payment. Do not accept unsafe work or work outside your competence.",
    "keywords": "urgent call-out callout ASAP emergency fast response timer countdown online offline price fee offer accept decline"
  },
  {
    "id": "flexible-offers",
    "role": "tradesperson",
    "topic": "jobs",
    "title": "Flexible jobs",
    "description": "Planned work you can fit around your availability, rather than an immediate call-out.",
    "stepTitles": [
      "When to use Flexible",
      "Find suitable offers",
      "Review the work and budget",
      "Agree price and timing",
      "Accept and arrange a visit",
      "If work takes longer",
      "Example"
    ],
    "steps": [
      "Flexible is for work the customer can arrange around a suitable visit. It is useful for repairs, maintenance and planned installations that do not need an immediate response.",
      "Open Jobs → Find work → Flexible. Browse requests or use the available area, search and map filters. Flexible can include scheduled and route-based requests; use On my way or Street run to narrow to those modes.",
      "Read the job brief, trade, approximate area, preferred timing and any customer budget. A displayed budget is what the customer hopes to spend, not an agreed fee. Price to agree means you need to establish the price.",
      "Review photos or notes if present. Use job-linked price proposals or a quick or detailed quote to specify labour, materials, scope and any call-out fee. Agree an actual date, time and expected duration with the customer.",
      "Accept only when you can accommodate the work. Open the accepted job under My jobs. Confirm the visit arrangements and check your diary; an accepted request without an agreed appointment may still need scheduling.",
      "If a job is likely to overrun or the scope changes, update the customer and check later bookings. Use the job’s planning or booking-change controls to propose a revised time or duration; agree additional charges before doing extra work.",
      "A customer needs a boiler service this week. Check your calendar, review the request, send a quote, and agree a suitable visit rather than interrupting an active job."
    ],
    "note": "A flexible request does not reserve a slot automatically. Keep the agreed appointment, quote and any subsequent changes clear to the customer.",
    "keywords": "flexible booking planned scheduled job offers calendar appointment budget quote availability delay duration price"
  },
  {
    "id": "on-my-way-offers",
    "role": "tradesperson",
    "topic": "jobs",
    "title": "On my way",
    "description": "Pick up one extra job that could fit the journey to a confirmed appointment.",
    "stepTitles": [
      "When to use On my way",
      "Publish your real journey",
      "Set the route and limit",
      "Review matched offers",
      "Agree the visit",
      "Manage the journey",
      "Example"
    ],
    "steps": [
      "Use On my way when you already have a genuine upcoming appointment and there is room for one extra visit before it. It is not the same as going online for urgent call-outs.",
      "Open Route jobs from Home or the On My Way & Street Run journey planner, then choose Publish. Select On My Way, the correct trade and a confirmed diary appointment. Add the full customer-confirmed destination to the original appointment if required.",
      "Enter your start and destination postcode areas and choose the maximum approximate deviation you can accommodate. On My Way allows one additional visit. Make sure there is enough time for travel, the job and the original booking.",
      "Open Jobs → Find work → On my way. Tradar matches enquiries using approximate geography, the trade and the published journey window. Review the work, approximate distance or detour if shown, timing and price information before accepting.",
      "Accept only if the visit fits. Agree the quote or fee and a customer-confirmed appointment within the journey window, allowing a realistic travel buffer. The route match alone does not confirm a visit, price or saving.",
      "Open My jobs or your published journey to review confirmed stops and start directions using confirmed addresses when available. If timing changes, arrange it with the customer rather than risking the anchor appointment.",
      "You have an afternoon job in LE4. You publish an On My Way journey from LE1 with one extra stop. Review a matching small repair along that route and accept only if you can complete it before the original job."
    ],
    "note": "Only broad areas are used to match publicly visible journeys. Actual road travel, availability and price must be checked; there is no guaranteed detour, discount or booking.",
    "keywords": "on my way route journey offers anchor appointment detour extra visit existing trip travel postcode publish price"
  },
  {
    "id": "street-run-offers",
    "role": "tradesperson",
    "topic": "jobs",
    "title": "Street run",
    "description": "Group several nearby visits around an appointment you already have.",
    "stepTitles": [
      "When to use Street run",
      "Publish a grouped journey",
      "Choose the area and capacity",
      "Review individual offers",
      "Confirm each visit",
      "Run your confirmed stops",
      "Example"
    ],
    "steps": [
      "Street run is for grouping multiple jobs in the same local area after a confirmed appointment. Unlike On My Way, which permits one extra visit on a journey, Street Run can support several local stops.",
      "Open Route jobs from Home or the On My Way & Street Run journey planner and choose Publish. Select Street Run, your trade and the genuine upcoming diary booking that anchors the group.",
      "Enter the start and grouping postcode areas, set the maximum approximate distance from that group area, and choose how many extra jobs you can handle (one to four). Check the proposed window and reserve time for travel and overruns.",
      "Open Jobs → Find work → Street run. Review each matching enquiry individually: the work, approximate area, timing and budget. Receiving several offers does not mean all of them can be completed or that the customer has booked.",
      "Agree each price, job scope and appointment separately. Do not accept more visits than your available time allows. Confirm arrangements with each customer before starting travel.",
      "Review your published journey and My jobs for confirmed visits. Follow agreed appointment order, use confirmed addresses for directions, and notify affected customers if a job overruns.",
      "You finish a booked service in Oadby and publish a Street Run for nearby repairs with room for two extra visits. Review each offer, confirm the work and price, and group only the visits that fit your schedule."
    ],
    "note": "A Street Run is a way to group work, not a promise of discounted work, guaranteed volume, exact travel times or permission to visit without customer confirmation.",
    "keywords": "street run street-run local group multiple stops clustered visits offers route journey appointment capacity quote price"
  },
  {
    "id": "modes",
    "role": "both",
    "topic": "jobs",
    "title": "Urgent, Flexible, On My Way & Street Run",
    "description": "Understand the different ways to arrange work.",
    "steps": [
      "Urgent is for work that needs attention as soon as possible. Check availability and the call-out terms before agreeing.",
      "Flexible is for work that can be planned around an agreed visit date or time.",
      "On My Way is for work that may fit an existing tradesperson’s journey.",
      "Street Run is for opportunities to group nearby work. Check the actual visit arrangements for your job."
    ],
    "note": "A request or route opportunity is not an automatically confirmed visit.",
    "keywords": "asap callout call-out street run route booking",
    "stepTitles": [
      "Urgent",
      "Flexible",
      "On My Way",
      "Street Run"
    ]
  },
  {
    "id": "review-offer",
    "role": "tradesperson",
    "topic": "jobs",
    "title": "Review and accept a job",
    "description": "Understand the offer and what happens after acceptance.",
    "steps": [
      "Open a new request on Home or in Jobs. Review its scope, urgency, location and price information.",
      "If necessary, propose a price or prepare a quote using the job-linked controls; confirm what is included.",
      "Accept only if you can carry out the job. Decline if you cannot.",
      "After accepting, Tradar opens the accepted job. To return to it later, go to Jobs → Active."
    ],
    "note": "Accepting a job is not the same as accepting a quote, agreeing a final price or completing work.",
    "keywords": "accept decline offers active request review",
    "stepTitles": [
      "Review the request",
      "Agree the price",
      "Accept or decline",
      "Find your accepted job"
    ]
  },
  {
    "id": "active-job",
    "role": "tradesperson",
    "topic": "job",
    "title": "Manage an accepted job",
    "description": "Keep the customer updated from acceptance to completion.",
    "steps": [
      "Open Jobs → Active and select the job. Review the brief and available actions.",
      "Confirm visit arrangements with the customer; use Directions when you need to travel.",
      "Update arrival or progress using the actions shown on the job at the appropriate stage.",
      "At completion, review the work and any linked documents, then prepare or share the invoice when appropriate."
    ],
    "note": "Only change the job status when that stage has actually happened.",
    "keywords": "en route on site arrival finish invoice completed",
    "stepTitles": [
      "Open the active job",
      "Confirm the visit",
      "Update progress",
      "Complete and invoice"
    ]
  },
  {
    "id": "customer-job",
    "role": "customer",
    "topic": "job",
    "title": "Follow a job and respond to offers",
    "description": "See what has happened and what needs your decision.",
    "steps": [
      "Open Activity and select the relevant request or booking.",
      "Review offers, proposed prices and any quote documents before making a decision.",
      "Check proposed visits and confirm or request changes using the available actions.",
      "Use Inbox for questions. Return to the job to view progress, invoices and related paperwork."
    ],
    "note": "A proposed time is not necessarily a confirmed booking.",
    "keywords": "accept offer status active booking invoice",
    "stepTitles": [
      "Open Activity",
      "Review offers",
      "Confirm arrangements",
      "Follow progress"
    ]
  },
  {
    "id": "quotes",
    "role": "both",
    "topic": "job",
    "title": "Quotes, budgets and agreed prices",
    "description": "Know the difference between a rough budget, quote and acceptance.",
    "steps": [
      "Review the customer’s budget as a guide to their expectations.",
      "Tradespeople can prepare a price proposal or quote linked to the job; include scope and any exclusions in the agreement.",
      "Customers should review the amount, scope and terms, and respond using the available quote actions.",
      "Check the accepted quote or recorded agreement before proceeding. Agree changes explicitly if the work changes."
    ],
    "note": "An unsent draft, attached document or proposed price is not proof of an agreed final amount.",
    "keywords": "estimate price lens counter quote attachment",
    "stepTitles": [
      "Understand the budget",
      "Prepare a quote",
      "Review and respond",
      "Confirm the agreement"
    ]
  },
  {
    "id": "visits",
    "role": "both",
    "topic": "job",
    "title": "Appointments and rescheduling",
    "description": "Keep visit dates and changes clear for both sides.",
    "steps": [
      "Open the job from Jobs or Activity, depending on your role.",
      "Review the proposed visit time and any existing confirmed booking.",
      "Use the available confirmation or rescheduling actions and wait for the other party’s response when required.",
      "Check the current confirmed details before travelling or making arrangements."
    ],
    "note": "A requested change does not replace a confirmed time until it is agreed.",
    "keywords": "booking appointment calendar arrival",
    "stepTitles": [
      "Find the job",
      "Check the visit",
      "Confirm or reschedule",
      "Verify the confirmed time"
    ]
  },
  {
    "id": "explore",
    "role": "customer",
    "topic": "map",
    "title": "Find nearby tradespeople",
    "description": "Search by trade and area using Explore.",
    "steps": [
      "Open Explore and search for the trade or a business name.",
      "Change the search area or radius and use filters to narrow results.",
      "Open a profile to review the available business details, services and credentials.",
      "Use the available contact or job request action to discuss your work."
    ],
    "note": "Make your own checks of suitability, qualifications and insurance for the work.",
    "keywords": "map nearby trader postcode find hire",
    "stepTitles": [
      "Search for a trade",
      "Narrow the results",
      "Review a profile",
      "Make contact"
    ]
  },
  {
    "id": "merchants",
    "role": "tradesperson",
    "topic": "map",
    "title": "Find suppliers and trade merchants",
    "description": "Locate relevant stockists and trade counters.",
    "steps": [
      "Open Map → Merchants. Search by postcode or use your current area.",
      "Choose your trade or All shops. Adjust distance and any open-now, trade-counter or saved filters.",
      "Select a map marker or list result to see the supplier information and directions.",
      "Check opening hours and stock directly with the merchant before travelling."
    ],
    "note": "Displayed distances may be straight-line estimates; directory hours and stock are not guaranteed.",
    "keywords": "supplier map merchant filter distance",
    "stepTitles": [
      "Choose an area",
      "Filter your suppliers",
      "Pick a supplier",
      "Check before travelling"
    ]
  },
  {
    "id": "demand",
    "role": "tradesperson",
    "topic": "map",
    "title": "Understand local demand",
    "description": "See where broader customer interest is visible, without revealing homes.",
    "steps": [
      "Open Map → Local demand and check the trade and work area shown.",
      "Review the broad demand areas when there is enough qualifying customer activity.",
      "Use local opportunities to review actual available requests. Compare scope and travel before responding."
    ],
    "note": "If there is insufficient data, no hotspot is shown. Demand is not a live list of customer addresses or a guarantee of work.",
    "keywords": "heatmap hotspots neighbourhood pulse",
    "stepTitles": [
      "Check your work area",
      "Read the demand map",
      "Review opportunities"
    ]
  },
  {
    "id": "inbox",
    "role": "both",
    "topic": "inbox",
    "title": "Messages and activity",
    "description": "Know where to find chats and important updates.",
    "steps": [
      "Open Inbox → Messages to view conversations and unread messages.",
      "Select a conversation to reply, review the linked job or share supported attachments.",
      "Switch to Activity to see updates such as requests, quotes and booking changes.",
      "Open an activity item to go to its relevant job or conversation, where available."
    ],
    "note": "Keep job decisions in the job or quote controls as well as messages. A chat message alone may not update the recorded status.",
    "keywords": "notifications unread chat files",
    "stepTitles": [
      "Open Messages",
      "Read or reply",
      "Check Activity",
      "Open the linked update"
    ]
  },
  {
    "id": "tools-trade",
    "role": "tradesperson",
    "topic": "tools",
    "title": "Choose the right business or specialist tool",
    "description": "Work out which tools help with each stage of a job.",
    "steps": [
      "Open Tools and choose the category that matches the task: quotes, invoices, materials, diary or other business tools.",
      "For trade-specific work, open Specialist tools, choose your trade and select the calculator or planning tool.",
      "Enter the measurements, quantities or job details requested. Review the result and assumptions before using it.",
      "If a tool supports creating or sharing a document, check it and link it to the correct job where available."
    ],
    "note": "Estimates and calculators are planning aids, not professional certification or a substitute for site checks.",
    "keywords": "calculator mechanic plumbing builder specialist tools",
    "stepTitles": [
      "Choose a tool category",
      "Find your specialist tool",
      "Enter the details",
      "Review and share"
    ]
  },
  {
    "id": "tools-customer",
    "role": "customer",
    "topic": "tools",
    "title": "Use Discover to plan work",
    "description": "Find tools for planning, budgeting, comparing and keeping records.",
    "steps": [
      "Open Discover (Tools on the website) and choose a category.",
      "Use planning tools for a repair brief or project; use quote comparison and budget tools to compare costs and scope.",
      "Use home and document tools to keep property records, snag lists and useful job details.",
      "Use My Garage for vehicle-related tools. Review the result before relying on it or sharing it with a tradesperson."
    ],
    "note": "Planning tools do not diagnose faults or guarantee a price, repair or booking.",
    "keywords": "garage firstfix onejob price lens budget camera",
    "stepTitles": [
      "Open Discover",
      "Plan or compare costs",
      "Organise your home",
      "Explore My Garage"
    ]
  },
  {
    "id": "documents",
    "role": "tradesperson",
    "topic": "tools",
    "title": "Create and send job documents",
    "description": "Keep paperwork connected to the right customer and job.",
    "steps": [
      "Open an active job and use its document or quote action if available, or open the relevant tool from Tools.",
      "Check the customer, job, line items and amounts. Add the scope and terms.",
      "Save and review the draft, then use the available send or share action when ready.",
      "Check the resulting document or job status instead of assuming a saved draft was delivered."
    ],
    "note": "A quote is an offer of work or price; an invoice requests payment. A saved invoice is not proof of payment.",
    "keywords": "estimate receipt invoice pdf draft",
    "stepTitles": [
      "Choose the document",
      "Check the details",
      "Save and send",
      "Confirm delivery"
    ]
  },
  {
    "id": "camera",
    "role": "both",
    "topic": "tools",
    "title": "Measure with the camera",
    "description": "Use Camera Measure for an approximate dimension.",
    "steps": [
      "Open Camera Measure on a supported device, if available in your tools.",
      "Follow the prompts for tracking or photo calibration. Set the required points or reference measurement.",
      "Review the displayed distance and units; repeat if tracking is unstable or calibration is uncertain.",
      "Verify important measurements with a suitable physical measuring tool before ordering or cutting."
    ],
    "note": "Device support and accuracy vary; camera estimates should not be used for safety-critical measurements.",
    "keywords": "ar ruler distance measure",
    "stepTitles": [
      "Open Camera Measure",
      "Set your reference",
      "Check the result",
      "Verify physically"
    ]
  },
  {
    "id": "garage",
    "role": "customer",
    "topic": "tools",
    "title": "Use My Garage",
    "description": "Choose vehicle-related helpers for planning and comparisons.",
    "steps": [
      "Open Discover → My Garage and choose a suitable tool.",
      "Enter the vehicle or measurement details requested by that tool.",
      "Review the calculated output or plan, including assumptions and any information you still need to check.",
      "Discuss repairs or safety concerns with a qualified mechanic."
    ],
    "note": "These tools do not inspect your vehicle or replace diagnosis, and do not provide a guaranteed registration lookup.",
    "keywords": "mechanic car vehicle",
    "stepTitles": [
      "Open My Garage",
      "Enter vehicle details",
      "Review the result",
      "Speak to a mechanic"
    ]
  },
  {
    "id": "account",
    "role": "both",
    "topic": "profile",
    "title": "Manage your account and get help",
    "description": "Keep your profile accurate and find the right support.",
    "steps": [
      "Open your Profile or Account and review your contact and account settings.",
      "Tradespeople should keep their business details, trade, coverage and availability up to date.",
      "Open Help & safety to report a problem or contact support.",
      "Include the relevant job or document reference when reporting an issue."
    ],
    "note": "Support requests are not a continuously monitored emergency service.",
    "keywords": "privacy support safety settings guidance",
    "stepTitles": [
      "Review your account",
      "Keep details current",
      "Open Help & Safety",
      "Include a reference"
    ]
  }
];
export const topicLabels = {home:'Getting started',jobs:'Requests & offers',job:'Managing jobs',map:'Maps & local search',inbox:'Messages & activity',tools:'Tools & documents',profile:'Account & support'};
export function guidesForRole(role){return guides.filter(g=>g.role==='both'||g.role===role)}
export function topicForScreen(screen,role){const routes={home:'home',tradeHome:'home',jobs:'jobs',tradeJobs:'jobs',requests:'jobs',job:'job',map:'map',tradeMap:'map',inbox:'inbox','inbox-activity':'inbox',messages:'inbox',tradeMessages:'inbox',tools:'tools',tradeTools:'tools',discover:'tools',profile:'profile',tradeProfile:'profile',customerProfile:'profile',support:'all',assurance:'job',pulse:'map'};return routes[screen]||'all'}
export function findGuides(role,topic='all',query=''){const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return guidesForRole(role).filter(g=> (words.length>0||topic==='all'||g.topic===topic)&&words.every(w=>[g.title,g.description,g.keywords,g.note,...g.steps].join(' ').toLowerCase().includes(w)))}

export function guideCategories(role){return Object.keys(topicLabels).map(id=>({id,label:topicLabels[id],count:guidesForRole(role).filter(g=>g.topic===id).length})).filter(g=>g.count>0)}

// The four offer filters map to dedicated, role-specific guide articles.
const offerGuideIds={urgent:'urgent-offers',flexible:'flexible-offers',route:'on-my-way-offers',street_run:'street-run-offers'};
export const offerGuideLabels={urgent:'urgent',flexible:'flexible',route:'On my way',street_run:'Street run'};
export function offerModeForGuide(id){return Object.keys(offerGuideIds).find(mode=>offerGuideIds[mode]===id)||null;}
export function guideForOfferMode(role,mode){if(role!=='tradesperson'||!Object.prototype.hasOwnProperty.call(offerGuideIds,mode))return null;return guidesForRole(role).find(g=>g.id===offerGuideIds[mode])||null;}
