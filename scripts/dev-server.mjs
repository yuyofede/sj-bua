#!/usr/bin/env node
/**
 * Lokal demodrift uten kontoer eller avhengigheter.
 *
 *   npm run demo
 *   → http://127.0.0.1:8000
 *
 * Serverer nettsiden og kjører api/-funksjonene med minnelager
 * (ALLOW_MEMORY_STORE=1), slik at påmelding, poeng og sletting kan prøves i
 * nettleseren. Data forsvinner når prosessen stoppes. Wallet-knappene krever
 * egne nøkler og vises ikke her. Kun for lokal testing.
 */

import http from "node:http";
import path from "node:path";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 8000);
const HOST = "127.0.0.1";
const STAFF_KEY = process.env.STAFF_API_KEY || "lokal-demo";

process.env.ALLOW_MEMORY_STORE = "1";
process.env.SITE_URL = process.env.SITE_URL || `http://${HOST}:${PORT}`;
process.env.STAFF_API_KEY = STAFF_KEY;

const require = createRequire(import.meta.url);
const handlers = {
  "/api/wallet/status": require("../api/wallet/status.js"),
  "/api/wallet/enroll": require("../api/wallet/enroll.js"),
  "/api/wallet/member": require("../api/wallet/member.js"),
  "/api/wallet/pass": require("../api/wallet/pass.js"),
  "/api/wallet/apple": require("../api/wallet/apple.js"),
  "/api/wallet/google/save": require("../api/wallet/google/save.js"),
  "/api/staff/points": require("../api/staff/points.js"),
  "/api/staff/menu": require("../api/staff/menu.js"),
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

const BLOCKED = ["node_modules", "scripts", "lib", "api", "wallet"];

function queryFrom(searchParams) {
  const query = {};
  for (const [key, value] of searchParams) {
    if (key in query) {
      query[key] = Array.isArray(query[key])
        ? [...query[key], value]
        : [query[key], value];
    } else {
      query[key] = value;
    }
  }
  return query;
}

function apiHandler(pathname) {
  if (handlers[pathname]) return handlers[pathname];
  if (pathname.startsWith("/api/wallet/apple/v1/")) return handlers["/api/wallet/apple"];
  return null;
}

async function serveStatic(pathname, req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    res.end("Metoden er ikke støttet.");
    return;
  }

  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    res.statusCode = 400;
    res.end("Ugyldig sti.");
    return;
  }

  const segments = relative.split("/").filter(Boolean);
  if (
    segments.some(
      (part) =>
        part.startsWith(".") ||
        BLOCKED.includes(part) ||
        part === "package.json" ||
        part === "package-lock.json" ||
        part === "vercel.json"
    )
  ) {
    res.statusCode = 404;
    res.end("Fant ikke filen.");
    return;
  }

  let filePath = path.resolve(ROOT, segments.join(path.sep));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.statusCode = 403;
    res.end("Ikke tilgang.");
    return;
  }

  try {
    let info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, "index.html");
      info = await stat(filePath);
    }
    if (!info.isFile()) throw new Error("ikke fil");
  } catch {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Fant ikke filen.");
    return;
  }

  const data = await readFile(filePath);
  res.statusCode = 200;
  res.setHeader("Content-Type", MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream");
  res.setHeader("Content-Length", String(data.length));
  res.setHeader("Cache-Control", "no-cache");
  res.end(req.method === "HEAD" ? undefined : data);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = url.pathname;

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    const handler = apiHandler(pathname);
    if (!handler) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Ukjent API-sti." }));
      return;
    }
    req.query = queryFrom(url.searchParams);
    try {
      await handler(req, res);
    } catch (error) {
      console.error("[demo]", error);
      if (!res.writableEnded) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: "Noe gikk galt i demodriften." }));
      }
    }
    return;
  }

  try {
    await serveStatic(pathname, req, res);
  } catch (error) {
    console.error("[demo]", error);
    if (!res.writableEnded) {
      res.statusCode = 500;
      res.end("Serverfeil.");
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Sjøbua demo: http://${HOST}:${PORT}/`);
  console.log(`Minnelager er aktivert; data forsvinner når serveren stoppes.`);
  console.log(`Ansattnøkkel for lokale curl-kall: ${STAFF_KEY}`);
  console.log(
    `Legg til poeng:\n  curl -X POST http://${HOST}:${PORT}/api/staff/points \\\n` +
      `    -H "x-staff-key: ${STAFF_KEY}" -H "content-type: application/json" \\\n` +
      `    -d '{"memberId":"SJB-XXXXXX","amountNok":250}'`
  );
});
