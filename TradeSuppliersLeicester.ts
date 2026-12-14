/**
 * Leicester launch-area directory cache (November 2026).
 * Branches checked against retailer directories / local business listings;
 * latitude and longitude are postcode centres, NOT precise shop doors.
 * Check stock and branch details before visiting.
 * Used only near Leicester when the live OpenStreetMap query is slow/unavailable.
 */
export type LeicesterSupplierSeed = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  phone?: string;
  website?: string;
  kinds: Array<'Plumber' | 'Electrician' | 'Builder' | 'Heating' | 'Locksmith' | 'Carpenter' | 'Roofer' | 'Multi-trade' | 'Mechanic' | 'Engineer' | 'Gas Engineer' | 'Handyman' | 'Painter & Decorator' | 'Plasterer' | 'Tiler' | 'Bricklayer' | 'Landscaper' | 'Groundworker' | 'Glazier' | 'Flooring Fitter' | 'Drainage Engineer' | 'HVAC Engineer' | 'Welder' | 'Joiner' | 'Appliance Repair' | 'Other'>;
  general: boolean;
};

const all: LeicesterSupplierSeed['kinds'] = ['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'];
const plumbing: LeicesterSupplierSeed['kinds'] = ['Plumber','Heating','Gas Engineer','Drainage Engineer','HVAC Engineer'];
const building: LeicesterSupplierSeed['kinds'] = ['Builder','Carpenter','Roofer','Joiner','Bricklayer','Plasterer','Groundworker','Handyman','Landscaper','Tiler','Flooring Fitter'];

