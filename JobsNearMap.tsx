import React,{useMemo} from 'react';
import {View,Text} from 'react-native';
import {WebView} from 'react-native-webview';

type Area={id:string;lat:number;lng:number;count:number;urgent:boolean};
type Point={lat:number;lng:number};
export default function JobsNearMap({origin,areas,onSelect}:{origin:Point;areas:Area[];onSelect:(id:string)=>void}){
 // The bridge receives only broad cells and their counts, never customer addresses or job IDs.
 const payload=JSON.stringify(areas.filter(a=>Number.isFinite(a.lat)&&Number.isFinite(a.lng)).map(({id,lat,lng,count,urgent})=>({id,lat,lng,count,urgent}))).replace(/</g,'\\u003c');
 const html=useMemo(()=>`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
 <link href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" rel="stylesheet"/>
 <style>html,body,#map{height:100%;width:100%;margin:0;background:#e8eeeb}body{font:12px -apple-system,BlinkMacSystemFont,sans-serif}#status{position:absolute;inset:0;display:grid;place-items:center;color:#52646a;pointer-events:none}.area{border:2px solid white;background:#102a30;color:white;border-radius:50%;min-width:31px;height:31px;padding:0 5px;font:700 12px sans-serif;box-shadow:0 1px 4px #0003}.urgent{background:#d55131}.credit{position:absolute;bottom:14px;right:4px;color:#56676a;background:#fffD;padding:2px;font-size:8px;pointer-events:none}</style></head><body>
 <div id="map"></div><div id="status">Loading map…</div><div class="credit">© OpenStreetMap contributors · OpenFreeMap</div>
 <script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script><script>
 try{
 var areas=${payload},centre=[${origin.lng},${origin.lat}];
 var map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/positron',center:centre,zoom:11,attributionControl:false,dragRotate:false,pitchWithRotate:false,maxZoom:12});
 map.once('load',function(){
  document.getElementById('status').style.display='none';
  if(areas.length){var bounds=new maplibregl.LngLatBounds();bounds.extend(centre);areas.forEach(function(a){bounds.extend([a.lng,a.lat]);var el=document.createElement('button');el.className='area'+(a.urgent?' urgent':'');el.textContent=a.count;el.setAttribute('aria-label',a.count+' requests in approximate area');el.onclick=function(e){e.stopPropagation();window.ReactNativeWebView.postMessage(a.id)};new maplibregl.Marker({element:el}).setLngLat([a.lng,a.lat]).addTo(map)});map.fitBounds(bounds,{padding:36,maxZoom:11.5,duration:0});}
 });map.once('error',function(){if(!map.loaded())document.getElementById('status').textContent='Map temporarily unavailable'});
 }catch(e){document.getElementById('status').textContent='Map temporarily unavailable'}
 </script></body></html>`,[payload,origin.lat,origin.lng]);
 const source=useMemo(()=>({html}),[html]);
 return <View style={{flex:1,overflow:'hidden',backgroundColor:'#E8EEEB'}}>
  <WebView source={source} originWhitelist={['*']} javaScriptEnabled scrollEnabled={false} bounces={false} style={{flex:1,backgroundColor:'#E8EEEB'}} onMessage={e=>{const id=e.nativeEvent.data;if(areas.some(a=>a.id===id))onSelect(id)}}/>
 </View>;
}
