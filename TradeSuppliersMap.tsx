import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, BackHandler, Easing, Keyboard, Linking, Modal, Platform, Pressable, ScrollView, FlatList, Text, TextInput, View, StyleSheet, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as Location from 'expo-location';
import { supabase } from './lib/supabase';
import { LEICESTER_SUPPLIER_SEEDS } from './TradeSuppliersLeicester';
import type { DirectoryElement } from './data/TradeSupplierDirectory';
import supplierRules from './data/supplier-query-rules.json';
import {classifyMerchant,merchantMatches} from './lib/merchantRelevance.mjs';
import {MAP_LABEL_LAYOUT_SOURCE} from './lib/mapLabelLayout.mjs';
import { theme } from './theme';
import { MotionPressable,useReducedMotion } from './Motion';
import {usePhoneViewport} from './PhoneLayout';
import {MAP_MOTION_BRIDGE,updateMapMotionScript} from './lib/mapMotionBridge.mjs';
import {merchantFields,merchantPhone,merchantEmail,safeMerchantWebsite,merchantCategories,merchantDelivery,merchantOsmId} from './lib/merchantProfile.mjs';
import {createMerchantResearch,mergeMerchantMissing} from './lib/merchantResearch.mjs';
import merchantResearchData from './data/merchant-research.json';
import { Phone, Mail, Globe, Clock3, Bookmark, Truck, ExternalLink, Crosshair, RotateCw, X, Navigation, Store, ChevronRight, ChevronUp, ChevronDown, Search, Check, MapPin, SlidersHorizontal, List } from 'lucide-react-native';

const researchedMerchant=createMerchantResearch(merchantResearchData);

type TradeName = 'Plumber' | 'Electrician' | 'Builder' | 'Heating' | 'Locksmith' | 'Carpenter' | 'Roofer' | 'Multi-trade' | 'Mechanic' | 'Engineer' | 'Gas Engineer' | 'Handyman' | 'Painter & Decorator' | 'Plasterer' | 'Tiler' | 'Bricklayer' | 'Landscaper' | 'Groundworker' | 'Glazier' | 'Flooring Fitter' | 'Drainage Engineer' | 'HVAC Engineer' | 'Welder' | 'Joiner' | 'Appliance Repair' | 'Other';
type Coordinates = { latitude: number; longitude: number };
type Supplier = {
  id: string;
  name: string;
  brand?: string;
  latitude: number;
  longitude: number;
  address: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  email?: string;
  description?: string;
  delivery?: 'yes'|'no';
  distance: number;
  kinds: TradeName[];
  general: boolean;
  postcodeApproximate?: boolean;
};
type Filter = 'mine' | 'all' | 'general' | 'specialist' | 'saved' | TradeName;

const INK = theme.colors.ink;
const LIGHT = theme.colors.white;
const ACCENT = theme.colors.coral;
const LEICESTER: Coordinates = { latitude: 52.6369, longitude: -1.1398 };
const ALL_TRADES: TradeName[] = ['Plumber', 'Electrician', 'Builder', 'Heating', 'Locksmith', 'Carpenter', 'Roofer', 'Multi-trade', 'Mechanic', 'Engineer', 'Gas Engineer', 'Handyman', 'Painter & Decorator', 'Plasterer', 'Tiler', 'Bricklayer', 'Landscaper', 'Groundworker', 'Glazier', 'Flooring Fitter', 'Drainage Engineer', 'HVAC Engineer', 'Welder', 'Joiner', 'Appliance Repair', 'Other'];
const PLUMBING: TradeName[] = ['Plumber', 'Heating', 'Gas Engineer', 'Drainage Engineer', 'HVAC Engineer'];
const BUILDING: TradeName[] = ['Builder', 'Roofer', 'Carpenter', 'Joiner', 'Bricklayer', 'Plasterer', 'Groundworker', 'Handyman', 'Landscaper', 'Tiler', 'Flooring Fitter'];
const STORE_CACHE = new Map<string, { expires: number; stores: Supplier[] }>();
const IN_FLIGHT = new Map<string, Promise<Supplier[]>>();
const DETAIL_CACHE = new Map<string,{expires:number;fields:Partial<Supplier>}>();
// Enrich the selected public listing only; never send private GPS or account data.
async function fetchMerchantDetails(id:string,signal:AbortSignal):Promise<Partial<Supplier>>{
 const canonical=merchantOsmId(id);
 if(!canonical)return {};
 const cached=DETAIL_CACHE.get(canonical);
 if(cached&&cached.expires>Date.now())return cached.fields;
 const [type,number]=canonical.slice(4).split('-');
 const query='[out:json][timeout:8];'+type+'('+number+');out tags;';
 const response=await fetch('https://overpass-api.de/api/interpreter',{
  method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8','Accept':'application/json'},
  body:'data='+encodeURIComponent(query),signal,
 });
 if(!response.ok)throw new Error('Merchant details unavailable');
 const raw=await response.text();
 if(raw.length>250000)throw new Error('Invalid merchant response');
 const data=JSON.parse(raw) as {elements?:OsmElement[]};
 const tags=data.elements?.find(item=>item.type===type&&String(item.id)===number)?.tags;
 if(!tags)throw new Error('Merchant record unavailable');
 const fields:Partial<Supplier>=Object.fromEntries(Object.entries(merchantFields(tags)).filter(([,value])=>value!==undefined));
 const address=[[tags['addr:housenumber'],tags['addr:street']].filter(Boolean).join(' '),tags['addr:city']||tags['addr:town']||tags['addr:village']||tags['addr:suburb'],tags['addr:postcode']].filter(Boolean).join(', ').slice(0,280);
 if(address)fields.address=address;
 if(DETAIL_CACHE.size>=100)DETAIL_CACHE.delete(DETAIL_CACHE.keys().next().value!);
 DETAIL_CACHE.set(canonical,{expires:Date.now()+60*60*1000,fields});
 return fields;
}
const EMPTY_REGIONAL:Supplier[]=[];
let regionalCache:Supplier[]|null=null;
let regionalWork:Promise<Supplier[]>|null=null;
// A trade selection includes general-purpose merchants that serve that trade.
// Specialist is deliberately across ALL trades, not just the profile trade.
function supplierMatchesFilter(shop:Pick<Supplier,'general'|'kinds'>, filter:Filter, primaryTrade:TradeName|null, secondaryTrades:TradeName[]=[]):boolean {
  return merchantMatches(shop.kinds,shop.general,filter,primaryTrade,secondaryTrades);
}
// Home uses the same bundled nationwide supplier catalogue and relevance rules as Explore.
export async function loadHomeSupplierPins(latitude:number,longitude:number,trade:string,secondaryTrades:string[]=[]){
  await getRegionalSuppliers().catch(()=>[]);
  return localDirectorySuppliers({latitude,longitude},10)
    .filter(shop=>merchantMatches(shop.kinds,shop.general,'mine',trade,secondaryTrades))
    .sort((a,b)=>a.distance-b.distance).slice(0,15)
    .map(shop=>({id:shop.id,coords:[shop.longitude,shop.latitude],name:shop.name}));
}
function supplierFilterLabel(filter:Filter, primaryTrade:TradeName|null):string {
  return filter==='saved'?'Saved merchants':filter==='mine'?primaryTrade||'Choose trade':filter==='all'?'All shops':filter==='general'?'General':filter==='specialist'?'Specialist':filter;
}
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?(?:\d[A-Z]{2})?$/;
async function lookupUKArea(input: string): Promise<{point: Coordinates; label: string}> {
  const compact = input.toUpperCase().replace(/\s+/g, '');
  if (!UK_POSTCODE.test(compact)) throw new Error('Enter a UK postcode or district, such as LE1 or B1 1AA.');
  const full = /\d[A-Z]{2}$/.test(compact);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch('https://api.postcodes.io/' + (full ? 'postcodes/' : 'outcodes/') +
      encodeURIComponent(compact), {signal: controller.signal});
    const data = await response.json();
    if (!response.ok || !data?.result ||
      !Number.isFinite(Number(data.result.latitude)) || !Number.isFinite(Number(data.result.longitude))) {
      throw new Error('Could not locate that postcode. Check it and try again.');
    }
    return {point: {latitude: Number(data.result.latitude), longitude: Number(data.result.longitude)},
      label: String(data.result.outcode || compact.slice(0, -3)).toUpperCase()};
  } catch (error: any) {
    if (error?.name === 'AbortError') throw new Error('Postcode search timed out. Try again.');
    throw error;
  } finally {clearTimeout(timeout);}
}

// Real, verified Leicester merchants are ready instantly, even if the public
// Overpass endpoint is slow or unavailable. Pins are postcode-centre approximations.
function localDirectorySuppliers(near: Coordinates, radiusMiles: number): Supplier[] {
  const legacy = LEICESTER_SUPPLIER_SEEDS
    .map(store=>{const category=store.general?classifyShop({name:store.name,shop:'trade'}):null;return category?{...store,...category}:store;})
    .map(store => ({
      ...store,
      postcodeApproximate: true,
      distance: haversine(near, { latitude: store.latitude, longitude: store.longitude }),
    }))
    .filter(store => store.distance <= radiusMiles)
    .sort((a, b) => a.distance - b.distance);
  // Raw directory is not parsed on the first render. Once the shared index is
  // ready, nearby lookups only scan its preclassified entries.
  const deltaLat=radiusMiles/69+.01;
  const deltaLon=radiusMiles/(69*Math.max(.15,Math.cos(near.latitude*Math.PI/180)))+.01;
  const nearby=(regionalCache||EMPTY_REGIONAL).flatMap(shop=>{
    if(Math.abs(shop.latitude-near.latitude)>deltaLat||Math.abs(shop.longitude-near.longitude)>deltaLon)return [];
    const distance=haversine(near,shop);
    return distance<=radiusMiles?[{...shop,distance}]:[];
  });
  return mergeMerchantSources(legacy, nearby);
}

function mergeMerchantSources(directory: Supplier[], live: Supplier[]): Supplier[] {
  const combined = live.map(shop=>({...shop}));
  const ids=new Set(live.map(shop=>shop.id));
  const indexById=new Map(live.map((shop,i)=>[shop.id,i]));
  const names=new Map<string,Supplier[]>();
  const approximate:Supplier[]=[];
  const key=(shop:Supplier)=>shop.name.toLowerCase().replace(/[^a-z0-9]/g,'');
  const index=(shop:Supplier)=>{const name=key(shop);const matches=names.get(name)||[];matches.push(shop);names.set(name,matches);if(shop.postcodeApproximate)approximate.push(shop);};
  for(const shop of combined)index(shop);
  for (const shop of directory) {
    if(ids.has(shop.id)){const i=indexById.get(shop.id)!;if(key(combined[i])===key(shop)){const merged=mergeMerchantMissing(combined[i],shop);Object.assign(combined[i],merged);}continue;}
    const b=key(shop);
    const candidates=shop.postcodeApproximate?combined:[...(names.get(b)||[]),...approximate];
    const duplicate = candidates.find(other => {
      const a=key(other);
      return (a === b || a.includes(b) || b.includes(a))
        && haversine(
          { latitude: other.latitude, longitude: other.longitude },
          { latitude: shop.latitude, longitude: shop.longitude }
        ) < (shop.postcodeApproximate||other.postcodeApproximate?0.35:0.09);
    });
    if (!duplicate){indexById.set(shop.id,combined.length);const copy={...shop};combined.push(copy);ids.add(shop.id);index(copy);}
    else if(shop.postcodeApproximate&&!shop.general&&!duplicate.general&&key(shop)===key(duplicate)){const ix=combined.indexOf(duplicate);combined[ix]={...duplicate,kinds:[...new Set([...duplicate.kinds,...shop.kinds])]};}
  }
  return combined.sort((a, b) => a.distance - b.distance);
}

const merchantGroups: never[] = []; // Legacy test extraction boundary; shared policy is authoritative.

async function getFreshDeviceLocation(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const current = await Promise.race<Location.LocationObject | null>([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>(resolve => {
        timer = setTimeout(() => resolve(null), 9000);
      }),
    ]);
    if (current) return current;
  } catch {
    // The device may have no fresh GPS fix indoors.
  } finally {
    if (timer) clearTimeout(timer);
  }
  try {
    return await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000, requiredAccuracy: 500 });
  } catch {
    return null;
  }
}

