"use strict";

/**
 * Apple Wallet: bygger og signerer .pkpass, og sender pushvarsel til
 * enheter som har registrert kortet.
 *
 * Sertifikatene hentes fra miljøvariabler. Uten dem er Apple-delen
 * «ikke konfigurert», og API-et svarer ærlig på det i stedet for å krasje.
 */

const fs = require("node:fs/promises");
const path = require("node:path");
const http2 = require("node:http2");
const { PKPass } = require("passkit-generator");
const { config } = require("./config");
const { memberSummary } = require("./members");
const { getMenu } = require("./menu");
const store = require("./store");

// Bildene ligger i repoet, ikke i funksjonsmappen. Vercel pakker dem med
// includeFiles i vercel.json; process.cwd() er roten i funksjonen. Vi prøver
// også repo-relative stier i tilfelle prosjektroten er et hakk over.
const MODEL_CANDIDATES = [
  path.join(process.cwd(), "wallet", "apple", "model"),
  path.join(process.cwd(), "sjobua-lillesand", "wallet", "apple", "model"),
  path.join(__dirname, "..", "wallet", "apple", "model"),
];
const IMAGE_FILES = [
  "icon.png",
  "icon@2x.png",
  "icon@3x.png",
  "logo.png",
  "logo@2x.png",
  "strip.png",
  "strip@2x.png",
  "strip@3x.png",
];

let imageCache = null;

async function findModelDir() {
  for (const dir of MODEL_CANDIDATES) {
    try {
      await fs.access(path.join(dir, IMAGE_FILES[0]));
      return dir;
    } catch {
      /* prøv neste */
    }
  }
  throw Object.assign(
    new Error("Fant ikke Apple-passbildene i wallet/apple/model."),
    { code: "APPLE_MODEL_MISSING" }
  );
}

async function loadImages() {
  if (imageCache) return imageCache;
  const dir = await findModelDir();
  const entries = await Promise.all(
    IMAGE_FILES.map(async (name) => {
      const buffer = await fs.readFile(path.join(dir, name));
      return [name, buffer];
    })
  );
  imageCache = Object.fromEntries(entries);
  return imageCache;
}

function color(value) {
  return `rgb(${value})`;
}

function passJSON(member, summary, menu) {
  const { firstName, lastName } = member;
  const reward = config.loyalty.rewardValueNok;
  return {
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    serialNumber: member.id,
    teamIdentifier: config.apple.teamId,
    organizationName: "Sjøbua Lillesand",
    description: "Sjøbua-kortet – poeng, meny og velkomst ved brygga",
    logoText: "Sjøbua Lillesand",
    foregroundColor: color("244,236,221"),
    backgroundColor: color("11,30,31"),
    labelColor: color("224,163,92"),
    stripColor: color("11,30,31"),
    sharingProhibited: true,
    suppressStripShine: true,
    webServiceURL: config.apple.webServiceUrl,
    authenticationToken: member.appleToken,
    barcode: {
      format: "PKBarcodeFormatQR",
      message: `${config.siteUrl}/?medlem=${encodeURIComponent(member.cardToken)}#kort`,
      messageEncoding: "iso-8859-1",
      altText: `Sjøbua ${member.id}`,
    },
    locations: [
      {
        latitude: config.location.latitude,
        longitude: config.location.longitude,
        altitude: 0,
        relevantText: config.location.relevantText,
        maxDistance: config.location.radiusMeters,
      },
    ],
    storeCard: {
      headerFields: [
        {
          key: "points",
          label: "POENG",
          value: String(summary.points),
          changeMessage: "Du har nå %@ poeng.",
        },
      ],
      primaryFields: [
        {
          key: "name",
          label: "MEDLEM",
          value: `${firstName} ${lastName}`.trim(),
        },
      ],
      secondaryFields: [
        {
          key: "tier",
          label: "NIVÅ",
          value: summary.tier.label,
          changeMessage: "Du er nå på nivået %@.",
        },
        {
          key: "next",
          label: "NESTE BELØNNING",
          value:
            summary.rewardsEarned > 0
              ? `Klar: ${summary.rewardsEarned * reward} kr`
              : `${summary.nextReward.points} poeng`,
        },
      ],
      auxiliaryFields: [
        {
          key: "menu",
          label: "DIGITAL MENY",
          value: "Se menyen",
        },
        {
          key: "season",
          label: "SESONGMENY",
          value: menu.label,
          changeMessage: "Sesongmenyen er oppdatert: %@.",
        },
      ],
      backFields: [
        {
          key: "how",
          label: "Slik fungerer kortet",
          value:
            "Vis strekkoden i kassen når du betaler. Du får 1 poeng per 10 kr, og 500 poeng gir 50 kr i rabatt. Poengene gjelder i restauranten og puben.",
        },
        {
          key: "menuLink",
          label: "Menyen",
          value: `${config.siteUrl}/meny.html`,
          dataDetectorTypes: ["PKDataDetectorTypeLink"],
        },
        {
          key: "tiers",
          label: "Nivåer",
          value:
            "Brygge fra 0 poeng, Seil fra 1000 poeng, Kaptein fra 3000 poeng. Nivået oppdateres automatisk.",
        },
        {
          key: "contact",
          label: "Kontakt",
          value:
            "Sjøbua, Strandgata 8, 4790 Lillesand · 405 65 550 · sjobua.lillesand@gmail.com",
        },
        {
          key: "hours",
          label: "Åpningstider",
          value:
            "Man–ons 10–23, tor 10–00, fre–lør 10–02:30, søn 11–23. Kjøkkenet åpner kl. 11.",
        },
        {
          key: "terms",
          label: "Vilkår",
          value:
            "Kortet er personlig og kan ikke overføres. Poeng kan ikke veksles til kontanter. Vi kan endre satser og belønninger med varsel. Meld fra i kassen hvis du vil slette kortet.",
        },
        {
          key: "privacy",
          label: "Personvern",
          value: `${config.siteUrl}/personvern.html`,
          dataDetectorTypes: ["PKDataDetectorTypeLink"],
        },
        {
          key: "member",
          label: "Medlemsnummer",
          value: member.id,
        },
      ],
    },
  };
}

