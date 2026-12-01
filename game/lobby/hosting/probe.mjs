// Exercise the same WebSocket protocol and origin as a packaged game joining the lobby.
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { PROTOCOL } from '../../dist/lobby-protocol.js';

const endpoint = new URL(process.argv[2]);
const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
if (endpoint.protocol !== 'wss:' && !(loopback && endpoint.protocol === 'ws:')) {
  throw Error('Supply the public wss:// lobby URL or a loopback test address.');
}
const accountURL = new URL('/account/v2/status',endpoint);
accountURL.protocol = loopback && endpoint.protocol === 'ws:' ? 'http:' : 'https:';
const accountRequest={method:'POST',headers:{'Content-Type':'application/json',Origin:'concrete://game'},body:'{}'};
const status=await fetch(accountURL,{...accountRequest,signal:AbortSignal.timeout(8000)});
assert.equal(status.status,200,'The lobby must support email-code sign-in');
const service=await status.json();
assert.equal(service.method,'email-code');
assert.equal(service.emailConfigured,true,'Configure RESEND_API_KEY and ACCOUNT_EMAIL_FROM on the lobby');
accountURL.pathname='/account/v2/profile';
const response = await fetch(accountURL,{...accountRequest,signal:AbortSignal.timeout(8000)});
assert.equal(response.status,401);
assert.equal(response.headers.get('Access-Control-Allow-Origin'),'concrete://game');
const protocols=[PROTOCOL];
if(process.env.CJ_PROBE_SESSION) {
  accountURL.pathname='/account/v2/join';
  const ticket=await fetch(accountURL,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.CJ_PROBE_SESSION},body:'{}'});
  assert.equal(ticket.status,200);
  protocols.push('cj-ticket.'+(await ticket.json()).ticket);
}
const socket=new WebSocket(endpoint,protocols,{origin:'concrete://game',handshakeTimeout:8000});
try {
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Timed out probing lobby')),10000);
    socket.once('error',error=>{clearTimeout(timeout);reject(error);});
    socket.once('message',bytes=>{
      clearTimeout(timeout);
      try {
        assert.equal(protocols.length,2);
        assert.equal(JSON.parse(bytes).type,'welcome');
        resolve();
      } catch(error){reject(error);}
    });
    socket.once('close',code=>{
      clearTimeout(timeout);
      if(protocols.length===1 && code===4401)resolve();
      else reject(Error('Unexpected lobby close '+code));
    });
  });
  console.log(endpoint.origin,protocols.length===1?'requires a signed-in character':'accepted the signed-in character');
} finally {socket.terminate();}