function haversine(a: Coordinates, b: Coordinates) {
  const radians = (n: number) => n * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function classifyShop(tags: Record<string, string>): { kinds: TradeName[]; general: boolean } | null {
  const result=classifyMerchant(tags);
  return result?{kinds:result.trades as TradeName[],general:result.general}:null;
}

type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type ConversionWork={deduped:Supplier[];byName:Map<string,Supplier[]>;seenIds:Set<string>};
function convertResults(elements: OsmElement[], near: Coordinates, radiusMiles: number, work?:ConversionWork): Supplier[] {
  const deduped: Supplier[] = work?.deduped||[];
  const byName=work?.byName||new Map<string,Supplier[]>();
  const seenIds=work?.seenIds||new Set<string>();
  // Cheap bounding box first; the downloaded directory covers many counties.
  const deltaLat=radiusMiles/69+0.01;
  const deltaLon=radiusMiles/(69*Math.max(.15,Math.cos(near.latitude*Math.PI/180)))+0.01;
  for (const element of elements) {
    const tags = element.tags || {};
    const name = (tags.name || tags.brand || '').trim();
    const latitude = element.lat ?? element.center?.lat;
    const longitude = element.lon ?? element.center?.lon;
    if (!name || latitude === undefined || longitude === undefined || !Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180) continue;
    if(Math.abs(latitude-near.latitude)>deltaLat||Math.abs(longitude-near.longitude)>deltaLon)continue;
    const id=element.type+'/'+element.id;
    if(seenIds.has(id))continue;

    const classification = classifyShop(tags);
    if (!classification) continue;
    const distance = haversine(near, { latitude, longitude });
    if (distance > radiusMiles) continue;

    const address = [
      [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '),
      tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || tags['addr:suburb'],
      tags['addr:postcode'],
    ].filter(Boolean).join(', ');

    const nameKey=name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matches=byName.get(nameKey)||[];
    const exists=matches.some(other=>haversine(other,{latitude,longitude})<0.09);
    if(exists)continue;
    const supplier:Supplier={
      id,
      name,
      brand: tags.brand,
      latitude,
      longitude,
      distance,
      kinds: classification.kinds,
      general: classification.general,
      address: address || 'Address not listed',
      ...merchantFields(tags),
    };
    seenIds.add(id);
    matches.push(supplier);byName.set(nameKey,matches);deduped.push(supplier);
  }
  return work?deduped:deduped.sort((a, b) => a.distance - b.distance);
}

// A single session-wide index: load snapshots lazily and classify in bounded
// batches, yielding to the UI between batches. No private location is cached.
function getRegionalSuppliers():Promise<Supplier[]> {
  if(regionalCache)return Promise.resolve(regionalCache);
  if(regionalWork)return regionalWork;
  regionalWork=(async()=>{
    const work:ConversionWork={deduped:[],byName:new Map(),seenIds:new Set()};
    const loaders=[
      ()=>require('./data/TradeSupplierDirectory').directoryElements as DirectoryElement[],
      ()=>require('./data/TradeSupplierDirectoryNorth').directoryElements as DirectoryElement[],
      ()=>require('./data/TradeSupplierDirectoryEastSouth').directoryElements as DirectoryElement[],
      ()=>require('./data/TradeSupplierDirectoryOuter').directoryElements as DirectoryElement[],
    ];
    for(const load of loaders){
      await new Promise<void>(resolve=>setTimeout(resolve,0));
      const elements=load();
      for(let i=0;i<elements.length;i+=240){
        convertResults(elements.slice(i,i+240),LEICESTER,400,work);
        await new Promise<void>(resolve=>setTimeout(resolve,0));
      }
    }
    regionalCache=work.deduped.sort((a,b)=>a.distance-b.distance);
    return regionalCache;
  })().finally(()=>{regionalWork=null;});
  return regionalWork;
}

function overpassQuery(centre: Coordinates, radiusMiles: number) {
  // Round the external query origin to roughly 100m, and add a small buffer.
  // The device applies the final distance filter locally.
  const radius = Math.round((radiusMiles+0.2) * 1609.344);
  const at = '(around:' + radius + ',' + centre.latitude.toFixed(3) + ',' + centre.longitude.toFixed(3) + ')';
  const shopPattern='^('+supplierRules.shopTypes.join('|')+')$';
  const brandPattern=supplierRules.brandPattern;
  const selectors=['["shop"~"'+shopPattern+'"]',
    '["trade"]["shop"]','["wholesale"]["shop"]','["craft"="car_repair"]','["amenity"="vehicle_inspection"]',
    ...['name','brand','operator'].map(key=>'["'+key+'"~"'+brandPattern+'",i]')];
  return '[out:json][timeout:20];('+selectors.map(selector=>'nwr'+at+selector+';').join('')+');out center tags;';
}

function loadSuppliers(centre: Coordinates, radiusMiles: number): Promise<Supplier[]> {
  const key = centre.latitude.toFixed(4) + ':' + centre.longitude.toFixed(4) + ':' + radiusMiles;
  const cached = STORE_CACHE.get(key);
  if (cached && cached.expires > Date.now()) return Promise.resolve(cached.stores);
  const existing=IN_FLIGHT.get(key);
  if(existing)return existing;
  const request=fetchSuppliers(centre,radiusMiles,key).finally(()=>IN_FLIGHT.delete(key));
  IN_FLIGHT.set(key,request);
  return request;
}
async function fetchSuppliers(centre:Coordinates,radiusMiles:number,key:string):Promise<Supplier[]> {

  // Public Overpass is best effort. The bundled directory is independent of it.
  const query = overpassQuery(centre, radiusMiles);
  // Public OSM endpoints are best effort. Retry a different operator on timeout or rate limit.
  // Keep each request bounded so a trader outside Leicester never sees a permanent spinner.
  let lastError: Error = new Error('Merchant lookup unavailable.');
  for (const endpoint of ['https://overpass.private.coffee/api/interpreter',
                           'https://overpass-api.de/api/interpreter']) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Merchant map server returned ' + response.status);
      const data = await response.json() as { elements?: OsmElement[]; remark?: string };
      if (data.remark || !Array.isArray(data.elements)) throw new Error('Merchant map returned incomplete data.');
      const result = convertResults(data.elements, centre, radiusMiles);
      if(STORE_CACHE.size>=40)STORE_CACHE.delete(STORE_CACHE.keys().next().value!);
      STORE_CACHE.set(key, {stores: result, expires: Date.now() + 15 * 60 * 1000});
      return result;
    } catch (error: any) {
      lastError = error instanceof Error ? error : new Error('Merchant lookup failed.');
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  }
  throw lastError;
}

// The map stays mounted during filtering, preserving the user's zoom and position.
// Expo SDK 58 / RN 0.88 typing interop: preserve the same native WebView at runtime.
const MapWebView = WebView as React.ComponentType<any>;

function createMapHtml(centre: Coordinates,reducedMotion:boolean) {
  return `
<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" />
<style>
.merchant-name-label{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;padding:3px 7px;border:1px solid #cddbd6;border-radius:8px;background:#fffffff5;color:#17383b;box-shadow:0 2px 7px #10272c24;font:700 11px/14px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden;overflow-wrap:anywhere;cursor:pointer}
.merchant-name-label.is-selected{background:#123c3b;color:#fff;border-color:#fff;box-shadow:0 3px 9px #10272c40}
.merchant-name-label span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%}
.merchant-name-host{background:transparent;border:0}

/* Untinted, light neutral basemap for readable streets and place labels. */
html,body,#map{margin:0;width:100%;height:100%;overflow:hidden;background:#F3F5F3}
.maplibregl-canvas{filter:none}
.leaflet-tile-pane img{filter:grayscale(.94) saturate(.26) brightness(1.055) contrast(.82)}
.leaflet-control-attribution{font-size:8px!important;background:rgba(255,255,255,.92)!important;color:#5C6E68!important;padding:2px 5px!important;border-top-left-radius:5px!important}
.leaflet-control-attribution a{color:#4B7567!important;text-decoration:none!important}
.you-label{border-radius:13px;background:rgba(15,42,48,.94);border:1px solid #5E8588;padding:4px 8px;color:#fff;font:700 10px sans-serif;white-space:nowrap;text-align:center;box-shadow:0 3px 10px #0b272844}
.pin{position:relative;width:32px;height:32px;border-radius:50%;background:#123C3B;border:2px solid white;box-shadow:0 2px 6px #0B262A35;color:white;display:flex;align-items:center;justify-content:center}
.pin:before{content:'';position:absolute;left:11px;bottom:-5px;width:8px;height:8px;background:inherit;border-right:1px solid white;border-bottom:1px solid white;transform:rotate(45deg);z-index:-1}.pin.general{background:#123C3B}.pin:hover{transform:scale(1.12)}
.cluster{width:38px;height:38px;border-radius:50%;background:#123C3B;border:2px solid white;box-shadow:0 3px 12px #0C202D33;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:white}
.you-pin{width:24px;height:24px;border-radius:50%;background:#E0704C;border:5px solid #fff;box-shadow:0 0 0 6px #E0704C33,0 2px 14px #1B467A77;box-sizing:border-box}
.work-pin{border:2px solid #68788C;background:#F9FAFC;border-radius:9px;padding:4px 7px;color:#35465A;font-size:10px;font-weight:900;white-space:nowrap;box-shadow:0 2px 8px #233A4A33}

/* Distinctive pin drop, location sonar and moving route -- CSS-only inside the map WebView. */
@keyframes markerDrop{0%{transform:translateY(12px) scale(.85);opacity:0}70%{transform:translateY(-1px) scale(1.02);opacity:1}100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes sonar{0%{transform:scale(.7);opacity:.85}100%{transform:scale(3.6);opacity:0}}

.pin,.cluster{animation:markerDrop .32s cubic-bezier(.2,.78,.32,1) both}
.pin{transition:transform .23s cubic-bezier(.2,.8,.25,1),box-shadow .24s ease}
.pin.is-selected{transform:scale(1.07);background:#E0704C;color:white;box-shadow:0 0 0 3px #F2A98480,0 7px 20px #132E3533;border-color:white}
.pin.is-selected:after{content:"";position:absolute;inset:-7px;border:2px solid #E0704C;border-radius:15px;pointer-events:none;animation:chosenPulse .75s ease-out both}
@keyframes chosenPulse{0%{transform:scale(.77);opacity:.82}100%{transform:scale(1.5);opacity:0}}
@keyframes clusterBloom{0%{box-shadow:0 0 0 0 #E0704C88;transform:scale(.94)}75%{box-shadow:0 0 0 13px #E0704C00;transform:scale(1.035)}100%{box-shadow:0 0 0 16px #E0704C00;transform:scale(1)}}
.cluster.is-opening{animation:clusterBloom .49s cubic-bezier(.2,.8,.3,1) both}
.focus-halo{position:relative;width:54px;height:54px;border:2px solid #E0704C;border-radius:50%;box-shadow:0 0 0 6px #E0704C1C;animation:focusArrive .65s cubic-bezier(.2,.8,.3,1) both;pointer-events:none}
.focus-halo:after{content:"";position:absolute;inset:7px;border:1.5px solid #E0704C66;border-radius:50%;pointer-events:none}
.merchant-distance-line{animation:merchantDashes 1.35s linear infinite}
@keyframes merchantDashes{to{stroke-dashoffset:-26}}

@keyframes focusArrive{0%{transform:scale(.55);opacity:0}75%{transform:scale(1.035);opacity:1}100%{transform:scale(1);opacity:1}}

#shop-sweep{position:absolute;inset:0;pointer-events:none;z-index:500;opacity:0;
  background:linear-gradient(108deg,transparent 28%,rgba(145,213,203,.02) 39%,rgba(120,213,198,.22) 50%,rgba(255,255,255,.04) 61%,transparent 75%);transform:translateX(-100%)}
@keyframes shopSweep{0%{transform:translateX(-100%);opacity:0}20%{opacity:1}80%{opacity:.9}100%{transform:translateX(110%);opacity:0}}
#shop-sweep.play{animation:shopSweep .8s cubic-bezier(.14,.8,.22,1) both}
.pin:active,.cluster:active{transform:scale(.88)}
.you-pin{position:relative;isolation:isolate}
.you-pin:before,.you-pin:after{content:"";position:absolute;inset:-5px;border:2px solid #E0704C;border-radius:50%;pointer-events:none;animation:sonar 2.6s ease-out infinite}
.you-pin:after{animation-delay:1.3s}

@media(prefers-reduced-motion:reduce){.pin,.cluster,.you-pin:before,.you-pin:after,#shop-sweep,.pin.is-selected:after,.focus-halo,.focus-halo:after,.merchant-distance-line{animation:none!important}.pin{transition:none!important}}
html.tradarr-reduced-motion .you-pin:before,html.tradarr-reduced-motion .you-pin:after,
html.tradarr-reduced-motion .pin.is-selected:after,html.tradarr-reduced-motion .focus-halo:after,
html.tradarr-reduced-motion :is(.pin,.cluster,#shop-sweep,.focus-halo,.merchant-distance-line){animation:none!important}
html.tradarr-reduced-motion .pin{transition:none!important}
</style></head><body><div id="map"></div><div id="shop-sweep"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js"></script>
<script>
var map=L.map('map',{zoomControl:false,attributionControl:true,zoomSnap:0.25}).setView([${centre.latitude},${centre.longitude}],12.6);
${MAP_MOTION_BRIDGE}
var mapMotion=createTradarrMapMotion(map,${reducedMotion});
if(L.maplibreGL){
  try { L.maplibreGL({style:'https://tiles.openfreemap.org/styles/positron'}).addTo(map); }
  catch(e) { L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18}).addTo(map); }
} else {
  // Low-volume fallback for development when the vector plugin does not load.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18}).addTo(map);
}
map.attributionControl.setPrefix('');
map.attributionControl.addAttribution('© OpenStreetMap contributors · OpenFreeMap');
var layer=L.layerGroup().addTo(map);
var nameLayer=L.layerGroup().addTo(map);
${MAP_LABEL_LAYOUT_SOURCE}
var activeShops=new Map();
var shops=[],shopsById=new Map(),selectedShopId=null,lastViewportCount=-1;
function playShopSweep(){
 var el=document.getElementById('shop-sweep');
 if(!el||mapMotion.isReduced())return;
 el.classList.remove('play');void el.offsetWidth;el.classList.add('play');
}
var userPoint=null, userMarker=null, userLabelMarker=null, workMarker=null, accuracyArea=null;
var focusedHalo=null,shopLine=null;
function stopFocusAnimation(){
 removeFeature(focusedHalo);focusedHalo=null;
}
function removeFeature(feature){if(feature && map.hasLayer(feature))map.removeLayer(feature);}
// A visual straight-line distance guide, not a road route or travel-time claim.
function refreshShopLine(){
 removeFeature(shopLine);shopLine=null;
 if(!userPoint||!selectedShopId)return;
 var shop=shops.find(function(s){return s.id===selectedShopId;});
 if(!shop)return;
 shopLine=L.polyline([[userPoint.lat,userPoint.lng],[shop.lat,shop.lng]],{
  color:'#E0704C',weight:3,opacity:.94,dashArray:'3 10',
  lineCap:'round',interactive:false,className:'merchant-distance-line'
 }).addTo(map);
}
window.updateLocations=function(points){
  removeFeature(userMarker);removeFeature(userLabelMarker);removeFeature(workMarker);removeFeature(accuracyArea);
  userMarker=null;userLabelMarker=null;workMarker=null;accuracyArea=null;
  var current=points&&points.current, work=points&&points.workArea;
  var origin=points&&points.origin;
  // Use the same origin as the distance displayed in the details sheet.
  userPoint=origin||current||work||null;
  if(work && (!current || Math.abs(current.lat-work.lat)+Math.abs(current.lng-work.lng)>.001)){
    var wicon=L.divIcon({className:'',html:'<span class="work-pin">Work area</span>',iconSize:[75,24],iconAnchor:[37,12]});
    workMarker=L.marker([work.lat,work.lng],{icon:wicon,interactive:false,zIndexOffset:400}).addTo(map);
  }
  if(current){
    if(current.accuracy && current.accuracy>25 && current.accuracy<1000){
      accuracyArea=L.circle([current.lat,current.lng],{
        radius:current.accuracy,weight:1,color:'#E0704C',fillColor:'#E0704C',fillOpacity:.09,interactive:false
      }).addTo(map);
    }
    var icon=L.divIcon({className:'',html:'<div class="you-pin"></div>',iconSize:[24,24],iconAnchor:[12,12]});
    userMarker=L.marker([current.lat,current.lng],{icon:icon,interactive:false,zIndexOffset:1100}).addTo(map);
    var label=L.divIcon({className:'',html:'<div class="you-label">You are here</div>',iconSize:[94,24],iconAnchor:[47,-17]});
    userLabelMarker=L.marker([current.lat,current.lng],{icon:label,interactive:false,zIndexOffset:1100}).addTo(map);
  } else if(origin && (!work || Math.abs(origin.lat-work.lat)+Math.abs(origin.lng-work.lng)>.001)){
    var originLabel=points.originLabel==='Search area'?'Search area':'Area centre';
    var originIcon=L.divIcon({className:'',html:'<span class="work-pin">'+originLabel+'</span>',
      iconSize:[84,24],iconAnchor:[42,12]});
    userMarker=L.marker([origin.lat,origin.lng],{icon:originIcon,interactive:false,zIndexOffset:500}).addTo(map);
  }
  refreshShopLine();
};
window.centerOnMe=function(){
  if(userPoint)mapMotion.move([userPoint.lat,userPoint.lng],Math.max(14,map.getZoom()),{duration:.67,easeLinearity:.22});
};
window.moveMapArea=function(lat,lng){
  if(Number.isFinite(lat)&&Number.isFinite(lng))mapMotion.move([lat,lng],Math.max(12.6,map.getZoom()),{duration:.72,easeLinearity:.22});
};
window.clearShopLine=function(){
  stopFocusAnimation();
  removeFeature(shopLine);shopLine=null;
  selectedShopId=null;
  scheduleDraw();
  document.querySelectorAll('.pin.is-selected').forEach(function(el){el.classList.remove('is-selected');});
};
function draw(){
 var zoom=map.getZoom(),buckets={},desired=new Set();
 var viewport=map.getBounds(),bounds=viewport.pad(.18),viewportCount=0;
 shops.forEach(function(shop){
  if(viewport.contains([shop.lat,shop.lng]))viewportCount++;
  if(!bounds.contains([shop.lat,shop.lng]))return;
  var p=map.project([shop.lat,shop.lng],zoom);
  // World-pixel buckets remain stable while panning; selected pins always open individually.
  var spacing=(zoom>=15||shop.id===selectedShopId)?0:zoom>=13.5?40:zoom>=12.7?48:64;
  var key=spacing?Math.floor(p.x/spacing)+':'+Math.floor(p.y/spacing):shop.id;
  if(!buckets[key])buckets[key]=[];
  buckets[key].push(shop);
 });
 Object.keys(buckets).forEach(function(key){
  var group=buckets[key];
  if(group.length===1){
    var item=group[0],identity='s:'+item.id;
    desired.add(identity);
    if(!activeShops.has(identity)){
      var shopSvg='<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 10 5 4h14l2 6v2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0v-2Z"/><path d="M5 14v6h14v-6M9 20v-5h6v5"/></svg>';
      var html='<div class="pin'+(item.general?' general':'')+(selectedShopId===item.id?' is-selected':'')+'" style="animation-delay:'+Math.min(210,activeShops.size*28)+'ms" data-id="'+
        String(item.id).replace(/[^a-zA-Z0-9_/:.-]/g,'')+'">'+shopSvg+'</div>';
      var icon=L.divIcon({className:'',html:html,iconSize:[32,32],iconAnchor:[16,16]});
      var marker=L.marker([item.lat,item.lng],{icon:icon}).on('click',function(){
        selectedShopId=item.id;
        document.querySelectorAll('.pin[data-id]').forEach(function(pin){
          pin.classList.toggle('is-selected',pin.getAttribute('data-id')===selectedShopId);
        });
        scheduleDraw();
        window.ReactNativeWebView.postMessage(JSON.stringify({type:'supplier',id:item.id}));
      }).addTo(layer);
      activeShops.set(identity,marker);
    }
  }else{
    var ids=group.map(function(item){return item.id}).sort();
    var identity='c:'+ids.join('|');
    desired.add(identity);
    if(!activeShops.has(identity)){
      var lat=group.reduce(function(t,item){return t+item.lat},0)/group.length;
      var lon=group.reduce(function(t,item){return t+item.lng},0)/group.length;
      var icon=L.divIcon({className:'',html:'<div class="cluster">'+group.length+'</div>',
        iconSize:[38,38],iconAnchor:[19,19]});
      var marker=L.marker([lat,lon],{icon:icon}).on('click',function(){
        var el=marker.getElement();
        if(el){var node=el.querySelector('.cluster');if(node)node.classList.add('is-opening');}
        playShopSweep();
        mapMotion.move([lat,lon],Math.min(16,map.getZoom()+1.5),
          {duration:.72,easeLinearity:.22});
      }).addTo(layer);
      activeShops.set(identity,marker);
    }
  }
 });
 activeShops.forEach(function(marker,key){
  if(!desired.has(key)){layer.removeLayer(marker);activeShops.delete(key);}
 });
 // Draw names only where there is room, while keeping every underlying pin clickable.
 nameLayer.clearLayers();
 var screen=map.getSize(),candidates=[],obstacles=[];
 activeShops.forEach(function(marker,key){
  var p=map.latLngToContainerPoint(marker.getLatLng()),r=key.indexOf('s:')===0?18:22;
  obstacles.push({x:p.x-r,y:p.y-r,w:r*2,h:r*2});
  if(key.indexOf('s:')===0){var item=shopsById.get(key.slice(2));if(item)candidates.push({id:item.id,name:item.name,x:p.x,y:p.y,radius:r,selected:item.id===selectedShopId});}
 });
 obstacles.push({x:0,y:0,w:Math.min(155,screen.x*.43),h:65},{x:screen.x-58,y:0,w:58,h:55},{x:screen.x-58,y:screen.y-75,w:58,h:75});
 layoutMapLabels(candidates,obstacles,screen.x,screen.y,{limit:8}).forEach(function(label){
  var pin=activeShops.get('s:'+label.id);if(!pin)return;
  var el=document.createElement('div');el.className='merchant-name-label'+(label.selected?' is-selected':'');el.style.width=label.w+'px';el.style.height=label.h+'px';
  var copy=document.createElement('span');copy.textContent=label.name;el.appendChild(copy);
  L.marker(pin.getLatLng(),{icon:L.divIcon({className:'merchant-name-host',html:el,iconSize:[label.w,label.h],iconAnchor:[label.anchorX,label.anchorY]}),title:label.name,zIndexOffset:label.selected?950:100,keyboard:false}).on('click',function(){pin.fire('click')}).addTo(nameLayer);
 });
 if(viewportCount!==lastViewportCount&&window.ReactNativeWebView){
  lastViewportCount=viewportCount;
  window.ReactNativeWebView.postMessage(JSON.stringify({type:'viewportCount',count:viewportCount}));
 }
}
window.showSuppliers=function(list){
  shops=Array.isArray(list)?list:[];shopsById=new Map(shops.map(function(item){return [item.id,item]}));scheduleDraw();refreshShopLine();
};
window.focusSupplier=function(id,moveCamera){
  // Opening a popup must not zoom or resize the map underneath it.
  if(moveCamera===false){
    var merchant=shopsById.get(id);
    if(!merchant)return;
    stopFocusAnimation();
    selectedShopId=id;
    refreshShopLine();
    document.querySelectorAll('.pin[data-id]').forEach(function(el){
      el.classList.toggle('is-selected',el.getAttribute('data-id')===selectedShopId);
    });
    scheduleDraw();
    return;
  }
  window.clearShopLine();
  var picked=shops.find(function(s){return s.id===id;});
  if(!picked)return;
  var lat=picked.lat,lng=picked.lng;
  if(!Number.isFinite(lat)||!Number.isFinite(lng))return;
  selectedShopId=picked.id;
  scheduleDraw();
  refreshShopLine();
  document.querySelectorAll('.pin[data-id]').forEach(function(el){
    el.classList.toggle('is-selected',el.getAttribute('data-id')===selectedShopId);
  });
  focusedHalo=L.marker([lat,lng],{
    icon:L.divIcon({className:'',html:'<div class="focus-halo"></div>',iconSize:[54,54],iconAnchor:[27,27]}),
    // Keep the focus ring beneath the actual supplier pin.
    interactive:false,zIndexOffset:-80
  }).addTo(map);
  playShopSweep();
  // The previous flyToBounds zoomed OUT to fit the user's location, which
  // clustered or hid the selected supplier behind the lower info panel.
  // Keep the selected shop as the camera's focal point, at a zoom that
  // displays individual pins, comfortably above the bottom sheet.
  var focusZoom=Math.max(15.4,map.getZoom());
  var screen=map.getSize();
  var targetPoint=map.project([lat,lng],focusZoom);
  var safeTop=Math.max(118,Math.min(screen.y*.36,screen.y-198));
  var cameraCentre=map.unproject(L.point(targetPoint.x,
    targetPoint.y+(screen.y/2-safeTop)),focusZoom);
  // Keep the merchant itself visible and let Directions launch an actual road
  // route. No artificial moving straight-line dot to imply live journey data.
  map.stop();
  mapMotion.move(cameraCentre,focusZoom,
    {duration:.70,easeLinearity:.22});
};
var drawFrame=null;
function scheduleDraw(){if(drawFrame!==null)return;drawFrame=requestAnimationFrame(function(){drawFrame=null;draw();});}
map.on('moveend zoomend resize',scheduleDraw);
if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({type:'map_ready'}));
</script></body></html>`;
}

export default function TradeSuppliersMap({customer=false,savedOnly:externalSaved=false,listOnly=false,initialArea,onOpenViewMenu,onSearchAreaChange,topContent}:{
 topContent?:React.ReactNode;customer?:boolean;savedOnly?:boolean;listOnly?:boolean;initialArea?:{latitude:number;longitude:number;label:string}|null;onOpenViewMenu?:()=>void;onSearchAreaChange?:(area:{latitude:number;longitude:number;label:string}|null)=>void;
}={}) {
  const mapRef = useRef<any>(null);
  const [mapReady,setMapReady]=useState(false);
  const reducedMotion=useReducedMotion();
  useEffect(()=>{
    if(mapReady)mapRef.current?.injectJavaScript(updateMapMotionScript(reducedMotion));
  },[mapReady,reducedMotion]);
  const [regional,setRegional]=useState<Supplier[]>(()=>regionalCache||EMPTY_REGIONAL);
  const [directoryReady,setDirectoryReady]=useState(()=>regionalCache!==null);
  useEffect(()=>{
    if(regionalCache){setRegional(regionalCache);setDirectoryReady(true);return;}
    let active=true;
    let second=0;
    const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{
      void getRegionalSuppliers().then(rows=>{if(active){setRegional(rows);setDirectoryReady(true);}}).catch(()=>{if(active)setDirectoryReady(true);});
    });});
    return()=>{active=false;cancelAnimationFrame(first);if(second)cancelAnimationFrame(second);};
  },[]);
  const [centre, setCentre] = useState<Coordinates>(initialArea||LEICESTER);
  const [positionReady, setPositionReady] = useState(false);
  const [positionName, setPositionName] = useState('Finding your position…');
  const [gpsPosition, setGpsPosition] = useState<Coordinates | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsState, setGpsState] = useState<'checking' | 'ready' | 'disabled' | 'unavailable'>('checking');
  const [savedWorkArea, setSavedWorkArea] = useState<Coordinates | null>(null);
  const [primaryTrade, setPrimaryTrade] = useState<TradeName | null>(null);
  const [secondaryTrades,setSecondaryTrades]=useState<TradeName[]>([]);
  const [filter, setFilter] = useState<Filter>(customer?'all':'mine');
  const savedOnly=externalSaved||filter==='saved';
  const [tradeMenuOpen,setTradeMenuOpen]=useState(false);
  const viewport=usePhoneViewport();
  const android=Platform.OS==='android';
  const stackSupplierActions=viewport.fontScale>1.4||(viewport.width<350&&viewport.fontScale>1.15);
  // Centre the modal in the visible window from its first frame. Measuring an
  // anchor after opening caused the picker to jump from the status bar.
  const {width:windowWidth,height:windowHeight}=useWindowDimensions();
  const menuWidth=Math.min(420,Math.max(0,windowWidth-32));
  const menuHeight=Math.min(600,Math.floor(windowHeight*.74));
  const openTradeMenu=()=>setTradeMenuOpen(true);
  const chooseTrade=(choice:TradeName|'mine'|'specialist'|'saved')=>{
    setFilter(choice);
    setTradeMenuOpen(false);
    setSelected(null);
  };
  const chooseTopFilter=(choice:'general'|'all')=>{
    setFilter(choice);
    setSelected(null);
  };
  const activeFilterLabel=supplierFilterLabel(filter,primaryTrade);
  const [radius, setRadius] = useState(10);
  const [shops, setShops] = useState<Supplier[]>([]);
  const [viewportCount,setViewportCount]=useState<number|null>(null);
  const [selected, setSelected] = useState<Supplier | null>(null);
  useEffect(()=>{
    const id=selected?.id;
    if(!id||!merchantOsmId(id))return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10250);
    // Paint the popup first; load extra public details after the short entrance.
    const start=setTimeout(()=>{
      void fetchMerchantDetails(id,controller.signal).then(fields=>{
        if(!controller.signal.aborted)setSelected(current=>current?.id===id?{...current,...fields}:current);
      }).catch(()=>{}).finally(()=>clearTimeout(timeout));
    },220);
    return()=>{clearTimeout(start);clearTimeout(timeout);controller.abort();};
  },[selected?.id]);
  const [nameQuery,setNameQuery]=useState('');
  const [nearbyExpanded,setNearbyExpanded]=useState(false);
  const [listDragging,setListDragging]=useState(false);
  const [mapFocused,setMapFocused]=useState(false);
  useEffect(()=>{if(listOnly)setMapFocused(false);},[listOnly]);
  // One physical sheet for the list and details. The WebView only reserves
  // the last resting list height; opening/dragging details never relayouts it.
  const [rootHeight,setRootHeight]=useState(0);
  const [mapPanelHeight,setMapPanelHeight]=useState(0);
  const availableHeight=mapPanelHeight||Math.max(230,windowHeight-280);
  const compactSheetMax=android?Math.round(128*Math.min(viewport.fontScale,1.35)):viewport.fontScale>1.2?Math.round(124*Math.min(viewport.fontScale,1.4)):116;
  const compactSheetHeight=Math.min(compactSheetMax,Math.max(90,Math.round(availableHeight*.30)));
  const expandedSheetHeight=Math.max(compactSheetHeight,Math.min(390,Math.round(availableHeight*.58),availableHeight-126));
  const listHeight=listOnly?availableHeight:mapFocused?0:nearbyExpanded?expandedSheetHeight:compactSheetHeight;
  const sheetTop=Math.min(48,Math.round(rootHeight*.065));
  const sheetHeight=Math.max(1,rootHeight-sheetTop);
  const grabHeight=18, headerHeight=44;
  const bodyHeight=Math.max(1,sheetHeight-grabHeight-headerHeight);
  const listOffset=Math.max(0,sheetHeight-listHeight);
  const offset=useRef(new Animated.Value(0)).current;
  const currentOffset=useRef(0);
  const measured=useRef(false);
  const closing=useRef(false);
  const drag=useRef<{y:number;x:number;start:number;lastY:number;lastAt:number;velocity:number;moved:boolean;merchant:boolean}|null>(null);
  const animateTo=(next:number,duration=280,done?:()=>void)=>{
    offset.stopAnimation();
    if(reducedMotion){currentOffset.current=next;offset.setValue(next);done?.();return;}
    Animated.timing(offset,{toValue:next,duration,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false}).start(({finished})=>{if(finished){currentOffset.current=next;done?.();}});
  };
  useEffect(()=>{
    const listener=offset.addListener(({value})=>{currentOffset.current=value;});
    return()=>{offset.removeListener(listener);offset.stopAnimation();};
  },[offset]);
  const merchantId=selected?.id;
  useLayoutEffect(()=>{
    if(!rootHeight||!mapPanelHeight)return;
    const target=merchantId?0:listOffset;
    if(!measured.current){
      measured.current=true;currentOffset.current=target;offset.setValue(target);return;
    }
    if(drag.current?.moved)return;
    closing.current=false;
    animateTo(target,merchantId?300:250,()=>setListDragging(false));
  },[rootHeight,mapPanelHeight,listOffset,merchantId,reducedMotion]);
  const collapseMerchant=()=>{
    if(!selected||closing.current)return;
    closing.current=true;
    drag.current=null;
    animateTo(listOffset,270,()=>{closing.current=false;setSelected(null);});
  };
  useEffect(()=>{
    if(!merchantId)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{collapseMerchant();return true;});
    return()=>subscription.remove();
  },[merchantId,listOffset,reducedMotion]);
  const toggleSheet=()=>{if(selected)collapseMerchant();else if(!listOnly)setNearbyExpanded(v=>!v);};
  const point=(e:GestureResponderEvent)=>{
    const p=e.nativeEvent.changedTouches?.[0]??e.nativeEvent;
    return {x:p.pageX,y:p.pageY};
  };
  // Direct touch events plus responder handlers on the non-button hit zones.
  // Unlike the previous modal, the same native view stays mounted during the
  // entire drag. Absolute pageY is stable while that view moves under a finger.
  const startDragAt=(p:{x:number;y:number})=>{
    if(closing.current||drag.current||(listOnly&&!selected)||!Number.isFinite(p.y)||!Number.isFinite(p.x))return false;
    drag.current={y:p.y,x:p.x,start:currentOffset.current,lastY:p.y,lastAt:Date.now(),velocity:0,moved:false,merchant:!!selected};
    return true;
  };
  const startDrag=(e:GestureResponderEvent)=>{startDragAt(point(e));};
  const moveDrag=(e:GestureResponderEvent)=>{
    const g=drag.current;if(!g||closing.current)return;
    const p=point(e),dy=p.y-g.y,dx=p.x-g.x;
    if(!Number.isFinite(dy))return;
    if(!g.moved){
      if(Math.abs(dy)<3||Math.abs(dy)<Math.abs(dx))return;
      g.moved=true;g.start=currentOffset.current;offset.stopAnimation();
      if(!g.merchant)setListDragging(true);
    }
    const now=Date.now(),dt=now-g.lastAt;
    if(dt>0){g.velocity=(p.y-g.lastY)/dt;g.lastY=p.y;g.lastAt=now;}
    const low=g.merchant?0:Math.max(0,sheetHeight-expandedSheetHeight);
    const high=g.merchant?listOffset:Math.max(0,sheetHeight-compactSheetHeight);
    const next=Math.max(low,Math.min(high,g.start+dy));
    currentOffset.current=next;offset.setValue(next);
  };
  const endDrag=(e:GestureResponderEvent,onTap?:()=>void)=>{
    const g=drag.current;if(!g)return;
    drag.current=null;
    if(!g.moved){onTap?.();return;}
    const endY=point(e).y;
    const dy=(Number.isFinite(endY)?endY:g.lastY)-g.y,fast=Date.now()-g.lastAt<120&&g.velocity>.55;
    if(g.merchant){
      if(currentOffset.current>=listOffset-12||dy>Math.min(110,Math.max(28,listOffset*.2))||(dy>18&&fast))collapseMerchant();
      else animateTo(0,210);
    }else{
      const expand=dy< -22||(dy< -8&&g.velocity< -.4)?true:dy>22||(dy>8&&fast)?false:nearbyExpanded;
      if(expand!==nearbyExpanded)setNearbyExpanded(expand);
      else animateTo(listOffset,240,()=>setListDragging(false));
    }
  };
  const cancelDrag=()=>{
    const g=drag.current;drag.current=null;if(g?.moved)animateTo(g.merchant?0:listOffset,210,()=>setListDragging(false));
  };
  const dragHandlers=(onTap?:()=>void)=>({
    onStartShouldSetResponder:()=>!closing.current&&(!listOnly||!!selected),
    onResponderGrant:startDrag,onResponderMove:moveDrag,onResponderRelease:(e:GestureResponderEvent)=>endDrag(e,onTap),
    onResponderTerminationRequest:()=>false,onResponderTerminate:cancelDrag,
    onTouchStart:startDrag,onTouchMove:moveDrag,onTouchEnd:(e:GestureResponderEvent)=>endDrag(e,onTap),onTouchCancel:cancelDrag,
  });
  const blendEnd=Math.max(2,listOffset),blendStart=Math.max(1,blendEnd*.58);
  const detailOpacity=offset.interpolate({inputRange:[0,blendStart,blendEnd],outputRange:[1,1,0],extrapolate:'clamp'});
  const listViewportHeight=Math.max(1,Math.min(bodyHeight,(listDragging?Math.max(listHeight,expandedSheetHeight):listHeight)-grabHeight-headerHeight));
  const listOpacity=offset.interpolate({inputRange:[0,blendStart,blendEnd],outputRange:[0,0,1],extrapolate:'clamp'});
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [sourceNote, setSourceNote] = useState('');
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [postcodeInput, setPostcodeInput] = useState('');
  const [postcodeBusy, setPostcodeBusy] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');
  const [manualArea, setManualArea] = useState<Coordinates | null>(initialArea||null);
  const manualAreaActive = useRef(!!initialArea);
  const [savedRows,setSavedRows]=useState<Supplier[]>([]);
  const [savedError,setSavedError]=useState('');
  const [savedLoading,setSavedLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [savedUser,setSavedUser]=useState<string|null>(null);
  const loadSaved=async()=>{
    setSavedLoading(true);setSavedError('');
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user){setSavedUser(null);setSavedRows([]);setSavedError('Sign in to save merchants.');return;}
      setSavedUser(user.id);
      const {data,error}=await supabase.from('saved_merchants').select('osm_id,name,latitude,longitude,kind,address,trades').eq('user_id',user.id);
      if(error)throw error;
      setSavedRows((data||[]).map(row=>({id:String(row.osm_id).replace(/^osm-(node|way|relation)-/,'$1/'),name:row.name,latitude:Number(row.latitude),longitude:Number(row.longitude),general:row.kind==='General supplies',kinds:(row.trades||[]) as TradeName[],address:row.address||'Address not listed',distance:0})));
    }catch{setSavedError('Could not load your saved merchants. Try again.');}
    finally{setSavedLoading(false);}
  };
  useEffect(()=>{setSelected(null);void loadSaved();},[savedOnly]);
  const savedIds=useMemo(()=>new Set(savedRows.map(row=>merchantOsmId(row.id))),[savedRows]);
  const toggleSaved=async(shop:Supplier)=>{
    if(saving)return;
    const id=merchantOsmId(shop.id);
    if(!id||!savedUser){Alert.alert('Save merchant',!id?'This approximate directory entry cannot be saved yet.':'Sign in to save merchants.');return;}
    setSaving(true);
    try{
      const already=savedIds.has(id);
      if(already){
        const {error}=await supabase.from('saved_merchants').delete().eq('user_id',savedUser).eq('osm_id',id);
        if(error)throw error;
      }else{
        const {error}=await supabase.from('saved_merchants').insert({user_id:savedUser,osm_id:id,name:shop.name.trim().slice(0,140),latitude:shop.latitude,longitude:shop.longitude,kind:shop.general?'General supplies':'Trade specialist',address:shop.address.slice(0,280),trades:[...new Set(shop.kinds.filter(t=>ALL_TRADES.includes(t)))]});
        if(error&&error.code!=='23505')throw error;
      }
      await loadSaved();
      if(already&&savedOnly)setSelected(null);
    }catch{Alert.alert('Unable to update saved merchants','Please try again.');}
    finally{setSaving(false);}
  };
  const searchPostcode = async () => {
    if (postcodeBusy) return;
    setPostcodeBusy(true); setPostcodeError('');
    try {
      const result = await lookupUKArea(postcodeInput);
      manualAreaActive.current = true;
      setManualArea(result.point);
      onSearchAreaChange?.({...result.point,label:result.label});
      setCentre(result.point);
      setSelected(null);
      setPositionName('Searching near ' + result.label + ' · postcode area');
      setNameQuery('');setNearbyExpanded(false);Keyboard.dismiss();
    } catch (error: any) {
      setPostcodeError(error?.message || 'Could not search that postcode.');
    } finally {setPostcodeBusy(false);}
  };

  useEffect(() => {
    let active = true;
    let watch: Location.LocationSubscription | null = null;
    let queryOrigin = LEICESTER;
    let newestFix=0;

    const onPosition = (position: Location.LocationObject, changeMapArea: boolean) => {
      if (!active||position.timestamp<newestFix) return;
      newestFix=position.timestamp;
      const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setGpsPosition(next);
      setGpsAccuracy(position.coords.accuracy ?? null);
      setGpsState('ready');
      if (!manualAreaActive.current && (changeMapArea || haversine(queryOrigin, next) > 2.5)) {
        queryOrigin = next;
        setCentre(next);
        setPositionName('Near your current location');
      }
    };

    async function locate() {
      let area: Coordinates = LEICESTER;
      let label = initialArea?'Searching near '+initialArea.label+' · postcode area':'Leicester area · enable location for accurate distances';
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user && !customer) {
          const [{ data: profile }, { data: availability }] = await Promise.all([
            supabase.from('tradesperson_profiles').select('primary_trade,secondary_trades').eq('user_id', user.id).maybeSingle(),
            supabase.from('trade_availability')
              .select('location_mode, work_area_latitude, work_area_longitude')
              .eq('user_id', user.id).maybeSingle(),
          ]);
          if (profile?.primary_trade && ALL_TRADES.includes(profile.primary_trade as TradeName) && active) {
            setPrimaryTrade(profile.primary_trade as TradeName);
            setSecondaryTrades((profile.secondary_trades||[]).filter((item:TradeName)=>ALL_TRADES.includes(item)));
          }
          if (typeof availability?.work_area_latitude === 'number' &&
              typeof availability?.work_area_longitude === 'number') {
            area = { latitude: availability.work_area_latitude, longitude: availability.work_area_longitude };
            label = 'Saved work area · GPS not yet available';
            if (active) setSavedWorkArea(area);
          }
        }
      } catch {
        // The map can still start with the clearly labelled Leicester fallback.
      }

      if (!active) return;
      if(!manualAreaActive.current){queryOrigin = area;setCentre(area);setPositionName(label);}
      if(initialArea&&manualAreaActive.current)setPositionName(initialArea.label);
      setPositionReady(true);

      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        if (!permission.granted) {
          setGpsState('disabled');
          return;
        }

        // Paint a recent position first; don't wait for a fresh GPS fix before
        // starting the watcher. Permission is still checked on every mount.
        const cached=await Location.getLastKnownPositionAsync({maxAge:120000,requiredAccuracy:500}).catch(()=>null);
        if(!active)return;
        if(cached)onPosition(cached,true);
        void getFreshDeviceLocation().then(fix=>{
          if(!active)return;
          if(fix)onPosition(fix,!cached);
          else if(!cached)setGpsState(previous=>previous==='ready'?'ready':'unavailable');
        });
        const subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 25, timeInterval: 12000 },
          pos => onPosition(pos, false)
        );
        if (active) watch = subscription;
        else subscription.remove();
      } catch {
        if(active)setGpsState(previous=>previous==='ready'?'ready':'unavailable');
      }
    }

    locate();
    return () => {
      active = false;
      watch?.remove();
    };
  }, []);

  useEffect(() => {
    if (!positionReady) return;
    let active = true;
    const nearbyDirectory = localDirectorySuppliers(centre, radius);

    // Show the bundled directory immediately; live results enrich it when available.
    setShops(nearbyDirectory);
    setLoading(nearbyDirectory.length === 0);
    setProblem(null);
    setSourceNote(nearbyDirectory.length
      ? 'Directory locations shown · checking latest map records…'
      : 'Checking map records…');

    loadSuppliers(centre, radius)
      .then(found => {
        if (!active) return;
        const combined = mergeMerchantSources(nearbyDirectory, found);
        setShops(combined);
        setLoading(false);
        setSourceNote(nearbyDirectory.length
          ? 'Supplier directory + OpenStreetMap locations'
          : 'Locations from OpenStreetMap');
        if (!combined.length) {
          setProblem('No merchants found within this radius. Try expanding the area or open Maps to search directly.');
        }
      })
      .catch(() => {
        if (!active) return;
        setShops(nearbyDirectory);
        setLoading(false);
        setSourceNote(nearbyDirectory.length
          ? 'Supplier directory locations · live map search temporarily unavailable'
          : 'Live merchant lookup is temporarily unavailable');
        if (!nearbyDirectory.length) {
          setProblem('The map service is unavailable. Use Find shops in Maps or try again.');
        }
      });

    return () => { active = false; };
  }, [positionReady, centre.latitude, centre.longitude, radius, refreshIndex,directoryReady]);

  useEffect(()=>{setSelected(null);},[centre.latitude,centre.longitude,radius,refreshIndex]);

  // When location permission is granted, distances and the dashed line both
  // start at the user's device, even when browsing merchants near a postcode.
  const referencePosition = gpsPosition || manualArea || savedWorkArea || centre;
  const usingGps = gpsState === 'ready' && !!gpsPosition;
  const matchesFilter=(shop:Supplier)=>(savedOnly||supplierMatchesFilter(shop,filter,primaryTrade,secondaryTrades))&&(!nameQuery||[shop.name,shop.address,...shop.kinds,...merchantCategories(shop.kinds,shop.general)].join(' ').toLowerCase().includes(nameQuery.toLowerCase()));
  const submitMapSearch=()=>{const input=postcodeInput.trim();if(UK_POSTCODE.test(input.toUpperCase().replace(/\s+/g,''))){void searchPostcode();return;}setNameQuery(input);setSelected(null);setPostcodeError('');Keyboard.dismiss();};
  const savedItems=useMemo(()=>{
    const byId=new Map([...regional,...shops].map(shop=>[merchantOsmId(shop.id),shop]));
    return savedRows.map(row=>({...row,...byId.get(merchantOsmId(row.id)),id:row.id}));
  },[savedRows,regional,shops]);
  const visible = useMemo(() => (savedOnly?savedItems:shops)
    .filter(matchesFilter)
    .map(shop => ({
      ...shop,
      distance: haversine(referencePosition, { latitude: shop.latitude, longitude: shop.longitude }),
    }))
    .sort((a,b) => ((filter!=='all'&&filter!=='general'&&filter!=='specialist')?Number(a.general)-Number(b.general):0)||a.distance-b.distance),
  [shops, savedItems,savedOnly,filter, primaryTrade, secondaryTrades, referencePosition.latitude, referencePosition.longitude,nameQuery]);

  // The wider directory is browsable without changing the radius-limited nearby list.
  // The native WebView clusters only points in its padded viewport, not the whole dataset.
  const mapVisible=useMemo(()=>savedOnly?savedItems.filter(matchesFilter):mergeMerchantSources(regional.filter(matchesFilter),shops.filter(matchesFilter)),[regional,shops,savedItems,savedOnly,filter,primaryTrade,secondaryTrades,nameQuery]);
  const mapVisibleById=useMemo(()=>new Map(mapVisible.map(shop=>[shop.id,shop])),[mapVisible]);
  const onScreenSupplierCount=viewportCount??visible.length;
  useEffect(() => {
    if (selected && !mapVisibleById.has(selected.id)) setSelected(null);
  }, [mapVisibleById, selected]);

  const encodedSuppliers=useMemo(()=>JSON.stringify(mapVisible.map(s=>({id:s.id,name:s.name,lat:s.latitude,lng:s.longitude,general:s.general}))).replace(/</g,'\\u003c').replace(/\u2028|\u2029/g,''),[mapVisible]);
  useEffect(()=>{
    if(!mapReady)return;
    mapRef.current?.injectJavaScript('if(window.showSuppliers){window.showSuppliers(' + encodedSuppliers + ')};true;');
  },[mapReady,encodedSuppliers]);

  const sendPositionToMap = () => {
    if(!mapReady)return;
    const payload = {
      current: gpsPosition
        ? { lat: gpsPosition.latitude, lng: gpsPosition.longitude, accuracy: gpsAccuracy || 0 }
        : null,
      workArea: savedWorkArea
        ? { lat: savedWorkArea.latitude, lng: savedWorkArea.longitude }
        : null,
      origin: { lat: referencePosition.latitude, lng: referencePosition.longitude },
      originLabel: manualArea ? 'Search area' : 'Area centre',
    };
    mapRef.current?.injectJavaScript(
      'if(window.updateLocations){window.updateLocations(' + JSON.stringify(payload) + ')};true;'
    );
  };
  useEffect(sendPositionToMap, [
    mapReady,gpsPosition?.latitude, gpsPosition?.longitude, gpsAccuracy,
    savedWorkArea?.latitude, savedWorkArea?.longitude,
    manualArea?.latitude, manualArea?.longitude, centre.latitude, centre.longitude,
  ]);

  // Keep the merchant canvas and camera mounted when GPS finds a better position.
  const mapHtml=useMemo(()=>createMapHtml(centre,reducedMotion),[]);
  const mapSource=useRef<{html:string}>({html:mapHtml});
  const lastCamera=useRef('');
  useEffect(()=>{
    if(!mapReady){lastCamera.current='';return;}
    if(!positionReady)return;
    const key=centre.latitude.toFixed(5)+':'+centre.longitude.toFixed(5);
    if(key===lastCamera.current)return;
    lastCamera.current=key;
    mapRef.current?.injectJavaScript(
      'if(window.moveMapArea){window.moveMapArea('+centre.latitude+','+centre.longitude+')}true;'
    );
  },[mapReady,positionReady,centre.latitude,centre.longitude]);

  const centreOnMyLocation = async () => {
    try {
      manualAreaActive.current = false;
      onSearchAreaChange?.(null);
      setManualArea(null);
      setPostcodeError('');
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && !permission.canAskAgain) {
        await Linking.openSettings();
        return;
      }
      if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setGpsState('disabled');
        return;
      }
      const fix = await getFreshDeviceLocation();
      if (!fix) {
        setGpsState('unavailable');
        return;
      }
      const current = { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
      setGpsPosition(current);
      setGpsAccuracy(fix.coords.accuracy ?? null);
      setGpsState('ready');
      setCentre(current);
      setPositionName('Near your current location');
      mapRef.current?.injectJavaScript(
        'if(window.centerOnMe){window.centerOnMe()};true;'
      );
    } catch {
      setGpsState('unavailable');
    }
  };

  useEffect(() => {
    if(!mapReady)return;
    const javascript = selected
      ? 'if(window.focusSupplier){window.focusSupplier(' + JSON.stringify(selected.id) + ',false)};true;'
      : 'if(window.clearShopLine){window.clearShopLine()};true;';
    mapRef.current?.injectJavaScript(javascript);
  }, [mapReady,selected?.id]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as { type?: string; id?: string; count?:number };
      if(data.type==='map_ready'){setMapReady(true);return;}
      if(data.type==='viewportCount'&&typeof data.count==='number'&&Number.isSafeInteger(data.count)&&data.count>=0){setViewportCount(data.count);return;}
      if (data.type === 'supplier' && data.id) {
        const item = mapVisibleById.get(data.id);
        if (item) setSelected(item);
      }
    } catch { /* ignore unexpected messages */ }
  };

  const openDirections = (shop: Supplier) => {
    // For directory records, address lookup is more accurate than their postcode-centre pin.
    const destination = shop.postcodeApproximate
      ? shop.address
      : shop.latitude + ',' + shop.longitude;
    return Linking.openURL('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination)).catch(()=>Alert.alert('Directions unavailable','Try opening your maps app again.'));
  };

  const openShopsInMaps = () =>
    Linking.openURL('https://www.google.com/maps/search/?api=1&query='
      + encodeURIComponent((filter==='general'?'hardware and trade supplies':filter==='all'?'trade supplies':filter==='specialist'?'specialist trade supplies':filter==='mine'?primaryTrade||'trade':filter) + ' merchants near ' + centre.latitude + ',' + centre.longitude));

  return (
    <View style={S.root} onLayout={e=>setRootHeight(e.nativeEvent.layout.height)}>
      {topContent}
      <View style={[S.header,mapFocused&&{display:'none'}]}>
        <View style={S.headerRow}>
          <View style={[S.searchField,android&&{minHeight:48,borderRadius:13}]}><Pressable onPress={submitMapSearch} accessibilityRole="button" accessibilityLabel="Search suppliers or postcode"><Search size={19} color={theme.colors.muted}/></Pressable>
            <TextInput value={postcodeInput} onChangeText={value=>{setPostcodeInput(value);if(!value.trim()){setNameQuery('');setPostcodeError('');}}}
              onSubmitEditing={submitMapSearch} autoCorrect={false} returnKeyType="search" placeholder="Search suppliers or postcode" placeholderTextColor="#71817F" style={S.searchInput}
              accessibilityLabel="Search suppliers or UK postcode"/>
            {postcodeBusy?<ActivityIndicator size="small" color={INK}/>:postcodeInput?<Pressable accessibilityRole="button" accessibilityLabel="Clear supplier search" onPress={()=>{setPostcodeInput('');setNameQuery('');setPostcodeError('');}} style={S.clearSearch}><X size={17} color={INK}/></Pressable>:null}
          </View>
          {!externalSaved?<MotionPressable style={[S.filterButton,android&&{height:48,width:48}]} onPress={openTradeMenu} accessibilityRole="button" accessibilityLabel="Map filters"><SlidersHorizontal size={20} color={INK}/></MotionPressable>:null}
          {onOpenViewMenu?<MotionPressable style={S.filterButton} onPress={()=>{Keyboard.dismiss();onOpenViewMenu();}} accessibilityRole="button" accessibilityLabel="Map and list options"><List size={20} color={INK}/></MotionPressable>:null}
        </View>
        {externalSaved?<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:7}}><Text style={S.panelTitle}>Saved merchants</Text><Pressable onPress={()=>void loadSaved()} accessibilityRole="button" accessibilityLabel="Refresh saved merchants"><RotateCw size={19} color={INK}/></Pressable></View>:null}
        {savedOnly&&savedError?<Text style={S.areaError}>{savedError}</Text>:null}
        {postcodeError?<Text style={S.areaError}>{postcodeError}</Text>:null}
        <View style={[S.compactFilters,android&&viewport.fontScale>1.2&&{flexWrap:'wrap'},externalSaved&&{display:'none'}]}>
          <MotionPressable style={[S.smallFilter,android&&{minHeight:44}]} onPress={openTradeMenu} accessibilityRole="button" accessibilityLabel={'Choose trade filter. '+activeFilterLabel}><Text style={[S.chipText,{flexShrink:1}]} numberOfLines={1}>{activeFilterLabel}</Text><ChevronDown size={14} color={INK}/></MotionPressable>
          <MotionPressable style={[S.smallFilter,android&&{minHeight:44}]} onPress={openTradeMenu} accessibilityRole="button" accessibilityLabel={'Search radius '+radius+' miles. Open filters'}><Text style={S.radiusNumber}>{radius} mi</Text><ChevronDown size={14} color={INK}/></MotionPressable>
          <Text accessibilityLabel={positionName+' · '+visible.length+' suppliers'} style={S.resultCount} numberOfLines={1}>{loading&&!visible.length?'Searching…':visible.length+' suppliers'}</Text>
        </View>
        <Modal visible={tradeMenuOpen} transparent animationType="none" presentationStyle="overFullScreen"
          onRequestClose={()=>setTradeMenuOpen(false)}>
          <View style={S.tradeMenuOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={()=>setTradeMenuOpen(false)}
              accessibilityRole="button" accessibilityLabel="Dismiss trade filters"/>
            <View accessibilityViewIsModal style={[S.tradeMenu,{width:menuWidth,maxHeight:menuHeight}]}>
              <View style={S.tradeMenuHeading}>
                <Text style={S.tradeMenuTitle}>Map filters</Text>
                <MotionPressable onPress={()=>setTradeMenuOpen(false)} style={S.tradeMenuClose}
                  accessibilityRole="button" accessibilityLabel="Close trade filters">
                  <X size={18} color={INK}/>
                </MotionPressable>
              </View>
              <ScrollView style={{flexShrink:1}} bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
                <Text style={S.filterLabel}>Distance</Text><View style={S.radiusOptions}>{[5,10,20].map(n=><MotionPressable key={n} onPress={()=>setRadius(n)} accessibilityRole="radio" accessibilityState={{checked:radius===n}} style={[S.smallFilter,radius===n&&S.chipActive]}><Text style={[S.chipText,radius===n&&S.chipTextActive]}>{n} mi</Text></MotionPressable>)}</View><Text style={S.filterLabel}>Supplier type</Text>
                {!customer?<MotionPressable onPress={()=>chooseTrade('saved')} style={[S.tradeMenuOption,filter==='saved'&&S.tradeMenuOptionActive]} accessibilityRole="radio" accessibilityState={{checked:filter==='saved'}}><Text style={[S.tradeMenuOptionText,{flex:1}]}>Saved merchants</Text>{filter==='saved'?<Check size={17} color={theme.colors.teal}/>:null}</MotionPressable>:null}
                {(['general','all'] as const).map(value=><MotionPressable key={value} onPress={()=>{chooseTopFilter(value);setTradeMenuOpen(false);}} style={[S.tradeMenuOption,filter===value&&S.tradeMenuOptionActive]} accessibilityRole="radio" accessibilityState={{checked:filter===value}}><Text style={[S.tradeMenuOptionText,{flex:1}]}>{supplierFilterLabel(value,primaryTrade)}</Text>{filter===value?<Check size={17} color={theme.colors.teal}/>:null}</MotionPressable>)}
                {!customer?<MotionPressable onPress={()=>chooseTrade('mine')} style={[S.tradeMenuOption,filter==='mine'&&S.tradeMenuOptionActive]} accessibilityRole="radio" accessibilityState={{checked:filter==='mine'}}><View style={{flex:1}}><Text style={S.tradeMenuOptionText}>My trades</Text><Text style={S.tradeMenuHint}>{[primaryTrade,...secondaryTrades].filter(Boolean).join(', ')||'Registered professions'}</Text></View>{filter==='mine'&&<Check size={17} color={theme.colors.teal}/>}</MotionPressable>:null}
                {ALL_TRADES.map(trade=>{
                  const isMine=trade===primaryTrade||secondaryTrades.includes(trade);
                  const checked=filter===trade;
                  return <MotionPressable key={trade} onPress={()=>chooseTrade(trade)}
                    style={[S.tradeMenuOption,checked&&S.tradeMenuOptionActive]}
                    accessibilityRole="radio" accessibilityState={{checked}}
                    accessibilityLabel={trade+(isMine?', your registered trade':'')}>
                    <View style={{flex:1,minWidth:0}}>
                      <Text style={S.tradeMenuOptionText}>{trade}</Text>
                      {isMine?<Text style={S.tradeMenuHint}>Your registered trade</Text>:null}
                    </View>
                    {checked?<Check size={17} color={theme.colors.teal} strokeWidth={2.5}/>:null}
                  </MotionPressable>;
                })}
                <View style={S.tradeMenuDivider}/>
                <MotionPressable onPress={()=>chooseTrade('specialist')}
                  style={[S.tradeMenuOption,filter==='specialist'&&S.tradeMenuOptionActive]}
                  accessibilityRole="radio" accessibilityState={{checked:filter==='specialist'}}
                  accessibilityLabel="Specialist suppliers across all trades, excluding general shops">
                  <View style={{flex:1,minWidth:0}}>
                    <Text style={S.tradeMenuOptionText}>Specialist</Text>
                    <Text style={S.tradeMenuHint}>All trades · excludes general shops</Text>
                  </View>
                  {filter==='specialist'?<Check size={17} color={theme.colors.teal} strokeWidth={2.5}/>:null}
                </MotionPressable>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
      <View style={S.mapAndResults} onLayout={event=>setMapPanelHeight(event.nativeEvent.layout.height)}>
      <View style={[S.mapArea,listOnly&&{display:'none'}]}>
        <MapWebView
          ref={mapRef}
          source={mapSource.current}
          style={S.webView}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          onMessage={handleMessage}
          onLoadStart={()=>setMapReady(false)}
          scrollEnabled={false}
        />
        <View pointerEvents="none" style={[S.locationLegend,{top:10}]}>
          <View style={usingGps ? S.youDot : S.workDot} />
          <Text style={S.legendText}>{manualArea ? 'Searched area' : usingGps ? 'My location' : savedWorkArea ? 'Work area' : 'Leicester area'}</Text>
        </View>
        <MotionPressable
          style={[S.recenterButton,{top:undefined,bottom:24}]}
          onPress={centreOnMyLocation}
          accessibilityRole="button"
          accessibilityLabel="Show my current location on the map"
        >
          <Crosshair size={23} color={INK} strokeWidth={2} />
        </MotionPressable>
        <MotionPressable style={[S.recenterButton,{top:12}]} accessibilityRole="button" accessibilityLabel={mapFocused?'Restore map filters':'Expand map'} onPress={()=>{setMapFocused(v=>!v);setNearbyExpanded(false);setTradeMenuOpen(false)}}><Text style={{fontSize:22,color:INK,fontWeight:'800'}}>{mapFocused?'↙':'↗'}</Text></MotionPressable>
        <View pointerEvents="none" style={[S.counter,{display:"none"}]}>
          <Store size={15} strokeWidth={2} color={theme.colors.coralDark}/><Text style={S.counterText}>{loading&&!onScreenSupplierCount ? 'Finding shops…' : onScreenSupplierCount + ' shops on map'}</Text>
        </View>
        {savedOnly&&!onScreenSupplierCount?<View style={S.notice}><Text style={S.noticeText}>{savedLoading?'Loading saved merchants…':savedError||'Save a merchant to find it here.'}</Text></View>:(!mapReady||!directoryReady||loading) && !onScreenSupplierCount ? (
          <View style={S.loading}>
            <ActivityIndicator color={ACCENT} />
            <Text style={S.loadingText}>Finding nearby trade merchants…</Text>
          </View>
        ) : problem && !onScreenSupplierCount ? (
          <View style={S.notice}>
            <Text style={S.noticeText}>{problem}</Text>
            <View style={S.noticeActions}>
              <MotionPressable style={S.noticeButton} onPress={() => { STORE_CACHE.clear(); setRefreshIndex(x => x + 1); }}>
                <Text style={S.noticeButtonText}>Retry</Text>
              </MotionPressable>
              <MotionPressable style={S.noticeButton} onPress={openShopsInMaps}>
                <Text style={S.noticeButtonText}>Find shops in Maps</Text>
              </MotionPressable>
            </View>
          </View>
        ) : !visible.length && !onScreenSupplierCount ? (
          <View style={S.notice}>
            <Text style={S.noticeText}>No matching merchants found in this area. Try All shops or increase the radius.</Text>
          </View>
        ) : null}
      </View>
      {/* Keep the canvas at its original size while the sheet rides over it. */}
      <View pointerEvents="none" style={{height:listHeight}}/>
      </View>
      {rootHeight>0&&mapPanelHeight>0&&(!mapFocused||listOnly||selected)?<Animated.View
        style={[S.bottomPanel,S.sharedSheet,{top:sheetTop,height:sheetHeight,transform:[{translateY:offset}]}]}
        accessibilityViewIsModal={!!selected} onAccessibilityEscape={collapseMerchant}>
        <View collapsable={false} style={[S.sharedGrab,{height:grabHeight}]} {...dragHandlers(toggleSheet)}
          accessible accessibilityRole="button" accessibilityLabel={selected?'Collapse merchant details':nearbyExpanded?'Collapse supplier results':'Expand supplier results'}
          onAccessibilityTap={toggleSheet}>
          <View pointerEvents="none" style={S.sheetHandle}/>
        </View>
        {/* This title/gesture region never unmounts while the sheet changes state.
            The header and both bodies have explicit bounds: no absolutely
            positioned flex-only child that can collapse to zero height on iOS. */}
        <View style={[S.sharedHeader,{height:headerHeight}]}>
          <Animated.View pointerEvents="none" accessibilityElementsHidden={!!selected}
            style={[S.sharedHeaderLayer,{height:headerHeight,opacity:selected?listOpacity:1}]}>
            <View style={{flex:1,minWidth:0}}><Text style={S.panelTitle} numberOfLines={1}>{savedOnly?'Your saved merchants':'Nearby suppliers'}</Text></View>
            <Text style={S.panelHint}>{visible.length} results</Text>
            {!listOnly?<View style={S.listControl}><List size={17} color={INK}/><Text style={S.listText}>{nearbyExpanded?'Less':'List'}</Text></View>:null}
          </Animated.View>
          {selected?<Animated.View pointerEvents="none" style={[S.sharedMerchantHeader,{height:headerHeight,opacity:detailOpacity}]}>
            <View style={{width:44,height:44}}/>
            <Text style={P.topTitle} numberOfLines={1}>Merchant details</Text>
            <View style={{width:44,height:44}}/>
          </Animated.View>:null}
          <View collapsable={false} style={[S.sharedTitleGesture,{left:selected?58:0,right:selected?58:listOnly?0:68}]} {...dragHandlers(selected?undefined:toggleSheet)}
            accessible accessibilityRole="button" accessibilityLabel={selected?'Merchant details. Drag down to return to suppliers.':'Nearby suppliers'} onAccessibilityTap={toggleSheet}/>
          {selected?<Animated.View pointerEvents="box-none" style={[S.sharedHeaderButtons,{height:headerHeight,opacity:detailOpacity}]}>
            <MotionPressable onPress={collapseMerchant} accessibilityRole="button" accessibilityLabel="Close merchant profile" style={P.close}><X size={24} color={INK}/></MotionPressable>
            {savedUser&&merchantOsmId(selected.id)?<MotionPressable onPress={()=>void toggleSaved(selected)} disabled={saving||savedLoading} accessibilityRole="button" accessibilityLabel={savedIds.has(merchantOsmId(selected.id))?'Remove saved merchant':'Save merchant'} accessibilityState={{selected:savedIds.has(merchantOsmId(selected.id)),disabled:saving||savedLoading}} style={P.close}><Bookmark color={theme.colors.teal} fill={savedIds.has(merchantOsmId(selected.id))?theme.colors.teal:'none'} size={23}/></MotionPressable>:null}
          </Animated.View>:!listOnly?<Pressable style={S.sharedListButton} onPress={toggleSheet} accessibilityRole="button" accessibilityLabel={nearbyExpanded?'Collapse supplier list':'Expand supplier list'}/>:null}
        </View>
        <View style={{height:bodyHeight,width:'100%',overflow:'hidden'}}>
          <Animated.View pointerEvents={selected?'none':'auto'} accessibilityElementsHidden={!!selected}
            importantForAccessibility={selected?'no-hide-descendants':'auto'}
            style={[S.sharedListLayer,{height:listViewportHeight,opacity:selected?listOpacity:1}]}>
            <FlatList<Supplier> style={S.nearbyScroll} contentContainerStyle={S.nearbyRow}
                key={filter+'-'+radius+'-'+nameQuery}
                data={visible} keyExtractor={shop=>shop.id} keyboardShouldPersistTaps="handled" nestedScrollEnabled
                showsVerticalScrollIndicator initialNumToRender={10}
                renderItem={({item:shop,index})=><View style={S.resultRow}>
                  <MotionPressable style={S.resultCopy} accessibilityRole="button" accessibilityLabel={'View '+shop.name+' details'} onPress={()=>{setSelected(shop);}}>
                    <View style={[S.resultGlyph,index===0&&S.resultGlyphFirst,android&&{backgroundColor:'#DDEFE7'}]}><Store size={20} color={android?theme.colors.teal:index===0?theme.colors.coralDark:theme.colors.teal}/></View>
                    <View style={{flex:1,minWidth:0}}><Text style={S.resultName} numberOfLines={1}>{shop.name}</Text><Text style={S.resultMeta} numberOfLines={1}>{shop.general?'Trade supplies':shop.kinds[0]||'Specialist supplies'} · {shop.distance.toFixed(1)} mi</Text></View>
                  </MotionPressable>
                  <Pressable style={[S.resultDirection,android&&{minHeight:48,minWidth:48}]} accessibilityRole="button" accessibilityLabel={'Directions to '+shop.name} onPress={()=>void openDirections(shop)}><Navigation size={19} color={index===0?theme.colors.coralDark:INK}/></Pressable>
                </View>}
                ListEmptyComponent={<Text style={S.panelHint}>{savedOnly?(savedLoading?'Loading saved merchants…':savedError||'Save a merchant to find it here.'):(loading?'Finding suppliers…':'No nearby results. Try changing the search or filters.')}</Text>}
                ListFooterComponent={visible.length?<Text style={S.sourceNote}>{sourceNote} · straight-line miles</Text>:undefined}
              />
          </Animated.View>
          {selected?<Animated.View style={[S.sharedDetailLayer,{height:bodyHeight,opacity:detailOpacity}]}>
            <SelectedSupplierDetails key={selected.id} selected={selected} height={bodyHeight} stackSupplierActions={stackSupplierActions}
              distance={haversine(referencePosition,selected)}
              distanceOrigin={usingGps?'from you':manualArea?'from searched postcode':savedWorkArea?'from work area':'from Leicester'}
              bodyDrag={{point,start:startDragAt,move:moveDrag,end:endDrag,cancel:cancelDrag}}
              openDirections={()=>openDirections(selected)}/>
          </Animated.View>:null}
        </View>
      </Animated.View>:null}
    </View>
  );
}