async function buildPassBuffer(member) {
  if (!config.apple.configured) {
    const error = new Error("Apple Wallet er ikke konfigurert.");
    error.code = "APPLE_NOT_CONFIGURED";
    throw error;
  }

  const [images, menu] = await Promise.all([loadImages(), getMenu()]);
  const summary = memberSummary(member);

  const buffers = {
    ...images,
    "pass.json": Buffer.from(JSON.stringify(passJSON(member, summary, menu)), "utf8"),
  };

  const pass = new PKPass(buffers, {
    wwdr: config.apple.wwdrPem,
    signerCert: config.apple.certPem,
    signerKey: config.apple.keyPem,
    signerKeyPassphrase: config.apple.keyPassphrase || undefined,
  });

  return pass.getAsBuffer();
}

function applePassUrl(member) {
  return `${config.siteUrl}/api/wallet/pass?token=${encodeURIComponent(member.appleToken)}`;
}

async function deviceTokens(memberId) {
  const deviceIds = await store.smembers(`apple:devices:${memberId}`);
  const tokens = new Set();
  for (const deviceId of deviceIds) {
    const record = await store.getJSON(`apple:device:${deviceId}:${memberId}`);
    if (record && record.pushToken) tokens.add(String(record.pushToken));
  }
  return [...tokens];
}

/**
 * APNs-varsel om at passen er endret. Selve passen hentes av enheten etterpå
 * via webServiceURL, så varslet har tomt innhold.
 */
async function pushPassUpdates(member) {
  if (!config.apple.configured) return { skipped: "ikke konfigurert" };

  const tokens = await deviceTokens(member.id);
  if (!tokens.length) return { sent: 0, failed: 0 };

  return new Promise((resolve) => {
    const client = http2.connect(`https://${config.apple.apnsHost}:443`, {
      cert: config.apple.certPem,
      key: config.apple.keyPem,
      passphrase: config.apple.keyPassphrase || undefined,
    });

    let settled = false;
    let guard;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      try {
        client.close();
      } catch {
        /* ignorer */
      }
      resolve(result);
    };

    client.on("error", (error) => {
      console.warn("[sjobua] APNs-tilkobling feilet:", error.message);
      finish({ sent: 0, failed: tokens.length, error: error.message });
    });

    guard = setTimeout(() => {
      finish({ sent: 0, failed: tokens.length, error: "APNs svarte ikke i tide." });
    }, 12000);

    const sends = tokens.map(
      (token) =>
        new Promise((resolveSend) => {
          let done = false;
          let timer;
          const end = (ok) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolveSend(ok);
          };

          let request;
          try {
            request = client.request({
              ":method": "POST",
              ":path": `/3/device/${encodeURIComponent(token)}`,
              "apns-topic": config.apple.passTypeId,
              "apns-push-type": "background",
              "apns-priority": "5",
              "content-type": "application/json",
            });
          } catch {
            end(false);
            return;
          }

          timer = setTimeout(() => {
            try {
              request.close();
            } catch {
              /* ignorer */
            }
            end(false);
          }, 6000);

          request.on("response", (headers) => {
            const ok = headers[":status"] === 200;
            request.close();
            end(ok);
          });
          request.on("error", () => end(false));
          request.on("close", () => end(false));
          request.end("{}");
        })
    );

    Promise.all(sends).then((results) => {
      const sent = results.filter(Boolean).length;
      finish({ sent, failed: results.length - sent });
    });
  });
}

module.exports = {
  buildPassBuffer,
  applePassUrl,
  pushPassUpdates,
  passJSON,
};
