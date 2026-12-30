import React,{useEffect,useRef,useState} from 'react';
import {useJsApiLoader,GoogleMap,Marker,Polyline} from '@react-google-maps/api';
import {fixturePlaces,estimate,validPoint} from './model';
import {mapsKey} from './firebase';
const libraries=['places'];
const center={lat:34.9539,lng:-120.4348};
const mapStyle={width:'100%',height:'100%',minHeight:240};
export function DemoPlaces({pickup,destination,onPickup,onDestination,onQuote}){
 useEffect(()=>{try{onQuote(pickup&&destination?estimate(pickup,destination):null,'')}catch(e){onQuote(null,e.message)}},[pickup,destination,onQuote]);
 return <div className="place-fields">{[['Pickup',pickup,onPickup],['Destination',destination,onDestination]].map(([label,point,callback])=><label key={label}>{label}<select aria-label={label} value={point?.name||''} onChange={e=>callback(fixturePlaces.find(x=>x.name===e.target.value)||null)}><option value="">Choose a sample location</option>{fixturePlaces.map(p=><option key={p.name}>{p.name}</option>)}</select></label>)}</div>;
}
// Current Places and Routes SDKs work with new Google Maps projects.
export function GooglePlace({label,onPoint,allowTestLandmarks=false}){
 const [value,setValue]=useState(''),[results,setResults]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState('');
 const request=useRef(0),token=useRef(null),active=useRef(true),[quota,setQuota]=useState(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;request.current++}},[]);
 function edit(next){request.current++;setValue(next);setSelected('');setResults([]);setBusy(false);setError('');onPoint(null);}
 async function search(){if(busy||quota||value.trim().length<3)return;const current=++request.current;setBusy(true);setError('');setResults([]);onPoint(null);setSelected('');try{const {AutocompleteSuggestion,AutocompleteSessionToken}=await window.google.maps.importLibrary('places');token.current ||= new AutocompleteSessionToken();const {suggestions}=await AutocompleteSuggestion.fetchAutocompleteSuggestions({input:value.trim(),sessionToken:token.current,includedRegionCodes:['us'],locationBias:{center,radius:25000}});if(!active.current||current!==request.current)return;const predictions=suggestions.map(x=>x.placePrediction).filter(Boolean);setResults(predictions);if(!predictions.length)setError('No matching locations. Try a clearer address.');}catch(e){if(active.current&&current===request.current){const limited=/quota|resource.exhausted|over.query.limit/i.test(String(e?.message||e));if(limited)setQuota(true);setError(limited?'Google’s free daily address-search limit was reached. Try again tomorrow.':'Address search is temporarily unavailable.');}}finally{if(active.current&&current===request.current)setBusy(false);}}
 async function choose(prediction){const current=++request.current;setBusy(true);setResults([]);setError('');onPoint(null);try{const place=prediction.toPlace();await place.fetchFields({fields:['formattedAddress','location']});if(!active.current||current!==request.current)return;const loc=place.location;const point={name:place.formattedAddress,lat:loc?.lat(),lng:loc?.lng()};if(!validPoint(point))throw new Error();setValue(point.name);setSelected(point.name);onPoint(point);}catch{if(active.current&&current===request.current)setError('Could not verify that address. Search again.');}finally{token.current=null;if(active.current&&current===request.current)setBusy(false);}}
 function chooseLandmark(name){const point=fixturePlaces.find(p=>p.name===name);request.current++;setBusy(false);setResults([]);setError('');setSelected(point?'Sample landmark: '+point.name:'');setValue(point?.name||'');onPoint(point||null);}
 return <div className="google-place"><label>{label}<div className="search-row"><input aria-label={label} value={value} onChange={e=>edit(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();search()}}} placeholder={label==='Pickup'?'Enter pickup address':'Where to?'} autoComplete="off"/><button className="button outline" disabled={busy||quota||value.trim().length<3} onClick={search}>{busy?'Working…':'Search'}</button></div></label>{results.length>0&&<div className="place-suggestions" aria-label={label+' suggestions'}>{results.map((p,i)=><button key={p.placeId||i} onClick={()=>choose(p)}>{p.text.toString()}</button>)}<small>Google Maps</small></div>}{selected&&<small>Selected: {selected}</small>}{error&&<p role="alert">{error}</p>}{allowTestLandmarks&&<label className="sample-pick">Or choose a public test landmark<select aria-label={label+' test landmark'} value={fixturePlaces.some(p=>p.name===value&&selected.startsWith('Sample'))?value:''} onChange={e=>chooseLandmark(e.target.value)}><option value="">Choose test landmark</option>{fixturePlaces.map(p=><option key={p.name}>{p.name}</option>)}</select></label>}</div>;
}
let currentRoute;
function getRoute(pickup,destination){
 const key=JSON.stringify([pickup.lat,pickup.lng,destination.lat,destination.lng]);
 if(currentRoute?.key===key&&Date.now()-currentRoute.started<30000)return currentRoute.promise;
 const promise=window.google.maps.importLibrary('routes').then(({Route})=>Route.computeRoutes({origin:{lat:pickup.lat,lng:pickup.lng},destination:{lat:destination.lat,lng:destination.lng},travelMode:'DRIVING',fields:['distanceMeters','durationMillis','path']})).then(({routes})=>{const r=routes[0];if(!r?.distanceMeters||!r?.durationMillis||!r?.path?.length)throw new Error('No driving route found.');return r;});
 currentRoute={key,promise,started:Date.now()};promise.catch(()=>{if(currentRoute?.promise===promise)currentRoute=null});return promise;
}
export function LivePlaces({pickup,destination,onPickup,onDestination,onQuote,allowTestLandmarks=false}){
 const {isLoaded,loadError}=useJsApiLoader({id:'logo-google-map',googleMapsApiKey:mapsKey,libraries});
 useEffect(()=>{if(!isLoaded||!pickup||!destination){onQuote(null,'');return;}let active=true;onQuote(null,'Calculating route...');getRoute(pickup,destination).then(r=>{if(active)onQuote(estimate(pickup,destination,r.distanceMeters/1609.344,r.durationMillis/60000),'');}).catch(()=>{if(active)onQuote(null,'A driving route could not be calculated. Try a different address.');});return()=>{active=false};},[isLoaded,pickup,destination,onQuote]);
 if(loadError)return <p role="alert">Maps could not load. Ride requests are unavailable until maps reconnect.</p>;
 if(!isLoaded)return <p role="status">Loading address search...</p>;
 return <div className="place-fields"><GooglePlace label="Pickup" onPoint={onPickup} allowTestLandmarks={allowTestLandmarks}/><GooglePlace label="Destination" onPoint={onDestination} allowTestLandmarks={allowTestLandmarks}/></div>;
}
export function DemoMap({pickup,destination,driverLocation,theme='dark'}){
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
export function LiveMap({pickup,destination,driverLocation,theme='dark'}){
 const {isLoaded,loadError}=useJsApiLoader({id:'logo-google-map',googleMapsApiKey:mapsKey,libraries});const [path,setPath]=useState(null);const mapRef=useRef(null);
 useEffect(()=>{setPath(null);if(!isLoaded||!pickup||!destination)return;let active=true;getRoute(pickup,destination).then(r=>{if(active)setPath(r.path)}).catch(()=>{});return()=>{active=false}},[isLoaded,pickup,destination]);
 useEffect(()=>{const map=mapRef.current;if(!map||!path?.length)return;const b=new window.google.maps.LatLngBounds();path.forEach(p=>b.extend(p));map.fitBounds(b,45);},[path,theme]);
 if(loadError)return <div className="map-placeholder">Map unavailable. Check your connection.</div>;if(!isLoaded)return <div className="map-placeholder">Loading map...</div>;
 return <div className="map-live"><GoogleMap key={theme} onLoad={map=>{mapRef.current=map;if(path?.length){const b=new window.google.maps.LatLngBounds();path.forEach(p=>b.extend(p));map.fitBounds(b,45)}}} onUnmount={()=>mapRef.current=null} mapContainerStyle={mapStyle} center={pickup||driverLocation||center} zoom={13} options={{streetViewControl:false,mapTypeControl:false,fullscreenControl:false,colorScheme:theme==='dark'?'DARK':'LIGHT'}}>
 {pickup&&<Marker position={pickup} label="A"/>}{destination&&<Marker position={destination} label="B"/>}{driverLocation&&<Marker position={driverLocation} label="D"/>}{path&&<Polyline path={path} options={{strokeColor:theme==='dark'?'#ff5dbc':'#c00079',strokeWeight:5}}/>}</GoogleMap></div>;
}
