import React,{useEffect,useRef,useState} from 'react';
import {useJsApiLoader,GoogleMap,Autocomplete,Marker,DirectionsRenderer} from '@react-google-maps/api';
import {fixturePlaces,estimate,validPoint} from './model';
import {mapsKey} from './firebase';
const libraries=['places'];
const center={lat:34.9539,lng:-120.4348};
const mapStyle={width:'100%',height:'100%',minHeight:240};
export function DemoPlaces({pickup,destination,onPickup,onDestination,onQuote}){
 useEffect(()=>{try{onQuote(pickup&&destination?estimate(pickup,destination):null,'')}catch(e){onQuote(null,e.message)}},[pickup,destination,onQuote]);
 return <div className="place-fields">{[['Pickup',pickup,onPickup],['Destination',destination,onDestination]].map(([label,point,callback])=><label key={label}>{label}<select aria-label={label} value={point?.name||''} onChange={e=>callback(fixturePlaces.find(x=>x.name===e.target.value)||null)}><option value="">Choose a sample location</option>{fixturePlaces.map(p=><option key={p.name}>{p.name}</option>)}</select></label>)}</div>;
}
function GooglePlace({label,onPoint}){
 const autoref=useRef(null);const [value,setValue]=useState('');
 return <label>{label}<Autocomplete onLoad={a=>autoref.current=a} onUnmount={()=>autoref.current=null} options={{fields:['name','formatted_address','geometry'],componentRestrictions:{country:'us'}}} onPlaceChanged={()=>{const p=autoref.current?.getPlace();const loc=p?.geometry?.location;if(!loc){onPoint(null);return;}const point={name:p.formatted_address||p.name,lat:loc.lat(),lng:loc.lng()};if(validPoint(point)){setValue(point.name);onPoint(point);}else onPoint(null);}}><input aria-label={label} autoComplete="off" placeholder={label==='Pickup'?'Enter pickup address':'Where to?'} value={value} onChange={e=>{setValue(e.target.value);onPoint(null)}}/></Autocomplete></label>;
}
export function LivePlaces({pickup,destination,onPickup,onDestination,onQuote}){
 const {isLoaded,loadError}=useJsApiLoader({id:'logo-google-map',googleMapsApiKey:mapsKey,libraries});
 useEffect(()=>{
  if(!isLoaded||!pickup||!destination){onQuote(null,'');return;}
  let active=true;onQuote(null,'Calculating route...');
  try{new window.google.maps.DirectionsService().route({origin:{lat:pickup.lat,lng:pickup.lng},destination:{lat:destination.lat,lng:destination.lng},travelMode:'DRIVING'})
  .then(r=>{if(!active)return;const leg=r.routes[0]?.legs[0];if(!leg?.distance||!leg?.duration)throw new Error('No driving route found.');onQuote(estimate(pickup,destination,leg.distance.value/1609.344,leg.duration.value/60),'');})
  .catch(()=>{if(active)onQuote(null,'A driving route could not be calculated. Try a different address.');});}catch(e){onQuote(null,'Map routing is unavailable.');}
  return()=>{active=false};
 },[isLoaded,pickup,destination,onQuote]);
 if(loadError)return <p role="alert">Maps could not load. Ride requests are unavailable until maps reconnect.</p>;
 if(!isLoaded)return <p role="status">Loading address search...</p>;
 return <div className="place-fields"><GooglePlace label="Pickup" onPoint={onPickup}/><GooglePlace label="Destination" onPoint={onDestination}/></div>;
}
export function DemoMap({pickup,destination,driverLocation}){
 const coords=[pickup,destination,driverLocation].filter(Boolean);const all=coords.length?coords:[center];
 const ys=all.map(x=>x.lat),xs=all.map(x=>x.lng);
 const minx=Math.min(...xs)-0.018,maxx=Math.max(...xs)+0.018,miny=Math.min(...ys)-0.018,maxy=Math.max(...ys)+0.018;
 const at=p=>[34+(p.lng-minx)/(maxx-minx)*352,238-(p.lat-miny)/(maxy-miny)*194];
 const p=pickup?at(pickup):null,d=destination?at(destination):null,v=driverLocation?at(driverLocation):null;
 return <div className="demo-map"><svg viewBox="0 0 420 270" role="img" aria-label="Illustrative route preview, not a navigation map">
 <defs><pattern id="blocks" width="46" height="42" patternUnits="userSpaceOnUse"><rect width="46" height="42" fill="#f0f4ed"/><rect x="5" y="5" width="34" height="30" rx="5" fill="#e1e8df"/><path d="M0 0H46M0 0V42" stroke="#fff" strokeWidth="5"/></pattern></defs>
 <rect width="420" height="270" fill="url(#blocks)"/><path d="M-10 235Q170 150 460 52M130 -20L310 280" stroke="#fff" strokeWidth="12" fill="none"/><path d="M-10 235Q170 150 460 52M130 -20L310 280" stroke="#d0dbd3" strokeWidth="1.5" fill="none"/>
 {p&&d&&<path d={`M${p[0]},${p[1]} L${p[0]},${(p[1]+d[1])/2} L${d[0]},${(p[1]+d[1])/2} L${d[0]},${d[1]}`} stroke="#166b54" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
 {p&&<g transform={`translate(${p[0]} ${p[1]})`}><circle r="11" fill="#166b54" stroke="white" strokeWidth="3"/><circle r="3" fill="white"/></g>}{d&&<g transform={`translate(${d[0]} ${d[1]})`}><rect x="-10" y="-10" width="20" height="20" rx="5" fill="#101a16" stroke="white" strokeWidth="3"/><circle r="3" fill="white"/></g>}{v&&<circle cx={v[0]} cy={v[1]} r="8" fill="#168bd4" stroke="white" strokeWidth="3"/>}<text x="15" y="22" fontSize="11" fill="#53665c" fontWeight="700">SANTA MARIA • SAMPLE MAP</text></svg><span className="map-caption">Illustrative route · not for navigation</span></div>;
}
export function LiveMap({pickup,destination,driverLocation}){
 const {isLoaded,loadError}=useJsApiLoader({id:'logo-google-map',googleMapsApiKey:mapsKey,libraries});
 const [directions,setDirections]=useState(null);
 useEffect(()=>{setDirections(null);if(!isLoaded||!pickup||!destination)return;let active=true;new window.google.maps.DirectionsService().route({origin:{lat:pickup.lat,lng:pickup.lng},destination:{lat:destination.lat,lng:destination.lng},travelMode:'DRIVING'}).then(r=>{if(active)setDirections(r)}).catch(()=>{});return()=>{active=false}},[isLoaded,pickup,destination]);
 if(loadError)return <div className="map-placeholder">Map unavailable. Check your connection.</div>;if(!isLoaded)return <div className="map-placeholder">Loading map...</div>;
 return <div className="map-live"><GoogleMap mapContainerStyle={mapStyle} center={pickup||driverLocation||center} zoom={13} options={{streetViewControl:false,mapTypeControl:false,fullscreenControl:false}}>
 {pickup&&<Marker position={pickup} label="A"/>}{destination&&<Marker position={destination} label="B"/>}{driverLocation&&<Marker position={driverLocation} label="D"/>}{directions&&<DirectionsRenderer directions={directions} options={{suppressMarkers:true}}/>}</GoogleMap></div>;
}
