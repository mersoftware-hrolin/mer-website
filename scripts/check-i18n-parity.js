const fs = require("fs");
const path = require("path");

const en = JSON.parse(fs.readFileSync(path.join("src/_data/i18n/en.json"), "utf8"));
const tr = JSON.parse(fs.readFileSync(path.join("src/_data/i18n/tr.json"), "utf8"));
const enKeys = new Set(Object.keys(en));
const trKeys = new Set(Object.keys(tr));
const missingInTr = [...enKeys].filter((key) => !trKeys.has(key));
const missingInEn = [...trKeys].filter((key) => !enKeys.has(key));

if (missingInTr.length || missingInEn.length) {
  if (missingInTr.length) console.error("Missing in Turkish:", missingInTr.join(", "));
  if (missingInEn.length) console.error("Missing in English:", missingInEn.join(", "));
  process.exit(1);
}

console.log(`i18n parity OK: ${enKeys.size} keys in English and Turkish`);
