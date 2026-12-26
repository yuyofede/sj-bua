#!/usr/bin/env node
/**
 * Holder menymarkupen i index.html og meny.html synkron med partials/menu.html.
 *
 * Rediger retter, priser og allergener i partials/menu.html og kjør:
 *   npm run menu:sync
 *
 * På meny.html er rettsnavnene h2 (siden har h1 som tittel), på forsiden h3.
 * `npm run menu:check` feiler hvis sidene er ute av synk, og inngår i `npm run check`.
 */

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const partialPath = path.join(root, "partials", "menu.html");
const startToken = "<!-- menu:start -->";
const endToken = "<!-- menu:end -->";
const pattern = /(<!-- menu:start -->\r?\n)([\s\S]*?)(\r?\n[ \t]*<!-- menu:end -->)/;

const source = readFileSync(partialPath, "utf8").replace(/\r\n/g, "\n").trimEnd();
if (!source.includes('<div class="menu-toolbar"') || !source.includes("</details>")) {
  console.error("partials/menu.html mangler menyinnhold (menu-toolbar / allergen-legend).");
  process.exit(1);
}

const targets = [
  { file: "index.html", content: source },
  {
    file: "meny.html",
    // Alle h3 i partialen er rettsnavn; på menysiden ligger de under h1.
    content: source.replaceAll('<h3 class="dish-name">', '<h2 class="dish-name">').replaceAll("</h3>", "</h2>"),
  },
];

const checkOnly = process.argv.includes("--check");
let outOfSync = false;

for (const target of targets) {
  const filePath = path.join(root, target.file);
  const html = readFileSync(filePath, "utf8");
  const match = pattern.exec(html);
  if (!match) {
    console.error(`${target.file}: mangler ${startToken} / ${endToken}.`);
    process.exit(1);
  }

  const current = match[2].replace(/\r\n/g, "\n");
  if (current === target.content) continue;

  outOfSync = true;
  if (checkOnly) {
    console.error(`${target.file}: menyinnholdet er ute av synk med partials/menu.html. Kjør npm run menu:sync.`);
  } else {
    const updated = html.replace(pattern, (_, open, _body, close) => open + target.content + close);
    writeFileSync(filePath, updated);
    console.log(`Oppdaterte ${target.file}`);
  }
}

if (checkOnly && outOfSync) process.exit(1);
if (!checkOnly && !outOfSync) console.log("Menyen er allerede i synk.");
