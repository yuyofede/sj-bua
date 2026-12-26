"use strict";

/**
 * POST /api/staff/points
 * Header: x-staff-key
 * Body:   { memberId, amountNok }        – legg til poeng for et kjøp
 *         { memberId, redeemPoints }     – trekk fra poeng ved innløsning
 *
 * Eksempel:
 *   curl -X POST https://sj-bua.vercel.app/api/staff/points \
 *     -H "x-staff-key: $STAFF_API_KEY" -H "content-type: application/json" \
 *     -d '{"memberId":"SJB-ABC123","amountNok":845}'
 */

const { config } = require("../../lib/config");
const {
  json,
  methodNotAllowed,
  readBody,
  requireStaff,
  fail,
  clientIp,
} = require("../../lib/http");
const store = require("../../lib/store");
const {
  MemberError,
  getMember,
  addPoints,
  saveMember,
  pointsForAmount,
  memberSummary,
} = require("../../lib/members");
const { notifyMember } = require("../../lib/notify");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");

  try {
    const limit = await store.rateLimit(
      `rl:staff:${clientIp(req)}`,
      config.limits.staffPerIp,
      config.limits.staffWindowSeconds
    );
    if (!limit.allowed) {
      return json(res, 429, { error: "For mange forsøk. Vent litt og prøv igjen." });
    }
  } catch (error) {
    return fail(res, error);
  }
  if (!requireStaff(req, res)) return;

  try {
    const body = await readBody(req);
    const memberId = String(body.memberId || "").trim().toUpperCase();
    const member = await getMember(memberId);
    if (!member) {
      return json(res, 404, { error: "Fant ikke medlemmet." });
    }

    const hasAmount = body.amountNok !== undefined && body.amountNok !== null;
    const hasRedeem = body.redeemPoints !== undefined && body.redeemPoints !== null;
    if (hasAmount === hasRedeem) {
      return json(res, 400, {
        error: "Send enten amountNok (kjøp) eller redeemPoints (innløsning).",
      });
    }

    let awarded = 0;
    let redeemed = 0;

    if (hasAmount) {
      const amount = Number(body.amountNok);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
        return json(res, 400, { error: "amountNok må være mellom 0 og 100 000." });
      }
      awarded = pointsForAmount(amount);
      if (awarded <= 0) {
        return json(res, 400, {
          error: `Kjøpet gir ingen poeng (1 poeng per ${config.loyalty.nokPerPoint} kr).`,
        });
      }
      await addPoints(member.id, awarded);
    } else {
      redeemed = Number(body.redeemPoints);
      if (!Number.isInteger(redeemed) || redeemed <= 0) {
        return json(res, 400, { error: "redeemPoints må være et positivt heltall." });
      }
      await addPoints(member.id, -redeemed);
    }

    const updated = await getMember(member.id);
    await saveMember(updated);
    const summary = memberSummary(updated);
    const push = await notifyMember(updated);

    return json(res, 200, {
      member: summary,
      awarded,
      redeemed,
      push,
    });
  } catch (error) {
    if (error instanceof MemberError && error.code === "INSUFFICIENT_POINTS") {
      return json(res, 409, { error: "Det er ikke nok poeng på kortet." });
    }
    return fail(res, error);
  }
};
