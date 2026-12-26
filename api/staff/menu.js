"use strict";

/**
 * POST /api/staff/menu
 * Header: x-staff-key
 * Body:   { "version": "2027-01", "label": "Januar 2027" }
 *
 * Oppdaterer sesongmenyen i alle pass og sender push til alle medlemmer.
 * Passen henter menyen på nytt, så ingen ny deploy er nødvendig.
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
const { setMenu, getMenu } = require("../../lib/menu");
const { getMember, saveMember, listMemberIds } = require("../../lib/members");
const { notifyMembers } = require("../../lib/notify");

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
    const version = String(body.version || "").trim();
    const label = String(body.label || "").trim();

    if (!/^[0-9]{4}-[0-9]{2}(-[a-z0-9]{1,20})?$/i.test(version)) {
      return json(res, 400, {
        error: "version må se ut som «2027-01» eller «2027-01-jul».",
      });
    }
    if (!label || label.length > 60) {
      return json(res, 400, { error: "label må være 1–60 tegn, f.eks. «Januar 2027»." });
    }

    const menu = await setMenu({ version, label });
    const ids = await listMemberIds();

    const members = [];
    for (const id of ids) {
      const member = await getMember(id);
      if (member) members.push(member);
    }

    for (const member of members) {
      await saveMember(member);
    }

    const push = await notifyMembers(members);
    const current = await getMenu();

    return json(res, 200, {
      menu: current,
      members: members.length,
      push,
    });
  } catch (error) {
    return fail(res, error);
  }
};
