// Shared specialist toolkit. Manual records and planning estimates only; no external catalogue,
// automated diagnosis, certification or customer authorisation is implied.
export const specialistCategories = [
 {
  "trade": "Plumber",
  "tools": [
   {
    "name": "Tap & shower cartridge matcher",
    "description": "Compare the fitting photo, spline count, body length and stamped code. Ask for the one missing measurement that separates the remaining parts.",
    "id": "plumber-1",
    "fields": [
     {
      "label": "Fixture brand/model",
      "numeric": false
     },
     {
      "label": "Spline count",
      "numeric": false
     },
     {
      "label": "Body length (mm)",
      "numeric": false
     },
     {
      "label": "Stamped part code",
      "numeric": false
     },
     {
      "label": "Candidate supplier references",
      "numeric": false
     },
     {
      "label": "Confirmed match",
      "numeric": false
     }
    ]
   },
   {
    "name": "Concealed cistern finder",
    "description": "Match the flush plate and visible markings to a cistern family, then identify the correct flush or fill valve from a supplier diagram.",
    "id": "plumber-2",
    "fields": [
     {
      "label": "Flush plate/model",
      "numeric": false
     },
     {
      "label": "Cistern markings",
      "numeric": false
     },
     {
      "label": "Valve type",
      "numeric": false
     },
     {
      "label": "Dimensions (mm)",
      "numeric": false
     },
     {
      "label": "Supplier diagram reference",
      "numeric": false
     },
     {
      "label": "Confirmed part",
      "numeric": false
     }
    ]
   },
   {
    "name": "Water pressure profiler",
    "description": "Plot static and running pressure alongside flow at each outlet. Show which readings change when a second outlet opens.",
    "id": "plumber-3",
    "fields": [
     {
      "label": "Outlet/location",
      "numeric": false
     },
     {
      "label": "Static pressure (bar)",
      "numeric": true
     },
     {
      "label": "Running pressure (bar)",
      "numeric": true
     },
     {
      "label": "Flow (L/min)",
      "numeric": true
     },
     {
      "label": "Second outlet running pressure (bar)",
      "numeric": true
     },
     {
      "label": "Conditions",
      "numeric": false
     }
    ]
   },
   {
    "name": "Pipe run & fittings counter",
    "description": "Sketch each hot and cold branch by diameter and material. Count bends, tees, reducers and stock lengths from the plumber’s chosen layout.",
    "id": "plumber-4",
    "fields": [
     {
      "label": "Pipe diameter/material",
      "numeric": false
     },
     {
      "label": "Run lengths (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Stock length (m)",
      "numeric": true
     },
     {
      "label": "Bends",
      "numeric": true
     },
     {
      "label": "Tees",
      "numeric": true
     },
     {
      "label": "Reducers",
      "numeric": true
     }
    ]
   },
   {
    "name": "Isolation valve map",
    "description": "Connect verified stop taps and valves to the outlets they serve. Generate a labelled handover showing what each valve controls.",
    "id": "plumber-5",
    "fields": [
     {
      "label": "Valve ID/location",
      "numeric": false
     },
     {
      "label": "Outlets served",
      "numeric": false
     },
     {
      "label": "Isolation verified by",
      "numeric": false
     },
     {
      "label": "Date",
      "numeric": false
     },
     {
      "label": "Handover notes",
      "numeric": false
     }
    ]
   }
  ],
  "id": "plumber",
  "name": "Plumber"
 },
 {
  "trade": "Mechanic",
  "tools": [
   {
    "name": "Vehicle inspection & repair approvals",
    "description": "Attach photos and readings to specific vehicle components. Show the driver which repairs are authorised, deferred or still awaiting an answer.",
    "id": "mechanic-1",
    "fields": [
     {
      "label": "Vehicle registration / ID",
      "numeric": false
     },
     {
      "label": "Component",
      "numeric": false
     },
     {
      "label": "Inspection finding",
      "numeric": false
     },
     {
      "label": "Quoted extra (£)",
      "numeric": true
     },
     {
      "label": "Decision: approved/deferred/pending",
      "numeric": false
     },
     {
      "label": "Decision evidence / date",
      "numeric": false
     }
    ]
   },
   {
    "name": "OBD fault comparison",
    "description": "Import two diagnostic scans and group codes by control module. Separate persistent, new and intermittent codes with the recorded operating conditions.",
    "id": "mechanic-2",
    "fields": [
     {
      "label": "Vehicle ID",
      "numeric": false
     },
     {
      "label": "Previous scan codes (comma-separated)",
      "numeric": false
     },
     {
      "label": "Current scan codes (comma-separated)",
      "numeric": false
     },
     {
      "label": "Module",
      "numeric": false
     },
     {
      "label": "Conditions / freeze frame",
      "numeric": false
     },
     {
      "label": "Technician notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "VIN parts fitment check",
    "description": "Compare engine variant, build date and original part numbers with supplier fitment records. Flag unresolved variants before ordering.",
    "id": "mechanic-3",
    "fields": [
     {
      "label": "VIN / vehicle ID",
      "numeric": false
     },
     {
      "label": "Engine/build date",
      "numeric": false
     },
     {
      "label": "Original part reference",
      "numeric": false
     },
     {
      "label": "Supplier fitment reference",
      "numeric": false
     },
     {
      "label": "Unresolved variants",
      "numeric": false
     },
     {
      "label": "Confirmed fitment",
      "numeric": false
     }
    ]
   },
   {
    "name": "MOT advisory tracker",
    "description": "Import or enter prior advisories, group them by component and side, then show what the mechanic has verified, repaired or still needs to inspect.",
    "id": "mechanic-4",
    "fields": [
     {
      "label": "Vehicle ID",
      "numeric": false
     },
     {
      "label": "Prior advisory",
      "numeric": false
     },
     {
      "label": "Component / side",
      "numeric": false
     },
     {
      "label": "Current inspection finding",
      "numeric": false
     },
     {
      "label": "Repair / review status",
      "numeric": false
     },
     {
      "label": "Inspection date",
      "numeric": false
     }
    ]
   },
   {
    "name": "Service interval forecaster",
    "description": "Compare mileage, time since replacement and the manufacturer’s schedule for the exact vehicle. Flag missing history instead of assuming a service was done.",
    "id": "mechanic-5",
    "fields": [
     {
      "label": "Vehicle ID",
      "numeric": false
     },
     {
      "label": "Current mileage",
      "numeric": true
     },
     {
      "label": "Mileage at last service",
      "numeric": true
     },
     {
      "label": "Service interval (miles)",
      "numeric": true
     },
     {
      "label": "Last service date",
      "numeric": false
     },
     {
      "label": "Manufacturer schedule source",
      "numeric": false
     }
    ]
   }
  ],
  "id": "mechanic",
  "name": "Mechanic"
 },
 {
  "trade": "Tiler",
  "tools": [
   {
    "name": "Tile layout comparison",
    "description": "Preview a centred joint and a centred tile. Show the actual widths of the cuts at both ends of a run.",
    "id": "tiler-1",
    "fields": [
     {
      "label": "Net tiled width (mm)",
      "numeric": true
     },
     {
      "label": "Tile width (mm)",
      "numeric": true
     },
     {
      "label": "Joint width (mm)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Niche & pipe cut planner",
    "description": "Place niches, outlets and pipe centres on a tile grid. Produce a numbered drawing for each affected piece with measurements from its edges.",
    "id": "tiler-2",
    "fields": [
     {
      "label": "Wall / room",
      "numeric": false
     },
     {
      "label": "Tile width (mm)",
      "numeric": true
     },
     {
      "label": "Tile height (mm)",
      "numeric": true
     },
     {
      "label": "Niche/pipe centre from left (mm)",
      "numeric": true
     },
     {
      "label": "Centre from base (mm)",
      "numeric": true
     },
     {
      "label": "Opening size / piece reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Grout quantity calculator",
    "description": "Use tile dimensions, joint width and depth, plus the selected product’s coverage data, to estimate bags by grout colour.",
    "id": "tiler-3",
    "fields": [
     {
      "label": "Tiled area (m²)",
      "numeric": true
     },
     {
      "label": "Tile length (mm)",
      "numeric": true
     },
     {
      "label": "Tile width (mm)",
      "numeric": true
     },
     {
      "label": "Joint width (mm)",
      "numeric": true
     },
     {
      "label": "Joint depth (mm)",
      "numeric": true
     },
     {
      "label": "Grout density (kg/L)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Shade & calibre checker",
    "description": "Read batch, shade and calibre codes across boxes. Group compatible lots by room and flag a mixed wall before fitting.",
    "id": "tiler-4",
    "fields": [
     {
      "label": "Product / finish",
      "numeric": false
     },
     {
      "label": "Batch code",
      "numeric": false
     },
     {
      "label": "Shade code",
      "numeric": false
     },
     {
      "label": "Calibre code",
      "numeric": false
     },
     {
      "label": "Quantity / packs",
      "numeric": false
     },
     {
      "label": "Mismatch notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Pattern & vein preview",
    "description": "Arrange photos of individual tiles, rotate permitted pieces and preview a continuous marble-effect pattern across corners.",
    "id": "tiler-5",
    "fields": [
     {
      "label": "Room / surface",
      "numeric": false
     },
     {
      "label": "Tile pattern",
      "numeric": false
     },
     {
      "label": "Vein direction",
      "numeric": false
     },
     {
      "label": "Piece sequence",
      "numeric": false
     },
     {
      "label": "Reference drawing / photos",
      "numeric": false
     },
     {
      "label": "Approved arrangement",
      "numeric": false
     }
    ]
   }
  ],
  "id": "tiler",
  "name": "Tiler"
 },
 {
  "trade": "Appliance Repair",
  "tools": [
   {
    "name": "Appliance plate reader",
    "description": "Extract the full model, product code and production suffix, then take the technician to the matching manufacturer parts list.",
    "id": "appliance-repair-1",
    "fields": [
     {
      "label": "Appliance type",
      "numeric": false
     },
     {
      "label": "Brand",
      "numeric": false
     },
     {
      "label": "Model",
      "numeric": false
     },
     {
      "label": "Serial number",
      "numeric": false
     },
     {
      "label": "Rating plate reference",
      "numeric": false
     },
     {
      "label": "Supplier part reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Fault code interpreter",
    "description": "Look up a displayed code against the exact model’s published guidance. Separate the reported symptom from the engineer’s confirmed diagnosis.",
    "id": "appliance-repair-2",
    "fields": [
     {
      "label": "Appliance model",
      "numeric": false
     },
     {
      "label": "Displayed fault code",
      "numeric": false
     },
     {
      "label": "Manual reference",
      "numeric": false
     },
     {
      "label": "Manual explanation",
      "numeric": false
     },
     {
      "label": "Observed symptoms",
      "numeric": false
     },
     {
      "label": "Technician finding",
      "numeric": false
     }
    ]
   },
   {
    "name": "Cycle failure timeline",
    "description": "Mark when a washer or dishwasher stops during fill, heat, wash, drain or spin. Compare customer reports with a technician’s test cycle.",
    "id": "appliance-repair-3",
    "fields": [
     {
      "label": "Appliance/model",
      "numeric": false
     },
     {
      "label": "Cycle selected",
      "numeric": false
     },
     {
      "label": "Time of failure (min)",
      "numeric": true
     },
     {
      "label": "Stage",
      "numeric": false
     },
     {
      "label": "Symptoms",
      "numeric": false
     },
     {
      "label": "Repeat observations",
      "numeric": false
     }
    ]
   },
   {
    "name": "Recall & serial range check",
    "description": "Compare model and serial details with a specific manufacturer or OPSS notice. Flag incomplete identifiers for a manual check.",
    "id": "appliance-repair-4",
    "fields": [
     {
      "label": "Appliance model",
      "numeric": false
     },
     {
      "label": "Serial number",
      "numeric": false
     },
     {
      "label": "Manufacturer recall source",
      "numeric": false
     },
     {
      "label": "Affected serial range",
      "numeric": false
     },
     {
      "label": "Check date",
      "numeric": false
     },
     {
      "label": "Verified result",
      "numeric": false
     }
    ]
   },
   {
    "name": "Built-in replacement fit check",
    "description": "Compare the cavity, door panel, hinge system and ventilation requirements with a proposed replacement before the customer orders.",
    "id": "appliance-repair-5",
    "fields": [
     {
      "label": "Replacement model",
      "numeric": false
     },
     {
      "label": "Opening width (mm)",
      "numeric": true
     },
     {
      "label": "Opening height (mm)",
      "numeric": true
     },
     {
      "label": "Opening depth (mm)",
      "numeric": true
     },
     {
      "label": "Product dimensions (mm)",
      "numeric": false
     },
     {
      "label": "Ventilation/clearance requirements",
      "numeric": false
     }
    ]
   }
  ],
  "id": "appliance-repair",
  "name": "Appliance Repair"
 },
 {
  "trade": "Electrician",
  "tools": [
   {
    "name": "Circuit change map",
    "description": "Connect verified consumer unit ways to room outlets and compare the current circuit schedule with earlier visits.",
    "id": "electrician-1",
    "fields": [
     {
      "label": "Circuit ID",
      "numeric": false
     },
     {
      "label": "Board/location",
      "numeric": false
     },
     {
      "label": "Existing arrangement",
      "numeric": false
     },
     {
      "label": "Proposed change",
      "numeric": false
     },
     {
      "label": "Drawing revision",
      "numeric": false
     },
     {
      "label": "Verified isolation / record reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Tester results importer",
    "description": "Match supported instrument exports to the correct board and circuit. Highlight unmatched, duplicate or incomplete rows for electrician review.",
    "id": "electrician-2",
    "fields": [
     {
      "label": "Circuit ID",
      "numeric": false
     },
     {
      "label": "Tester serial / calibration date",
      "numeric": false
     },
     {
      "label": "Test type",
      "numeric": false
     },
     {
      "label": "Measured value and unit",
      "numeric": false
     },
     {
      "label": "Applicable procedure/reference",
      "numeric": false
     },
     {
      "label": "Qualified reviewer",
      "numeric": false
     }
    ]
   },
   {
    "name": "EICR remedial tracker",
    "description": "Link each electrician-recorded observation to the affected circuit, repair evidence and retest result. Keep the original classification visible.",
    "id": "electrician-3",
    "fields": [
     {
      "label": "Report reference",
      "numeric": false
     },
     {
      "label": "Circuit/location",
      "numeric": false
     },
     {
      "label": "Observation code",
      "numeric": false
     },
     {
      "label": "Remedial scope",
      "numeric": false
     },
     {
      "label": "Status",
      "numeric": false
     },
     {
      "label": "Retest evidence",
      "numeric": false
     }
    ]
   },
   {
    "name": "Phase load viewer",
    "description": "Chart measured loads across phases over the same time window. Show imbalance and missing readings without prescribing circuit changes.",
    "id": "electrician-4",
    "fields": [
     {
      "label": "Phase L1 (A)",
      "numeric": true
     },
     {
      "label": "Phase L2 (A)",
      "numeric": true
     },
     {
      "label": "Phase L3 (A)",
      "numeric": true
     },
     {
      "label": "Load conditions",
      "numeric": false
     },
     {
      "label": "Meter / date",
      "numeric": false
     }
    ]
   },
   {
    "name": "Accessory schedule builder",
    "description": "Mark sockets, switches, dimmers and data points on a floor plan. Count faceplates, gangs, finishes and back boxes separately by room.",
    "id": "electrician-5",
    "fields": [
     {
      "label": "Room/location",
      "numeric": false
     },
     {
      "label": "Accessory type",
      "numeric": false
     },
     {
      "label": "Finish / rating",
      "numeric": false
     },
     {
      "label": "Quantity",
      "numeric": true
     },
     {
      "label": "Product code",
      "numeric": false
     },
     {
      "label": "Drawing revision",
      "numeric": false
     }
    ]
   }
  ],
  "id": "electrician",
  "name": "Electrician"
 },
 {
  "trade": "Builder",
  "tools": [
   {
    "name": "Concealed work map",
    "description": "Pin measured photographs of services and structural details to each wall before closing it up. Keep inspection status separate.",
    "id": "builder-1",
    "fields": [
     {
      "label": "Site/room",
      "numeric": false
     },
     {
      "label": "Concealed element",
      "numeric": false
     },
     {
      "label": "Location from fixed reference",
      "numeric": false
     },
     {
      "label": "Measurement",
      "numeric": false
     },
     {
      "label": "Drawing/photo reference",
      "numeric": false
     },
     {
      "label": "Inspection date",
      "numeric": false
     }
    ]
   },
   {
    "name": "Drawing revision overlay",
    "description": "Align two drawing versions and highlight moved openings, wall changes and affected work packages for the builder to confirm.",
    "id": "builder-2",
    "fields": [
     {
      "label": "Drawing reference",
      "numeric": false
     },
     {
      "label": "Previous revision",
      "numeric": false
     },
     {
      "label": "Current revision",
      "numeric": false
     },
     {
      "label": "Affected area",
      "numeric": false
     },
     {
      "label": "Difference",
      "numeric": false
     },
     {
      "label": "Action/owner",
      "numeric": false
     }
    ]
   },
   {
    "name": "Opening schedule checker",
    "description": "Compare structural openings, approved lintel references, frame sizes and finished reveals. Surface inconsistencies before masonry proceeds.",
    "id": "builder-3",
    "fields": [
     {
      "label": "Opening ID",
      "numeric": false
     },
     {
      "label": "Measured width (mm)",
      "numeric": true
     },
     {
      "label": "Measured height (mm)",
      "numeric": true
     },
     {
      "label": "Approved opening dimensions",
      "numeric": false
     },
     {
      "label": "Lintel/detail reference",
      "numeric": false
     },
     {
      "label": "Reviewer",
      "numeric": false
     }
    ]
   },
   {
    "name": "Concrete pour planner",
    "description": "Split an approved foundation or slab design into pours. Convert measured volumes into delivery quantities and reconcile actual tickets.",
    "id": "builder-4",
    "fields": [
     {
      "label": "Length (m)",
      "numeric": true
     },
     {
      "label": "Width (m)",
      "numeric": true
     },
     {
      "label": "Depth (m)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     },
     {
      "label": "Mix specification / delivery reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Extension tie-in survey",
    "description": "Record existing floor levels, thresholds, roof junctions and drainage interfaces. Flag unresolved connections between new and existing work.",
    "id": "builder-5",
    "fields": [
     {
      "label": "Existing structure",
      "numeric": false
     },
     {
      "label": "Tie-in location",
      "numeric": false
     },
     {
      "label": "Survey measurements",
      "numeric": false
     },
     {
      "label": "Approved detail reference",
      "numeric": false
     },
     {
      "label": "Access constraints",
      "numeric": false
     },
     {
      "label": "Engineer review",
      "numeric": false
     }
    ]
   }
  ],
  "id": "builder",
  "name": "Builder"
 },
 {
  "trade": "Heating",
  "tools": [
   {
    "name": "Radiator shortfall map",
    "description": "Compare room heat losses with emitter output at a chosen design temperature. Highlight the rooms that need further design work.",
    "id": "heating-1",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Design heat requirement (W)",
      "numeric": true
     },
     {
      "label": "Verified radiator output (W)",
      "numeric": true
     },
     {
      "label": "Flow/return temperatures",
      "numeric": false
     },
     {
      "label": "Product data reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Hydronic balancing log",
    "description": "Compare radiator design flows with measured flows and recorded valve settings before and after balancing.",
    "id": "heating-2",
    "fields": [
     {
      "label": "Circuit / radiator",
      "numeric": false
     },
     {
      "label": "Flow reading",
      "numeric": false
     },
     {
      "label": "Return reading",
      "numeric": false
     },
     {
      "label": "Valve setting",
      "numeric": false
     },
     {
      "label": "Measured flow rate",
      "numeric": false
     },
     {
      "label": "Engineer notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Underfloor heating loop map",
    "description": "Link each manifold port to its room, loop length and verified layout. Retrieve the right circuit for a return visit.",
    "id": "heating-3",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Loop ID",
      "numeric": false
     },
     {
      "label": "Pipe length (m)",
      "numeric": true
     },
     {
      "label": "Pipe spacing (mm)",
      "numeric": true
     },
     {
      "label": "Manifold port",
      "numeric": false
     },
     {
      "label": "Drawing/reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Heat-up curve comparison",
    "description": "Plot each zone’s temperature rise alongside its call for heat. Compare slow rooms with earlier runs under similar conditions.",
    "id": "heating-4",
    "fields": [
     {
      "label": "System/room",
      "numeric": false
     },
     {
      "label": "Baseline time to target (min)",
      "numeric": true
     },
     {
      "label": "Current time to target (min)",
      "numeric": true
     },
     {
      "label": "Starting/target temperature",
      "numeric": false
     },
     {
      "label": "Test conditions",
      "numeric": false
     }
    ]
   },
   {
    "name": "Heating circuit survey",
    "description": "Sketch one-pipe, two-pipe and mixed branches, recording pipe sizes, emitters and unknown connections for the designer.",
    "id": "heating-5",
    "fields": [
     {
      "label": "Circuit ID",
      "numeric": false
     },
     {
      "label": "Heat source",
      "numeric": false
     },
     {
      "label": "Pipe route / diameter",
      "numeric": false
     },
     {
      "label": "Valves / controls",
      "numeric": false
     },
     {
      "label": "Confirmed sketch reference",
      "numeric": false
     },
     {
      "label": "Outstanding checks",
      "numeric": false
     }
    ]
   }
  ],
  "id": "heating",
  "name": "Heating"
 },
 {
  "trade": "Gas Engineer",
  "tools": [
   {
    "name": "Boiler variant & spares check",
    "description": "Match the engineer-confirmed GC number, serial range and appliance revision to the correct parts diagram.",
    "id": "gas-engineer-1",
    "fields": [
     {
      "label": "Boiler brand/model",
      "numeric": false
     },
     {
      "label": "Serial/GC number",
      "numeric": false
     },
     {
      "label": "Existing part code",
      "numeric": false
     },
     {
      "label": "Supplier catalogue reference",
      "numeric": false
     },
     {
      "label": "Variant differences",
      "numeric": false
     },
     {
      "label": "Confirmed part",
      "numeric": false
     }
    ]
   },
   {
    "name": "Benchmark commissioning companion",
    "description": "Collect model-specific commissioning evidence and highlight missing entries before the engineer completes the official record.",
    "id": "gas-engineer-2",
    "fields": [
     {
      "label": "Boiler/installation ID",
      "numeric": false
     },
     {
      "label": "Commissioning record reference",
      "numeric": false
     },
     {
      "label": "Manufacturer instructions version",
      "numeric": false
     },
     {
      "label": "Recorded readings",
      "numeric": false
     },
     {
      "label": "Incomplete checks",
      "numeric": false
     },
     {
      "label": "Registered engineer",
      "numeric": false
     }
    ]
   },
   {
    "name": "Combustion reading comparison",
    "description": "Import analyser reports with appliance ID, operating mode and date. Compare like-for-like readings with their source documents.",
    "id": "gas-engineer-3",
    "fields": [
     {
      "label": "Appliance",
      "numeric": false
     },
     {
      "label": "Previous readings & units",
      "numeric": false
     },
     {
      "label": "Current readings & units",
      "numeric": false
     },
     {
      "label": "Test conditions",
      "numeric": false
     },
     {
      "label": "Manufacturer limits reference",
      "numeric": false
     },
     {
      "label": "Registered engineer review",
      "numeric": false
     }
    ]
   },
   {
    "name": "Flue configuration record",
    "description": "Map the installed flue sections, bends and terminal photos against the exact appliance manual revision for qualified review.",
    "id": "gas-engineer-4",
    "fields": [
     {
      "label": "Appliance",
      "numeric": false
     },
     {
      "label": "Flue type",
      "numeric": false
     },
     {
      "label": "Route/length recorded",
      "numeric": false
     },
     {
      "label": "Component reference",
      "numeric": false
     },
     {
      "label": "Manufacturer design reference",
      "numeric": false
     },
     {
      "label": "Inspection evidence",
      "numeric": false
     }
    ]
   },
   {
    "name": "Landlord appliance register",
    "description": "Track each gas appliance and flue separately across a property portfolio, with engineer-recorded check outcomes and outstanding access issues.",
    "id": "gas-engineer-5",
    "fields": [
     {
      "label": "Property/appliance ID",
      "numeric": false
     },
     {
      "label": "Make/model/serial",
      "numeric": false
     },
     {
      "label": "Last inspection date",
      "numeric": false
     },
     {
      "label": "Next due date",
      "numeric": false
     },
     {
      "label": "Record reference",
      "numeric": false
     },
     {
      "label": "Engineer notes",
      "numeric": false
     }
    ]
   }
  ],
  "id": "gas-engineer",
  "name": "Gas Engineer"
 },
 {
  "trade": "Locksmith",
  "tools": [
   {
    "name": "Multipoint lock matcher",
    "description": "Use backset, centres, faceplate and locking-point measurements to eliminate incompatible replacement mechanisms.",
    "id": "locksmith-1",
    "fields": [
     {
      "label": "Door/lock brand",
      "numeric": false
     },
     {
      "label": "Faceplate markings",
      "numeric": false
     },
     {
      "label": "Backset (mm)",
      "numeric": true
     },
     {
      "label": "Centres PZ (mm)",
      "numeric": true
     },
     {
      "label": "Lock case details",
      "numeric": false
     },
     {
      "label": "Supplier confirmation",
      "numeric": false
     }
    ]
   },
   {
    "name": "Cylinder sizing assistant",
    "description": "Record internal and external lengths separately, including furniture thickness, orientation and required thumbturn position.",
    "id": "locksmith-2",
    "fields": [
     {
      "label": "Door reference",
      "numeric": false
     },
     {
      "label": "Internal side (mm)",
      "numeric": true
     },
     {
      "label": "External side (mm)",
      "numeric": true
     },
     {
      "label": "Cylinder format",
      "numeric": false
     },
     {
      "label": "Handle thickness / reference",
      "numeric": false
     },
     {
      "label": "Confirmed product",
      "numeric": false
     }
    ]
   },
   {
    "name": "Door alignment survey",
    "description": "Map frame gaps, hinge movement and engagement issues on an authorised repair to distinguish alignment problems from a suspected failed mechanism.",
    "id": "locksmith-3",
    "fields": [
     {
      "label": "Door ID",
      "numeric": false
     },
     {
      "label": "Top gap (mm)",
      "numeric": true
     },
     {
      "label": "Middle gap (mm)",
      "numeric": true
     },
     {
      "label": "Bottom gap (mm)",
      "numeric": true
     },
     {
      "label": "Hinge condition",
      "numeric": false
     },
     {
      "label": "Observed binding",
      "numeric": false
     }
    ]
   },
   {
    "name": "Door closer shortlist",
    "description": "Filter manufacturer options by door width, weight and mounting constraints. Leave fire-door suitability to competent review.",
    "id": "locksmith-4",
    "fields": [
     {
      "label": "Door ID",
      "numeric": false
     },
     {
      "label": "Door width (mm)",
      "numeric": true
     },
     {
      "label": "Door weight (kg)",
      "numeric": true
     },
     {
      "label": "Mounting arrangement",
      "numeric": false
     },
     {
      "label": "Manufacturer selection guide",
      "numeric": false
     },
     {
      "label": "Approved closer",
      "numeric": false
     }
    ]
   },
   {
    "name": "Restricted key order register",
    "description": "Track controlled key requests, approved custodians and returns using private reference IDs. Exclude key images, cut codes and public addresses.",
    "id": "locksmith-5",
    "fields": [
     {
      "label": "Authorised request ID",
      "numeric": false
     },
     {
      "label": "Key system reference (no key codes)",
      "numeric": false
     },
     {
      "label": "Quantity",
      "numeric": true
     },
     {
      "label": "Authority verified by",
      "numeric": false
     },
     {
      "label": "Supplier order reference",
      "numeric": false
     },
     {
      "label": "Status",
      "numeric": false
     }
    ]
   }
  ],
  "id": "locksmith",
  "name": "Locksmith"
 },
 {
  "trade": "Carpenter",
  "tools": [
   {
    "name": "Timber length optimiser",
    "description": "Fit finished runs into available timber and offcuts, including trim, blade loss and sections that must stay in one piece.",
    "id": "carpenter-1",
    "fields": [
     {
      "label": "Required cuts (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Stock length (m)",
      "numeric": true
     },
     {
      "label": "Saw kerf (mm)",
      "numeric": true
     },
     {
      "label": "Material / section",
      "numeric": false
     }
    ]
   },
   {
    "name": "Door fitting survey",
    "description": "Record the opening at several heights, diagonals, lining depth and floor clearance. Produce a door-specific fitting sketch.",
    "id": "carpenter-2",
    "fields": [
     {
      "label": "Door reference",
      "numeric": false
     },
     {
      "label": "Opening width (mm)",
      "numeric": true
     },
     {
      "label": "Opening height (mm)",
      "numeric": true
     },
     {
      "label": "Door size (mm)",
      "numeric": false
     },
     {
      "label": "Clearance requirements",
      "numeric": false
     },
     {
      "label": "Hinge/lining notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Skirting corner planner",
    "description": "Record actual corner angles, profile and direction. Produce paired left and right piece diagrams to avoid mirrored cuts.",
    "id": "carpenter-3",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Wall lengths (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Stock length (m)",
      "numeric": true
     },
     {
      "label": "Corners / angles",
      "numeric": false
     },
     {
      "label": "Profile reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Stair trim templater",
    "description": "Capture individual tread and riser sizes on an existing staircase. Label each finish piece and flag non-square ends.",
    "id": "carpenter-4",
    "fields": [
     {
      "label": "Stair / step ID",
      "numeric": false
     },
     {
      "label": "Riser height (mm)",
      "numeric": true
     },
     {
      "label": "Tread depth (mm)",
      "numeric": true
     },
     {
      "label": "Trim profile",
      "numeric": false
     },
     {
      "label": "Template reference",
      "numeric": false
     },
     {
      "label": "Fit notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Cladding course set-out",
    "description": "Compare board cover widths, joints and openings across an elevation. Show the final course width before the first board goes on.",
    "id": "carpenter-5",
    "fields": [
     {
      "label": "Net height (mm)",
      "numeric": true
     },
     {
      "label": "Effective course height (mm)",
      "numeric": true
     },
     {
      "label": "Cladding width (mm)",
      "numeric": true
     },
     {
      "label": "Opening/edge details",
      "numeric": false
     },
     {
      "label": "Product guide",
      "numeric": false
     }
    ]
   }
  ],
  "id": "carpenter",
  "name": "Carpenter"
 },
 {
  "trade": "Joiner",
  "tools": [
   {
    "name": "Cabinet revision planner",
    "description": "Change a cabinet dimension and see exactly which panels, fittings and already-cut pieces need revisiting.",
    "id": "joiner-1",
    "fields": [
     {
      "label": "Cabinet ID",
      "numeric": false
     },
     {
      "label": "Previous revision",
      "numeric": false
     },
     {
      "label": "Current revision",
      "numeric": false
     },
     {
      "label": "Changed dimensions",
      "numeric": false
     },
     {
      "label": "Hardware affected",
      "numeric": false
     },
     {
      "label": "Approval/reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Sheet nesting & grain matching",
    "description": "Arrange panels across sheets while respecting veneer direction, continuous grain groups, kerf and unusable areas.",
    "id": "joiner-2",
    "fields": [
     {
      "label": "Sheet width (mm)",
      "numeric": true
     },
     {
      "label": "Sheet length (mm)",
      "numeric": true
     },
     {
      "label": "Cut list and quantities",
      "numeric": false
     },
     {
      "label": "Grain direction",
      "numeric": false
     },
     {
      "label": "Cut spacing / kerf",
      "numeric": false
     },
     {
      "label": "Approved nesting sketch",
      "numeric": false
     }
    ]
   },
   {
    "name": "Hinge & runner configurator",
    "description": "Compare door dimensions, overlay, cabinet depth and drawer clearances with the chosen fitting manufacturer’s product data.",
    "id": "joiner-3",
    "fields": [
     {
      "label": "Cabinet ID",
      "numeric": false
     },
     {
      "label": "Door/drawer dimensions",
      "numeric": false
     },
     {
      "label": "Overlay/inset",
      "numeric": false
     },
     {
      "label": "Hinge / runner reference",
      "numeric": false
     },
     {
      "label": "Manufacturer guide",
      "numeric": false
     },
     {
      "label": "Confirmed selection",
      "numeric": false
     }
    ]
   },
   {
    "name": "Edge banding schedule",
    "description": "Mark exposed edges on each panel. Total banding by finish, thickness and colour, and distinguish raw panel sizes from finished sizes.",
    "id": "joiner-4",
    "fields": [
     {
      "label": "Panel ID",
      "numeric": false
     },
     {
      "label": "Edge lengths (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     },
     {
      "label": "Edge banding specification",
      "numeric": false
     }
    ]
   },
   {
    "name": "Scribe profile template",
    "description": "Record wall deviations at measured heights and translate them into a labelled filler-panel profile for workshop review.",
    "id": "joiner-5",
    "fields": [
     {
      "label": "Panel reference",
      "numeric": false
     },
     {
      "label": "Scribe offsets (mm)",
      "numeric": false
     },
     {
      "label": "Wall/ceiling reference",
      "numeric": false
     },
     {
      "label": "Template / revision",
      "numeric": false
     },
     {
      "label": "Fit notes",
      "numeric": false
     }
    ]
   }
  ],
  "id": "joiner",
  "name": "Joiner"
 },
 {
  "trade": "Roofer",
  "tools": [
   {
    "name": "Roof tile sourcing request",
    "description": "Use tile stamps, underside, interlock profile and sample dimensions to request a confirmed match from roofing or reclamation suppliers.",
    "id": "roofer-1",
    "fields": [
     {
      "label": "Existing tile make/profile",
      "numeric": false
     },
     {
      "label": "Dimensions and markings",
      "numeric": false
     },
     {
      "label": "Colour/weathering",
      "numeric": false
     },
     {
      "label": "Sample reference",
      "numeric": false
     },
     {
      "label": "Supplier reference",
      "numeric": false
     },
     {
      "label": "Confirmed match",
      "numeric": false
     }
    ]
   },
   {
    "name": "Roof face take-off",
    "description": "Split the roof into measured slopes and count tiles, ridges, hips and valleys against the selected covering’s data.",
    "id": "roofer-2",
    "fields": [
     {
      "label": "Roof face ID",
      "numeric": false
     },
     {
      "label": "Slope length (m)",
      "numeric": true
     },
     {
      "label": "Width (m)",
      "numeric": true
     },
     {
      "label": "Shape/openings",
      "numeric": false
     },
     {
      "label": "Covering specification",
      "numeric": false
     },
     {
      "label": "Measured roof reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Batten gauge planner",
    "description": "Compare possible whole course counts using measured slope length and manufacturer limits. Flag unresolved eaves and ridge details.",
    "id": "roofer-3",
    "fields": [
     {
      "label": "Roof face",
      "numeric": false
     },
     {
      "label": "Measured distance (mm)",
      "numeric": true
     },
     {
      "label": "Manufacturer minimum gauge (mm)",
      "numeric": true
     },
     {
      "label": "Manufacturer maximum gauge (mm)",
      "numeric": true
     },
     {
      "label": "Approved specification",
      "numeric": false
     }
    ]
   },
   {
    "name": "Leak path overlay",
    "description": "Map internal damp patches against roof penetrations and weather history. Keep suspected paths separate from confirmed defects.",
    "id": "roofer-4",
    "fields": [
     {
      "label": "Roof face/location",
      "numeric": false
     },
     {
      "label": "Observed water stain",
      "numeric": false
     },
     {
      "label": "Weather conditions",
      "numeric": false
     },
     {
      "label": "Suspected path",
      "numeric": false
     },
     {
      "label": "Photo/drawing reference",
      "numeric": false
     },
     {
      "label": "Inspection notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Gutter run schedule",
    "description": "Trace eaves, corners, outlets and downpipes. Count matching profile lengths, stop ends, unions and brackets for each run.",
    "id": "roofer-5",
    "fields": [
     {
      "label": "Gutter runs (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Stock length (m)",
      "numeric": true
     },
     {
      "label": "Outlets",
      "numeric": true
     },
     {
      "label": "Corners",
      "numeric": true
     },
     {
      "label": "Stop ends",
      "numeric": true
     }
    ]
   }
  ],
  "id": "roofer",
  "name": "Roofer"
 },
 {
  "trade": "Bricklayer",
  "tools": [
   {
    "name": "Brick match & sample board",
    "description": "Compare weathered elevations with physical samples, then record the chosen blend and mortar appearance for each wall.",
    "id": "bricklayer-1",
    "fields": [
     {
      "label": "Existing brick colour/texture",
      "numeric": false
     },
     {
      "label": "Brick dimensions",
      "numeric": false
     },
     {
      "label": "Mortar appearance",
      "numeric": false
     },
     {
      "label": "Sample/reference",
      "numeric": false
     },
     {
      "label": "Supplier",
      "numeric": false
     },
     {
      "label": "Approved sample",
      "numeric": false
     }
    ]
   },
   {
    "name": "Course gauge planner",
    "description": "Check sill, lintel and coping heights against the specified brick and bed-joint module. Show leftover dimensions by opening.",
    "id": "bricklayer-2",
    "fields": [
     {
      "label": "Height to gauge (mm)",
      "numeric": true
     },
     {
      "label": "Brick height (mm)",
      "numeric": true
     },
     {
      "label": "Joint thickness (mm)",
      "numeric": true
     },
     {
      "label": "Approved datum",
      "numeric": false
     }
    ]
   },
   {
    "name": "Bond set-out preview",
    "description": "Model the selected bond around corners, piers and reveals. Highlight awkward closers and small cut pieces before starting.",
    "id": "bricklayer-3",
    "fields": [
     {
      "label": "Wall reference",
      "numeric": false
     },
     {
      "label": "Bond type",
      "numeric": false
     },
     {
      "label": "Brick dimensions",
      "numeric": false
     },
     {
      "label": "Openings/corners",
      "numeric": false
     },
     {
      "label": "Course sketch reference",
      "numeric": false
     },
     {
      "label": "Review notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Brick pack calculator",
    "description": "Deduct openings and include returns, wall skins and special units. Split orders into full packs and loose bricks by type.",
    "id": "bricklayer-4",
    "fields": [
     {
      "label": "Net wall area (m²)",
      "numeric": true
     },
     {
      "label": "Brick length (mm)",
      "numeric": true
     },
     {
      "label": "Brick height (mm)",
      "numeric": true
     },
     {
      "label": "Joint width (mm)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Repointing estimator",
    "description": "Use measured joint lengths, widths and agreed rake-out depth to estimate mortar volume for each elevation and finish.",
    "id": "bricklayer-5",
    "fields": [
     {
      "label": "Joint length (m)",
      "numeric": true
     },
     {
      "label": "Joint width (mm)",
      "numeric": true
     },
     {
      "label": "Joint depth (mm)",
      "numeric": true
     },
     {
      "label": "Product / mix reference",
      "numeric": false
     },
     {
      "label": "Waste allowance (%)",
      "numeric": true
     }
    ]
   }
  ],
  "id": "bricklayer",
  "name": "Bricklayer"
 },
 {
  "trade": "Painter & Decorator",
  "tools": [
   {
    "name": "Room finish schedule",
    "description": "Save the customer-approved colour, sheen and product for every wall, ceiling and piece of woodwork. Show what changes when one finish is revised.",
    "id": "painter-decorator-1",
    "fields": [
     {
      "label": "Room / surface",
      "numeric": false
     },
     {
      "label": "Finish product",
      "numeric": false
     },
     {
      "label": "Colour / code",
      "numeric": false
     },
     {
      "label": "Sheen",
      "numeric": false
     },
     {
      "label": "Coats",
      "numeric": true
     },
     {
      "label": "Sample approval",
      "numeric": false
     }
    ]
   },
   {
    "name": "Paint tin optimiser",
    "description": "Deduct openings and calculate coats using product coverage. Compare tin sizes across rooms while keeping primers and topcoats separate.",
    "id": "painter-decorator-2",
    "fields": [
     {
      "label": "Area (m²)",
      "numeric": true
     },
     {
      "label": "Coverage (m²/L)",
      "numeric": true
     },
     {
      "label": "Coats",
      "numeric": true
     },
     {
      "label": "Tin size (L)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Wallpaper drop planner",
    "description": "Use roll length, wall heights, repeat and match type to assign drops to rolls and minimise unusable remnants.",
    "id": "painter-decorator-3",
    "fields": [
     {
      "label": "Wall width (m)",
      "numeric": true
     },
     {
      "label": "Drop height (m)",
      "numeric": true
     },
     {
      "label": "Roll width (m)",
      "numeric": true
     },
     {
      "label": "Roll length (m)",
      "numeric": true
     },
     {
      "label": "Pattern repeat (m)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Surface prep map",
    "description": "Mark staining, peeling, cracks and previous coatings on individual wall photos. Separate patch preparation from full-wall treatment.",
    "id": "painter-decorator-4",
    "fields": [
     {
      "label": "Surface / room",
      "numeric": false
     },
     {
      "label": "Substrate",
      "numeric": false
     },
     {
      "label": "Observed defects",
      "numeric": false
     },
     {
      "label": "Prep required",
      "numeric": false
     },
     {
      "label": "Product guidance",
      "numeric": false
     },
     {
      "label": "Completion notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Touch-up finder",
    "description": "Scan the tin label, batch and tint formula and link them to a surface. Retrieve the correct leftover tin when the customer calls back.",
    "id": "painter-decorator-5",
    "fields": [
     {
      "label": "Room/surface",
      "numeric": false
     },
     {
      "label": "Original product",
      "numeric": false
     },
     {
      "label": "Colour code",
      "numeric": false
     },
     {
      "label": "Batch/date",
      "numeric": false
     },
     {
      "label": "Sample check",
      "numeric": false
     },
     {
      "label": "Touch-up result",
      "numeric": false
     }
    ]
   }
  ],
  "id": "painter-decorator",
  "name": "Painter & Decorator"
 },
 {
  "trade": "Plasterer",
  "tools": [
   {
    "name": "Plaster bag planner",
    "description": "Split backing, finishing and patch repairs by area and product thickness. Pool matching products before rounding to full bags.",
    "id": "plasterer-1",
    "fields": [
     {
      "label": "Area (m²)",
      "numeric": true
     },
     {
      "label": "Product coverage per bag (m²)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Board joint layout",
    "description": "Lay out boards over measured walls or ceilings, mark openings and show joints against the approved support layout.",
    "id": "plasterer-2",
    "fields": [
     {
      "label": "Room/wall",
      "numeric": false
     },
     {
      "label": "Board width (mm)",
      "numeric": true
     },
     {
      "label": "Board height (mm)",
      "numeric": true
     },
     {
      "label": "Net dimensions",
      "numeric": false
     },
     {
      "label": "Joint positions / drawing reference",
      "numeric": false
     },
     {
      "label": "Board specification",
      "numeric": false
     }
    ]
   },
   {
    "name": "Bead & reveal counter",
    "description": "Measure exposed corners, window returns, stop ends and specified movement joints to produce lengths by bead profile.",
    "id": "plasterer-3",
    "fields": [
     {
      "label": "Bead runs (m, comma-separated)",
      "numeric": false
     },
     {
      "label": "Stock length (m)",
      "numeric": true
     },
     {
      "label": "Reveal count",
      "numeric": true
     },
     {
      "label": "Bead type",
      "numeric": false
     }
    ]
   },
   {
    "name": "Background condition map",
    "description": "Record each surface’s existing finish, suction assessment, hollow patches and specified preparation by zone.",
    "id": "plasterer-4",
    "fields": [
     {
      "label": "Room/wall",
      "numeric": false
     },
     {
      "label": "Background material",
      "numeric": false
     },
     {
      "label": "Moisture/condition observations",
      "numeric": false
     },
     {
      "label": "Preparation selected",
      "numeric": false
     },
     {
      "label": "Product guide",
      "numeric": false
     },
     {
      "label": "Inspection notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Mix & setting diary",
    "description": "Record product, batch, room conditions, mix time and finishing milestones to compare working windows across similar surfaces.",
    "id": "plasterer-5",
    "fields": [
     {
      "label": "Product/batch",
      "numeric": false
     },
     {
      "label": "Mix time",
      "numeric": false
     },
     {
      "label": "Water per bag (L)",
      "numeric": true
     },
     {
      "label": "Ambient conditions",
      "numeric": false
     },
     {
      "label": "Setting observations",
      "numeric": false
     },
     {
      "label": "Application record",
      "numeric": false
     }
    ]
   }
  ],
  "id": "plasterer",
  "name": "Plasterer"
 },
 {
  "trade": "Landscaper",
  "tools": [
   {
    "name": "Patio pack planner",
    "description": "Translate a chosen laying pattern into actual slab sizes and compare loose-piece purchases with whole project packs.",
    "id": "landscaper-1",
    "fields": [
     {
      "label": "Paving area (m²)",
      "numeric": true
     },
     {
      "label": "Pack coverage (m²)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Planting bed designer",
    "description": "Filter plants by aspect, soil and moisture. Project mature spread across the measured bed to reveal crowding and gaps.",
    "id": "landscaper-2",
    "fields": [
     {
      "label": "Bed ID",
      "numeric": false
     },
     {
      "label": "Length (m)",
      "numeric": true
     },
     {
      "label": "Width (m)",
      "numeric": true
     },
     {
      "label": "Plant list / spacing",
      "numeric": false
     },
     {
      "label": "Sun and soil observations",
      "numeric": false
     },
     {
      "label": "Approved layout",
      "numeric": false
     }
    ]
   },
   {
    "name": "Turf roll layout",
    "description": "Fit rolls to curved lawn boundaries, mark staggered joins and show where cut pieces can be reused.",
    "id": "landscaper-3",
    "fields": [
     {
      "label": "Lawn area (m²)",
      "numeric": true
     },
     {
      "label": "Roll coverage (m²)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Decking board planner",
    "description": "Compare laying directions, stock lengths, border boards and gaps against a confirmed support plan. Identify short end pieces.",
    "id": "landscaper-4",
    "fields": [
     {
      "label": "Deck width (m)",
      "numeric": true
     },
     {
      "label": "Board effective width incl. gap (mm)",
      "numeric": true
     },
     {
      "label": "Board length (m)",
      "numeric": true
     },
     {
      "label": "Run length (m)",
      "numeric": true
     },
     {
      "label": "Allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Fence bay set-out",
    "description": "Place gates, corner posts and changes of level along a measured boundary. Compare equal bays with a final cut panel.",
    "id": "landscaper-5",
    "fields": [
     {
      "label": "Fence run (m)",
      "numeric": true
     },
     {
      "label": "Maximum bay width (m)",
      "numeric": true
     },
     {
      "label": "Gate width (m)",
      "numeric": true
     },
     {
      "label": "Corner/end constraints",
      "numeric": false
     },
     {
      "label": "Product specification",
      "numeric": false
     }
    ]
   }
  ],
  "id": "landscaper",
  "name": "Landscaper"
 },
 {
  "trade": "Groundworker",
  "tools": [
   {
    "name": "Excavation load planner",
    "description": "Turn reviewed cut volumes, material type, density and bulking assumptions into a range of vehicle loads, checking mass and volume separately.",
    "id": "groundworker-1",
    "fields": [
     {
      "label": "Excavation length (m)",
      "numeric": true
     },
     {
      "label": "Width (m)",
      "numeric": true
     },
     {
      "label": "Depth (m)",
      "numeric": true
     },
     {
      "label": "Vehicle capacity (m³)",
      "numeric": true
     },
     {
      "label": "Bulking allowance (%)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Formation level checker",
    "description": "Compare surveyed spot levels with approved formation levels. Colour a grid by remaining cut or fill and flag missing measurements.",
    "id": "groundworker-2",
    "fields": [
     {
      "label": "Station / location",
      "numeric": false
     },
     {
      "label": "Design level (m)",
      "numeric": true
     },
     {
      "label": "Measured level (m)",
      "numeric": true
     },
     {
      "label": "Datum reference",
      "numeric": false
     },
     {
      "label": "Survey instrument",
      "numeric": false
     }
    ]
   },
   {
    "name": "Trench quantities calculator",
    "description": "Divide trenches into measured sections and separate bedding, surround, displaced pipe volume, backfill and reinstatement quantities.",
    "id": "groundworker-3",
    "fields": [
     {
      "label": "Trench length (m)",
      "numeric": true
     },
     {
      "label": "Width (m)",
      "numeric": true
     },
     {
      "label": "Depth (m)",
      "numeric": true
     },
     {
      "label": "Bedding depth (m)",
      "numeric": true
     },
     {
      "label": "Drawing reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Compaction test map",
    "description": "Tag each fill layer and test location with laboratory references and recorded results. Show untested areas and pending retests.",
    "id": "groundworker-4",
    "fields": [
     {
      "label": "Test location",
      "numeric": false
     },
     {
      "label": "Layer/material",
      "numeric": false
     },
     {
      "label": "Measured result & unit",
      "numeric": false
     },
     {
      "label": "Test method/standard",
      "numeric": false
     },
     {
      "label": "Report reference",
      "numeric": false
     },
     {
      "label": "Reviewer",
      "numeric": false
     }
    ]
   },
   {
    "name": "Muck-away reconciliation",
    "description": "Match excavation zones, material classifications supplied by the contractor, vehicle tickets and actual disposal weights to find unexplained differences.",
    "id": "groundworker-5",
    "fields": [
     {
      "label": "Load ID",
      "numeric": false
     },
     {
      "label": "Vehicle/transfer note",
      "numeric": false
     },
     {
      "label": "Measured volume (m³)",
      "numeric": true
     },
     {
      "label": "Weight if known",
      "numeric": false
     },
     {
      "label": "Destination",
      "numeric": false
     },
     {
      "label": "Date",
      "numeric": false
     }
    ]
   }
  ],
  "id": "groundworker",
  "name": "Groundworker"
 },
 {
  "trade": "Glazier",
  "tools": [
   {
    "name": "Sealed unit order check",
    "description": "Compare production dimensions, glass specification, spacer and orientation with the supplier’s acknowledgement. Flag transposed widths and heights.",
    "id": "glazier-1",
    "fields": [
     {
      "label": "Unit ID",
      "numeric": false
     },
     {
      "label": "Width (mm)",
      "numeric": true
     },
     {
      "label": "Height (mm)",
      "numeric": true
     },
     {
      "label": "Overall thickness (mm)",
      "numeric": true
     },
     {
      "label": "Build-up / spacer",
      "numeric": false
     },
     {
      "label": "Supplier order confirmation",
      "numeric": false
     }
    ]
   },
   {
    "name": "Glass build-up reader",
    "description": "Record compatible meter readings for pane thickness, cavity and coating surface. Compare them with the proposed replacement construction.",
    "id": "glazier-2",
    "fields": [
     {
      "label": "Pane ID",
      "numeric": false
     },
     {
      "label": "Measured thicknesses",
      "numeric": false
     },
     {
      "label": "Spacer width",
      "numeric": false
     },
     {
      "label": "Markings / coating",
      "numeric": false
     },
     {
      "label": "Manufacturer reference",
      "numeric": false
     },
     {
      "label": "Verified build-up",
      "numeric": false
     }
    ]
   },
   {
    "name": "Shaped pane templater",
    "description": "Capture rakes, corner radii, diagonals and viewing side for a non-rectangular pane. Generate a dimensioned drawing for supplier review.",
    "id": "glazier-3",
    "fields": [
     {
      "label": "Pane ID",
      "numeric": false
     },
     {
      "label": "Template width (mm)",
      "numeric": true
     },
     {
      "label": "Template height (mm)",
      "numeric": true
     },
     {
      "label": "Shape/offsets",
      "numeric": false
     },
     {
      "label": "Template reference",
      "numeric": false
     },
     {
      "label": "Supplier sign-off",
      "numeric": false
     }
    ]
   },
   {
    "name": "Obscure glass matcher",
    "description": "Compare backlit samples against a supplier’s pattern range and save the approved texture, orientation and privacy selection.",
    "id": "glazier-4",
    "fields": [
     {
      "label": "Pattern name / code",
      "numeric": false
     },
     {
      "label": "Sample/photo reference",
      "numeric": false
     },
     {
      "label": "Privacy/texture",
      "numeric": false
     },
     {
      "label": "Supplier source",
      "numeric": false
     },
     {
      "label": "Matched sample",
      "numeric": false
     }
    ]
   },
   {
    "name": "Glazing bar alignment",
    "description": "Project the existing neighbouring sightlines onto a replacement unit. Show when proposed decorative bars would sit out of line.",
    "id": "glazier-5",
    "fields": [
     {
      "label": "Opening ID",
      "numeric": false
     },
     {
      "label": "Bar locations from datum",
      "numeric": false
     },
     {
      "label": "Bar widths",
      "numeric": false
     },
     {
      "label": "Drawing revision",
      "numeric": false
     },
     {
      "label": "Alignment check",
      "numeric": false
     },
     {
      "label": "Approved order",
      "numeric": false
     }
    ]
   }
  ],
  "id": "glazier",
  "name": "Glazier"
 },
 {
  "trade": "Flooring Fitter",
  "tools": [
   {
    "name": "Carpet roll & seam planner",
    "description": "Compare roll widths, pile direction, repeat and seam positions across rooms. Show purchased length and waste for each option.",
    "id": "flooring-fitter-1",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Roll width (m)",
      "numeric": true
     },
     {
      "label": "Room length (m)",
      "numeric": true
     },
     {
      "label": "Room width (m)",
      "numeric": true
     },
     {
      "label": "Seam direction",
      "numeric": false
     },
     {
      "label": "Pattern allowance / cut plan",
      "numeric": false
     }
    ]
   },
   {
    "name": "Subfloor readings map",
    "description": "Pin moisture and flatness measurements by location, method and date. Compare them with the chosen flooring system’s requirements.",
    "id": "flooring-fitter-2",
    "fields": [
     {
      "label": "Room / grid location",
      "numeric": false
     },
     {
      "label": "Reading type",
      "numeric": false
     },
     {
      "label": "Measured value & unit",
      "numeric": false
     },
     {
      "label": "Test date / conditions",
      "numeric": false
     },
     {
      "label": "Product requirement reference",
      "numeric": false
     },
     {
      "label": "Review notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Plank stagger simulator",
    "description": "Preview starting lengths, joint spacing and last-row width for each laying direction using the fitter’s product constraints.",
    "id": "flooring-fitter-3",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Plank length (mm)",
      "numeric": true
     },
     {
      "label": "Starter offset (mm)",
      "numeric": true
     },
     {
      "label": "Minimum stagger per product (mm)",
      "numeric": true
     },
     {
      "label": "Row plan / offcuts",
      "numeric": false
     }
    ]
   },
   {
    "name": "Stair carpet cutting sheet",
    "description": "Build a numbered roll plan from individual treads, risers, winders, nosings and selected installation style.",
    "id": "flooring-fitter-4",
    "fields": [
     {
      "label": "Stair ID",
      "numeric": false
     },
     {
      "label": "Tread depth (mm)",
      "numeric": true
     },
     {
      "label": "Riser height (mm)",
      "numeric": true
     },
     {
      "label": "Stair width (mm)",
      "numeric": true
     },
     {
      "label": "Step count",
      "numeric": true
     },
     {
      "label": "Pattern / allowance",
      "numeric": false
     }
    ]
   },
   {
    "name": "Threshold profile selector",
    "description": "Record adjoining finish heights, covering types, gaps and doorway widths. Shortlist compatible transition profiles from supplier data.",
    "id": "flooring-fitter-5",
    "fields": [
     {
      "label": "Transition ID",
      "numeric": false
     },
     {
      "label": "Floor level A (mm)",
      "numeric": true
     },
     {
      "label": "Floor level B (mm)",
      "numeric": true
     },
     {
      "label": "Gap width (mm)",
      "numeric": true
     },
     {
      "label": "Supplier profile guide",
      "numeric": false
     }
    ]
   }
  ],
  "id": "flooring-fitter",
  "name": "Flooring Fitter"
 },
 {
  "trade": "Drainage Engineer",
  "tools": [
   {
    "name": "CCTV defect bookmarks",
    "description": "Link each video observation to its run, start chamber, measured distance and timestamp. Open the relevant clip from the repair proposal.",
    "id": "drainage-engineer-1",
    "fields": [
     {
      "label": "Inspection ID",
      "numeric": false
     },
     {
      "label": "Pipe run",
      "numeric": false
     },
     {
      "label": "Distance from entry (m)",
      "numeric": true
     },
     {
      "label": "Defect description",
      "numeric": false
     },
     {
      "label": "Video time/reference",
      "numeric": false
     },
     {
      "label": "Review notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Chamber connectivity map",
    "description": "Sketch surveyed pipe runs, flow direction, diameters and invert readings. Display unconfirmed connections separately.",
    "id": "drainage-engineer-2",
    "fields": [
     {
      "label": "Chamber ID",
      "numeric": false
     },
     {
      "label": "Upstream connection",
      "numeric": false
     },
     {
      "label": "Downstream connection",
      "numeric": false
     },
     {
      "label": "Pipe direction/diameter",
      "numeric": false
     },
     {
      "label": "Drawing reference",
      "numeric": false
     },
     {
      "label": "Verified on site",
      "numeric": false
     }
    ]
   },
   {
    "name": "Sonde location overlay",
    "description": "Pair a verified surface location with the camera position and recorded depth estimate. Keep along-pipe distance distinct from surface position.",
    "id": "drainage-engineer-3",
    "fields": [
     {
      "label": "Survey ID",
      "numeric": false
     },
     {
      "label": "Location relative to datum",
      "numeric": false
     },
     {
      "label": "Recorded depth (m)",
      "numeric": true
     },
     {
      "label": "Accuracy / conditions",
      "numeric": false
     },
     {
      "label": "Receiver reference",
      "numeric": false
     },
     {
      "label": "Verified location",
      "numeric": false
     }
    ]
   },
   {
    "name": "Lining scope planner",
    "description": "Mark reviewed start and end distances, diameter changes and lateral connections to prepare a lining scope for specialist review.",
    "id": "drainage-engineer-4",
    "fields": [
     {
      "label": "Pipe section ID",
      "numeric": false
     },
     {
      "label": "Surveyed length (m)",
      "numeric": true
     },
     {
      "label": "Diameter (mm)",
      "numeric": true
     },
     {
      "label": "Defect extents",
      "numeric": false
     },
     {
      "label": "Approved lining specification",
      "numeric": false
     },
     {
      "label": "Inspection reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Repeat blockage comparison",
    "description": "Align multiple surveys by run and direction. Compare recurring deposits, roots and structural observations with earlier clearance work.",
    "id": "drainage-engineer-5",
    "fields": [
     {
      "label": "Asset/pipe ID",
      "numeric": false
     },
     {
      "label": "Previous blockage date/cause",
      "numeric": false
     },
     {
      "label": "Current observations",
      "numeric": false
     },
     {
      "label": "Conditions",
      "numeric": false
     },
     {
      "label": "Previous intervention",
      "numeric": false
     },
     {
      "label": "Review notes",
      "numeric": false
     }
    ]
   }
  ],
  "id": "drainage-engineer",
  "name": "Drainage Engineer"
 },
 {
  "trade": "HVAC Engineer",
  "tools": [
   {
    "name": "HVAC performance baseline",
    "description": "Compare commissioning data with later readings from the same unit, operating mode, ambient conditions and instrument units.",
    "id": "hvac-engineer-1",
    "fields": [
     {
      "label": "System ID",
      "numeric": false
     },
     {
      "label": "Baseline readings and units",
      "numeric": false
     },
     {
      "label": "Current readings and units",
      "numeric": false
     },
     {
      "label": "Operating conditions",
      "numeric": false
     },
     {
      "label": "Date",
      "numeric": false
     },
     {
      "label": "Technician review",
      "numeric": false
     }
    ]
   },
   {
    "name": "Refrigerant movement ledger",
    "description": "Reconcile equipment charges, additions and recovered quantities with cylinder references and supporting records.",
    "id": "hvac-engineer-2",
    "fields": [
     {
      "label": "Cylinder/asset ID",
      "numeric": false
     },
     {
      "label": "Refrigerant type",
      "numeric": false
     },
     {
      "label": "Quantity added (kg)",
      "numeric": true
     },
     {
      "label": "Quantity recovered (kg)",
      "numeric": true
     },
     {
      "label": "Date",
      "numeric": false
     },
     {
      "label": "Transfer record",
      "numeric": false
     }
    ]
   },
   {
    "name": "Airflow balancing dashboard",
    "description": "Import grille and diffuser readings and compare each terminal with the ventilation designer’s target. Sum measured flow by branch.",
    "id": "hvac-engineer-3",
    "fields": [
     {
      "label": "Zone / terminal ID",
      "numeric": false
     },
     {
      "label": "Design flow (L/s)",
      "numeric": true
     },
     {
      "label": "Measured flow (L/s)",
      "numeric": true
     },
     {
      "label": "Test conditions",
      "numeric": false
     },
     {
      "label": "Balancing notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Duct fabrication take-off",
    "description": "Translate approved duct runs into straight sections, transitions, bends, access panels and insulation areas by size.",
    "id": "hvac-engineer-4",
    "fields": [
     {
      "label": "Duct section",
      "numeric": false
     },
     {
      "label": "Length (m)",
      "numeric": true
     },
     {
      "label": "Width (mm)",
      "numeric": true
     },
     {
      "label": "Height (mm)",
      "numeric": true
     },
     {
      "label": "Quantity",
      "numeric": true
     },
     {
      "label": "Fittings/drawing reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Filter bank planner",
    "description": "Map each air-handling unit’s filter stages, dimensions, grades and quantities. Consolidate replacements without mixing incompatible filters.",
    "id": "hvac-engineer-5",
    "fields": [
     {
      "label": "Filter bank ID",
      "numeric": false
     },
     {
      "label": "Filter model",
      "numeric": false
     },
     {
      "label": "Rows",
      "numeric": true
     },
     {
      "label": "Columns",
      "numeric": true
     },
     {
      "label": "Size / rating",
      "numeric": false
     },
     {
      "label": "Supplier reference",
      "numeric": false
     }
    ]
   }
  ],
  "id": "hvac-engineer",
  "name": "HVAC Engineer"
 },
 {
  "trade": "Engineer · plant & machinery",
  "tools": [
   {
    "name": "Recurring equipment fault finder",
    "description": "Group breakdowns by machine, component, operating load and symptom. Show repeat failures and running hours between repairs.",
    "id": "engineer-1",
    "fields": [
     {
      "label": "Asset ID",
      "numeric": false
     },
     {
      "label": "Previous fault / repair",
      "numeric": false
     },
     {
      "label": "Current symptom",
      "numeric": false
     },
     {
      "label": "Operating conditions",
      "numeric": false
     },
     {
      "label": "Downtime",
      "numeric": false
     },
     {
      "label": "Record reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Vibration trend viewer",
    "description": "Compare spectra from the same bearing location, direction and operating speed. Highlight changes for an engineer to investigate.",
    "id": "engineer-2",
    "fields": [
     {
      "label": "Asset / point ID",
      "numeric": false
     },
     {
      "label": "Baseline reading (mm/s)",
      "numeric": true
     },
     {
      "label": "Current reading (mm/s)",
      "numeric": true
     },
     {
      "label": "Operating conditions",
      "numeric": false
     },
     {
      "label": "Sensor and test date",
      "numeric": false
     }
    ]
   },
   {
    "name": "Shaft alignment comparison",
    "description": "Import pre- and post-adjustment alignment reports and keep horizontal and vertical offsets linked to the machine pair.",
    "id": "engineer-3",
    "fields": [
     {
      "label": "Asset ID",
      "numeric": false
     },
     {
      "label": "Previous readings",
      "numeric": false
     },
     {
      "label": "Current readings",
      "numeric": false
     },
     {
      "label": "Operating conditions",
      "numeric": false
     },
     {
      "label": "Instrument reference",
      "numeric": false
     },
     {
      "label": "Approved tolerance reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Tolerance stack calculator",
    "description": "Enter nominal dimensions and upper and lower deviations to show worst-case assembly clearances and potential interference.",
    "id": "engineer-4",
    "fields": [
     {
      "label": "Nominal dimensions (mm, comma-separated)",
      "numeric": false
     },
     {
      "label": "Plus tolerances (mm, comma-separated)",
      "numeric": false
     },
     {
      "label": "Minus tolerances (mm, comma-separated)",
      "numeric": false
     },
     {
      "label": "Drawing reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Instrument loop checker",
    "description": "Link a field instrument tag to calibration points, expected signal, observed reading and controller display. Flag missing or mismatched records.",
    "id": "engineer-5",
    "fields": [
     {
      "label": "Loop ID",
      "numeric": false
     },
     {
      "label": "Input reading & unit",
      "numeric": false
     },
     {
      "label": "Output reading & unit",
      "numeric": false
     },
     {
      "label": "Approved range/reference",
      "numeric": false
     },
     {
      "label": "Test conditions",
      "numeric": false
     },
     {
      "label": "Reviewer",
      "numeric": false
     }
    ]
   }
  ],
  "id": "engineer",
  "name": "Engineer"
 },
 {
  "trade": "Welder",
  "tools": [
   {
    "name": "Weld evidence map",
    "description": "Pin joints on a fabrication drawing and attach welder, procedure, heat references and inspection status to each weld ID.",
    "id": "welder-1",
    "fields": [
     {
      "label": "Joint/weld ID",
      "numeric": false
     },
     {
      "label": "Drawing revision",
      "numeric": false
     },
     {
      "label": "Procedure reference",
      "numeric": false
     },
     {
      "label": "Welder ID",
      "numeric": false
     },
     {
      "label": "Material heat reference",
      "numeric": false
     },
     {
      "label": "Inspection reference/status",
      "numeric": false
     }
    ]
   },
   {
    "name": "Weld metal estimator",
    "description": "Use joint geometry, weld length, density and confirmed process assumptions to estimate deposited mass and consumable demand.",
    "id": "welder-2",
    "fields": [
     {
      "label": "Fillet leg (mm)",
      "numeric": true
     },
     {
      "label": "Weld length (m)",
      "numeric": true
     },
     {
      "label": "Density (kg/L)",
      "numeric": true
     },
     {
      "label": "Process/allowance reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Material heat traceability",
    "description": "Assign parent material certificate and heat references to cut pieces so offcuts can be traced into later assemblies.",
    "id": "welder-3",
    "fields": [
     {
      "label": "Material certificate",
      "numeric": false
     },
     {
      "label": "Heat number",
      "numeric": false
     },
     {
      "label": "Parent stock ID",
      "numeric": false
     },
     {
      "label": "Cut piece ID",
      "numeric": false
     },
     {
      "label": "Assembly/joint ID",
      "numeric": false
     },
     {
      "label": "Traceability record",
      "numeric": false
     }
    ]
   },
   {
    "name": "Fit-up inspection record",
    "description": "Record root gaps, alignment, joint preparation and tack inspection against the approved procedure before welding.",
    "id": "welder-4",
    "fields": [
     {
      "label": "Joint ID",
      "numeric": false
     },
     {
      "label": "Root gap (mm)",
      "numeric": true
     },
     {
      "label": "Alignment (mm)",
      "numeric": true
     },
     {
      "label": "Joint preparation",
      "numeric": false
     },
     {
      "label": "Approved procedure",
      "numeric": false
     },
     {
      "label": "Inspector notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Repair & NDT history",
    "description": "Keep non-destructive test findings, repair extent and subsequent inspections linked to the original joint without losing earlier results.",
    "id": "welder-5",
    "fields": [
     {
      "label": "Joint ID",
      "numeric": false
     },
     {
      "label": "Original NDT reference",
      "numeric": false
     },
     {
      "label": "Finding",
      "numeric": false
     },
     {
      "label": "Repair reference",
      "numeric": false
     },
     {
      "label": "Retest reference",
      "numeric": false
     },
     {
      "label": "Reviewer",
      "numeric": false
     }
    ]
   }
  ],
  "id": "welder",
  "name": "Welder"
 },
 {
  "trade": "Handyman",
  "tools": [
   {
    "name": "Odd-job visit planner",
    "description": "Sequence small tasks by room, shared setup and missing items. Show which customer priorities fit a fixed visit and which need another slot.",
    "id": "handyman-1",
    "fields": [
     {
      "label": "Visit time (min)",
      "numeric": true
     },
     {
      "label": "Shared setup (min)",
      "numeric": true
     },
     {
      "label": "Task durations (min, comma-separated)",
      "numeric": false
     },
     {
      "label": "Task order / priorities",
      "numeric": false
     },
     {
      "label": "Blocked tasks",
      "numeric": false
     }
    ]
   },
   {
    "name": "Flat-pack clearance check",
    "description": "Compare the boxed item, assembly position and final footprint with room height and the manufacturer’s assembly clearances.",
    "id": "handyman-2",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Item dimensions (mm)",
      "numeric": false
     },
     {
      "label": "Assembly space available (mm)",
      "numeric": false
     },
     {
      "label": "Manufacturer clearance guidance",
      "numeric": false
     },
     {
      "label": "Fit notes",
      "numeric": false
     }
    ]
   },
   {
    "name": "Furniture hardware identifier",
    "description": "Use the assembly manual and a photo of the missing fitting to create a replacement request with part number and quantity.",
    "id": "handyman-3",
    "fields": [
     {
      "label": "Furniture model",
      "numeric": false
     },
     {
      "label": "Manual part reference",
      "numeric": false
     },
     {
      "label": "Fitting dimensions",
      "numeric": false
     },
     {
      "label": "Quantity",
      "numeric": true
     },
     {
      "label": "Supplier reference",
      "numeric": false
     },
     {
      "label": "Confirmed match",
      "numeric": false
     }
    ]
   },
   {
    "name": "Wall hanging layout",
    "description": "Enter frame sizes, hook offsets and gaps. Preview a level picture group and mark relative hanging points, subject to wall and service checks.",
    "id": "handyman-4",
    "fields": [
     {
      "label": "Wall / room",
      "numeric": false
     },
     {
      "label": "Frame widths (mm, comma-separated)",
      "numeric": false
     },
     {
      "label": "Gap (mm)",
      "numeric": true
     },
     {
      "label": "Hook offsets (mm)",
      "numeric": false
     },
     {
      "label": "Wall/services check",
      "numeric": false
     },
     {
      "label": "Layout reference",
      "numeric": false
     }
    ]
   },
   {
    "name": "Small repair parts basket",
    "description": "Turn a room-by-room snag list into measured items such as matching handles, cupboard catches, bump stops and draught strip lengths.",
    "id": "handyman-5",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Repair items & measurements",
      "numeric": false
     },
     {
      "label": "Material/finish",
      "numeric": false
     },
     {
      "label": "Quantity / units",
      "numeric": false
     },
     {
      "label": "Supplier references",
      "numeric": false
     },
     {
      "label": "Priority",
      "numeric": false
     }
    ]
   }
  ],
  "id": "handyman",
  "name": "Handyman"
 },
 {
  "trade": "Multi-trade",
  "tools": [
   {
    "name": "Room handover planner",
    "description": "Link each trade’s prerequisites in one room. Surface when a plumbing change invalidates a tile layout or a fitted unit.",
    "id": "multi-trade-1",
    "fields": [
     {
      "label": "Room",
      "numeric": false
     },
     {
      "label": "Preceding trade/task",
      "numeric": false
     },
     {
      "label": "Next trade/task",
      "numeric": false
     },
     {
      "label": "Dependency",
      "numeric": false
     },
     {
      "label": "Assigned owner",
      "numeric": false
     },
     {
      "label": "Handover status",
      "numeric": false
     }
    ]
   },
   {
    "name": "Finished level coordinator",
    "description": "Stack the approved floor layers, adhesive and finishes. Compare door clearances and transitions across the adjoining rooms.",
    "id": "multi-trade-2",
    "fields": [
     {
      "label": "Substrate level (mm)",
      "numeric": true
     },
     {
      "label": "Layer thicknesses (mm, comma-separated)",
      "numeric": false
     },
     {
      "label": "Adjacent finished level (mm)",
      "numeric": true
     },
     {
      "label": "Door clearance (mm)",
      "numeric": true
     },
     {
      "label": "Approved product specifications",
      "numeric": false
     }
    ]
   },
   {
    "name": "Service clash overlay",
    "description": "Overlay confirmed plumbing, electrical and fitted furniture drawings to flag competing positions for the relevant trades to review.",
    "id": "multi-trade-3",
    "fields": [
     {
      "label": "Room/zone",
      "numeric": false
     },
     {
      "label": "Drawing A & revision",
      "numeric": false
     },
     {
      "label": "Drawing B & revision",
      "numeric": false
     },
     {
      "label": "Clash location",
      "numeric": false
     },
     {
      "label": "Affected trades",
      "numeric": false
     },
     {
      "label": "Review outcome",
      "numeric": false
     }
    ]
   },
   {
    "name": "Water damage scope map",
    "description": "Mark affected walls, floors and fixtures once. Split the measured areas into removal, drying, repair and redecorating work without double counting.",
    "id": "multi-trade-4",
    "fields": [
     {
      "label": "Room/area",
      "numeric": false
     },
     {
      "label": "Affected wall area (m²)",
      "numeric": true
     },
     {
      "label": "Affected floor area (m²)",
      "numeric": true
     },
     {
      "label": "Moisture / survey reference",
      "numeric": false
     },
     {
      "label": "Repair scope",
      "numeric": false
     },
     {
      "label": "Trade allocation",
      "numeric": false
     }
    ]
   },
   {
    "name": "Kitchen appliance fit check",
    "description": "Compare appliance drawings with cabinet cut-outs, plumbing points, power positions and ventilation gaps before the kitchen, plumbing and electrical teams arrive.",
    "id": "multi-trade-5",
    "fields": [
     {
      "label": "Appliance model",
      "numeric": false
     },
     {
      "label": "Cabinet opening dimensions",
      "numeric": false
     },
     {
      "label": "Appliance dimensions",
      "numeric": false
     },
     {
      "label": "Water/power positions",
      "numeric": false
     },
     {
      "label": "Ventilation requirements",
      "numeric": false
     },
     {
      "label": "Approved fit",
      "numeric": false
     }
    ]
   }
  ],
  "id": "multi-trade",
  "name": "Multi-trade"
 },
 {
  "trade": "Other · example for blind fitters",
  "tools": [
   {
    "name": "Bay window blind planner",
    "description": "Capture each bay angle, projection, corner and handle obstruction to compare possible blind arrangements against the selected supplier’s measuring guide.",
    "id": "other-1",
    "fields": [
     {
      "label": "Bay window ID",
      "numeric": false
     },
     {
      "label": "Bay widths / angles",
      "numeric": false
     },
     {
      "label": "Projections/obstructions",
      "numeric": false
     },
     {
      "label": "Supplier measurement guide",
      "numeric": false
     },
     {
      "label": "Proposed arrangement",
      "numeric": false
     }
    ]
   },
   {
    "name": "Recess squareness check",
    "description": "Compare three widths, three drops and both diagonals. Highlight tapered openings before a made-to-measure order.",
    "id": "other-2",
    "fields": [
     {
      "label": "Top width (mm)",
      "numeric": true
     },
     {
      "label": "Middle width (mm)",
      "numeric": true
     },
     {
      "label": "Bottom width (mm)",
      "numeric": true
     },
     {
      "label": "Left drop (mm)",
      "numeric": true
     },
     {
      "label": "Centre drop (mm)",
      "numeric": true
     },
     {
      "label": "Right drop (mm)",
      "numeric": true
     },
     {
      "label": "Diagonal A (mm)",
      "numeric": true
     },
     {
      "label": "Diagonal B (mm)",
      "numeric": true
     }
    ]
   },
   {
    "name": "Fabric drop & pattern matcher",
    "description": "Plan fabric widths and repeat positions across adjacent Roman blinds so the motif aligns at the chosen height.",
    "id": "other-3",
    "fields": [
     {
      "label": "Window ID",
      "numeric": false
     },
     {
      "label": "Fabric width (m)",
      "numeric": true
     },
     {
      "label": "Required drop (m)",
      "numeric": true
     },
     {
      "label": "Pattern repeat (m)",
      "numeric": true
     },
     {
      "label": "Panel count",
      "numeric": true
     },
     {
      "label": "Supplier guide",
      "numeric": false
     }
    ]
   },
   {
    "name": "Stack-back preview",
    "description": "Show how much glass is covered when a selected blind is fully raised using its supplier’s stack dimensions.",
    "id": "other-4",
    "fields": [
     {
      "label": "Glass height (mm)",
      "numeric": true
     },
     {
      "label": "Supplier stack height (mm)",
      "numeric": true
     },
     {
      "label": "Product code",
      "numeric": false
     },
     {
      "label": "Mounting location",
      "numeric": false
     }
    ]
   },
   {
    "name": "Blind control clearance check",
    "description": "Map handle positions, opening direction and required control space. Flag conflicts for installer review against the product’s safety guidance.",
    "id": "other-5",
    "fields": [
     {
      "label": "Window ID",
      "numeric": false
     },
     {
      "label": "Handle position / projection",
      "numeric": false
     },
     {
      "label": "Opening direction",
      "numeric": false
     },
     {
      "label": "Control position / clearance",
      "numeric": false
     },
     {
      "label": "Product safety guidance",
      "numeric": false
     },
     {
      "label": "Installer review",
      "numeric": false
     }
    ]
   }
  ],
  "id": "other",
  "name": "Other – blind fitting"
 }
];
export const specialistTools = specialistCategories.flatMap(category => category.tools.map(tool=>({...tool,categoryId:category.id,categoryName:category.name})));
export const specialistCount = specialistTools.length;
export function searchSpecialistTools(query) {
 const words=String(query||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
 return words.length?specialistTools.filter(t=>words.every(word=>(t.name+' '+t.categoryName+' '+t.description).toLowerCase().includes(word))):[];
}
const estimates = {
 'plumber-3':v=>[['Pressure drop (bar)',v[1]-v[2]],['Drop with second outlet (bar)',v[2]-v[4]]],
 'plumber-4':(_,a)=>stock(a[1],a[2]),
 'mechanic-2':(_,a)=>{const list=s=>[...new Set(String(s||'').split(/[,;\n]+/).map(x=>x.trim().toUpperCase()).filter(Boolean))]; if(!a[1]?.trim()||!a[2]?.trim())throw Error('Enter both sets of scan codes. Use NONE for an empty scan.'); const old=list(a[1]).filter(x=>x!=='NONE'),now=list(a[2]).filter(x=>x!=='NONE');return [['Persistent codes',now.filter(x=>old.includes(x)).join(', ')||'None'],['New codes',now.filter(x=>!old.includes(x)).join(', ')||'None'],['No longer present',old.filter(x=>!now.includes(x)).join(', ')||'None']];},
 'mechanic-5':v=>[['Miles since last service',v[1]-v[2]],['Miles remaining to recorded interval',v[2]+pos(v[3])-v[1]]],
 'tiler-1':v=>tile(v[0],v[1],v[2]),
 'tiler-3':v=>[['Estimated grout (kg)',pos(v[0])*((pos(v[1])+pos(v[2]))/(v[1]*v[2]))*v[3]*v[4]*pos(v[5])]],
 'electrician-4':v=>[['Mean phase current (A)',(v[0]+v[1]+v[2])/3],['Largest phase difference (A)',Math.max(v[0],v[1],v[2])-Math.min(v[0],v[1],v[2])]],
 'builder-4':v=>[['Net volume (m³)',pos(v[0])*pos(v[1])*pos(v[2])],['With allowance (m³)',v[0]*v[1]*v[2]*(1+v[3]/100)]],
 'heating-1':v=>[['Output minus room requirement (W)',v[2]-pos(v[1])]],
 'heating-4':v=>[['Change in heat-up time (min)',v[2]-v[1]]],
 'locksmith-2':v=>[['Total measured cylinder size (mm)',pos(v[1])+pos(v[2])]],
 'locksmith-3':v=>[['Gap variation (mm)',Math.max(v[1],v[2],v[3])-Math.min(v[1],v[2],v[3])]],
 'carpenter-1':(_,a)=>{const cuts=list(a[0]),length=pos(num(a[1])),kerf=num(a[2])/1000;const bins=[];for(const cut of cuts.sort((x,y)=>y-x)){if(cut+kerf>length)throw Error('A cut plus kerf is longer than the stock.');const i=bins.findIndex(b=>b>=cut+kerf);if(i===-1)bins.push(length-cut-kerf);else bins[i]-=cut+kerf;}return [['Stock lengths (first-fit estimate)',bins.length],['Remaining stock length (m)',bins.reduce((s,n)=>s+n,0)]];},
 'carpenter-3':(_,a)=>stock(a[1],a[2]),
 'carpenter-5':v=>[['Courses (including cut course)',Math.ceil(pos(v[0])/pos(v[1]))]],
 'joiner-4':(_,a)=>[['Edge banding including allowance (m)',list(a[1]).reduce((s,n)=>s+n,0)*(1+num(a[2])/100)]],
 'roofer-2':v=>[['Rectangular roof face area (m²)',pos(v[1])*pos(v[2])]],
 'roofer-3':v=>{const lo=pos(v[2]),hi=pos(v[3]),dist=pos(v[1]);if(lo>hi)throw Error('Minimum gauge exceeds maximum.');const min=Math.ceil(dist/hi),max=Math.floor(dist/lo);return min>max?[['Result','No whole course count fits the entered range']]:[['Possible course counts',min+'–'+max],['Gauge using minimum count (mm)',dist/min]];},
 'roofer-5':(_,a)=>stock(a[0],a[1]),
 'bricklayer-2':v=>[['Nominal courses',Math.floor(pos(v[0])/(pos(v[1])+v[2]))],['Remaining height (mm)',v[0]%(v[1]+v[2])]],
 'bricklayer-4':v=>[['Estimated bricks',Math.ceil(pos(v[0])*1e6/((pos(v[1])+v[3])*(pos(v[2])+v[3]))*(1+v[4]/100))]],
 'bricklayer-5':v=>[['Estimated mortar volume (L)',pos(v[0])*pos(v[1])*pos(v[2])/1000*(1+v[4]/100)]],
 'painter-decorator-2':v=>{let litres=pos(v[0])/pos(v[1])*pos(v[2])*(1+v[4]/100);return [['Paint required (L)',litres],['Tins',Math.ceil(litres/pos(v[3]))]];},
 'painter-decorator-3':v=>{const drop=pos(v[1]),repeat=v[4],cut=repeat?Math.ceil(drop/repeat)*repeat:drop,per=Math.floor(pos(v[3])/cut),drops=Math.ceil(pos(v[0])/pos(v[2]));if(!per)throw Error('Roll too short for one drop.');return [['Required drops',drops],['Cut length per drop (m)',cut],['Rolls (before extra allowance)',Math.ceil(drops/per)]];},
 'plasterer-1':v=>packs(v[0],v[1],v[2],'Bags'),
 'plasterer-3':(_,a)=>stock(a[0],a[1]),
 'landscaper-1':v=>packs(v[0],v[1],v[2],'Paving packs'),
 'landscaper-2':v=>[['Rectangular bed area (m²)',pos(v[1])*pos(v[2])]],
 'landscaper-3':v=>packs(v[0],v[1],v[2],'Turf rolls'),
 'landscaper-4':v=>{let rows=Math.ceil(pos(v[0])*1000/pos(v[1])),pieces=Math.ceil(pos(v[3])/pos(v[2]));return [['Board rows',rows],['Board lengths (incl. allowance)',Math.ceil(rows*pieces*(1+v[4]/100))]];},
 'landscaper-5':v=>{const length=pos(v[0])-v[2];if(length<=0)throw Error('Gate width must be smaller than run.');let bays=Math.ceil(length/pos(v[1]));return [['Estimated bays',bays],['Equal bay width (m)',length/bays]];},
 'groundworker-1':v=>{const net=pos(v[0])*pos(v[1])*pos(v[2]),bulk=net*(1+v[4]/100);return [['Excavated volume (m³)',net],['Loose volume (m³)',bulk],['Loads by volume only',Math.ceil(bulk/pos(v[3]))]];},
 'groundworker-2':(_,a)=>[['Measured minus design level (mm)',(num(a[2],true)-num(a[1],true))*1000]],
 'groundworker-3':v=>{if(v[3]>v[2])throw Error('Bedding cannot exceed depth.');return [['Excavation (m³)',pos(v[0])*pos(v[1])*pos(v[2])],['Bedding (m³)',v[0]*v[1]*v[3]]];},
 'flooring-fitter-1':v=>[['Parallel roll strips (straight rectangle)',Math.ceil(pos(v[3])/pos(v[1]))],['Minimum roll length before allowances (m)',Math.ceil(v[3]/v[1])*pos(v[2])]],
 'flooring-fitter-3':v=>[['Entered offset minus minimum stagger (mm)',v[2]-v[3]]],
 'flooring-fitter-4':v=>[['Tread + riser length before allowances (m)',(pos(v[1])+pos(v[2]))/1000*pos(v[4])],['Nominal area (m²)',(v[1]+v[2])*v[3]*v[4]/1e6]],
 'flooring-fitter-5':v=>[['Level difference (mm)',Math.abs(v[1]-v[2])]],
 'hvac-engineer-2':v=>[['Net recorded refrigerant movement (kg)',v[2]-v[3]]],
 'hvac-engineer-3':v=>[['Actual minus design flow (L/s)',v[2]-v[1]]],
 'hvac-engineer-4':v=>[['Straight duct surface area (m²)',2*(pos(v[2])+pos(v[3]))/1000*pos(v[1])*pos(v[4])]],
 'hvac-engineer-5':v=>[['Filters',pos(v[2])*pos(v[3])]],
 'engineer-2':v=>[['Change (mm/s)',v[2]-v[1]]],
 'engineer-4':(_,a)=>{const n=list(a[0]),p=list(a[1]),m=list(a[2]);if(n.length!==p.length||n.length!==m.length)throw Error('Enter one plus and minus tolerance per nominal dimension.');const sum=x=>x.reduce((s,v)=>s+v,0);return [['Nominal stack (mm)',sum(n)],['Maximum stack (mm)',sum(n)+sum(p)],['Minimum stack (mm)',sum(n)-sum(m)]];},
 'welder-2':v=>[['Ideal equal-leg fillet deposited mass (kg)',pos(v[0])**2/2*pos(v[1])/1000*pos(v[2])]],
 'handyman-1':(_,a)=>{const durations=list(a[2]),remaining=pos(num(a[0]))-num(a[1]);let used=0,fit=0;for(let d of durations){if(used+d>remaining)break;used+=d;fit++;}return [['Tasks fitting in sequence',fit],['Minutes remaining after fitted tasks',remaining-used],['Tasks not fitted',durations.length-fit]];},
 'handyman-4':(_,a)=>{const w=list(a[1]),g=num(a[2]);return [['Total group width (mm)',w.reduce((s,n)=>s+n,0)+g*(w.length-1)],['Frame centres from left (mm)',w.map((n,i)=>Math.round((w.slice(0,i).reduce((s,n)=>s+n,0)+g*i+n/2)*100)/100).join(', ')]];},
 'multi-trade-2':(_,a)=>{const level=num(a[0],true)+list(a[1]).reduce((s,n)=>s+n,0);return [['Finished level (mm)',level],['Difference to adjacent level (mm)',level-num(a[2],true)]];},
 'other-2':v=>[['Width variation (mm)',Math.max(...v.slice(0,3))-Math.min(...v.slice(0,3))],['Drop variation (mm)',Math.max(...v.slice(3,6))-Math.min(...v.slice(3,6))],['Diagonal difference (mm)',Math.abs(v[6]-v[7])]],
 'other-3':v=>{const drop=pos(v[2]),r=v[3];return [['Fabric drop before hems (m)',r?Math.ceil(drop/r)*r:drop],['Total length before hems (m)',(r?Math.ceil(drop/r)*r:drop)*pos(v[4])]];},
 'other-4':v=>{if(v[1]>v[0])throw Error('Stack exceeds glass height.');return [['Visible glass height (mm)',pos(v[0])-v[1]]];}
};
function num(x,signed=false){const str=String(x??'').trim();if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(str))throw Error('Enter valid numbers in the indicated units.');const n=Number(str);if(!Number.isFinite(n)||(!signed&&n<0)||Math.abs(n)>1e9)throw Error('Use realistic values in the indicated units.');return n;}
function pos(n){if(!(n>0))throw Error('Dimensions and capacities must be greater than zero.');return n;}
function list(s){const parts=String(s??'').split(',');if(parts.length>1000)throw Error('Use at most 1,000 items.');return parts.map(x=>num(x));}
function stock(runs,stockLength){const total=list(runs).reduce((s,n)=>s+n,0);return [['Total run (m)',total],['Minimum stock lengths before cuts/waste',Math.ceil(total/pos(num(stockLength)))]];}
function packs(area,coverage,allowance,label){return [[label,Math.ceil(pos(area)/pos(coverage)*(1+allowance/100))]];}
function tile(w,t,g){pos(w);pos(t);if(g>=t)throw Error('Joint width must be less than tile width.');if(w<t+g)throw Error('Enter a width of at least one tile plus a joint.');const rows=[];for(const [label,parity] of [['Centred joint',0],['Centred tile',1]]){let n=Math.floor((w-g)/(t+g));if(n%2!==parity)n--;if(n<0)continue;let cut=(w-n*t-(n+1)*g)/2;if(cut<=0){n-=2;cut=(w-n*t-(n+1)*g)/2;}if(n>=0&&cut>0&&cut<=t)rows.push([label,round(cut)+' mm edge cuts · '+n+' full interior tiles']);else rows.push([label,'No standard two-edge arrangement; check set-out']);}return rows;}
const round=n=>Number(n.toFixed(2));
export function hasSpecialistCalculation(id){return Object.hasOwn(estimates,id);}
export function calculateSpecialist(tool,values){
 if(!tool||!hasSpecialistCalculation(tool.id))return {results:[],error:''};
 try {
  const raw=tool.fields.map((_,i)=>values[i]??'');
  // Parse lazily: only inputs actually used by the chosen calculation are required.
  const numbers=new Proxy(raw,{get(arr,key){if(typeof key==='string'&&/^\d+$/.test(key))return num(arr[key]);return Reflect.get(arr,key);}});
  const results=estimates[tool.id](numbers,raw).map(([label,value])=>{if(typeof value==='number'&&!Number.isFinite(value))throw Error('Result is out of range. Check your inputs.');return {label,value:typeof value==='number'?String(round(value)):String(value)};});
  return {results,error:''};
 }catch(error){return {results:[],error:error instanceof Error?error.message:'Check the input values.'};}
}
export function specialistReport(tool,values,notes=''){
 const result=calculateSpecialist(tool,values);
 return ['Tradar · '+tool.categoryName+' · '+tool.name,'Draft working record — verify all measurements, manufacturer data and decisions before relying on it.',...tool.fields.map((field,i)=>field.label+': '+(String(values[i]??'').trim()||'Not recorded')), ...result.results.map(r=>r.label+': '+r.value),result.error?'Calculation not completed: '+result.error:'',notes?'Notes: '+notes:''].filter(Boolean).join('\n');
}
