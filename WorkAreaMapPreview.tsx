import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { LEICESTER_SUPPLIER_SEEDS } from './TradeSuppliersLeicester';
import {MAP_LABEL_LAYOUT_SOURCE} from './lib/mapLabelLayout.mjs';

type WorkAreaMapPreviewProps = {
  latitude: number;
  longitude: number;
  showPin: boolean;
  trade?: string;
  secondaryTrades?: string[];
  demandZones?: {lat:number;lng:number;band:string}[];
  demandRadius?: number;
  active?: boolean;
  immediate?: boolean;
};

/** Lightweight, view-only map. The full merchant finder lives in the Map tab. */
function WorkAreaMapPreview({ latitude, longitude, showPin, trade = '', secondaryTrades, demandZones, demandRadius=20,active=true,immediate=false }: WorkAreaMapPreviewProps) {
  const web=useRef<WebView<Record<never,never>>>(null);
  const activeRef=useRef(active);activeRef.current=active;
  const syncVisibility=()=>web.current?.injectJavaScript('document.documentElement.classList.toggle("preview-paused",'+String(!activeRef.current)+');true;');
  useEffect(()=>{syncVisibility();},[active]);
  const lat = Number.isFinite(latitude) && Math.abs(latitude) <= 90 ? Number(latitude.toFixed(4)) : 52.6369;
  const lon = Number.isFinite(longitude) && Math.abs(longitude) <= 180 ? Number(longitude.toFixed(4)) : -1.1398;
  const nearby = useMemo(() => {
    if(demandZones)return [];
    const kinds = [trade,...(secondaryTrades||[])].map(x=>x.toLowerCase().trim()).filter(Boolean);
    return LEICESTER_SUPPLIER_SEEDS
      .filter(shop => !kinds.length || shop.general || shop.kinds.some(item => kinds.includes(item.toLowerCase())))
      .filter(shop => Math.abs(shop.latitude - lat) < 0.19 && Math.abs(shop.longitude - lon) < 0.28)
      .sort((a, b) => {
        const da = (a.latitude - lat) ** 2 + (a.longitude - lon) ** 2;
        const db = (b.latitude - lat) ** 2 + (b.longitude - lon) ** 2;
        return da - db;
      })
      .slice(0, 9)
      .map(shop => ({coords:[shop.longitude, shop.latitude],name:shop.name}));
  }, [lat, lon, trade, secondaryTrades, demandZones]);

  const html = useMemo(() => `
<!doctype html>
<html lang="en"><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" />
<style>
html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:#738E90;}
.maplibregl-canvas{filter:${demandZones?'none':'brightness(.94) contrast(.98) saturate(.80) sepia(.06) hue-rotate(125deg)'}}
body{font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;}
#fallback{position:absolute;inset:0;z-index:2;display:flex;justify-content:center;align-items:center;color:#B9D2CF;
background:repeating-linear-gradient(35deg,#102B31 0px,#102B31 29px,#174047 31px,#174047 50px);font-size:12px;}
.merchant-name-label{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;padding:3px 7px;border:1px solid #cddbd6;border-radius:8px;background:#fffffff5;color:#17383b;box-shadow:0 2px 7px #10272c24;font:700 11px/14px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden;overflow-wrap:anywhere;cursor:pointer}
.merchant-name-label.is-selected{background:#123c3b;color:#fff;border-color:#fff;box-shadow:0 3px 9px #10272c40}
.merchant-name-label span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%}
.merchant-name-host{background:transparent;border:0}

.shop-pin{width:14px;height:14px;border-radius:50%;border:3px solid #DDEAF1;background:#E0704C;box-shadow:0 2px 5px #27546A55;box-sizing:border-box;}
.pin{width:23px;height:23px;border:5px solid white;border-radius:50%;background:#E0704C;
box-shadow:0 0 0 6px rgba(206,112,82,.20),0 4px 14px #203E5555;box-sizing:border-box;}
/* Visible animated location sonar plus a staggered reveal of nearby merchants. */
@keyframes homeSonar{0%{transform:scale(.55);opacity:.75}100%{transform:scale(4);opacity:0}}
@keyframes merchantPop{0%{transform:translateY(12px) scale(.72);opacity:0}75%{transform:translateY(-1px) scale(1.035);opacity:1}100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes merchantGlow{0%{box-shadow:0 0 0 0 #E0704C44}100%{box-shadow:0 0 0 10px #E0704C00}}
@keyframes previewSheen{0%{transform:translateX(-110%);opacity:0}15%{opacity:.7}82%{opacity:.5}100%{transform:translateX(110%);opacity:0}}
.preview-sheen{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0;
  background:linear-gradient(108deg,transparent 22%,rgba(184,238,228,.02) 40%,rgba(189,246,232,.22) 50%,transparent 69%);
  animation:previewSheen 1.25s ease-out .65s both}
.pin{position:relative;isolation:isolate;overflow:visible}
.pin:before,.pin:after{content:"";position:absolute;left:-5px;top:-5px;width:23px;height:23px;box-sizing:border-box;border:2.5px solid #F07850;border-radius:50%;pointer-events:none;animation:homeSonar 2.8s ease-out infinite}
.pin:after{animation-delay:1.4s}
.shop-pin{animation:merchantPop .46s cubic-bezier(.2,.8,.26,1) both,merchantGlow .8s ease-out 1 both;animation-delay:var(--delay,0ms),calc(var(--delay,0ms) + 460ms)}
.preview-paused .pin:before,.preview-paused .pin:after,.preview-paused .shop-pin,.preview-paused .preview-sheen{animation-play-state:paused!important}
@media(prefers-reduced-motion:reduce){.pin:before,.pin:after,.shop-pin,.preview-sheen{animation:none!important}}
.maplibregl-control-container{display:none}
#attribution{position:absolute;z-index:4;right:5px;bottom:3px;background:#ffffffc4;color:#637683;font-size:8px;padding:2px 4px;border-radius:4px}
</style></head><body>
<div id="fallback">${demandZones?"Demand map loading":"Work area preview"}</div><div id="map"></div><div class="preview-sheen" aria-hidden="true"></div>
<div id="attribution">© OpenStreetMap contributors · OpenFreeMap</div>
<script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
<script>
${MAP_LABEL_LAYOUT_SOURCE}
try {
  var map = new maplibregl.Map({
    container:'map',style:'https://tiles.openfreemap.org/styles/${demandZones?'positron':'liberty'}',
    center:[${lon},${lat}],zoom:${demandZones?Math.max(8,Math.min(12,12-Math.log2(Math.max(1,demandRadius)/5))):immediate?11.9:11.25},interactive:${Boolean(demandZones)},attributionControl:false,fadeDuration:200
  });
  map.on('load',function(){
    document.getElementById('fallback').style.display='none';
    if(!${Boolean(demandZones)} && !${immediate} && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      map.easeTo({center:[${lon},${lat}],zoom:11.9,duration:870,
        easing:function(t){return 1-Math.pow(1-t,3)}});
    }else if(!${Boolean(demandZones)}){map.jumpTo({zoom:11.9});}
    var zones = ${JSON.stringify((demandZones||[]).filter(z=>Number.isFinite(z.lat)&&Number.isFinite(z.lng)&&['5–9','10–19','20+'].includes(z.band)))};
    if(${Boolean(demandZones)}){
      var radiusKm=${Math.max(1,Math.min(50,Number(demandRadius)||20))*1.609344};
      var centre=[${lon},${lat}], rad=Math.PI/180, radius=radiusKm/6371, phi=centre[1]*rad, lambda=centre[0]*rad;
      var ring=Array.from({length:65},(_,i)=>{var a=i/64*2*Math.PI, p=Math.asin(Math.sin(phi)*Math.cos(radius)+Math.cos(phi)*Math.sin(radius)*Math.cos(a)), l=lambda+Math.atan2(Math.sin(a)*Math.sin(radius)*Math.cos(phi),Math.cos(radius)-Math.sin(phi)*Math.sin(p));return [l/rad,p/rad]});
      ring[ring.length-1]=ring[0];var bounds=new maplibregl.LngLatBounds();ring.forEach(c=>bounds.extend(c));
      map.addSource('work-area',{type:'geojson',data:{type:'Feature',geometry:{type:'Polygon',coordinates:[ring]}}});
      map.addLayer({id:'work-area-fill',type:'fill',source:'work-area',paint:{'fill-color':'#245758','fill-opacity':.045}});
      map.addLayer({id:'work-area-line',type:'line',source:'work-area',paint:{'line-color':'#245758','line-width':2,'line-dasharray':[3,2]}});
      if(zones.length){
       var features=zones.map(z=>{var x=z.lng,y=z.lat,d=.05;var cell=[[x-d,y-d],[x+d,y-d],[x+d,y+d],[x-d,y+d],[x-d,y-d]];cell.forEach(c=>bounds.extend(c));return {type:'Feature',geometry:{type:'Polygon',coordinates:[cell]},properties:{band:z.band}}});
       var colors=['match',['get','band'],'5–9','#C7E8DF','10–19','#83BFAE','20+','#34806D','#C7E8DF'];
       map.addSource('pulse-zones',{type:'geojson',data:{type:'FeatureCollection',features:features}});
       map.addLayer({id:'pulse-zones',type:'fill',source:'pulse-zones',paint:{'fill-color':colors,'fill-opacity':.58,'fill-outline-color':'#34806D'}});
       zones.forEach(z=>{var label=document.createElement('div');label.style.cssText='background:#0F2A30;color:white;border-radius:12px;padding:4px 8px;font-weight:700;font-size:12px';label.textContent=z.band;new maplibregl.Marker({element:label}).setLngLat([z.lng,z.lat]).addTo(map)});
      }
      map.fitBounds(bounds,{padding:22,duration:0,maxZoom:13});
    }
    var shops = ${JSON.stringify(nearby)};
    shops.forEach(function(shop,index){
      var pin=document.createElement('div');pin.className='shop-pin';pin.style.setProperty('--delay',(index*95)+'ms');
      new maplibregl.Marker({element:pin,anchor:'center'}).setLngLat(shop.coords).addTo(map);
    });
    var nameMarkers=[];
    function renderNames(){
      nameMarkers.forEach(m=>m.remove());nameMarkers=[];
      var canvas=map.getContainer(),width=canvas.clientWidth,height=canvas.clientHeight;
      var candidates=shops.map((shop,i)=>{var p=map.project(shop.coords);return {id:String(i),name:shop.name,x:p.x,y:p.y,radius:8}});
      var blocked=candidates.map(p=>({x:p.x-8,y:p.y-8,w:16,h:16}));blocked.push({x:width/2-17,y:height/2-17,w:34,h:34},{x:0,y:0,w:width,h:38});
      layoutMapLabels(candidates,blocked,width,height,{limit:5,maxWidth:132}).forEach(label=>{
       var el=document.createElement('div');el.className='merchant-name-label';el.style.width=label.w+'px';el.style.height=label.h+'px';var copy=document.createElement('span');copy.textContent=label.name;el.appendChild(copy);
       var shop=shops[Number(label.id)];if(shop)nameMarkers.push(new maplibregl.Marker({element:el,anchor:'top-left',offset:[-label.anchorX,-label.anchorY]}).setLngLat(shop.coords).addTo(map));
      });
    }
    map.on('moveend',renderNames);map.on('resize',renderNames);renderNames();
    if(${showPin ? 'true' : 'false'}){
      var dot=document.createElement('div');dot.className='pin';
      new maplibregl.Marker({element:dot,anchor:'center'}).setLngLat([${lon},${lat}]).addTo(map);
    }
  });
}catch(error){ document.getElementById('fallback').textContent='Map temporarily unavailable'; }
</script></body></html>`, [lat, lon, showPin, nearby,demandZones,demandRadius,immediate]);

  // Keep the exact source object stable during Home's countdown/profile refreshes.
  const source=useMemo(()=>({html}),[html]);
  return (
    <View style={styles.frame}>
      <WebView<Record<never,never>>
        ref={web}
        source={source}
        onLoadEnd={syncVisibility}
        originWhitelist={['*']}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        style={styles.webview}
      />
    </View>
  );
}

export default React.memo(WorkAreaMapPreview);

const styles = StyleSheet.create({
  frame: { width: '100%', height: '100%', overflow: 'hidden', backgroundColor: '#0F2A30' },
  webview: { flex: 1, backgroundColor: '#E8EFF1' },
});
