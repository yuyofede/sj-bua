"use strict";

/**
 * All konfigurasjon for Sjøbua-kortet samles her.
 *
 * Ingenting av dette er hemmelig i seg selv, men nøkler og sertifikater
 * leses fra miljøvariabler og skal aldri sjekkes inn i repoet.
 * Se WALLET.md for hvordan variablene settes opp.
 */

const env = process.env;

function str(name, fallback = "") {
  const value = env[name];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/**
 * Sertifikater kan komme som rå PEM eller som base64-kodet PEM. Base64 er
 * praktisk på Vercel, der miljøvariabler med linjeskift og «-----BEGIN» er
 * upraktiske å lime inn.
 */
function pem(name) {
  const raw = env[name];
  if (typeof raw !== "string" || !raw.trim()) return "";
  const value = raw.trim();
  if (value.includes("BEGIN")) return value.replace(/\\n/g, "\n");
  try {
    return Buffer.from(value, "base64").toString("utf8");
  } catch {
    return "";
  }
}

function bool(name, fallback = false) {
  const value = env[name];
  if (value === undefined) return fallback;
  return /^(1|true|yes|on)$/i.test(String(value).trim());
}

const siteUrl = str("SITE_URL", "https://sjobualillesand.no").replace(/\/+$/, "");
const isProduction = str("VERCEL_ENV") === "production" || str("NODE_ENV") === "production";
const onVercel = Boolean(str("VERCEL"));

const applePassTypeId = str("APPLE_PASS_TYPE_ID", "pass.com.sjobua.lillesand");
const appleTeamId = str("APPLE_TEAM_ID");
const appleCert = pem("APPLE_PASS_CERT_PEM");
const appleKey = pem("APPLE_PASS_KEY_PEM");
const appleWwdr = pem("APPLE_WWDR_CERT_PEM");

const googleIssuerId = str("GOOGLE_WALLET_ISSUER_ID");
const googleClientEmail = str("GOOGLE_SERVICE_ACCOUNT_EMAIL");
const googlePrivateKey = pem("GOOGLE_PRIVATE_KEY");

const storageUrl = str("UPSTASH_REDIS_REST_URL", str("KV_REST_API_URL"));
const storageToken = str("UPSTASH_REDIS_REST_TOKEN", str("KV_REST_API_TOKEN"));

const config = {
  siteUrl,
  isProduction,

  apple: {
    passTypeId: applePassTypeId,
    teamId: appleTeamId,
    certPem: appleCert,
    keyPem: appleKey,
    wwdrPem: appleWwdr,
    keyPassphrase: str("APPLE_PASS_KEY_PASSPHRASE"),
    apnsHost: str("APPLE_APNS_HOST", "api.push.apple.com"),
    // Apple krever HTTPS uten port for webServiceURL.
    webServiceUrl: `${siteUrl}/api/wallet/apple`,
    configured: Boolean(appleTeamId && appleCert && appleKey && appleWwdr),
  },

  google: {
    issuerId: googleIssuerId,
    clientEmail: googleClientEmail,
    privateKey: googlePrivateKey,
    classSuffix: str("GOOGLE_CLASS_SUFFIX", "sjobua_loyalty"),
    reviewStatus: str("GOOGLE_CLASS_REVIEW_STATUS", "UNDER_REVIEW"),
    configured: Boolean(googleIssuerId && googleClientEmail && googlePrivateKey),
  },

  storage: {
    url: storageUrl,
    token: storageToken,
    configured: Boolean(storageUrl && storageToken),
    // Uten ekte lagring kan vi bare bruke minnet i lokal utvikling.
    // På Vercel (preview eller produksjon) må Redis være satt opp.
    allowMemory: bool(
      "ALLOW_MEMORY_STORE",
      !onVercel || str("VERCEL_ENV") === "development"
    ),
  },

  staff: {
    key: str("STAFF_API_KEY"),
    configured: Boolean(str("STAFF_API_KEY")),
  },

  loyalty: {
    welcomePoints: 100,
    nokPerPoint: 10, // 1 poeng per 10. kr
    rewardPoints: 500, // 500 poeng = 50 kr
    rewardValueNok: 50,
    tiers: [
      { id: "brygge", label: "Brygge", minPoints: 0 },
      { id: "seil", label: "Seil", minPoints: 1000 },
      { id: "kaptein", label: "Kaptein", minPoints: 3000 },
    ],
  },

  menu: {
    // Kan overstyres av /api/staff/menu uten ny deploy.
    defaultVersion: str("MENU_VERSION", "2026-12"),
    defaultLabel: str("MENU_LABEL", "Desember 2026"),
    defaultUrl: `${siteUrl}/meny.html`,
  },

  location: {
    // Strandgata 8, 4790 Lillesand (OpenStreetMap).
    latitude: 58.248487,
    longitude: 8.378111,
    radiusMeters: 250,
    relevantText: "Du er ved Sjøbua. Menyen og poengene ligger i kortet.",
  },

  limits: {
    enrollPerIp: 6,
    enrollWindowSeconds: 600,
    memberPerIp: 90,
    memberWindowSeconds: 600,
    passPerIp: 90,
    passWindowSeconds: 600,
    googlePerIp: 60,
    googleWindowSeconds: 600,
    staffPerIp: 300,
    staffWindowSeconds: 600,
  },
};

/** Oppslag i nivåene, brukt både i pass og på nettsiden. */
function tierFor(points) {
  const tiers = config.loyalty.tiers;
  let current = tiers[0];
  for (const tier of tiers) {
    if (points >= tier.minPoints) current = tier;
  }
  const next = tiers.find((tier) => tier.minPoints > points) || null;
  return { ...current, next };
}

module.exports = { config, tierFor };
