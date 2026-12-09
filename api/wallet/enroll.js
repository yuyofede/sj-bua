"use strict";

/** POST /api/wallet/enroll – oppretter et medlem og returnerer wallet-lenker. */

const { config } = require("../../lib/config");
const {
  json,
  methodNotAllowed,
  readBody,
  clientIp,
  fail,
} = require("../../lib/http");
const store = require("../../lib/store");
const {
  MemberError,
  createMember,
  memberSummary,
} = require("../../lib/members");
const { applePassUrl } = require("../../lib/apple-pass");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanName(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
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
  if (req.method !== "POST") return methodNotAllowed(res, "POST");

  try {
    const body = await readBody(req);
    const firstName = cleanName(body.firstName);
    const lastName = cleanName(body.lastName);
    const email = String(body.email || "").trim().toLowerCase();

    if (!firstName || !lastName) {
      return json(res, 400, { error: "Fyll inn fornavn og etternavn." });
    }
    if (!EMAIL_RE.test(email) || email.length > 160) {
      return json(res, 400, { error: "Fyll inn en gyldig e-postadresse." });
    }
    if (body.consent !== true) {
      return json(res, 400, {
        error: "Du må godta personvernerklæringen for å lage kortet.",
      });
    }

    if (!config.storage.configured && !config.storage.allowMemory) {
      return json(res, 503, {
        error: "Kortet er ikke aktivert ennå. Ring oss på 405 65 550, så hjelper vi deg.",
      });
    }

    const ip = clientIp(req);
    const limit = await store.rateLimit(
      `rl:enroll:${ip}`,
      config.limits.enrollPerIp,
      config.limits.enrollWindowSeconds
    );
    if (!limit.allowed) {
      return json(res, 429, {
        error: "For mange forsøk. Vent noen minutter og prøv igjen.",
      });
    }

    const member = await createMember({ firstName, lastName, email });
    const summary = memberSummary(member);

    return json(res, 201, {
      member: summary,
      wallet: walletLinks(member),
    });
  } catch (error) {
    if (error instanceof MemberError && error.code === "EMAIL_EXISTS") {
      return json(res, 409, {
        error:
          "E-posten er allerede registrert på et kort. Bruk «Se poengene dine» eller ta kontakt, så hjelper vi deg.",
        code: "EMAIL_EXISTS",
      });
    }
    return fail(res, error);
  }
};
