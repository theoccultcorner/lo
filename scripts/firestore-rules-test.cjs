const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,writeBatch,serverTimestamp,getDoc,query,where,getDocs,updateDoc}=require('firebase/firestore');
const fs=require('fs');
const assert=require('node:assert/strict');
const projectId='demo-logo-pilot';
(async()=>{
const env=await initializeTestEnvironment({projectId,firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
try{
await env.clearFirestore();
const rider=env.authenticatedContext('rider',{logoPilot:true}).firestore(), driver=env.authenticatedContext('approved',{logoDriver:true,logoPilot:true}).firestore(), other=env.authenticatedContext('other',{logoDriver:true,logoPilot:true}).firestore(), stranger=env.authenticatedContext('stranger',{logoPilot:true}).firestore(), anon=env.unauthenticatedContext().firestore();
const t=(db,id='ride1')=>doc(db,'logoTrips',id), l=(db,id)=>doc(db,'logoRideLocks',id);
const payload={riderId:'rider',driverId:null,pickup:{name:'Sample pickup',lat:34.95,lng:-120.43},destination:{name:'Sample destination',lat:34.92,lng:-120.44},quote:{distanceMiles:3,durationMinutes:9,fareCents:1175,source:'route'},status:'requested',paymentMethod:'zelle',paymentStatus:'due',driverLocation:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
await assertFails(getDoc(t(anon)));
const uninvited=env.authenticatedContext('uninvited').firestore();
let blocked=writeBatch(uninvited);blocked.set(t(uninvited,'blocked'),{...payload,riderId:'uninvited'});blocked.set(l(uninvited,'uninvited'),{rideId:'blocked'});await assertFails(blocked.commit());
let b=writeBatch(rider);b.set(t(rider),payload);b.set(l(rider,'rider'),{rideId:'ride1'});await assertSucceeds(b.commit());
await assertFails(getDoc(t(stranger)));
await assertSucceeds(getDocs(query(collection(driver,'logoTrips'),where('status','==','requested'))));
b=writeBatch(rider);b.set(t(rider,'duplicate'),payload);b.set(l(rider,'rider'),{rideId:'duplicate'});await assertFails(b.commit());
b=writeBatch(stranger);b.update(t(stranger),{status:'accepted',driverId:'stranger',updatedAt:serverTimestamp()});b.set(l(stranger,'stranger'),{rideId:'ride1'});await assertFails(b.commit());
b=writeBatch(driver);b.update(t(driver),{status:'accepted',driverId:'approved',updatedAt:serverTimestamp()});b.set(l(driver,'approved'),{rideId:'ride1'});await assertSucceeds(b.commit());
b=writeBatch(other);b.update(t(other),{status:'accepted',driverId:'other',updatedAt:serverTimestamp()});b.set(l(other,'other'),{rideId:'ride1'});await assertFails(b.commit());
await assertFails(getDoc(t(other)));
await assertSucceeds(getDoc(t(rider)));
await assertFails(updateDoc(t(driver),{status:'completed',updatedAt:serverTimestamp()}));
await assertSucceeds(updateDoc(t(driver),{status:'arrived',updatedAt:serverTimestamp()}));
await assertSucceeds(updateDoc(t(driver),{driverLocation:{lat:34.94,lng:-120.43},updatedAt:serverTimestamp()}));
await assertSucceeds(updateDoc(t(driver),{status:'in_progress',updatedAt:serverTimestamp()}));
b=writeBatch(rider);b.update(t(rider),{status:'cancelled',paymentStatus:'cancelled',driverLocation:null,updatedAt:serverTimestamp()});b.delete(l(rider,'rider'));b.delete(l(rider,'approved'));await assertFails(b.commit());
b=writeBatch(driver);b.update(t(driver),{status:'completed',paymentStatus:'external_unconfirmed',driverLocation:null,updatedAt:serverTimestamp()});b.delete(l(driver,'rider'));b.delete(l(driver,'approved'));await assertSucceeds(b.commit());
assert.equal((await getDoc(t(rider))).data().status,'completed');
assert.equal((await getDoc(l(rider,'rider'))).exists(),false);
await assertFails(updateDoc(t(rider),{paymentStatus:'paid',updatedAt:serverTimestamp()}));
// Verify rider cancellation releases both parties after assignment, and allows a fresh request.
b=writeBatch(rider);b.set(t(rider,'ride2'),payload);b.set(l(rider,'rider'),{rideId:'ride2'});await assertSucceeds(b.commit());
b=writeBatch(driver);b.update(t(driver,'ride2'),{status:'accepted',driverId:'approved',updatedAt:serverTimestamp()});b.set(l(driver,'approved'),{rideId:'ride2'});await assertSucceeds(b.commit());
b=writeBatch(rider);b.update(t(rider,'ride2'),{status:'cancelled',paymentStatus:'cancelled',driverLocation:null,updatedAt:serverTimestamp()});b.delete(l(rider,'rider'));b.delete(l(rider,'approved'));await assertSucceeds(b.commit());
assert.equal((await getDoc(t(rider,'ride2'))).data().status,'cancelled');
assert.equal((await getDoc(l(driver,'approved'))).exists(),false);
for(const paymentMethod of ['cashapp','venmo','cash']){
 const id='method-'+paymentMethod;let b=writeBatch(rider);b.set(t(rider,id),{...payload,paymentMethod});b.set(l(rider,'rider'),{rideId:id});await assertSucceeds(b.commit());
 await assertFails(updateDoc(t(rider,id),{paymentMethod:'other',updatedAt:serverTimestamp()}));
 b=writeBatch(rider);b.update(t(rider,id),{status:'cancelled',paymentStatus:'cancelled',driverLocation:null,updatedAt:serverTimestamp()});b.delete(l(rider,'rider'));await assertSucceeds(b.commit());
}
let invalid=writeBatch(rider);invalid.set(t(rider,'bad-method'),{...payload,paymentMethod:'wire'});invalid.set(l(rider,'rider'),{rideId:'bad-method'});await assertFails(invalid.commit());


console.log('PASS: real Firestore rules allow request -> driver assignment -> arrival -> trip -> completion, and reject strangers, duplicate requests, unapproved drivers, competing accepts, invalid transitions and fake payment.');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
