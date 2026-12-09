"use strict";

/**
 * Medlemmer, poeng og offentlige kortdata.
 *
 * Lagringsnøkler:
 *   member:<id>              medlemsprofil (uten poeng)
 *   points:<id>              poengsaldo (INCR, atomisk)
 *   card:<token>             korttoken -> medlems-id (QR og nettside)
 *   apple:<token>            Apple-autentiseringstoken -> medlems-id
 *   email:<sha256>           e-postindeks, hindrer dobbel påmelding
 *   members                  sett med alle medlems-id-er
 *   apple:device:<d>:<id>    enhet som har registrert passen
 *   apple:devices:<id>       sett med enheter for passen
 */

const crypto = require("node:crypto");
const store = require("./store");
const { config, tierFor } = require("./config");

const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let index = 0; index < length; index += 1) {
    out += ID_ALPHABET[bytes[index] % ID_ALPHABET.length];
  }
  return out;
}

function randomToken() {
  return crypto.randomBytes(24).toString("base64url");
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function emailHash(email) {
  return crypto.createHash("sha256").update(normalizeEmail(email)).digest("hex");
}

function cleanName(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

function memberKeys(id) {
  return {
    member: `member:${id}`,
    points: `points:${id}`,
    devices: `apple:devices:${id}`,
  };
}

class MemberError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "MemberError";
    this.code = code;
  }
}

async function getMember(id) {
  if (!/^SJB-[A-Z0-9]{6}$/.test(String(id || ""))) return null;
  const member = await store.getJSON(memberKeys(id).member);
  if (!member) return null;
  const points = Number(await store.get(memberKeys(id).points)) || 0;
  return { ...member, points };
}

async function getMemberByCardToken(token) {
  if (!token || typeof token !== "string") return null;
  const id = await store.get(`card:${token}`);
  return id ? getMember(id) : null;
}

async function getMemberByAppleToken(token) {
  if (!token || typeof token !== "string") return null;
  const id = await store.get(`apple:${token}`);
  return id ? getMember(id) : null;
}

async function createMember({ firstName, lastName, email }) {
  const normalizedEmail = normalizeEmail(email);
  const hash = emailHash(normalizedEmail);

  let id = "";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `SJB-${randomCode(6)}`;
    const existing = await store.get(memberKeys(candidate).member);
    if (!existing) {
      id = candidate;
      break;
    }
  }
  if (!id) throw new MemberError("ID_UNAVAILABLE", "Kunne ikke lage et medlemsnummer.");

  // Reservér e-posten først, så to samtidige påmeldinger ikke lager to kort.
  const reserved = await store.setIfAbsent(`email:${hash}`, id);
  if (!reserved) {
    throw new MemberError("EMAIL_EXISTS", "E-posten er allerede registrert.");
  }

  const now = Date.now();
  const member = {
    v: 1,
    id,
    firstName: cleanName(firstName),
    lastName: cleanName(lastName),
    email: normalizedEmail,
    cardToken: randomToken(),
    appleToken: randomToken(),
    createdAt: now,
    updatedAt: now,
    consentAt: now,
  };

  await Promise.all([
    store.setJSON(memberKeys(id).member, member),
    store.set(memberKeys(id).points, String(config.loyalty.welcomePoints)),
    store.set(`card:${member.cardToken}`, id),
    store.set(`apple:${member.appleToken}`, id),
    store.sadd("members", id),
  ]);

  return { ...member, points: config.loyalty.welcomePoints };
}

async function saveMember(member) {
  const { points, ...profile } = member;
  const updated = { ...profile, updatedAt: Date.now() };
  await store.setJSON(memberKeys(profile.id).member, updated);
  return { ...updated, points: Number(points) || 0 };
}

async function getPoints(id) {
  return Number(await store.get(memberKeys(id).points)) || 0;
}

async function addPoints(id, delta) {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new MemberError("INVALID_POINTS", "Poengendringen må være et heltall.");
  }
  const key = memberKeys(id).points;
  if (delta < 0) {
    const balance = await getPoints(id);
    if (balance + delta < 0) {
      throw new MemberError("INSUFFICIENT_POINTS", "Det er ikke nok poeng på kortet.");
    }
  }
  return store.incrBy(key, delta);
}

/**
 * Poeng for et kjøp. 1 poeng per hele 10 kr, med et tak som hindrer
 * tastefeil i kassen fra å fylle kortet.
 */
function pointsForAmount(amountNok) {
  const amount = Number(amountNok);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const capped = Math.min(amount, 100000);
  return Math.floor(capped / config.loyalty.nokPerPoint);
}

function memberSummary(member) {
  const points = Number(member.points) || 0;
  const tier = tierFor(points);
  const { rewardPoints, rewardValueNok } = config.loyalty;
  const remainder = points % rewardPoints;
  const pointsToReward = remainder === 0 ? rewardPoints : rewardPoints - remainder;
  const rewardsEarned = Math.floor(points / rewardPoints);

  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    points,
    tier: {
      id: tier.id,
      label: tier.label,
      nextLabel: tier.next ? tier.next.label : null,
      nextAt: tier.next ? tier.next.minPoints : null,
    },
    nextReward: {
      points: pointsToReward,
      valueNok: rewardValueNok,
    },
    rewardsEarned,
    memberUrl: `${config.siteUrl}/?medlem=${encodeURIComponent(member.cardToken)}#kort`,
    menuUrl: config.menu.defaultUrl,
    createdAt: member.createdAt,
  };
}

async function listMemberIds() {
  return store.smembers("members");
}

async function deleteMember(id) {
  const member = await getMember(id);
  if (!member) return false;

  const keys = memberKeys(id);
  const devices = await store.smembers(keys.devices);
  await Promise.all(devices.map((deviceId) => store.del(`apple:device:${deviceId}:${id}`)));

  await Promise.all([
    store.del(keys.member),
    store.del(keys.points),
    store.del(keys.devices),
    store.del(`card:${member.cardToken}`),
    store.del(`apple:${member.appleToken}`),
    store.del(`email:${emailHash(member.email)}`),
    store.srem("members", id),
  ]);
  return true;
}

module.exports = {
  MemberError,
  createMember,
  getMember,
  getMemberByCardToken,
  getMemberByAppleToken,
  saveMember,
  getPoints,
  addPoints,
  pointsForAmount,
  memberSummary,
  listMemberIds,
  deleteMember,
  randomToken,
  normalizeEmail,
};
