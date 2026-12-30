import { useEffect, useState } from 'react';

export const STAGES = ['requested','accepted','arrived','in_progress','completed'];
export const ACTIVE = STAGES.slice(0, -1);
export const labels = {requested:'Looking for a driver',accepted:'Driver on the way',arrived:'Driver has arrived',in_progress:'Trip in progress',completed:'Trip completed',cancelled:'Trip cancelled'};
export const fixturePlaces = [
  {name:'Santa Maria Town Center',lat:34.9539,lng:-120.4348},
  {name:'Allan Hancock College',lat:34.9434,lng:-120.4254},
  {name:'Waller Park',lat:34.9019,lng:-120.4376},
  {name:'Santa Maria Airport',lat:34.8989,lng:-120.4574},
  {name:'Orcutt, CA',lat:34.8653,lng:-120.4360},
  {name:'Santa Maria Public Library',lat:34.9517,lng:-120.4319}
];
export const paymentLabels={cashapp:'Cash App',venmo:'Venmo',zelle:'Zelle',cash:'Cash'};
export const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export function validPoint(p) {return !!p && typeof p.name==='string' && p.name.trim().length>0 && p.name.length<=200 && typeof p.lat==='number' && typeof p.lng==='number' && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat)<=90 && Math.abs(p.lng)<=180;}
export function airMiles(a,b){
  if(!validPoint(a)||!validPoint(b)) throw new Error('Choose a valid pickup and destination.');
  const rad=x=>x*Math.PI/180;
  const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;
  return 3958.8*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function estimate(a,b,distanceMiles,durationMinutes){
  if(airMiles(a,b)<0.03) throw new Error('Pickup and destination must be different.');
  const miles=distanceMiles??Math.max(0.1,airMiles(a,b)*1.25), mins=durationMinutes??Math.max(3,Math.ceil(miles/24*60));
  if(!Number.isFinite(miles)||miles<=0||miles>200||!Number.isFinite(mins)||mins<=0||mins>600) throw new Error('This trip is outside the supported range.');
  return {distanceMiles:Math.round(miles*100)/100,durationMinutes:Math.ceil(mins),fareCents:Math.max(500,Math.round(350+miles*200+mins*25)),source:distanceMiles==null?'illustrative':'route'};
}
export function makeRide({id,riderId,pickup,destination,quote,paymentMethod='cash',now=Date.now()}){
  if(!id||!riderId||!validPoint(pickup)||!validPoint(destination)||airMiles(pickup,destination)<0.03) throw new Error('Choose a valid route.');
  if(!quote || !Number.isInteger(quote.fareCents) || quote.fareCents<500 || quote.fareCents>100000 || !Number.isFinite(quote.distanceMiles) || quote.distanceMiles<=0 || quote.distanceMiles>200 || !Number.isInteger(quote.durationMinutes)||quote.durationMinutes<1||quote.durationMinutes>600 || !['illustrative','route'].includes(quote.source)) throw new Error('Get a valid fare estimate first.');
  if(!Object.hasOwn(paymentLabels,paymentMethod))throw new Error('Choose a supported payment method.');
  return {id,riderId,driverId:null,pickup,destination,quote,status:'requested',paymentMethod,paymentStatus:'due',driverLocation:null,createdAt:now,updatedAt:now};
}
export function transition(ride,action,actor,now=Date.now()){
  if(!ride||!actor?.uid) throw new Error('Sign in first.');
  if(action==='accept'){
    if(actor.role!=='driver'||ride.status!=='requested'||ride.riderId===actor.uid||ride.driverId) throw new Error('This ride is no longer available.');
    return {...ride,driverId:actor.uid,status:'accepted',updatedAt:now};
  }
  if(action==='cancel'){
    if(!['requested','accepted','arrived'].includes(ride.status)||!(ride.riderId===actor.uid||ride.driverId===actor.uid)) throw new Error('This trip cannot be cancelled at this stage.');
    return {...ride,status:'cancelled',updatedAt:now,driverLocation:null,paymentStatus:'cancelled'};
  }
  if(actor.role!=='driver'||ride.driverId!==actor.uid) throw new Error('Only the assigned driver can update the trip.');
  const next={arrive:['accepted','arrived'],start:['arrived','in_progress'],complete:['in_progress','completed']}[action];
  if(!next||ride.status!==next[0]) throw new Error('This action is not valid for the current trip.');
  return {...ride,status:next[1],updatedAt:now,...(action==='complete'?{driverLocation:null,paymentStatus:ride.paymentMethod==='cash'?'cash_unconfirmed':'external_unconfirmed'}:{})};
}
export function getActive(rides,uid){return rides.find(r=>ACTIVE.includes(r.status)&&(r.riderId===uid||r.driverId===uid))||null;}
export const demoActors={rider:{uid:'demo-rider',name:'Demo rider',role:'rider'},driver:{uid:'demo-driver',name:'Demo driver',role:'driver'}};
const STORAGE='logo-demo-rides-v2';
export function readDemo(){try{const v=JSON.parse(localStorage.getItem(STORAGE)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function saveDemo(rides){localStorage.setItem(STORAGE,JSON.stringify(rides));window.dispatchEvent(new Event('logo-demo-update'));}
export function useDemoRides(){
  const [rides,setRides]=useState(readDemo);
  useEffect(()=>{const update=()=>setRides(readDemo());window.addEventListener('storage',update);window.addEventListener('logo-demo-update',update);return()=>{window.removeEventListener('storage',update);window.removeEventListener('logo-demo-update',update)}},[]);
  return rides;
}
export async function demoRequest(actor,pickup,destination,quote,paymentMethod){
  const rides=readDemo(); if(getActive(rides,actor.uid)) throw new Error('You already have an active ride.');
  const r=makeRide({id:window.crypto?.randomUUID?.()||String(Date.now()),riderId:actor.uid,pickup,destination,quote,paymentMethod});saveDemo([r,...rides]);return r.id;
}
export async function demoAdvance(actor,id,action){
  const rides=readDemo(), ride=rides.find(r=>r.id===id);
  if(action==='accept'&&getActive(rides,actor.uid)) throw new Error('Finish your current ride first.');
  const updated=transition(ride,action,actor);saveDemo(rides.map(r=>r.id===id?updated:r));
}
export function resetDemo(){saveDemo([])}
