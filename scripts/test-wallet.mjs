/**
 * Integrasjonstest for Sjøbua-kortet uten Vercel:
 * lager midlertidige sertifikater, starter en liten HTTP-server og kjører
 * påmelding, poeng, Apple-registrering, pass-signering og sletting.
 *
 * Kjør: npm test
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(join(process.cwd(), "package.json"));
const dir = mkdtempSync(join(tmpdir(), "sjobua-test-"));

function openssl(args) {
  execFileSync("openssl", args, { stdio: "ignore" });
}

const signerKey = join(dir, "signer.key");
const signerCert = join(dir, "signer.crt");
const wwdrKey = join(dir, "wwdr.key");
const wwdrCert = join(dir, "wwdr.crt");
const googleKey = join(dir, "google.key");

for (const [key, cert, subject] of [
  [signerKey, signerCert, "/CN=Pass Type Test/O=Sjobua Test"],
  [wwdrKey, wwdrCert, "/CN=WWDR Test/O=Apple Test"],
]) {
  openssl(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-keyout", key, "-out", cert, "-subj", subject]);
}
openssl(["genrsa", "-out", googleKey, "2048"]);

const passTypeId = "pass.com.sjobua.test";
const teamId = "TEAM123456";
const siteUrl = "http://127.0.0.1:4599";

Object.assign(process.env, {
  SITE_URL: siteUrl,
  ALLOW_MEMORY_STORE: "1",
  STAFF_API_KEY: "test-staff-key",
  APPLE_PASS_TYPE_ID: passTypeId,
  APPLE_TEAM_ID: teamId,
  APPLE_PASS_CERT_PEM: readFileSync(signerCert, "utf8"),
  APPLE_PASS_KEY_PEM: readFileSync(signerKey, "utf8"),
  APPLE_WWDR_CERT_PEM: readFileSync(wwdrCert, "utf8"),
  APPLE_APNS_HOST: "127.0.0.1",
  MENU_VERSION: "2026-12",
  MENU_LABEL: "Desember 2026",
});

const { config } = require("./lib/config.js");
const members = require("./lib/members.js");
const apple = require("./lib/apple-pass.js");
const { getMenu } = require("./lib/menu.js");
const enroll = require("./api/wallet/enroll.js");
const memberRoute = require("./api/wallet/member.js");
const statusRoute = require("./api/wallet/status.js");
const staffPoints = require("./api/staff/points.js");
const staffMenu = require("./api/staff/menu.js");
const appleRoute = require("./api/wallet/apple.js");
const passRoute = require("./api/wallet/pass.js");

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  req.query = Object.fromEntries(url.searchParams.entries());
  const path = url.pathname;
  try {
    if (path === "/api/wallet/status") return await statusRoute(req, res);
    if (path === "/api/wallet/enroll") return await enroll(req, res);
    if (path === "/api/wallet/member") return await memberRoute(req, res);
    if (path === "/api/wallet/pass") return await passRoute(req, res);
    if (path === "/api/staff/points") return await staffPoints(req, res);
    if (path === "/api/staff/menu") return await staffMenu(req, res);
    if (path.startsWith("/api/wallet/apple/v1/")) {
      req.query.path = path.replace("/api/wallet/apple/", "");
      return await appleRoute(req, res);
    }
    res.statusCode = 404;
    res.end("not found");
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.end("error");
  }
});

await new Promise((resolve) => server.listen(4599, "127.0.0.1", resolve));

async function call(path, options = {}) {
  const response = await fetch(`${siteUrl}${path}`, options);
  const buffer = Buffer.from(await response.arrayBuffer());
  let json = null;
  try {
    json = JSON.parse(buffer.toString("utf8"));
  } catch {
    /* ikke JSON */
  }
  return { status: response.status, headers: response.headers, buffer, json };
}

