"use strict";

/**
 * Google Wallet: lager en LoyaltyClass (én per program), ett LoyaltyObject
 * per medlem, og signerer «Legg i Google Wallet»-lenken med tjenestekontoen.
 *
 * Google håndterer selv push til enhetene når objektet endres med PATCH.
 * Derfor trengs verken FCM-nøkler eller en egen app.
 */

const crypto = require("node:crypto");
const { config } = require("./config");
const { memberSummary } = require("./members");
const { getMenu } = require("./menu");

const API = "https://walletobjects.googleapis.com";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";

let tokenCache = { value: "", expiresAt: 0 };
let classPromise = null;

function classId() {
  return `${config.google.issuerId}.${config.google.classSuffix}`;
}

function objectId(member) {
  return `${classId()}_${member.id}`;
}

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

function signJwt(payload, header = {}) {
  const encodedHeader = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", ...header }));
  const encodedPayload = b64url(JSON.stringify(payload));
  const input = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto.createSign("RSA-SHA256").update(input).sign(config.google.privateKey);
  return `${input}.${signature.toString("base64url")}`;
}

async function accessToken() {
  if (tokenCache.value && tokenCache.expiresAt > Date.now() + 60000) {
    return tokenCache.value;
  }

  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt(
    {
      iss: config.google.clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    },
    { kid: config.google.keyId || undefined }
  );

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(8000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Kunne ikke hente Google-token.");
  }

  tokenCache = {
    value: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
  return tokenCache.value;
}

async function api(method, path, body) {
  const token = await accessToken();
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });

  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!response.ok) {
    const error = new Error(
      (data.error && (data.error.message || data.error.status)) || `Google Wallet svarte ${response.status}.`
    );
    error.status = response.status;
    error.details = data;
    throw error;
  }
  return data;
}

function image(uri, description) {
  return {
    sourceUri: { uri },
    contentDescription: {
      defaultValue: { language: "nb", value: description },
    },
  };
}

function classBody() {
  return {
    id: classId(),
    issuerName: "Sjøbua Lillesand",
    programName: "Sjøbua-kortet",
    hexBackgroundColor: "#0b1e1f",
    countryCode: "NO",
    reviewStatus: config.google.reviewStatus,
    multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
    programLogo: image(`${config.siteUrl}/assets/img/logo-mark.webp`, "Sjøbua Lillesand"),
    heroImage: image(`${config.siteUrl}/assets/img/hero-1400.webp`, "Sjøbua ved bryggekanten i Lillesand"),
    textModulesData: [
      {
        id: "welcome",
        header: "Velkommen til Sjøbua",
        body: "1 poeng per 10 kr. 500 poeng gir 50 kr i rabatt. Vis kortet i kassen.",
      },
    ],
    linksModuleData: {
      uris: [
        { uri: `${config.siteUrl}/meny.html`, description: "Digital meny" },
        {
          uri: "https://www.google.com/maps?q=Strandgata+8,+4790+Lillesand",
          description: "Finn oss",
        },
        { uri: "tel:+4740565550", description: "Ring oss" },
      ],
    },
    locations: [
      {
        latitude: config.location.latitude,
        longitude: config.location.longitude,
      },
    ],
  };
}

async function ensureClass() {
  if (classPromise) return classPromise;

  classPromise = (async () => {
    try {
      return await api("GET", `/walletobjects/v1/loyaltyClass/${encodeURIComponent(classId())}`);
    } catch (error) {
      if (error.status !== 404) throw error;
      try {
        return await api("POST", "/walletobjects/v1/loyaltyClass", classBody());
      } catch (createError) {
        // En samtidig funksjon kan ha rukket å lage klassen først.
        if (createError.status === 409) {
          return api("GET", `/walletobjects/v1/loyaltyClass/${encodeURIComponent(classId())}`);
        }
        throw createError;
      }
    }
  })();

  try {
    return await classPromise;
  } catch (error) {
    classPromise = null;
    throw error;
  }
}

async function objectBody(member) {
  const summary = memberSummary(member);
  const menu = await getMenu();
  const reward = config.loyalty.rewardValueNok;

  return {
    id: objectId(member),
    classId: classId(),
    state: "ACTIVE",
    accountName: `${member.firstName} ${member.lastName}`.trim().slice(0, 40),
    accountId: member.id,
    hexBackgroundColor: "#0b1e1f",
    barcode: {
      type: "QR_CODE",
      value: `${config.siteUrl}/?medlem=${encodeURIComponent(member.cardToken)}#kort`,
      alternateText: member.id,
    },
    loyaltyPoints: {
      label: "Poeng",
      balance: { string: String(summary.points) },
    },
    textModulesData: [
      { id: "tier", header: "Nivå", body: summary.tier.label },
      {
        id: "next",
        header: "Neste belønning",
        body:
          summary.rewardsEarned > 0
            ? `${summary.rewardsEarned * reward} kr er klart til bruk`
            : `${summary.nextReward.points} poeng til ${reward} kr`,
      },
      { id: "season", header: "Sesongmeny", body: menu.label },
    ],
    linksModuleData: {
      uris: [
        { uri: `${config.siteUrl}/meny.html`, description: "Digital meny" },
        {
          uri: "https://www.google.com/maps?q=Strandgata+8,+4790+Lillesand",
          description: "Finn oss",
        },
        { uri: "tel:+4740565550", description: "Ring oss" },
      ],
    },
    locations: [
      {
        latitude: config.location.latitude,
        longitude: config.location.longitude,
      },
    ],
  };
}

async function upsertObject(member) {
  await ensureClass();
  const body = await objectBody(member);

  try {
    return await api("POST", "/walletobjects/v1/loyaltyObject", body);
  } catch (error) {
    if (error.status !== 409) throw error;
    return api(
      "PATCH",
      `/walletobjects/v1/loyaltyObject/${encodeURIComponent(body.id)}`,
      body
    );
  }
}

function saveJwt(member) {
  const now = Math.floor(Date.now() / 1000);
  return signJwt({
    iss: config.google.clientEmail,
    aud: "google",
    typ: "savetowallet",
    iat: now,
    payload: {
      loyaltyObjects: [{ id: objectId(member) }],
    },
  });
}

async function saveUrl(member) {
  if (!config.google.configured) {
    const error = new Error("Google Wallet er ikke konfigurert.");
    error.code = "GOOGLE_NOT_CONFIGURED";
    throw error;
  }
  await upsertObject(member);
  return `https://pay.google.com/gp/v/save/${saveJwt(member)}`;
}

/** PATCH oppdaterer objektet; Google sender selv varsel til enhetene. */
async function pushUpdate(member) {
  if (!config.google.configured) return { skipped: "ikke konfigurert" };
  const body = await objectBody(member);
  try {
    await api("PATCH", `/walletobjects/v1/loyaltyObject/${encodeURIComponent(body.id)}`, body);
    return { updated: true };
  } catch (error) {
    if (error.status === 404) {
      await upsertObject(member);
      return { updated: true, created: true };
    }
    throw error;
  }
}

/** Sletter objektet når medlemmet sletter kortet sitt. */
async function deleteObject(member) {
  if (!config.google.configured) return { skipped: "ikke konfigurert" };
  try {
    await api(
      "DELETE",
      `/walletobjects/v1/loyaltyObject/${encodeURIComponent(objectId(member))}`
    );
    return { deleted: true };
  } catch (error) {
    if (error.status === 404) return { deleted: false };
    throw error;
  }
}

module.exports = {
  classId,
  objectId,
  ensureClass,
  upsertObject,
  saveUrl,
  pushUpdate,
  deleteObject,
  signJwt,
};
