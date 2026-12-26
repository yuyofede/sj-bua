"use strict";

/**
 * Apple Wallet Web Service.
 *
 * Passen peker til /api/wallet/apple, og Apple legger selv til:
 *   POST   /v1/devices/{device}/registrations/{passType}/{serial}
 *   DELETE /v1/devices/{device}/registrations/{passType}/{serial}
 *   GET    /v1/devices/{device}/registrations/{passType}?passesUpdatedSince=…
 *   GET    /v1/passes/{passType}/{serial}
 *   POST   /v1/log
 *
 * vercel.json sender /api/wallet/apple/v1/* til denne filen med stien i
 * ?path=, slik at vi ikke er avhengige av dynamiske filnavn.
 * Alt krever passens authenticationToken, enten som
 * «Authorization: ApplePass …» (Apple) eller ?token= (nedlasting).
 */

const { config } = require("../../lib/config");
const {
  json,
  methodNotAllowed,
  readBody,
  safeEqual,
  BodyError,
} = require("../../lib/http");
const store = require("../../lib/store");
const { getMember, getMemberByAppleToken } = require("../../lib/members");
const { buildPassBuffer } = require("../../lib/apple-pass");

const SERIAL_RE = /^SJB-[A-Z0-9]{6}$/;
const DEVICE_RE = /^[A-Za-z0-9._-]{4,128}$/;
const PUSH_RE = /^[A-Za-z0-9+/=_-]{16,220}$/;

function segments(req) {
  const raw = req.query && req.query.path;
  if (Array.isArray(raw)) {
    return raw.flatMap((part) => String(part).split("/")).filter(Boolean);
  }
  if (typeof raw === "string" && raw) {
    return raw.split("/").filter(Boolean);
  }
  // Direkte kall uten rewrite (f.eks. lokal test): les stien fra URL-en.
  const url = new URL(req.url || "/", "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean);
  const index = parts.lastIndexOf("apple");
  return index === -1 ? [] : parts.slice(index + 1);
}

function requestToken(req) {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("ApplePass ")) {
    return header.slice("ApplePass ".length).trim();
  }
  const token = req.query.token;
  return typeof token === "string" ? token : "";
}

async function memberFor(serial, token) {
  if (!SERIAL_RE.test(serial || "") || !token) return null;
  const member = await getMember(serial);
  if (!member) return null;
  return safeEqual(token, member.appleToken) ? member : null;
}

function empty(res, status) {
  res.statusCode = status;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end();
}

async function downloadPass(req, res, serial) {
  const token = requestToken(req);
  const member = await memberFor(serial, token);
  if (!member) return empty(res, 401);

  const buffer = await buildPassBuffer(member);
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/vnd.apple.pkpass");
  res.setHeader("Content-Disposition", 'attachment; filename="sjobua-kortet.pkpass"');
  res.setHeader("Content-Length", String(buffer.length));
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(buffer);
}

async function registerDevice(req, res, deviceId, serial) {
  const token = requestToken(req);
  const member = await memberFor(serial, token);
  if (!member) return empty(res, 401);
  if (!DEVICE_RE.test(deviceId)) return empty(res, 400);

  const body = await readBody(req);
  const pushToken = String(body.pushToken || "");
  if (!PUSH_RE.test(pushToken)) return empty(res, 400);

  const key = `apple:device:${deviceId}:${serial}`;
  const existing = await store.getJSON(key);

  await store.setJSON(key, {
    pushToken,
    platform: "apple",
    updatedAt: Date.now(),
  });
  await store.sadd(`apple:devices:${serial}`, deviceId);

  return empty(res, existing ? 200 : 201);
}

async function unregisterDevice(req, res, deviceId, serial) {
  const token = requestToken(req);
  const member = await memberFor(serial, token);
  if (!member) return empty(res, 401);

  await store.del(`apple:device:${deviceId}:${serial}`);
  await store.srem(`apple:devices:${serial}`, deviceId);
  return empty(res, 200);
}

async function listUpdates(req, res, deviceId, serial) {
  const token = requestToken(req);
  const member = await getMemberByAppleToken(token);
  if (!member || (serial && member.id !== serial)) return empty(res, 401);
  if (!DEVICE_RE.test(deviceId)) return empty(res, 400);

  const since = Number(req.query.passesUpdatedSince || 0);
  if (Number.isFinite(since) && since > 0 && since >= member.updatedAt) {
    return empty(res, 204);
  }

  const deviceIds = await store.smembers(`apple:devices:${member.id}`);
  const serialNumbers = [];
  for (const id of deviceIds) {
    const record = await store.getJSON(`apple:device:${id}:${member.id}`);
    if (record && record.pushToken) serialNumbers.push(member.id);
  }

  if (!serialNumbers.length) return empty(res, 204);

  return json(res, 200, {
    serialNumbers: [...new Set(serialNumbers)],
    lastUpdated: String(member.updatedAt),
  });
}

module.exports = async function handler(req, res) {
  try {
    const parts = segments(req);
    const method = req.method || "GET";

    // POST /v1/log – Apple sender feillogg her. Vi svarer bare 200.
    if (parts[0] === "v1" && parts[1] === "log") {
      if (method !== "POST") return methodNotAllowed(res, "POST");
      return empty(res, 200);
    }

    // GET /v1/passes/{passType}/{serial}
    if (parts[0] === "v1" && parts[1] === "passes" && parts.length === 4) {
      if (method !== "GET") return methodNotAllowed(res, "GET");
      if (parts[2] !== config.apple.passTypeId) return empty(res, 404);
      return downloadPass(req, res, parts[3]);
    }

    // .../v1/devices/{device}/registrations/{passType}[/{serial}]
    if (
      parts[0] === "v1" &&
      parts[1] === "devices" &&
      parts[3] === "registrations"
    ) {
      const deviceId = parts[2];
      const passTypeId = parts[4];
      const serial = parts[5];

      if (passTypeId !== config.apple.passTypeId) return empty(res, 404);

      if (serial) {
        if (method === "POST") return registerDevice(req, res, deviceId, serial);
        if (method === "DELETE") return unregisterDevice(req, res, deviceId, serial);
        return methodNotAllowed(res, "POST, DELETE");
      }

      if (method === "GET") return listUpdates(req, res, deviceId, serial);
      return methodNotAllowed(res, "GET");
    }

    return empty(res, 404);
  } catch (error) {
    if (error instanceof BodyError) {
      return empty(res, 400);
    }
    if (error && error.code === "APPLE_NOT_CONFIGURED") {
      return empty(res, 503);
    }
    console.error("[sjobua] Apple web service feilet:", error && error.stack ? error.stack : error);
    // Apple forventer en status, ikke en HTML-side.
    return empty(res, 500);
  }
};
