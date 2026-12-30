// A single balanced 7.2-second cycle: book → home → paperwork.
// Values are in the shared 180×115 SVG coordinate space.
export const DISCOVER_CYCLE_MS=7200;
export const DISCOVER_REST_PHASE=.78;
export const DISCOVER_ROUTE_TIMES=[0,0.12,0.2,0.24,0.28,0.32,0.37,0.46,0.51,0.56,0.61,0.67,0.73,0.79,1];
export const DISCOVER_ROUTE_OFFSETS=[0,0,0,5,22,46,61,61,61,66,82,105,122,122,122];
export const DISCOVER_OPACITY={
 calendar:{inputRange:[0,0.055,0.16,0.78,0.94,1],outputRange:[0,0,1,1,0,0]},
 home:{inputRange:[0,0.25,0.37,0.78,0.94,1],outputRange:[0,0,1,1,0,0]},
 document:{inputRange:[0,0.49,0.61,0.8,0.94,1],outputRange:[0,0,1,1,0,0]},
 check:{inputRange:[0,0.66,0.75,0.87,0.97,1],outputRange:[0,0,1,1,0,0]},
 signal:{inputRange:[0,0.075,0.13,0.83,0.96,1],outputRange:[0,0,1,1,0,0]}
};
