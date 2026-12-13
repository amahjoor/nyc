import { readFileSync } from 'node:fs';
import { wearableCatalog } from '../dist/human-catalog.js';
import { EYES } from '../dist/human-looks.js';
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { tidyPerson } from '../dist/human-designs.js';
import { REBUILD_PRICE, WARDROBE_KEYS } from '../dist/lobby-protocol.js';

const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('hex');
const fail = (status, message) => Object.assign(new Error(message), {status});
const month = 30 * 86400000;
const codeLifetime = 10 * 60000;
const usernamePattern = /^[a-z0-9_]{3,24}$/;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const authActions = new Set(['login','register','link-email','reset','verify']);
const clean = value => typeof value === 'string' ? value.trim() : '';
function validEmail(value) {
  if (value.length>254 || !emailPattern.test(value)) return false;
  const [local]=value.split('@');
  return !local.startsWith('.') && !local.endsWith('.') && !local.includes('..');
}
function emailAddress(value) {
  const email=clean(value);
  if (!validEmail(email)) throw fail(400,'Enter a valid email address.');
  return email;
}
function username(value) {
  const login=clean(value).toLowerCase();
  if (!usernamePattern.test(login)) throw fail(400,'Use 3–24 letters, numbers or underscores for your username.');
  return login;
}
function password(body, confirm=false) {
  if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128)
    throw fail(400,'Use a password between 12 and 128 characters.');
  if (confirm && body.password !== body.confirmPassword) throw fail(400,'Passwords do not match.');
  return body.password;
}

