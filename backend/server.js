// Legacy socket broadcast was unauthenticated and could expose private ride details.
// The upgraded app uses scoped Firebase listeners and transactions, not these events.
// Retire this service rather than deploying it on the public internet.
const http = require('http');
if (process.env.ENABLE_LEGACY_LOGO_SERVER !== 'health-only') {
  console.error('Legacy LoGo broadcast server disabled. See the root README.');
  process.exitCode = 1;
} else {
  const bind = '127.0.0.1';
  const port = Number(process.env.PORT || 5000);
  http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, {'Content-Type':'application/json'});
      res.end(JSON.stringify({status:'legacy-disabled',dispatch:false}));
    } else {res.writeHead(404); res.end();}
  }).listen(port, bind);
}
