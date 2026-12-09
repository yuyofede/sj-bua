"use strict";

/**
 * Tynn klient for Redis over REST (Upstash, som også er lagringen Vercel
 * anbefaler via Marketplace). Ingen avhengigheter: alt går over fetch.
 *
 * Uten konfigurert lagring brukes en prosesslokal Map. Det er greit for
 * lokal utvikling og tester, men data forsvinner når funksjonen kaldstartes.
 * I produksjon nekter API-et å lagre med mindre Redis er satt opp.
 */

const { config } = require("./config");

const memory = new Map();
const memorySets = new Map();

function memoryGet(key) {
  const entry = memory.get(key);
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  return entry.value;
}

function memorySet(key, value, ttlSeconds) {
  memory.set(key, {
    value: String(value),
    expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : 0,
  });
}

function memorySetIfAbsent(key, value) {
  if (memoryGet(key) !== null) return false;
  memorySet(key, value);
  return true;
}

function memoryIncr(key) {
  const next = Number(memoryGet(key) || 0) + 1;
  memorySet(key, String(next));
  return next;
}

function memoryExpire(key, seconds) {
  const entry = memory.get(key);
  if (!entry) return 0;
  entry.expiresAt = Date.now() + seconds * 1000;
  return 1;
}

function memorySadd(key, member) {
  let set = memorySets.get(key);
  if (!set) {
    set = new Set();
    memorySets.set(key, set);
  }
  const before = set.size;
  set.add(String(member));
  return set.size > before ? 1 : 0;
}

function memorySrem(key, member) {
  const set = memorySets.get(key);
  if (!set) return 0;
  return set.delete(String(member)) ? 1 : 0;
}

function memorySmembers(key) {
  return [...(memorySets.get(key) || [])];
}

async function command(args, ttlSeconds) {
  if (!config.storage.configured) {
    const [verb, key, value] = args;
    switch (String(verb).toUpperCase()) {
      case "GET":
        return memoryGet(key);
      case "SET":
        memorySet(key, value, ttlSeconds);
        return "OK";
      case "DEL":
        memory.delete(key);
        return 1;
      case "INCR":
        return memoryIncr(key);
      case "EXPIRE":
        return memoryExpire(key, Number(value));
      case "SADD":
        return memorySadd(key, value);
      case "SREM":
        return memorySrem(key, value);
      case "SMEMBERS":
        return memorySmembers(key);
      default:
        throw new Error(`Ukjent Redis-kommando: ${verb}`);
    }
  }

  const response = await fetch(config.storage.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.storage.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Lagringstjenesten svarte ${response.status}`);
  }

  const payload = await response.json();
  if (payload && payload.error) {
    throw new Error(`Lagringstjenesten: ${payload.error}`);
  }
  return payload ? payload.result : null;
}

async function get(key) {
  const value = await command(["GET", key]);
  return value === null || value === undefined ? null : String(value);
}

async function getJSON(key) {
  const value = await get(key);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function set(key, value, ttlSeconds) {
  const args = ttlSeconds
    ? ["SET", key, value, "EX", String(ttlSeconds)]
    : ["SET", key, value];
  await command(args, ttlSeconds);
}

async function setJSON(key, value, ttlSeconds) {
  await set(key, JSON.stringify(value), ttlSeconds);
}

async function setIfAbsent(key, value) {
  if (!config.storage.configured) return memorySetIfAbsent(key, value);

  const result = await command(["SET", key, value, "NX"]);
  return result === "OK";
}

async function del(key) {
  return command(["DEL", key]);
}

async function incr(key) {
  return Number(await command(["INCR", key]));
}

async function incrBy(key, delta) {
  if (!config.storage.configured) {
    const next = Number(memoryGet(key) || 0) + Number(delta);
    memorySet(key, String(next));
    return next;
  }
  return Number(await command(["INCRBY", key, String(delta)]));
}

async function expire(key, seconds) {
  return command(["EXPIRE", key, seconds]);
}

async function sadd(key, member) {
  return command(["SADD", key, member]);
}

async function srem(key, member) {
  return command(["SREM", key, member]);
}

async function smembers(key) {
  const members = await command(["SMEMBERS", key]);
  return Array.isArray(members) ? members.map(String) : [];
}

/**
 * Enkel teller per IP. Brukes for å hindre at påmeldingsskjemaet brukes til
 * å fylle lagringen med falske medlemmer.
 */
async function rateLimit(key, limit, windowSeconds) {
  const count = await incr(key);
  if (count === 1) await expire(key, windowSeconds);
  return { allowed: count <= limit, count, limit };
}

module.exports = {
  get,
  getJSON,
  set,
  setJSON,
  setIfAbsent,
  del,
  incr,
  incrBy,
  expire,
  sadd,
  srem,
  smembers,
  rateLimit,
};
