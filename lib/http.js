"use strict";

/** Små hjelpere for Vercel-funksjonene (Node-runtime). */

const crypto = require("node:crypto");
const { config } = require("./config");

const BODY_LIMIT = 64 * 1024;

function baseHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.setHeader("Cache-Control", "no-store");
}

function json(res, status, data) {
  if (res.writableEnded) return;
  baseHeaders(res);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

function text(res, status, message) {
  if (res.writableEnded) return;
  baseHeaders(res);
  res.statusCode = status;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(message);
}

function methodNotAllowed(res, allowed) {
  res.setHeader("Allow", allowed);
  json(res, 405, { error: "Metoden er ikke støttet." });
}

function noContent(res) {
  if (res.writableEnded) return;
  baseHeaders(res);
  res.statusCode = 204;
  res.end();
}

function redirect(res, location) {
  baseHeaders(res);
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.end();
}

function parseJSON(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function readBody(req) {
  if (req.body !== undefined) {
    let raw;
    try {
      raw = req.body;
    } catch {
      throw new BodyError("Ugyldig JSON.");
    }
    const parsed = parseJSON(raw);
    if (parsed === null) throw new BodyError("Ugyldig JSON.");
    return parsed;
  }

  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new BodyError("Forespørselen er for stor.");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  const parsed = parseJSON(Buffer.concat(chunks).toString("utf8"));
  if (parsed === null) throw new BodyError("Ugyldig JSON.");
  return parsed;
}

class BodyError extends Error {}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length) return String(forwarded[0]).trim();
  return (req.socket && req.socket.remoteAddress) || "ukjent";
}

function safeEqual(left, right) {
  const a = typeof left === "string" ? left : "";
  const b = typeof right === "string" ? right : "";
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Beskytter ansatt-endepunktene. Tom nøkkel = endepunktet er avslått. */
function requireStaff(req, res) {
  const key = req.headers["x-staff-key"];
  if (!config.staff.configured) {
    json(res, 503, { error: "Ansatt-API-et er ikke konfigurert (STAFF_API_KEY mangler)." });
    return false;
  }
  if (!safeEqual(key, config.staff.key)) {
    json(res, 401, { error: "Ugyldig ansattnøkkel." });
    return false;
  }
  return true;
}

function fail(res, error) {
  if (error instanceof BodyError) {
    json(res, 400, { error: error.message });
    return;
  }
  console.error("[sjobua]", error && error.stack ? error.stack : error);
  json(res, 500, { error: "Noe gikk galt. Prøv igjen om litt." });
}

module.exports = {
  json,
  text,
  methodNotAllowed,
  noContent,
  redirect,
  readBody,
  clientIp,
  safeEqual,
  requireStaff,
  baseHeaders,
  fail,
  BodyError,
};
