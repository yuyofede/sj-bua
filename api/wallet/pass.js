"use strict";

/**
 * GET /api/wallet/pass?token=… – laster ned .pkpass.
 *
 * Brukes av «Legg i Apple Wallet»-knappen. Apple sitt eget web service-kall
 * går via /api/wallet/apple, men nettleseren kan ikke sende ApplePass-headeren,
 * så nedlastingen har tokenet i query-strengen.
 */

const { config } = require("../../lib/config");
const {
  text,
  methodNotAllowed,
  fail,
  clientIp,
} = require("../../lib/http");
const store = require("../../lib/store");
const {
  getMemberByAppleToken,
  getMemberByCardToken,
} = require("../../lib/members");
const { buildPassBuffer } = require("../../lib/apple-pass");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, "GET");

  try {
    const limit = await store.rateLimit(
      `rl:pass:${clientIp(req)}`,
      config.limits.passPerIp,
      config.limits.passWindowSeconds
    );
    if (!limit.allowed) return text(res, 429, "For mange forsøk. Prøv igjen om litt.");

    const token = typeof req.query.token === "string" ? req.query.token : "";
    if (!token) return text(res, 400, "Kortet mangler token.");

    const member =
      (await getMemberByAppleToken(token)) || (await getMemberByCardToken(token));
    if (!member) return text(res, 404, "Fant ikke kortet.");

    const buffer = await buildPassBuffer(member);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/vnd.apple.pkpass");
    res.setHeader("Content-Disposition", 'attachment; filename="sjobua-kortet.pkpass"');
    res.setHeader("Content-Length", String(buffer.length));
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(buffer);
  } catch (error) {
    if (error && error.code === "APPLE_NOT_CONFIGURED") {
      return text(
        res,
        503,
        "Apple Wallet er ikke konfigurert for Sjøbua ennå. Bruk medlemsnummeret i kassen så lenge."
      );
    }
    return fail(res, error);
  }
};