export const LEICESTER_SUPPLIER_SEEDS: LeicesterSupplierSeed[] = [
  // Published trade-counter addresses; postcode-centre locations (not shop entrances).
  {"id":"leicester-boc-wenlock","name":"BOC Gas & Gear","latitude":52.661896,"longitude":-1.081885,"address":"17 Wenlock Way, Leicester LE4 9HU","kinds":["Welder","Engineer","HVAC Engineer"],"general":false,"website":"https://stores.bocgases.co.uk/leicestershire/leicester/boc-gas-%26-gear"},
  {"id":"leicester-ian-davies-welding","name":"Ian Davies Welding Equipment","latitude":52.662846,"longitude":-1.080386,"address":"82 Cannock Street, Leicester LE4 9HR","kinds":["Welder"],"general":false,"website":"https://iandavieswelding.co.uk/"},
  {"id":"leicester-leicester-bearings","name":"Leicester Bearings","latitude":52.617969,"longitude":-1.130625,"address":"Tunnel Top, 10 Putney Road, Leicester LE2 7TF","kinds":["Engineer"],"general":false,"website":"https://leicesterbearings.co.uk/trade-counter/"},
  {"id":"leicester-fsw-leicester","name":"FSW Refrigeration Supplies","latitude":52.6586,"longitude":-1.089317,"address":"Unit 15 Langham Road, Leicester LE4 9WF","kinds":["HVAC Engineer"],"general":false,"website":"https://www.fsw.uk.com/branch/leicester"},
  {"id":"leicester-wolseley-cooling","name":"Wolseley Leicester Cooling","latitude":52.618428,"longitude":-1.133178,"address":"92 Freemans Common Road, Leicester LE2 7SQ","kinds":["HVAC Engineer"],"general":false,"website":"https://www.wolseley.co.uk/branch/leicester-cooling/"},
  {"id":"leicester-matsons-drainage","name":"Matsons Builders Merchants","latitude":52.641308,"longitude":-1.111297,"address":"248 Humberstone Road, Leicester LE5 0EG","kinds":["Drainage Engineer","Groundworker","Builder","Bricklayer"],"general":false,"website":"https://www.matsons.co.uk/"},
  {"id":"leicester-perfect-glass","name":"Perfect Glass","latitude":52.666044,"longitude":-1.172725,"address":"29 Boston Road, Leicester LE4 1AW","kinds":["Glazier"],"general":false,"website":"https://perfectglassleicester.co.uk/"},
  {"id":"leicester-dr-appliance","name":"D R Appliance Repairs","latitude":52.695306,"longitude":-1.078818,"address":"Station Yard, 1088 Melton Road, Syston LE7 2HA","kinds":["Appliance Repair"],"general":false,"website":"https://www.drelectricals-leicester.co.uk/"},
  {"id":"leicester-a2z-domestics","name":"A 2 Z Domestics","latitude":52.623028,"longitude":-1.153946,"address":"216 Narborough Road, Leicester LE3 2AN","kinds":["Appliance Repair"],"general":false,"website":"https://www.yell.com/biz/a-2-z-domestics-leicester-9490045/"},
  // Automotive branches verified against business listings; coordinates are postcode centres.
  {"id":"leicester-halfords-abbey","name":"Halfords Abbey Lane","latitude":52.646799,"longitude":-1.1415,"address":"Unit B St Margaret’s Way, Leicester LE4 0BY","kinds":["Mechanic"],"general":false},
  {"id":"leicester-halfords-putney","name":"Halfords Putney Road","latitude":52.617969,"longitude":-1.130625,"address":"35 Putney Road, Leicester LE2 7TF","kinds":["Mechanic"],"general":false},
  {"id":"leicester-gsf-north","name":"GSF Car Parts Leicester North","latitude":52.651537,"longitude":-1.144165,"address":"7–9 Parker Drive, Leicester LE4 0JD","kinds":["Mechanic"],"general":false},
  {"id":"leicester-gsf-south","name":"GSF Car Parts Leicester South","latitude":52.617311,"longitude":-1.134124,"address":"Unit 8, 83 Commercial Square, Leicester LE2 7SR","kinds":["Mechanic"],"general":false},
  {"id":"leicester-euro-car-parts","name":"Euro Car Parts Leicester","latitude":52.615811,"longitude":-1.13419,"address":"16 Ealing Road, Leicester LE2 7SZ","kinds":["Mechanic"],"general":false},
  {"id":"leicester-tt-autos","name":"T T Autos Leicester","latitude":52.638607,"longitude":-1.115667,"address":"Unit 1, 76 Nedham Street, Leicester LE2 0HA","kinds":["Mechanic"],"general":false},
  {"id":"leicester-replacement-motor-components","name":"Replacement Motor Components","latitude":52.641892,"longitude":-1.099425,"address":"45 Uppingham Road, Leicester LE5 3TB","kinds":["Mechanic"],"general":false},

  { id:'leicester-pts-cobden',name:'PTS Plumbing Trade Supplies',latitude:52.641097,longitude:-1.116755,address:'117 Cobden Street, Leicester LE1 2LB',phone:'0116 242 7700',kinds:plumbing,general:false },
  { id:'leicester-wolseley-freemans',name:'Wolseley Plumb & Parts',latitude:52.618379,longitude:-1.133770,address:'96 Freemens Common Road, Leicester LE2 7SQ',phone:'0116 285 4055',kinds:plumbing,general:false },
  { id:'leicester-city-plumbing',name:'City Plumbing Freemens Common',latitude:52.617311,longitude:-1.134124,address:'75 Commercial Square, Freemens Common Road, Leicester LE2 7SR',phone:'0116 255 5001',kinds:plumbing,general:false },
  { id:'leicester-bestbuy-plumbing',name:'Best Buy Plumbing & Heating',latitude:52.637580,longitude:-1.120195,address:'21–23 Sussex Street, Leicester LE5 3BF',phone:'0116 224 8229',kinds:plumbing,general:false },
  { id:'leicester-kendor',name:'Kendor Leicester',latitude:52.615100,longitude:-1.129000,address:'Knighton Junction Lane, Leicester LE2 6AR',phone:'0116 270 1124',kinds:plumbing,general:false },
  { id:'leicester-baker-soars',name:'Baker & Soars',latitude:52.654678,longitude:-1.143269,address:'33 Parker Drive, Leicester LE4 0JP',phone:'0116 232 3222',kinds:plumbing,general:false },

  { id:'leicester-cef',name:'CEF Leicester Central',latitude:52.654678,longitude:-1.143269,address:'55 Parker Drive, Leicester LE4 0JP',phone:'0116 253 1542',kinds:['Electrician'],general:false },
  { id:'leicester-yesss',name:'YESSS Electrical Leicester',latitude:52.689560,longitude:-1.133517,address:'Units 7–8 Interchange Business Park, Meer End, Birstall LE4 3EH',phone:'0116 268 9460',kinds:['Electrician'],general:false },
  { id:'leicester-edmundson',name:'Edmundson Electrical Leicester',latitude:52.615631,longitude:-1.131786,address:'22 Euston Street, Leicester LE2 7ST',phone:'0116 255 7441',kinds:['Electrician'],general:false },

  { id:'leicester-screwfix-craven',name:'Screwfix Craven Street',latitude:52.640872,longitude:-1.139933,address:'Unit 6 Craven Street, Leicester LE1 4BX',kinds:all,general:true },
  { id:'leicester-screwfix-ulverscroft',name:'Screwfix Ulverscroft Road',latitude:52.644391,longitude:-1.114870,address:'Units 2–3 Hathaway Close, Leicester LE4 6BZ',kinds:all,general:true },
  { id:'leicester-screwfix-thurmaston',name:'Screwfix Thurmaston',latitude:52.661896,longitude:-1.081885,address:'30 Wenlock Way, Leicester LE4 9HU',kinds:all,general:true },
  { id:'leicester-screwfix-braunstone',name:'Screwfix Braunstone',latitude:52.633383,longitude:-1.206897,address:'125 Scudamore Road, Leicester LE3 1UQ',kinds:all,general:true },
  { id:'leicester-toolstation-ravensbridge',name:'Toolstation Ravensbridge',latitude:52.646002,longitude:-1.144583,address:'Unit 3, 20 Ravensbridge Drive, Leicester LE4 0BX',kinds:all,general:true },
  { id:'leicester-selco',name:'Selco Leicester',latitude:52.654678,longitude:-1.143269,address:'47 Parker Drive, Leicester LE4 0JP',phone:'0116 234 4900',kinds:all,general:true },

  { id:'leicester-travis-ravensbridge',name:'Travis Perkins Ravensbridge',latitude:52.646002,longitude:-1.144583,address:'Unit 1 Ravensbridge Drive, Leicester LE4 0BX',kinds:building,general:false },
  { id:'leicester-jewson-welford',name:'Jewson Welford Road',latitude:52.624019,longitude:-1.130527,address:'150 Welford Road, Leicester LE2 6BA',phone:'0116 254 1434',kinds:building,general:false },
];
