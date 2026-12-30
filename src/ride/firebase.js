import {useEffect,useState} from 'react';
import {makeRide,transition,ACTIVE} from './model';
const env=import.meta.env;
const config={apiKey:env.VITE_FIREBASE_API_KEY,authDomain:env.VITE_FIREBASE_AUTH_DOMAIN,projectId:env.VITE_FIREBASE_PROJECT_ID,appId:env.VITE_FIREBASE_APP_ID};
export const mapsKey=env.VITE_GOOGLE_MAPS_API_KEY||'';
export const mapsPreviewEnabled=env.VITE_ENABLE_MAPS_PREVIEW==='true'&&!!mapsKey;
export const liveEnabled=env.VITE_ENABLE_LIVE_RIDES==='true'&&Object.values(config).every(Boolean)&&!!mapsKey;
let cached;
async function services(){
 if(!liveEnabled)throw new Error('Live mode is not configured.');
 if(!cached)cached=Promise.all([import('firebase/app'),import('firebase/auth'),import('firebase/firestore')]).then(([a,authApi,dbApi])=>{const app=a.initializeApp(config);return {...authApi,...dbApi,auth:authApi.getAuth(app),db:dbApi.getFirestore(app)};}).catch(e=>{cached=null;throw e;});
 return cached;
}
export async function login(){const s=await services();await s.signInWithPopup(s.auth,new s.GoogleAuthProvider());}
export async function logout(){if(liveEnabled){const s=await services();await s.signOut(s.auth);}}
export function useAccount(){
 const [account,setAccount]=useState(null),[loading,setLoading]=useState(liveEnabled),[error,setError]=useState('');
 useEffect(()=>{if(!liveEnabled)return;let current=true,stop;
 services().then(s=>{if(!current)return;stop=s.onAuthStateChanged(s.auth,async u=>{
 if(!u){if(current){setAccount(null);setLoading(false)}return;}
 try{const token=await u.getIdTokenResult();if(current){if(token.claims.logoPilot!==true){setAccount(null);setError('This private pilot requires an approved test account.');await s.signOut(s.auth);}else{setError('');setAccount({uid:u.uid,name:u.displayName||'LoGo member',driverApproved:token.claims.logoDriver===true});}}}catch(e){if(current){setAccount(null);setError('Could not verify your account. Please sign in again.')}}finally{if(current)setLoading(false)}
 },()=>{if(current){setLoading(false);setError('Account connection failed.')}});}).catch(()=>{if(current){setError('Account connection failed.');setLoading(false)}});
 return()=>{current=false;stop?.()}},[]);
 return {account,loading,error};
}
const trips=s=>s.collection(s.db,'logoTrips');
const tripRef=(s,id)=>s.doc(s.db,'logoTrips',id);
const lockRef=(s,uid)=>s.doc(s.db,'logoRideLocks',uid);
const normalize=s=>({id:s.id,...s.data(),createdAt:s.data().createdAt?.toMillis?.()||0,updatedAt:s.data().updatedAt?.toMillis?.()||0});
export function useLiveRides(actor,enabled){
 const [rides,setRides]=useState([]),[error,setError]=useState('');
 useEffect(()=>{
  setRides([]);setError('');
  if(!enabled||!liveEnabled||!actor?.uid)return;
  let active=true;const found={},stops=[];
  services().then(s=>{if(!active)return;
  const listen=(key,q)=>s.onSnapshot(q,snap=>{if(!active)return;found[key]=snap.docs.map(normalize);const byId=new Map(Object.values(found).flat().map(r=>[r.id,r]));setRides([...byId.values()].sort((a,b)=>b.createdAt-a.createdAt));},()=>{if(active)setError('Ride updates could not connect. Check your connection and sign-in.');});
  stops.push(listen('rider',s.query(trips(s),s.where('riderId','==',actor.uid))));
  if(actor.role==='driver')stops.push(listen('driver',s.query(trips(s),s.where('driverId','==',actor.uid))),listen('available',s.query(trips(s),s.where('status','==','requested'))));
  }).catch(()=>{if(active)setError('Ride updates could not connect.')});
  return()=>{active=false;stops.forEach(stop=>stop())};
 },[actor?.uid,actor?.role,enabled]);
 return {rides,error};
}
export async function requestLive(actor,pickup,destination,quote,paymentMethod){
 const s=await services();
 if(s.auth?.currentUser?.uid!==actor.uid||actor.role!=='rider'||quote.source!=='route')throw new Error('Sign in and get a confirmed route estimate first.');
 const ref=s.doc(trips(s));const ride=makeRide({id:ref.id,riderId:actor.uid,pickup,destination,quote,paymentMethod});
 await s.runTransaction(s.db,async tx=>{
   const lock=await tx.get(lockRef(s,actor.uid));if(lock.exists())throw new Error('You already have an active ride.');
   const {id,...fields}=ride;tx.set(ref,{...fields,createdAt:s.serverTimestamp(),updatedAt:s.serverTimestamp()});tx.set(lockRef(s,actor.uid),{rideId:id});
 });return ref.id;
}
export async function advanceLive(actor,id,action){
 const s=await services();
 if(s.auth?.currentUser?.uid!==actor.uid)throw new Error('Sign in again.');
 await s.runTransaction(s.db,async tx=>{
   const ref=tripRef(s,id),snap=await tx.get(ref);
   if(!snap.exists())throw new Error('Ride not found.');
   const old=normalize(snap);const next=transition(old,action,actor);
   if(action==='accept'){const lock=await tx.get(lockRef(s,actor.uid));if(lock.exists())throw new Error('Finish your current ride first.');tx.set(lockRef(s,actor.uid),{rideId:id});}
   if(!ACTIVE.includes(next.status)){tx.delete(lockRef(s,old.riderId));if(old.driverId)tx.delete(lockRef(s,old.driverId));}
   tx.update(ref,{status:next.status,driverId:next.driverId,driverLocation:next.driverLocation,paymentStatus:next.paymentStatus,updatedAt:s.serverTimestamp()});
 });
}
export async function shareDriverLocation(actor,id,position){
 if(!liveEnabled||actor.role!=='driver')return;
 const s=await services();if(s.auth?.currentUser?.uid!==actor.uid)return;
 const location={lat:position.coords.latitude,lng:position.coords.longitude};
 await s.runTransaction(s.db,async tx=>{
  const ref=tripRef(s,id),snap=await tx.get(ref);
  if(!snap.exists()||snap.data().driverId!==actor.uid||!['accepted','arrived','in_progress'].includes(snap.data().status))return;
  tx.update(ref,{driverLocation:location,updatedAt:s.serverTimestamp()});
 });
}