export function openAccounts(path, {sendCode, now=Date.now}={}) {
  const catalog=JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url)));
  const dials=new Set(catalog.body.dials.map(row=>row.id));
  const styles=wearableCatalog(catalog.parts);
  const parts=Object.fromEntries(['hair','brows','hat','shoes','top','bottom'].map(key=>
    [key,new Set(['none',...styles.filter(p=>p.kind===key || p.kind==='garment' && p.slot===key).map(p=>p.id)])]));
  parts.eyes=new Set(EYES);
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL,
      recovery TEXT NOT NULL, design TEXT, revision INTEGER NOT NULL DEFAULT 0,
      balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0), email TEXT COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, player INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_player ON sessions(player);`);
  if (!db.prepare('PRAGMA table_info(players)').all().some(column=>column.name==='email'))
    db.exec('ALTER TABLE players ADD COLUMN email TEXT COLLATE NOCASE');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS players_email ON players(email) WHERE email IS NOT NULL');
  const byLogin = db.prepare('SELECT id, email, salt, hash, recovery FROM players WHERE login=?');
  const byEmail = db.prepare('SELECT id, email, salt, hash FROM players WHERE email=?');
  const profile = id => {
    const row = db.prepare('SELECT design, revision, balance FROM players WHERE id=?').get(id);
    return {...row, design: JSON.parse(row.design)};
  };
  function transaction(write) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result=write();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function session(id) {
    const token = secret();
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), id, Date.now()+month);
    return {token, ...profile(id)};
  }
  function identify(token) {
    if (!/^[a-f0-9]{64}$/.test(token || '')) return null;
    return db.prepare(`SELECT player FROM sessions JOIN players ON players.id=sessions.player
      WHERE sessions.hash=? AND expires>? AND email IS NOT NULL`).get(digest(token),Date.now())?.player;
  }
  const tickets = new Map();
  let disconnected=()=>{};
  function revoke(id) {
    for(const [key,entry] of tickets)if(entry.id===id)tickets.delete(key);
    disconnected(id);
  }
  function redeem(ticket) {
    const entry = tickets.get(ticket);
    tickets.delete(ticket);
    return entry?.expires > Date.now() ? entry.id : null;
  }
  let hashing = 0;
  async function hashPassword(value,salt) {
    if (hashing >= 3) throw fail(429,'Sign-in is busy. Try again in a moment.');
    hashing++;
    try {return await derive(value,salt,64);}
    finally {hashing--;}
  }
  const challenges = new Map(), deliveries = new Map();
  const codeSecret = randomBytes(32);
  const codeHash = (id,code) => createHmac('sha256',codeSecret).update(id+code).digest();
  const expiredCode = () => fail(400,'That code is invalid or expired. Check it or go back to request a new code.');
  const duplicateAccount = () => fail(409,'That username or email is already in use. Try signing in.');
  function purge(entries,time) {
    for (const [key,entry] of entries) if (entry.expires<=time) entries.delete(key);
  }
  async function startChallenge(action,email,details) {
    if (!sendCode) throw fail(503,'Email verification is unavailable. Try again later.');
    const time=now(), expires=time+codeLifetime, challenge=secret(), reset=action==='reset';
    purge(challenges,time);
    purge(deliveries,time);
    const address=action+':'+digest(email.toLowerCase());
    const quota=deliveries.get(address);
    if (challenges.size>=4096 || deliveries.size>=4096 || quota?.count>=5) {
      if (reset) return {challenge};
      throw fail(429,'Too many email code requests. Try again in a few minutes.');
    }
    deliveries.set(address,{count:(quota?.count || 0)+1,expires:quota?.expires || expires});
    if (!details) return {challenge};
    const code=String(randomInt(100000000)).padStart(8,'0');
    challenges.set(challenge,{action,...details,expires,hash:codeHash(challenge,code),attempts:5});
    const delivery=Promise.resolve().then(()=>sendCode({email,code,action})).catch(()=>{
      challenges.delete(challenge);
      if (reset) {
        console.error('Could not deliver an account password reset email.');
        return;
      }
      throw fail(503,'Could not send the email code. Try again in a moment.');
    });
    if (!reset) await delivery;
    return {challenge};
  }
  async function startLogin(body) {
    const login=clean(body.login).toLowerCase();
    const player=validEmail(login) ? byEmail.get(login) : usernamePattern.test(login) ? byLogin.get(login) : null;
    const hash=await hashPassword(password(body),player?.salt || secret());
    if (!player || !timingSafeEqual(hash,player.hash)) throw fail(401,'Check your email or username and password.');
    if (!player.email) return {needsEmail:true};
    return startChallenge('login',player.email,{id:player.id,salt:player.salt});
  }
  async function startRegistration(action,body) {
    const login=username(body.login), email=emailAddress(body.email), value=password(body,true);
    const player=action==='link-email' ? byLogin.get(login) : null;
    if (action==='link-email') {
      const key=clean(body.key).toLowerCase();
      if (!player || player.email || !/^[a-f0-9]{64}$/.test(key) ||
          !timingSafeEqual(Buffer.from(player.recovery,'hex'),Buffer.from(digest(key),'hex')))
        throw fail(401,'Check your existing username and recovery key.');
    }
    const salt=secret(), passwordHash=await hashPassword(value,salt);
    return startChallenge(action,email,{login,email,salt,passwordHash,id:player?.id,legacySalt:player?.salt});
  }
  function startReset(body) {
    const email=emailAddress(body.email), player=byEmail.get(email);
    return startChallenge('reset',player?.email || email,player && {id:player.id,salt:player.salt});
  }
  async function verify(body) {
    const id=clean(body.challenge), code=clean(body.code), entry=challenges.get(id);
    if (!entry || entry.expires<=now()) {
      challenges.delete(id);
      throw expiredCode();
    }
    if (!/^[0-9]{8}$/.test(code) || !timingSafeEqual(entry.hash,codeHash(id,code))) {
      if (--entry.attempts===0) challenges.delete(id);
      throw expiredCode();
    }
    let salt=entry.salt, hash=entry.passwordHash;
    if (entry.action==='reset') {
      salt=secret();
      hash=await hashPassword(password(body,true),salt);
      if (challenges.get(id)!==entry || entry.expires<=now()) throw expiredCode();
    }
    challenges.delete(id);
    if (entry.action==='register') return transaction(()=>{
      const added=db.prepare(`INSERT INTO players(login,email,salt,hash,recovery) VALUES (?,?,?,?,'')
        ON CONFLICT DO NOTHING`).run(entry.login,entry.email,entry.salt,entry.passwordHash);
      if (!added.changes) throw duplicateAccount();
      return session(Number(added.lastInsertRowid));
    });
    if (entry.action==='login') {
      if (!db.prepare('SELECT id FROM players WHERE id=? AND salt=?').get(entry.id,entry.salt)) throw expiredCode();
      return session(entry.id);
    }
    const linking=entry.action==='link-email';
    const result=transaction(()=>{
      if (linking && byEmail.get(entry.email)) throw duplicateAccount();
      const changed=linking
        ? db.prepare(`UPDATE players SET email=?, salt=?, hash=?, recovery='' WHERE id=? AND salt=? AND email IS NULL`)
          .run(entry.email,salt,hash,entry.id,entry.legacySalt)
        : db.prepare('UPDATE players SET salt=?, hash=? WHERE id=? AND salt=?').run(salt,hash,entry.id,entry.salt);
      if (!changed.changes) throw expiredCode();
      db.prepare('DELETE FROM sessions WHERE player=?').run(entry.id);
      return linking ? session(entry.id) : {passwordReset:true};
    });
    revoke(entry.id);
    return result;
  }
  async function request(action, body, token) {
    if (action==='status') return {method:'email-code',emailConfigured:typeof sendCode==='function'};
    if (action==='login') return startLogin(body);
    if (action==='register' || action==='link-email') return startRegistration(action,body);
    if (action==='reset') return startReset(body);
    if (action==='verify') return verify(body);
    const id = identify(token);
    if (!id) throw fail(401,'Sign in to play online.');
    if (action === 'profile') return profile(id);
    if (action === 'logout') {
      db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(token));
      revoke(id);
      return {};
    }
    const current = profile(id);
    if (action === 'join') {
      if (!current.design) throw fail(409,'Finish creating your character first.');
      const ticket = secret();
      for (const [key,entry] of tickets) if (entry.expires <= Date.now() || entry.id === id) tickets.delete(key);
      tickets.set(ticket,{id,expires:Date.now()+30000});
      return {ticket};
    }
    if (action !== 'save') throw fail(404,'Unknown account action.');
    if (body.revision !== current.revision) throw fail(409,'Your character changed. Reopen the studio to see the latest version.');
    if (body.design?.v !== 2 || JSON.stringify(body.design).length > 16000) throw fail(400,'Invalid character design.');
    const design = tidyPerson(body.design);
    if(Object.entries(parts).some(([slot,options])=>!options.has(design[slot])) ||
       Object.keys(design.dials).some(key=>!dials.has(key))) throw fail(400,'Choose a design from the character catalog.');
    design.dials = Object.fromEntries(Object.entries(design.dials).sort(([a],[b])=>a.localeCompare(b)));
    const cost = current.design && Object.keys({...current.design,...design}).some(k =>
      !WARDROBE_KEYS.includes(k) && !(body.service==='haircut' && (k==='hair' || k==='hairColour')) &&
      JSON.stringify(design[k]) !== JSON.stringify(current.design[k])) ? REBUILD_PRICE : 0;
    if (cost && body.acceptPrice !== cost) throw fail(400,'Confirm the rebuild price before saving.');
    if (current.balance < cost) throw fail(409,'You need $100,000 in online cash to rebuild.');
    const serialized = JSON.stringify(design);
    if (serialized !== JSON.stringify(current.design)) {
      const changed = db.prepare('UPDATE players SET design=?, revision=revision+1, balance=balance-? WHERE id=? AND revision=? AND balance>=?')
        .run(serialized,cost,id,current.revision,cost);
      if (!changed.changes) throw fail(409,'Reopen the studio to refresh your character and balance.');
    }
    return profile(id);
  }
  const addCash=db.prepare('UPDATE players SET balance=balance+? WHERE id=? RETURNING balance');
  function reward(id,dollars){return addCash.get(dollars,id).balance;}
  function rewardCrew(credits){
    return transaction(()=>new Map(Array.from(credits,([id,dollars])=>[id,reward(id,dollars)])));
  }
  return {request,profile,redeem,identify,reward,rewardCrew,onRevoke(callback){disconnected=callback;},close:()=>db.close()};
}

export function accountRoutes(accounts, allowedOrigins, updated) {
  const attempts = new Map();
  return async (req,res) => {
    const origin = req.headers.origin;
    const headers = {'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
    function reply(status,data) {res.writeHead(status,headers); res.end(JSON.stringify(data));}
    if (origin && !allowedOrigins.has(origin)) return reply(403,{error:'Unrecognized game origin.'});
    if (origin) headers['Access-Control-Allow-Origin']=origin;
    if (req.method === 'OPTIONS') {
      headers['Access-Control-Allow-Methods']='POST, OPTIONS';
      headers['Access-Control-Allow-Headers']='Authorization, Content-Type';
      return reply(204,null);
    }
    if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json')
      return reply(400,{error:'Expected a JSON request.'});
    try {
      // Keep the original routes for existing clients. A v2 signup can never create
      // a recovery-key account if the host rolls back between the status check and signup.
      const action = req.url.slice('/account/'.length).replace(/^v2\//,'');
      if (authActions.has(action)) {
        const peer = req.socket.remoteAddress;
        const ip = peer === '127.0.0.1' || peer === '::1' ? req.headers['x-forwarded-for']?.split(',').at(-1)?.trim() || peer : peer;
        const now = Date.now();
        for (const [key,entry] of attempts) if (entry.until<=now) attempts.delete(key);
        const key=(action==='verify'?'verify:':'start:')+ip;
        const entry = attempts.get(key) || {count:0,until:now+60000};
        if (++entry.count>(action==='verify'?30:12)) throw fail(429,'Too many sign-in attempts. Try again in a minute.');
        attempts.set(key,entry);
      }
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length>20000) throw fail(413,'Account request too large.');
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks)); } catch {}
      if (!data || typeof data!=='object' || Array.isArray(data)) throw fail(400,'Invalid account request.');
      const token = req.headers.authorization?.replace(/^Bearer /,'');
      const result = await accounts.request(action,data,token);
      if (action === 'save') updated(accounts.identify(token),result);
      reply(200,result);
    } catch (error) {
      reply(error.status || 500,{error:error.status ? error.message : 'The account service is unavailable.'});
    }
  };
}
