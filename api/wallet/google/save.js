"use strict";

/** GET /api/wallet/google/save?token=… – sender brukeren til Google Wallet. */

const { config } = require("../../../lib/config");
const {
  text,
  methodNotAllowed,
  redirect,
  fail,
  clientIp,
} = require("../../../lib/http");
const store = require("../../../lib/store");
const { getMemberByCardToken } = require("../../../lib/members");
const { saveUrl } = require("../../../lib/google-wallet");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, "GET");

  try {
    if (!config.google.configured) {
      return text(
        res,
        503,
        "Google Wallet er ikke konfigurert for Sjøbua ennå. Bruk medlemsnummeret i kassen så lenge."
      );
    }

    const limit = await store.rateLimit(
      `rl:google:${clientIp(req)}`,
      config.limits.googlePerIp,
      config.limits.googleWindowSeconds
    );
    if (!limit.allowed) return text(res, 429, "For mange forsøk. Prøv igjen om litt.");

    const token = typeof req.query.token === "string" ? req.query.token : "";
    const member = await getMemberByCardToken(token);
    if (!member) {
      return text(res, 404, "Fant ikke kortet. Ta kontakt på 405 65 550.");
    }

    const url = await saveUrl(member);
    return redirect(res, url);
  } catch (error) {
    console.error("[sjobua] Google save feilet:", error.message);
    return fail(res, error);
  }
};
