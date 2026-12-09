"use strict";

/**
 * GET    /api/wallet/member?token=…  – poeng, nivå og wallet-lenker
 * DELETE /api/wallet/member?token=…  – sletter kortet og alle opplysninger
 *
 * Korttokenet er hemmelig og fungerer som innlogging på eget kort.
 */

const { config } = require("../../lib/config");
const {
  json,
  methodNotAllowed,
  clientIp,
  noContent,
  fail,
} = require("../../lib/http");
const store = require("../../lib/store");
const {
  getMemberByCardToken,
  memberSummary,
  deleteMember,
} = require("../../lib/members");
const { applePassUrl } = require("../../lib/apple-pass");
const { deleteObject } = require("../../lib/google-wallet");

function tokenFrom(req) {
  return typeof req.query.token === "string" ? req.query.token : "";
}

function walletLinks(member) {
  return {
    apple: config.apple.configured ? applePassUrl(member) : null,
    google: config.google.configured
      ? `${config.siteUrl}/api/wallet/google/save?token=${encodeURIComponent(member.cardToken)}`
      : null,
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "DELETE") {
    return methodNotAllowed(res, "GET, DELETE");
  }

  try {
    const token = tokenFrom(req);
    if (!token || token.length < 20 || token.length > 120) {
      return json(res, 400, { error: "Kortet mangler eller er ugyldig." });
    }

    const ip = clientIp(req);
    const limit = await store.rateLimit(
      `rl:member:${ip}`,
      config.limits.memberPerIp,
      config.limits.memberWindowSeconds
    );
    if (!limit.allowed) {
      return json(res, 429, { error: "For mange forsøk. Prøv igjen om litt." });
    }

    const member = await getMemberByCardToken(token);
    if (!member) {
      return json(res, 404, { error: "Fant ikke kortet. Ta kontakt, så hjelper vi deg." });
    }

    if (req.method === "DELETE") {
      await Promise.allSettled([deleteObject(member)]);
      await deleteMember(member.id);
      return noContent(res);
    }

    return json(res, 200, {
      member: memberSummary(member),
      wallet: walletLinks(member),
    });
  } catch (error) {
    return fail(res, error);
  }
};
