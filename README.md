# LoGo — local rideshare pilot

This is the existing LoGo React app, now using Vite (GitHub repository `theoccultcorner/lo`), upgraded from the prior incomplete request/driver pages. The upgraded app defaults to **Demo mode**. Nobody is contacted, charged, tracked or dispatched in demo mode. Sample trips persist in local browser storage; use the Rider and Driver controls to exercise both sides.

## Run it
```
npm ci
npm start
npm run test:ci
npm run build
```
The app contains a responsive booking experience, estimated fare, validated pickup/destination, requested → accepted → arrived → in progress → completed, pre-pickup cancellation, driver availability control, trip history, cash due (never marked paid), and explicit sample map.

## Test the Firebase security rules locally
Use Firebase CLI and a supported Java runtime. The emulator project ID deliberately starts with demo-. No production project is accessed:
```
firebase emulators:exec --only firestore --project demo-logo-pilot --config firebase.emulator.json "node scripts/firestore-rules-test.cjs"
```
The new schema uses logoTrips and logoRideLocks, separate from the legacy rides/users collection. A rideshare pilot uses Firebase Authentication with Google, private pilot membership custom claim logoPilot=true and authorized driver custom claim logoDriver=true (server/admin only), Firestore transactions to prevent competing driver acceptance and duplicate active rides, scoped realtime queries, terminal lock release, and opt-in driver GPS sharing restricted to active assigned trips. The supplied rules are for a dedicated pilot project; never overwrite a shared project's rules. No anonymous read/write or arbitrary client-set driver approval. Location sharing stops on trip end. Cash collection remains unconfirmed.

## Connect an isolated pilot (not yet enabled)
1. Create or select a **dedicated test project** with Google auth and Firestore. Confirm pricing/usage limits before enabling anything billable.
2. Test and deploy the reviewed Firestore rules only to the explicitly selected pilot project. No existing project or legacy records should be changed.
3. Obtain restricted Google Maps browser credentials (Places/Directions/Maps as appropriate) and restrict them to the actual pilot origin and specific APIs.
4. Copy .env.example to .env.local and fill the public Firebase web config and restricted browser Maps key. Never put a private service-account key or a Stripe secret in the browser bundle. Leave VITE_ENABLE_LIVE_RIDES=false until all pilot prerequisites are verified.
5. Approve test rider and driver accounts (logoPilot=true; drivers additionally logoDriver=true) only by an authorized administrator using the Firebase Admin SDK. Setting logoDriver via the UI is intentionally not possible.
6. Test two separate devices/accounts on the isolated project with fictional trip data; check disconnects, cancellation races, driver location permissions, access controls, routing accuracy and usage. Only then enable live pilot mode.

## Before a public commercial launch
This is not a production Lyft-scale service. The next launch milestones include verified driver/vehicle profiles, regulatory permits/insurance and counsel-reviewed operating policy, authoritative server-created route pricing (client estimates are **not** binding), actual payment provider and webhooks with verified payment IDs, financial reconciliation, explicit rider/driver safety and emergency workflows, support, refunds/disputes, driver matching and availability at scale, notifications, background GPS and native app store distribution, observability and privacy/data retention/security review. Keep the cash-only pilot private until these are ready. Old localhost Socket.IO broadcast and fake payment-success pages were retired in this branch and remain available in Git history. Do not deploy the legacy backend as a dispatch service.

The legacy project logo-aa7c1 was inaccessible. A dedicated Spark pilot project logo-santa-maria-pilot-2026 has been created with a locked default Firestore database, tested private-pilot rules, Google authentication, and the exact protected Vercel preview domain. No billing account attached. Maps uses the newer Places and Routes SDKs; use a dedicated restricted testing key, with live rides off until all accounts and routing are tested. No real ride or payment launch.


## Payment preview
Cash App, Venmo, Zelle and cash can be selected at booking and recorded with the ride. No transfer is initiated, and payment remains unconfirmed. Actual external payment links require verified receiving details, commercial eligibility and an authorized operational launch.
