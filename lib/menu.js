"use strict";

/** Sesongmenyen som vises i passen. Kan oppdateres uten ny deploy. */

const store = require("./store");
const { config } = require("./config");

const KEY = "menu:current";

function defaults() {
  return {
    version: config.menu.defaultVersion,
    label: config.menu.defaultLabel,
    updatedAt: 0,
  };
}

async function getMenu() {
  const stored = await store.getJSON(KEY);
  if (stored && typeof stored.version === "string" && stored.version) {
    return {
      version: stored.version,
      label: stored.label || stored.version,
      updatedAt: Number(stored.updatedAt) || 0,
    };
  }
  return defaults();
}

async function setMenu({ version, label }) {
  const menu = {
    version: String(version).slice(0, 40),
    label: String(label || version).slice(0, 60),
    updatedAt: Date.now(),
  };
  await store.setJSON(KEY, menu);
  return menu;
}

module.exports = { getMenu, setMenu };
