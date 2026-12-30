import React,{useState,useEffect,useCallback,useRef,useMemo} from 'react';
import {DirectionsCar,LocationOn,History,MyLocation,ArrowForward,Person,CheckCircle,Shield,NearMe,Logout} from './ride/icons';
import {ACTIVE,labels,paymentLabels,money,getActive,demoActors,useDemoRides,demoRequest,demoAdvance,resetDemo} from './ride/model';
import {liveEnabled,mapsPreviewEnabled,useAccount,login,logout,useLiveRides,requestLive,advanceLive,shareDriverLocation} from './ride/firebase';
import {DemoPlaces,LivePlaces,DemoMap,LiveMap} from './ride/maps';
import './App.css';
function Button({children,kind='',...props}){return <button className={'button '+kind} {...props}>{children}</button>}
function Status({status}){return <span className={'status '+status}><span/>{labels[status]||status}</span>}
function RouteList({pickup,destination}){return <div className="route-list"><div><span className="route-dot"/><div><small>Pickup</small><strong>{pickup?.name||'Choose pickup'}</strong></div></div><div><span className="route-square"/><div><small>Destination</small><strong>{destination?.name||'Choose destination'}</strong></div></div></div>}
function Price({quote}){return quote?<div className="quote"><div><small>Estimated fare</small><strong>{money(quote.fareCents)}</strong></div><div><small>Distance</small><b>{quote.distanceMiles.toFixed(1)} mi</b></div><div><small>Drive time</small><b>{quote.durationMinutes} min</b></div></div>:null}
function RideTimeline({status}){
 const list=['requested','accepted','arrived','in_progress','completed'];const i=list.indexOf(status);
 return <div className="timeline" aria-label="Trip progress">{list.map((s,n)=><div key={s} className={n<=i?'reached':''}><span>{n<i?<CheckCircle fontSize="inherit"/>:n+1}</span><small>{['Requested','Matched','Arrived','En route','Complete'][n]}</small></div>)}</div>;
}
function NavigateLink({point}){return point?<a className="button outline" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(point.lat+','+point.lng)+'&travelmode=driving'} rel="noopener noreferrer" target="_blank"><NearMe fontSize="small"/> Open navigation</a>:null}
const payoutPreview={cashapp:'$NevarezMarketing',venmo:'@theoccultcorner',zelle:'Lorenzo Nevarez · (805) 891-6265',cash:'Driver in person'};
function PaymentPreview({method}){return mapsPreviewEnabled?<div className="fine payment-preview"><strong>Payment recipient preview:</strong> {payoutPreview[method]||'Not configured'}<br/>Test only — do not send money. Commercial payment eligibility and launch approval are pending.</div>:null;}
function ActiveRide({ride,actor,demo,onAdvance,busy,tracking,setTracking,trackError}){
 const driver=actor.role==='driver',action={accepted:'arrive',arrived:'start',in_progress:'complete'}[ride.status],label={arrive:"I've arrived at pickup",start:'Start trip',complete:'Complete trip'}[action];
 return <section className="panel active-ride"><div className="section-heading"><div><div className="eyebrow">ACTIVE TRIP</div><h2>{driver?'Your current trip':'Your ride'}</h2></div><Status status={ride.status}/></div>
 <RideTimeline status={ride.status}/><RouteList pickup={ride.pickup} destination={ride.destination}/><Price quote={ride.quote}/>
 <p className="subtle">{ride.status==='requested'?'Waiting for an available driver to accept.':driver?'Follow the route and update each stage when it happens.':'Your driver will update the trip as it progresses.'}</p>
 <div className="actions">{driver&&action&&<Button disabled={busy} onClick={()=>onAdvance(ride.id,action)}>{label} <ArrowForward fontSize="small"/></Button>}
 {driver&&action&&!demo&&<NavigateLink point={ride.status==='in_progress'?ride.destination:ride.pickup}/>}
 {driver&&!demo&&ride.status!=='requested'&&<Button kind="outline" disabled={busy} onClick={()=>setTracking(!tracking)}>{tracking?'Stop sharing location':'Share live location'}</Button>}
 {['requested','accepted','arrived'].includes(ride.status)&&<Button kind="danger-outline" disabled={busy} onClick={()=>onAdvance(ride.id,'cancel')}>Cancel ride</Button>}</div>
 {trackError&&<p role="alert" className="error">{trackError}</p>}
 <p className="fine">Payment preference: {paymentLabels[ride.paymentMethod]||'Cash'}. No payment is sent or charged in this test.</p><PaymentPreview method={ride.paymentMethod}/></section>;
}
function App(){
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('logo-theme')==='light'?'light':'dark'}catch{return 'dark'}});
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('logo-theme',theme)}catch{}},[theme]);
 const {account,loading,error:accountError}=useAccount();
 const [demo,setDemo]=useState(true),[role,setRole]=useState('rider'),[page,setPage]=useState('home');
 const [pickup,setPickup]=useState(null),[destination,setDestination]=useState(null),[quote,setQuote]=useState(null),[quoteError,setQuoteError]=useState('');
 const [paymentMethod,setPaymentMethod]=useState('cashapp');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[online,setOnline]=useState(false);
 const [tracking,setTracking]=useState(false),[trackError,setTrackError]=useState('');
 const actor=useMemo(()=>demo?demoActors[role]:account?{...account,role:role==='driver'&&account.driverApproved?'driver':'rider'}:null,[demo,role,account]);
 const sampleRides=useDemoRides(),live=useLiveRides(actor,!demo&&!!account),rides=demo?sampleRides:live.rides;
 const active=actor?getActive(rides,actor.uid):null;
 const history=actor?rides.filter(r=>!ACTIVE.includes(r.status)&&(r.riderId===actor.uid||r.driverId===actor.uid)):[], available=actor?rides.filter(r=>r.status==='requested'&&r.riderId!==actor.uid):[];
 const handleQuote=useCallback((q,msg)=>{setQuote(q);setQuoteError(msg)},[]);
 const switchRole=r=>{setRole(r);setPage('home');setError('');setNotice('');setTracking(false);setTrackError('');setOnline(false)};
 const switchMode=()=>{setDemo(!demo);switchRole('rider');setPickup(null);setDestination(null);setQuote(null);setQuoteError('')};
 const run=async(fn,message)=>{if(busy)return;setBusy(true);setError('');setNotice('');try{await fn();setNotice(message||'')}catch(e){setError(e?.message||'Something went wrong. Please try again.')}finally{setBusy(false)}};
 const request=()=>run(()=> (demo?demoRequest:requestLive)(actor,pickup,destination,quote,paymentMethod),'Ride requested. Waiting for a driver.');
 const advance=(id,action)=>run(async()=>{await (demo?demoAdvance:advanceLive)(actor,id,action);if(action==='complete'||action==='cancel'){setTracking(false);setTrackError('');setPickup(null);setDestination(null);setQuote(null);setQuoteError('')}},({accept:'Ride accepted.',arrive:'Arrival sent to rider.',start:'Trip started.',complete:'Trip completed. Payment collection is not verified by LoGo.',cancel:'Ride cancelled.'})[action]);
 const lastRef=useRef(0);
 useEffect(()=>{if(demo||!tracking||actor?.role!=='driver'||!active?.id||!navigator.geolocation)return;
  lastRef.current=0;const watch=navigator.geolocation.watchPosition(pos=>{if(Date.now()-lastRef.current<10000)return;lastRef.current=Date.now();shareDriverLocation(actor,active.id,pos).catch(()=>setTrackError('Could not update your location.'));},()=>setTrackError('Location access is unavailable. You can still update trip status.'),{enableHighAccuracy:true,timeout:15000,maximumAge:5000});
  return()=>navigator.geolocation.clearWatch(watch);
 },[demo,tracking,actor,active?.id]);
 const realMaps=!demo||mapsPreviewEnabled;
 const MapView=realMaps?LiveMap:DemoMap,PlaceFields=realMaps?LivePlaces:DemoPlaces;
 const routePickup=active?.pickup||pickup,routeDestination=active?.destination||destination;
 const shownLocation=active?.driverLocation||null;
 const canBook=actor&&pickup&&destination&&quote&&!active&&!busy&&(!realMaps||quote.source==='route');
 return <div className="app-shell" data-role={role} data-theme={theme}>
 <header className="topbar"><a href="/" className="wordmark" aria-label="LoGo home"><span className="brand-symbol"><DirectionsCar fontSize="small"/></span>Lo<span>Go</span><small>•</small></a><div className="top-links"><button className="theme-switch" onClick={()=>setTheme(t=>t==='dark'?'light':'dark')} aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'}><span aria-hidden="true">{theme==='dark'?'☀':'☾'}</span> {theme==='dark'?'Light':'Dark'}</button><span className="area"><LocationOn fontSize="small"/> Santa Maria, CA</span><span className="badge">{demo?'DEMO MODE':'PRIVATE PILOT'}</span>{liveEnabled&&<button className="text-button" onClick={switchMode}>{demo?'Pilot sign-in':'Try demo'}</button>}{account&&!demo&&<button className="text-button" onClick={()=>run(logout,'Signed out.')}><Logout fontSize="small"/> Sign out</button>}</div></header>
 <main className="main">
 {demo&&<div className="demo-banner"><Shield fontSize="small"/><span><strong>Test drive LoGo.</strong> {mapsPreviewEnabled?'Google Maps test: use public test locations only. Trips stay in this browser and never dispatch a real driver or collect money.':'Demo trips use sample locations, stay in this browser and never dispatch a real driver or collect money.'}</span></div>}
 {!demo&&<div className="demo-banner"><Shield fontSize="small"/><span><strong>Private connected pilot.</strong> Approved test accounts only. Test trips, not actual transportation or payments.</span></div>}
 {(!demo&&!account)?<section className="panel signin"><div className="eyebrow">RIDE LOCAL</div><h1>Let's get you going.</h1><p>Sign in with an approved pilot account to test synchronized ride status.</p>{loading?<p role="status">Checking account...</p>:<Button disabled={busy} onClick={()=>run(login,'')}>Continue with Google</Button>}{accountError&&<p role="alert">{accountError}</p>}</section>:<>
 <div className="welcome"><div><div className="eyebrow">YOUR CITY. YOUR RIDE.</div><h1>{actor?.role==='driver'?'Ready to drive?':'Where to today?'}</h1><p>{actor?.role==='driver'?'Manage your route, accept trips and keep riders informed.':'Request a ride, see your estimate and follow your trip in real time.'}</p></div><div className="role-toggle" role="group" aria-label="Ride role"><button aria-pressed={role==='rider'} onClick={()=>switchRole('rider')}><Person fontSize="small"/> Rider</button>{(demo||account?.driverApproved)&&<button aria-pressed={role==='driver'} onClick={()=>switchRole('driver')}><DirectionsCar fontSize="small"/> Driver</button>}</div></div>
 <nav className="tabs" aria-label="App navigation"><button aria-current={page==='home'?'page':undefined} onClick={()=>setPage('home')}><LocationOn fontSize="small"/> {actor?.role==='driver'?'Drive':'Ride'}</button><button aria-current={page==='history'?'page':undefined} onClick={()=>setPage('history')}><History fontSize="small"/> Trip history</button></nav>
 {(error||live.error)&&<div role="alert" className="error">{error||(!demo&&live.error)}</div>}{notice&&<div role="status" className="notice">{notice}</div>}
 {page==='history'?<section className="panel"><div className="section-heading"><h2>Trip history</h2><span className="subtle">{history.length} trips</span></div>{history.length===0?<div className="empty"><History/><h3>No past rides yet</h3><p>Completed and cancelled trips will appear here.</p></div>:history.map(r=><article className="history-row" key={r.id}><div><Status status={r.status}/><h3>{r.destination.name}</h3><p>{r.pickup.name} • {new Date(r.createdAt).toLocaleDateString()}</p><small>{r.status==='completed'?(paymentLabels[r.paymentMethod]||'Cash')+' payment unconfirmed':'Cancelled'}</small></div><strong>{money(r.quote.fareCents)}</strong></article>)}</section>:<div className="grid"><div className="control">
 {active?<ActiveRide ride={active} actor={actor} demo={demo} onAdvance={advance} busy={busy} tracking={tracking} setTracking={setTracking} trackError={trackError}/>:actor?.role==='driver'?<section className="panel"><div className="section-heading"><div><div className="eyebrow">DRIVER MODE</div><h2>Ride requests</h2></div><span className={'driver-status '+(online?'on':'')}>{online?'Online':'Offline'}</span></div>
 <p className="subtle">Go online when you are ready to accept a ride.</p><Button onClick={()=>setOnline(!online)} kind={online?'outline':''}>{online?'Go offline':'Go online'}</Button>
 {online?(available.length?available.map(r=><article key={r.id} className="available"><Status status={r.status}/><RouteList pickup={r.pickup} destination={r.destination}/><Price quote={r.quote}/><p className="fine">Preferred payment: {paymentLabels[r.paymentMethod]||'Cash'}</p><Button disabled={busy} onClick={()=>advance(r.id,'accept')}>Accept ride <ArrowForward fontSize="small"/></Button></article>):<div className="empty"><DirectionsCar/><h3>No requests yet</h3><p>New ride requests will appear here.</p></div>):<div className="empty"><Shield/><h3>You're offline</h3></div>}</section>:<section className="panel"><div className="eyebrow">BOOK A RIDE</div><h2>Choose your route</h2><PlaceFields pickup={pickup} destination={destination} onPickup={setPickup} onDestination={setDestination} onQuote={handleQuote} allowTestLandmarks={demo}/>
 {quoteError&&<p className="subtle" role="status">{quoteError}</p>}
 <div className="ride-option"><span className="car-icon"><DirectionsCar/></span><div><strong>LoGo Standard</strong><small>Everyday ride • up to 4 seats</small></div>{quote&&<b>{money(quote.fareCents)}</b>}</div><Price quote={quote}/>
 {quote&&<p className="fine">{quote.source==='illustrative'?'Illustrative estimate, not a real routing quote.':'Estimated fare; no money is charged in the app.'}</p>}
 <label className="payment-field">Pay your driver with<select aria-label="Payment method" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{Object.entries(paymentLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><small>For this test, select a preferred method only. No money is transferred.</small></label><PaymentPreview method={paymentMethod}/><Button disabled={!canBook} onClick={request}>{busy?'Requesting...':demo?'Request LoGo':'Request pilot trip'}<ArrowForward fontSize="small"/></Button><p className="fine">No payment is sent when requesting a test ride.</p></section>}
 </div><aside className="map-panel panel"><div className="map-heading"><div className="eyebrow">TRIP MAP</div><span><MyLocation fontSize="small"/> {realMaps?'Google Maps route preview':'Sample locations'}</span></div><MapView theme={theme} pickup={routePickup} destination={routeDestination} driverLocation={shownLocation}/><div className="map-footer"><RouteList pickup={routePickup} destination={routeDestination}/></div><div className="safety"><Shield fontSize="small"/><div><strong>Safety comes first</strong><p>Verify your driver and vehicle before getting in. For an emergency, contact local emergency services.</p></div></div></aside></div>}
 </>}
 <footer className="footer"><span>LoGo • Local rides</span>{demo&&<button className="text-button" onClick={()=>{if(sampleRides.some(r=>ACTIVE.includes(r.status))){setError('Complete or cancel the demo ride before clearing history.');return;}resetDemo();setNotice('Demo history cleared.');}}>Clear demo history</button>}<span>{demo?'Prototype · no real dispatch':'Private pilot · no actual payments'}</span></footer></main></div>;
}
export default App;