type BodyPullPoint={x:number;y:number};
type MerchantBodyDrag={
 point:(e:GestureResponderEvent)=>BodyPullPoint;
 start:(p:BodyPullPoint)=>boolean;
 move:(e:GestureResponderEvent)=>void;
 end:(e:GestureResponderEvent)=>void;
 cancel:()=>void;
};
type BodyPullTouch={anchor:BodyPullPoint;atTop:boolean;active:boolean;lastMoveY:number|null;lastMoveX:number|null};
// At the upper scroll boundary, only a deliberate downward vertical gesture
// belongs to the sheet. All other gestures stay with the native ScrollView.
function merchantBodyPullDecision(touch:BodyPullTouch,p:BodyPullPoint,scrollY:number){
 if(touch.active)return 'sheet';
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return 'scroll';
 if(scrollY>1){
   touch.atTop=false;touch.anchor=p;return 'scroll';
 }
 if(!touch.atTop){
   // The same swipe may have returned the content to its top. Rebase here
   // so the sheet moves only by the remaining finger travel.
   touch.atTop=true;touch.anchor=p;return 'scroll';
 }
 const dy=p.y-touch.anchor.y,dx=p.x-touch.anchor.x;
 if(dy<0){touch.anchor=p;return 'scroll';}
 if(dy>5&&dy>Math.abs(dx)*1.15)return 'begin';
 return 'scroll';
}

