"use strict";

/** GET /api/wallet/status – hva som er aktivert, uten hemmeligheter. */

const { config } = require("../../lib/config");
const { json, methodNotAllowed, fail } = require("../../lib/http");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, "GET");

  try {
    const storage = config.storage.configured || config.storage.allowMemory;
    return json(res, 200, {
      enabled: storage,
      storage: config.storage.configured ? "redis" : storage ? "memory" : "none",
      apple: config.apple.configured,
      google: config.google.configured,
      loyalty: {
        welcomePoints: config.loyalty.welcomePoints,
        nokPerPoint: config.loyalty.nokPerPoint,
        rewardPoints: config.loyalty.rewardPoints,
        rewardValueNok: config.loyalty.rewardValueNok,
        tiers: config.loyalty.tiers.map((tier) => ({
          id: tier.id,
          label: tier.label,
          minPoints: tier.minPoints,
        })),
      },
    });
  } catch (error) {
    return fail(res, error);
  }
};