function post(path, body, headers = {}) {
  return call(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL  ${name}`);
    console.error(error);
  }
}

console.log("Sjøbua-kortet – integrasjonstest");

await test("status rapporterer Apple og lagring", async () => {
  const result = await call("/api/wallet/status");
  assert.equal(result.status, 200);
  assert.equal(result.json.enabled, true);
  assert.equal(result.json.apple, true);
  assert.equal(result.json.storage, "memory");
});

await test("påmelding krever samtykke", async () => {
  const result = await post("/api/wallet/enroll", {
    firstName: "Kari",
    lastName: "Nordmann",
    email: "kari@example.no",
    consent: false,
  });
  assert.equal(result.status, 400);
});

let member;
let cardToken;
let appleToken;

await test("påmelding lager kort med velkomstpoeng", async () => {
  const result = await post("/api/wallet/enroll", {
    firstName: "Kari",
    lastName: "Nordmann",
    email: "kari@example.no",
    consent: true,
  });
  assert.equal(result.status, 201, result.buffer.toString());
  member = result.json.member;
  assert.match(member.id, /^SJB-[A-Z0-9]{6}$/);
  assert.equal(member.points, 100);
  assert.equal(member.tier.label, "Brygge");
  assert.ok(result.json.wallet.apple, "Apple-lenke mangler");
  cardToken = new URL(member.memberUrl).searchParams.get("medlem");
  appleToken = new URL(result.json.wallet.apple).searchParams.get("token");
  assert.ok(cardToken && appleToken);
});

await test("samme e-post gir 409", async () => {
  const result = await post("/api/wallet/enroll", {
    firstName: "Kari",
    lastName: "Nordmann",
    email: "kari@example.no",
    consent: true,
  });
  assert.equal(result.status, 409);
});

await test("medlemssiden viser poeng", async () => {
  const result = await call(`/api/wallet/member?token=${encodeURIComponent(cardToken)}`);
  assert.equal(result.status, 200);
  assert.equal(result.json.member.points, 100);
  assert.equal(result.json.member.id, member.id);
  assert.equal(result.json.member.email, undefined);
});

await test("ansatt-endepunktet krever nøkkel", async () => {
  const result = await post("/api/staff/points", { memberId: member.id, amountNok: 845 });
  assert.equal(result.status, 401);
});

await test("kjøp gir 1 poeng per 10 kr og oppdaterer nivå", async () => {
  const result = await post(
    "/api/staff/points",
    { memberId: member.id, amountNok: 845 },
    { "x-staff-key": "test-staff-key" }
  );
  assert.equal(result.status, 200, result.buffer.toString());
  assert.equal(result.json.awarded, 84);
  assert.equal(result.json.member.points, 184);
  assert.equal(result.json.member.nextReward.points, 316);
});

await test("innløsning trekker poeng", async () => {
  const result = await post(
    "/api/staff/points",
    { memberId: member.id, redeemPoints: 100 },
    { "x-staff-key": "test-staff-key" }
  );
  assert.equal(result.status, 200);
  assert.equal(result.json.member.points, 84);
});

await test("innløsning over saldo avvises", async () => {
  const result = await post(
    "/api/staff/points",
    { memberId: member.id, redeemPoints: 10000 },
    { "x-staff-key": "test-staff-key" }
  );
  assert.equal(result.status, 409);
});

await test("belønning regnes ut når 500 poeng er nådd", async () => {
  const { memberSummary } = require("./lib/members.js");
  const summary = memberSummary({
    id: "SJB-TEST01",
    firstName: "Test",
    lastName: "Testesen",
    cardToken: "token",
    points: 500,
  });
  assert.equal(summary.rewardsEarned, 1);
  assert.equal(summary.nextReward.points, 500);
});

await test("passen signeres og inneholder riktige felt", async () => {
  const result = await call(`/api/wallet/pass?token=${encodeURIComponent(appleToken)}`);
  assert.equal(result.status, 200);
  assert.match(result.headers.get("content-type"), /application\/vnd\.apple\.pkpass/);
  const file = join(dir, "pass.pkpass");
  writeFileSync(file, result.buffer);
  const list = execFileSync("unzip", ["-l", file], { encoding: "utf8" });
  for (const name of ["pass.json", "manifest.json", "signature", "icon.png", "strip@2x.png"]) {
    assert.match(list, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const passJson = JSON.parse(
    execFileSync("unzip", ["-p", file, "pass.json"], { encoding: "utf8" })
  );
  assert.equal(passJson.serialNumber, member.id);
  assert.equal(passJson.storeCard.headerFields[0].value, "84");
  assert.equal(passJson.webServiceURL, `${siteUrl}/api/wallet/apple`);
  assert.equal(passJson.locations[0].latitude, config.location.latitude);
  assert.equal(passJson.storeCard.auxiliaryFields[1].value, "Desember 2026");
});

await test("Apple registrerer og lister enheter", async () => {
  const device = "test-device-123456";
  const auth = { authorization: `ApplePass ${appleToken}` };
  const register = await post(
    `/api/wallet/apple/v1/devices/${device}/registrations/${passTypeId}/${member.id}`,
    { pushToken: "a".repeat(64) },
    auth
  );
  assert.equal(register.status, 201, register.buffer.toString());

  const list = await call(
    `/api/wallet/apple/v1/devices/${device}/registrations/${passTypeId}`,
    { headers: auth }
  );
  assert.equal(list.status, 200, list.buffer.toString());
  assert.deepEqual(list.json.serialNumbers, [member.id]);

  const unregister = await call(
    `/api/wallet/apple/v1/devices/${device}/registrations/${passTypeId}/${member.id}`,
    { method: "DELETE", headers: auth }
  );
  assert.equal(unregister.status, 200);
});

await test("Apple avviser feil token", async () => {
  const result = await post(
    `/api/wallet/apple/v1/devices/abc12345/registrations/${passTypeId}/${member.id}`,
    { pushToken: "b".repeat(64) },
    { authorization: "ApplePass feil-token" }
  );
  assert.equal(result.status, 401);
});

await test("passnedlasting avviser manglende og ukjent token", async () => {
  const missing = await call("/api/wallet/pass");
  assert.equal(missing.status, 400);
  const unknown = await call("/api/wallet/pass?token=finnes-ikke");
  assert.equal(unknown.status, 404);
});

await test("Apple henter passet via web service", async () => {
  const result = await call(
    `/api/wallet/apple/v1/passes/${passTypeId}/${member.id}`,
    { headers: { authorization: `ApplePass ${appleToken}` } }
  );
  assert.equal(result.status, 200);
  assert.match(result.headers.get("content-type"), /application\/vnd\.apple\.pkpass/);
});

await test("menyoppdatering oppdaterer medlemmet", async () => {
  const result = await post(
    "/api/staff/menu",
    { version: "2027-01", label: "Januar 2027" },
    { "x-staff-key": "test-staff-key" }
  );
  assert.equal(result.status, 200, result.buffer.toString());
  assert.equal(result.json.menu.label, "Januar 2027");
  assert.equal((await getMenu()).version, "2027-01");
});

await test("sletting fjerner kortet", async () => {
  const deleted = await call(`/api/wallet/member?token=${encodeURIComponent(cardToken)}`, {
    method: "DELETE",
  });
  assert.equal(deleted.status, 204);
  const gone = await call(`/api/wallet/member?token=${encodeURIComponent(cardToken)}`);
  assert.equal(gone.status, 404);
  assert.equal(await members.getMember(member.id), null);
});

await test("Google JWT signeres med tjenestekontoen", async () => {
  const script = `
    const crypto = require("node:crypto");
    const fs = require("node:fs");
    process.env.GOOGLE_WALLET_ISSUER_ID = "1234567890";
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "wallet@test.iam.gserviceaccount.com";
    process.env.GOOGLE_PRIVATE_KEY = fs.readFileSync(${JSON.stringify(googleKey)}, "utf8");
    const { signJwt } = require(${JSON.stringify(join(process.cwd(), "lib/google-wallet.js"))});
    const token = signJwt({ iss: "test", aud: "google" });
    const [h, p, s] = token.split(".");
    const ok = crypto.verify("RSA-SHA256", Buffer.from(h + "." + p), fs.readFileSync(${JSON.stringify(googleKey)}, "utf8"), Buffer.from(s, "base64url"));
    console.log(JSON.stringify({ ok, payload: JSON.parse(Buffer.from(p, "base64url").toString()) }));
  `;
  const output = execFileSync(process.execPath, ["-e", script], { encoding: "utf8" });
  const result = JSON.parse(output);
  assert.equal(result.ok, true);
  assert.equal(result.payload.aud, "google");
});

server.close();
rmSync(dir, { recursive: true, force: true });

if (failures) {
  console.error(`\n${failures} test(er) feilet.`);
  process.exit(1);
}
console.log("\nAlle tester passerte.");