function SelectedSupplierDetails({selected,height,stackSupplierActions,distance,distanceOrigin,openDirections,bodyDrag}:{
 selected:Supplier;height:number;stackSupplierActions:boolean;distance:number;distanceOrigin:string;openDirections:()=>void;bodyDrag:MerchantBodyDrag;
}){
 const bodyScrollY=useRef(0);
 const bodyTouch=useRef<BodyPullTouch|null>(null);
 const cancelBodyPull=()=>{
   const g=bodyTouch.current;bodyTouch.current=null;
   if(g?.active)bodyDrag.cancel();
 };
 const startBodyTouch=(e:GestureResponderEvent)=>{
   if(e.nativeEvent.touches.length!==1){cancelBodyPull();return;}
   if(bodyTouch.current)return;
   const p=bodyDrag.point(e);
   bodyTouch.current={anchor:p,atTop:bodyScrollY.current<=1,active:false,lastMoveY:null,lastMoveX:null};
 };
 const trackBodyPull=(e:GestureResponderEvent)=>{
   const g=bodyTouch.current;
   if(!g)return false;
   if(e.nativeEvent.touches.length!==1){cancelBodyPull();return false;}
   const p=bodyDrag.point(e);
   const action=merchantBodyPullDecision(g,p,bodyScrollY.current);
   if(action==='begin')g.active=bodyDrag.start(g.anchor);
   if(!g.active)return false;
   // Capture and raw touch callbacks may report the same move. Apply it once.
   if(g.lastMoveY!==p.y||g.lastMoveX!==p.x){
     g.lastMoveY=p.y;g.lastMoveX=p.x;
     bodyDrag.move(e);
   }
   return true;
 };
 const finishBodyPull=(e:GestureResponderEvent)=>{
   const g=bodyTouch.current;bodyTouch.current=null;
   if(g?.active)bodyDrag.end(e);
 };
 const profile=researchedMerchant(selected);
 const phone=merchantPhone(profile.phone),email=merchantEmail(profile.email),website=safeMerchantWebsite(profile.website);
 const categories=profile.researchedProducts.length?profile.researchedProducts:merchantCategories(selected.kinds,selected.general);
 const openLink=(url:string)=>void Linking.openURL(url).catch(()=>Alert.alert('Unable to open link','Try again or contact the branch another way.'));
 const row=(Icon:any,label:string,value:string,href?:string)=><Pressable key={label} disabled={!href} onPress={()=>href&&openLink(href)} accessibilityRole={href?'link':undefined} style={P.row}><Icon size={20} color={theme.colors.teal}/><View style={{flex:1,minWidth:0}}><Text style={P.label}>{label}</Text><Text style={[P.value,href&&{color:theme.colors.teal}]}>{value}</Text></View>{href?<ExternalLink size={16} color={theme.colors.teal}/>:null}</Pressable>;
 return <View style={[P.surface,{height}]}>
   {/* Observe within the scroll area, not the footer. Capture only downward
       pulls at the top; upward swipes, content scrolling, and link taps keep
       their original native behavior. Raw touch moves also cover iOS native
       scroll recognizers when the ScrollView is already at its boundary. */}
   <View style={{flex:1,minHeight:0}} collapsable={false}
     onTouchStart={startBodyTouch} onTouchMove={trackBodyPull} onTouchEnd={finishBodyPull} onTouchCancel={cancelBodyPull}
     onMoveShouldSetResponderCapture={trackBodyPull}
     onResponderMove={trackBodyPull} onResponderRelease={finishBodyPull}
     onResponderTerminationRequest={()=>!bodyTouch.current?.active} onResponderTerminate={cancelBodyPull}>
   <ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={P.content}
     bounces={false} overScrollMode="never" scrollEventThrottle={16}
     onScroll={e=>{bodyScrollY.current=Math.max(0,e.nativeEvent.contentOffset.y);}}
     keyboardShouldPersistTaps="handled">
    <View style={P.hero}><View style={P.glyph}><Store size={30} color={theme.colors.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={P.title}>{selected.name}</Text><Text style={P.subtitle}>{selected.general?'General merchant':'Specialist merchant'}</Text><Text style={P.distance}>{distance.toFixed(1)} mi {distanceOrigin}</Text></View></View>
    {profile.statusNotice?<View style={[P.delivery,{backgroundColor:'#FFF2E9'}]}><View style={{flex:1}}><Text style={P.deliveryTitle}>Check this location before visiting</Text><Text style={P.body}>{profile.statusNotice}</Text>{profile.statusSource?<Pressable onPress={()=>openLink(profile.statusSource!)} accessibilityRole="link"><Text style={P.source}>Read the published notice ↗</Text></Pressable>:null}</View></View>:null}
    {!profile.isClosed?<View style={P.delivery}><Truck size={20} color={theme.colors.teal}/><View style={{flex:1}}><Text style={P.deliveryTitle}>{profile.deliveryNote?(profile.deliveryScope==='brand'?'Brand delivery options':'Delivery & collection information'):merchantDelivery(profile.delivery)}</Text><Text style={P.note}>{profile.deliveryNote||'Contact the branch for stock, delivery times and prices.'}</Text></View></View>:null}
    <Text style={P.heading}>Contact & opening hours</Text>
    <View style={P.details}>
     {row(MapPin,'Address',profile.address||'Not published')}
     {row(Phone,'Telephone',phone?.label||'Not published',phone?.href)}
     {row(Mail,'Email',email||'Not published',email?'mailto:'+email:undefined)}
     {row(Globe,profile.websiteScope||'Website',website?website.replace(/^https?:\/\//,''):'Not published',website||undefined)}
     {row(Clock3,profile.isClosed?'Location status':profile.branchSource?'Usual opening hours':profile.statusNotice?'Previously listed hours':'Opening hours',profile.isClosed?'Listed as closed':profile.openingHours||'Not published · check with branch')}
    </View>
    <Text style={P.heading}>About</Text>
    <Text style={P.body}>{profile.description||(selected.general?'A general merchant listed in the local supplier directory.':'A specialist supplier listed for '+categories.join(', ').toLowerCase()+'.')}</Text>
    <Text style={P.heading}>Products & services</Text>
    <View style={P.chips}>{categories.map(category=><View key={category} style={P.chip}><Text style={P.chipText}>{category}</Text></View>)}</View>
    <Text style={P.note}>{profile.productScope==='mixed'?'Published branch facilities and wider brand product range; check availability.':profile.productScope==='branch'?'Published branch services; confirm stock and holiday hours.':profile.productScope==='brand'?'Brand-wide range and services; availability varies by branch.':'Categories are based on directory classifications, not a confirmed stock list.'} {selected.postcodeApproximate?'Pin is an approximate postcode location. ':' '}Distances are straight-line. Check branch details before visiting.</Text>
    {profile.branchSource?<Pressable onPress={()=>openLink(profile.branchSource!)} accessibilityRole="link"><Text style={P.source}>Branch information · checked {profile.researchDate} ↗</Text></Pressable>:null}
    {profile.brandSource?<Pressable onPress={()=>openLink(profile.brandSource!)} accessibilityRole="link"><Text style={P.source}>Brand services &amp; information ↗</Text></Pressable>:null}
    {merchantOsmId(selected.id)?<Pressable onPress={()=>openLink('https://www.openstreetmap.org/'+merchantOsmId(selected.id).slice(4).replace('-','/'))} accessibilityRole="link"><Text style={P.source}>View OpenStreetMap listing ↗</Text></Pressable>:null}
   </ScrollView>
   </View>
   <View style={P.footer}>
    <View style={[S.actions,{marginTop:0},stackSupplierActions&&S.stackedActions]}>
     {phone?<MotionPressable style={[S.primaryButton,stackSupplierActions&&S.stackedPrimaryButton,{backgroundColor:'#E4F0ED'}]} onPress={()=>openLink(phone.href)} accessibilityRole="button"><Phone size={19} color={INK}/><Text style={[S.primaryButtonText,{color:INK}]}>Call branch</Text></MotionPressable>:email?<MotionPressable style={[S.primaryButton,stackSupplierActions&&S.stackedPrimaryButton,{backgroundColor:'#E4F0ED'}]} onPress={()=>openLink('mailto:'+email)}><Mail size={19} color={INK}/><Text style={[S.primaryButtonText,{color:INK}]}>Email branch</Text></MotionPressable>:null}
     <MotionPressable style={[S.primaryButton,stackSupplierActions&&S.stackedPrimaryButton]} onPress={profile.isClosed&&profile.statusSource?()=>openLink(profile.statusSource!):openDirections} accessibilityRole="button"><Navigation size={19} color="#fff"/><Text style={S.primaryButtonText}>{profile.isClosed?'View branch notice':'Directions'}</Text></MotionPressable>
    </View>
    {email&&phone?<Pressable onPress={()=>openLink('mailto:'+email)} style={{alignItems:'center',paddingTop:10}} accessibilityRole="link"><Text style={P.source}>Send an email enquiry</Text></Pressable>:null}
   </View>
 </View>;
}
const P=StyleSheet.create({
 surface:{width:'100%',backgroundColor:'#fff',overflow:'hidden'},topTitle:{flex:1,color:INK,fontSize:19,fontWeight:'700',textAlign:'center'},close:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:'#F0F5F3'},
 content:{padding:18,paddingBottom:26,gap:14},hero:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:6},glyph:{width:66,height:66,borderRadius:22,backgroundColor:'#E3F0EA',alignItems:'center',justifyContent:'center'},title:{fontFamily:theme.font.heading,fontSize:26,fontWeight:'800',color:INK,letterSpacing:-.6},subtitle:{fontSize:14,color:theme.colors.muted,marginTop:3},distance:{fontSize:13,color:theme.colors.teal,fontWeight:'600',marginTop:5},
 delivery:{flexDirection:'row',alignItems:'flex-start',gap:12,backgroundColor:'#F0F6F3',padding:14,borderRadius:14},deliveryTitle:{fontSize:14,fontWeight:'700',color:INK},heading:{fontSize:19,color:INK,fontWeight:'700',marginTop:6},details:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#DCE5E1'},row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#DCE5E1'},label:{fontSize:12,color:theme.colors.muted,marginBottom:4},value:{fontSize:15,color:INK,lineHeight:21},body:{fontSize:15,lineHeight:23,color:INK},note:{fontSize:12,lineHeight:18,color:theme.colors.muted},chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:'#E7F2EE'},chipText:{fontSize:13,color:theme.colors.teal,fontWeight:'600'},source:{color:theme.colors.teal,fontSize:13,fontWeight:'600'},footer:{paddingHorizontal:18,paddingVertical:12,borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#DCE5E1',backgroundColor:'#fff'}
});
const S = StyleSheet.create({
  root:{flex:1,minHeight:0,backgroundColor:'#FFFFFF',paddingBottom:0,overflow:'hidden'},
  header:{backgroundColor:'#FFFFFF',paddingTop:3,paddingHorizontal:12,paddingBottom:4,gap:4},
  headerRow:{flexDirection:'row',alignItems:'center',gap:8},
  searchField:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8,minHeight:43,borderRadius:11,backgroundColor:'#ECF0EF',paddingHorizontal:10},searchInput:{flex:1,minWidth:0,color:INK,fontSize:14,paddingVertical:9},clearSearch:{width:27,minHeight:38,alignItems:'center',justifyContent:'center'},filterButton:{width:44,height:44,borderRadius:11,borderWidth:1,borderColor:'#DCE5E1',alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF'},compactFilters:{flexDirection:'row',alignItems:'center',gap:7},smallFilter:{minHeight:36,maxWidth:'48%',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:9,borderWidth:1,borderColor:'#DCE5E1',borderRadius:9,backgroundColor:'#FFFFFF'},resultCount:{flex:1,minWidth:0,textAlign:'right',fontSize:12,color:theme.colors.muted},filterLabel:{color:INK,fontSize:13,fontWeight:'700',marginHorizontal:10,marginTop:10,marginBottom:7},radiusOptions:{flexDirection:'row',gap:7,paddingHorizontal:10,paddingBottom:7},
  eyebrow:{fontFamily:theme.font.heading,fontSize:10,fontWeight:'700',letterSpacing:1.3,color:theme.colors.teal,marginBottom:3},
  title:{fontFamily:theme.font.editorial,fontSize:23,fontWeight:theme.type.titleWeight,color:INK,letterSpacing:-.8},
  subtitle:{marginTop:2,color:theme.colors.muted,fontFamily:theme.font.body,fontSize:10,fontWeight:'500'},
  searchToggle:{width:46,height:46,borderRadius:24,backgroundColor:theme.colors.white,alignItems:'center',justifyContent:'center'},
  searchToggleActive:{backgroundColor:'#D8E8DC'},
  radiusButton:{minWidth:78,minHeight:46,paddingHorizontal:10,gap:4,flexDirection:'row',backgroundColor:theme.colors.white,borderRadius:24,alignItems:'center',justifyContent:'center'},
  radiusNumber:{color:INK,fontFamily:theme.font.numeric,fontSize:13,fontWeight:'700'},
  radiusCaption:{color:'#658075',fontFamily:theme.font.body,fontSize:9,fontWeight:'500'},
  radiusCaptionRow:{flexDirection:'row',alignItems:'center',gap:4},
  filters:{paddingTop:5,paddingRight:4,paddingBottom:1},
  chip:{backgroundColor:theme.colors.white,borderRadius:24,minHeight:36,paddingHorizontal:13,paddingVertical:6,marginRight:6,justifyContent:'center'},
  chipActive:{backgroundColor:theme.colors.darkTeal},
  tradeChip:{flexDirection:'row',alignItems:'center',gap:5},
  tradeMenuOverlay:{flex:1,backgroundColor:'#0C1F2440',alignItems:'center',justifyContent:'center',paddingHorizontal:16,paddingVertical:24},
  tradeMenu:{flexShrink:1,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,borderRadius:19,padding:6,...theme.shadow},
  tradeMenuHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingLeft:11,paddingBottom:3},
  tradeMenuTitle:{fontFamily:theme.font.heading,fontSize:15,fontWeight:'800',color:INK},
  tradeMenuClose:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  tradeMenuOption:{minHeight:44,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:11,paddingVertical:8,borderRadius:11},
  tradeMenuOptionActive:{backgroundColor:theme.colors.tealTint},
  tradeMenuOptionText:{fontFamily:theme.font.heading,fontSize:13,fontWeight:'700',color:INK},
  tradeMenuHint:{fontFamily:theme.font.body,fontSize:11,color:theme.colors.muted,marginTop:2},
  tradeMenuDivider:{height:1,backgroundColor:theme.colors.line,marginHorizontal:10,marginVertical:5},
  chipText:{color:theme.colors.darkTeal,fontFamily:theme.font.heading,fontSize:13,fontWeight:'600'},
  chipTextActive:{color:'#FFFFFF',fontWeight:'800'},
  searchExpandedArea:{paddingTop:4,paddingBottom:6},
  areaSearch:{flexDirection:'row',alignItems:'center',marginTop:8,gap:7},
  areaInput:{flex:1,minHeight:45,borderRadius:14,borderWidth:1,borderColor:'#DCE7E0',
    backgroundColor:'#F3F6F3',paddingHorizontal:12,color:INK,fontSize:12},
  areaButton:{backgroundColor:INK,borderRadius:14,minWidth:47,minHeight:45,
    justifyContent:'center',alignItems:'center',paddingHorizontal:10},
  areaButtonText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  areaError:{marginTop:6,color:'#A94332',fontSize:11},
  mapAndResults:{flex:1,minHeight:0},
  mapArea:{flex:1,minHeight:0,backgroundColor:'#F3F5F3',overflow:'hidden'},
  webView:{flex:1,backgroundColor:'#F3F5F3'},
  counter:{position:'absolute',top:10,left:10,borderRadius:12,minHeight:28,maxWidth:'72%',paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:7,justifyContent:'center',backgroundColor:'#FFFFFF',...theme.shadow},
  counterText:{fontSize:12,fontWeight:'600',color:INK,fontFamily:theme.font.heading,flexShrink:1},
  locationLegend:{position:'absolute',top:44,left:10,borderRadius:11,minHeight:24,
    backgroundColor:'#FFFFFFEC',borderWidth:1,borderColor:'#E1E9E1',flexDirection:'row',
    alignItems:'center',paddingVertical:8,paddingHorizontal:10,maxWidth:172},
  youDot:{width:10,height:10,borderRadius:5,backgroundColor:'#34786C',
    borderColor:'#FFFFFF',borderWidth:1.5,marginRight:7},
  workDot:{width:10,height:10,borderRadius:5,backgroundColor:'#96A7A2',
    borderColor:'#FFFFFF',borderWidth:1.5,marginRight:7},
  legendText:{fontSize:10,fontFamily:theme.font.heading,color:INK,flexShrink:1},
  recenterButton:{position:'absolute',top:12,right:11,width:44,height:44,
    backgroundColor:'#FFFFFF',borderRadius:23,alignItems:'center',
    justifyContent:'center',...theme.shadow},
  recenterText:{color:INK,fontSize:13,fontWeight:'800'},
  loading:{position:'absolute',left:14,right:14,top:102,padding:14,borderRadius:17,
    backgroundColor:'#FFFFFFF5',flexDirection:'row',alignItems:'center',gap:10},
  loadingText:{color:INK,fontSize:12,fontFamily:theme.font.heading},
  notice:{position:'absolute',left:14,right:14,top:102,padding:15,borderRadius:18,
    backgroundColor:'#FFFFFFF5',alignItems:'center',borderWidth:1,borderColor:'#E1E9E1'},
  noticeText:{color:INK,fontSize:12,textAlign:'center',lineHeight:18},
  noticeButton:{backgroundColor:INK,borderRadius:20,paddingHorizontal:15,paddingVertical:11,
    marginTop:11,minHeight:44},
  noticeActions:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  noticeButtonText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  bottomPanel:{flexShrink:0,borderTopLeftRadius:21,borderTopRightRadius:21,
    paddingHorizontal:13,paddingTop:0,paddingBottom:3,backgroundColor:'#FFFFFF',
    shadowColor:'#1A3229',shadowOpacity:.10,shadowRadius:17,
    shadowOffset:{width:0,height:5},elevation:4},
  sharedSheet:{position:'absolute',left:0,right:0,zIndex:50,elevation:12,paddingHorizontal:0,paddingBottom:0,overflow:'hidden'},
  sharedGrab:{height:18,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF'},
  sharedHeader:{width:'100%',position:'relative',backgroundColor:'#FFFFFF',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#DCE5E1'},
  sharedHeaderLayer:{position:'absolute',left:0,right:0,top:0,flexDirection:'row',alignItems:'center',paddingHorizontal:13,gap:9},
  sharedMerchantHeader:{position:'absolute',left:0,right:0,top:0,flexDirection:'row',alignItems:'center',paddingHorizontal:16},
  sharedTitleGesture:{position:'absolute',top:0,bottom:0,zIndex:2},
  sharedHeaderButtons:{position:'absolute',left:0,right:0,top:0,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,zIndex:3},
  sharedListButton:{position:'absolute',top:0,bottom:0,right:0,width:68,zIndex:3},
  sharedListLayer:{position:'absolute',left:0,right:0,top:0,paddingHorizontal:13,paddingBottom:3,backgroundColor:'#FFFFFF'},
  sharedDetailLayer:{position:'absolute',left:0,right:0,top:0,backgroundColor:'#FFFFFF',overflow:'hidden'},
  collapsedSheetHeader:{minHeight:42,flexDirection:'row',alignItems:'center',gap:9},
  sheetExpandIcon:{width:44,height:44,borderRadius:23,backgroundColor:theme.colors.coralDark,
    alignItems:'center',justifyContent:'center'},
  storeHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  storeGlyph: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  storeTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '800', lineHeight: 21, letterSpacing: -0.4 },
  storeMeta: { color: theme.colors.muted, fontSize: 12, marginTop: 3 },
  close: { width: 44, height: 44, backgroundColor: theme.colors.soft, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  address: { color: theme.colors.muted, fontSize: 12, marginTop: 6 },
  selectedScroll:{flex:1,minHeight:0},
  stackedActions:{flexDirection:"column"},
  stackedPrimaryButton:{flex:0},
  actions: { flexDirection: 'row', marginTop: 10, gap: 8 },
  primaryButton: { flex: 1, minHeight: 48, backgroundColor: theme.colors.darkTeal, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  primaryButtonText: { flexShrink:1,textAlign:"center",color: theme.colors.white, fontSize: 15, fontWeight: '800' },
  secondaryButton: { justifyContent:"center",alignItems:"center",minHeight: 48, backgroundColor: theme.colors.soft, paddingHorizontal: 14, borderRadius: 24 },
  secondaryText: { textAlign:"center",color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  panelHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  panelTitle: { color: INK, fontSize: 17, fontFamily: theme.font.heading, fontWeight: theme.type.sectionWeight, letterSpacing: -0.6 },
  panelHint: { color: theme.colors.muted, marginTop: 0, fontFamily: theme.font.body, fontSize: 12, fontWeight: '500', lineHeight: 16 },
  grabArea:{height:14,justifyContent:'center'},
  grabButton:{flex:1,alignItems:'center',justifyContent:'center'},
  sheetHandle: { width: 34, height: 4, borderRadius: 2, backgroundColor: '#D5DEDB' },
  nearbyScroll: { flex:1,minHeight:0 },
  nearbyRow: { paddingBottom: 2 },
  listControl:{flexDirection:'row',alignItems:'center',gap:4,minHeight:36},listText:{color:INK,fontSize:13,fontWeight:'700'},resultRow:{flexDirection:'row',alignItems:'center',borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#E0E7E3',minHeight:57},resultCopy:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:7},resultGlyph:{width:37,height:37,borderRadius:11,backgroundColor:'#E4F0ED',alignItems:'center',justifyContent:'center'},resultGlyphFirst:{backgroundColor:'#FAE9E1'},resultName:{color:INK,fontSize:14,fontWeight:'700',letterSpacing:-.15},resultMeta:{fontSize:12,color:theme.colors.muted,marginTop:3},resultDirection:{height:44,width:44,alignItems:'center',justifyContent:'center'},showMore:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:44},
  nearbyShop: { width: 156, minHeight: 82, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#F4F7F4', marginRight: 8, justifyContent: 'space-between', borderWidth:1,borderColor:'#E7EEE8' },
  nearbyRank: { color: theme.colors.coralText, fontWeight: '800', letterSpacing: 0.35, fontSize: 11, marginBottom: 5 },
  nearbyTitle: { color: theme.colors.ink, fontSize: 13, lineHeight: 16, fontWeight: '800' },
  nearbyLink: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 3 },
  nearbyDistance: { color: theme.colors.muted, fontSize: 12 },
  attribution: { marginTop: 3, fontSize: 12, color: theme.colors.muted },
  sourceNote: { marginTop: 10, fontSize: 12, color: theme.colors.teal, fontWeight: '700' },
  pinDisclaimer: { marginTop: 5, fontSize: 12, color: theme.colors.coralText },
});

