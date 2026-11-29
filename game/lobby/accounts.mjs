import { readFileSync } from 'node:fs';
import { EYES } from '../dist/human-looks.js';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { tidyPerson } from '../dist/human-designs.js';
import { REBUILD_PRICE, WARDROBE_KEYS } from '../dist/lobby-protocol.js';

const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('hex');
const fail = (status, message) => Object.assign(new Error(message), {status});
const month = 30 * 86400000;

export function openAccounts(path) {
  const catalog=JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url)));
  const dials=new Set(catalog.body.dials.map(row=>row.id));
  const parts=Object.fromEntries(['hair','brows','hat','shoes','top','bottom'].map(key=>
    [key,new Set(['none',...catalog.parts.filter(p=>p.kind===key || p.kind==='garment' && p.slot===key).map(p=>p.id)])]));
  parts.eyes=new Set(EYES);
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash BLOB NOT NULL,
      recovery TEXT NOT NULL, design TEXT, revision INTEGER NOT NULL DEFAULT 0,
      balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0));
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, player INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_player ON sessions(player);`);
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
    return db.prepare('SELECT player FROM sessions WHERE hash=? AND expires>?').get(digest(token),Date.now())?.player;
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
  async function credentials(action, body) {
    const login = String(body.login || '').toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(login)) throw fail(400,'Use 3–24 letters, numbers or underscores for your username.');
    if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128)
      throw fail(400,'Use a password between 12 and 128 characters.');
    if (hashing >= 3) throw fail(429,'Sign-in is busy. Try again in a moment.');
    hashing++;
    try {
      const previous = db.prepare('SELECT * FROM players WHERE login=?').get(login);
      const salt = action === 'login' && previous ? previous.salt : secret();
      const hash = await derive(body.password,salt,64);
      if (action === 'login') {
        if (!previous || !timingSafeEqual(hash,previous.hash) ||
            !db.prepare('SELECT id FROM players WHERE id=? AND salt=?').get(previous.id,salt))
          throw fail(401,'Check your username and password.');
        return session(previous.id);
      }
      if (action === 'recover') {
        if (!previous || typeof body.key !== 'string' || previous.recovery !== digest(body.key))
          throw fail(401,'Check your username and recovery key.');
        const key = secret();
        const result=transaction(()=>{
          const changed = db.prepare('UPDATE players SET hash=?, salt=?, recovery=? WHERE id=? AND recovery=?')
            .run(hash,salt,digest(key),previous.id,previous.recovery);
          if (!changed.changes) throw fail(409,'The recovery key has already been used.');
          db.prepare('DELETE FROM sessions WHERE player=?').run(previous.id);
          return {...session(previous.id), recoveryKey:key};
        });
        revoke(previous.id);
        return result;
      }
      const key = secret();
      return transaction(()=>{
        const added = db.prepare('INSERT INTO players(login,salt,hash,recovery) VALUES (?,?,?,?) ON CONFLICT(login) DO NOTHING')
          .run(login,salt,hash,digest(key));
        if (!added.changes) throw fail(409,'That username is already registered.');
        return {...session(Number(added.lastInsertRowid)), recoveryKey:key};
      });
    } finally { hashing--; }
  }
  async function request(action, body, token) {
    if (['register','login','recover'].includes(action)) return credentials(action,body);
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
      !WARDROBE_KEYS.includes(k) && JSON.stringify(design[k]) !== JSON.stringify(current.design[k])) ? REBUILD_PRICE : 0;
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
  return {request, profile, redeem, identify, onRevoke(callback){disconnected=callback;}, close:()=>db.close(), reward(id, dollars) {
    db.prepare('UPDATE players SET balance=balance+? WHERE id=?').run(dollars,id);
    return profile(id).balance;
  }};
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
      const action = req.url.slice('/account/'.length);
      if (['register','login','recover'].includes(action)) {
        const peer = req.socket.remoteAddress;
        const ip = peer === '127.0.0.1' || peer === '::1' ? req.headers['x-forwarded-for']?.split(',').at(-1)?.trim() || peer : peer;
        const now = Date.now();
        for (const [key,entry] of attempts) if (entry.until<=now) attempts.delete(key);
        const entry = attempts.get(ip) || {count:0,until:now+60000};
        if (++entry.count>12) throw fail(429,'Too many sign-in attempts. Try again in a minute.');
        attempts.set(ip,entry);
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
