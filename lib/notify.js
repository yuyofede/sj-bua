"use strict";

/** Sender varsel til Apple- og Google-enheter etter en endring i kortet. */

const { pushPassUpdates } = require("./apple-pass");
const { pushUpdate } = require("./google-wallet");

async function notifyMember(member) {
  const result = { apple: null, google: null };

  const [apple, google] = await Promise.allSettled([
    pushPassUpdates(member),
    pushUpdate(member),
  ]);

  if (apple.status === "fulfilled") result.apple = apple.value;
  else {
    result.apple = { error: apple.reason && apple.reason.message };
    console.warn("[sjobua] Apple-varsel feilet:", result.apple.error);
  }

  if (google.status === "fulfilled") result.google = google.value;
  else {
    result.google = { error: google.reason && google.reason.message };
    console.warn("[sjobua] Google-oppdatering feilet:", result.google.error);
  }

  return result;
}

async function notifyMembers(members, concurrency = 6) {
  const queue = [...members];
  const results = { members: 0, apple: 0, google: 0, failed: 0 };

  async function worker() {
    while (queue.length) {
      const member = queue.shift();
      const outcome = await notifyMember(member);
      results.members += 1;
      if (outcome.apple && outcome.apple.sent) results.apple += outcome.apple.sent;
      if (outcome.google && outcome.google.updated) results.google += 1;
      if ((outcome.apple && outcome.apple.error) || (outcome.google && outcome.google.error)) {
        results.failed += 1;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, members.length) }, () => worker())
  );
  return results;
}

module.exports = { notifyMember, notifyMembers };
