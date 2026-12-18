// Lists website text that has no Hindi or Marathi translation yet.
// Run from the frontend folder:  npm run i18n:check
// It reads every t("…") / tr("…") call plus the plain sentences in the components,
// and prints the ones missing from the dictionary (src/translations.js + src/i18n/messages).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const { translations } = await import(pathToFileURL(path.join(root, 'translations.js')).href);
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(jsx|js)$/.test(entry.name) && !/translations\.js$|[\\/]messages[\\/]/.test(full)) files.push(full);
  }
})(root);

// Text that is code, not something a person reads.
const IGNORE = new Set(JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'i18n-ignore.json'), 'utf8')));
const human = (s) => /[A-Za-z]{2}/.test(s) && (/\s/.test(s.trim()) || /^[A-Z][a-z]+[.!?]?$/.test(s.trim())) && !/^(https?:|mailto:|tel:|\/|#|\.|[a-z-]+:)/.test(s) && !/[<>]|=>|\$\{|^[a-z][\w-]*( [a-z][\w-]*)*$/.test(s) && !/^[Mm] ?-?[\d.]/.test(s.trim()) && !IGNORE.has(s);
const missing = new Map(), partial = new Map();
const check = (text, file, explicit) => {
  if (!text || IGNORE.has(text)) return;
  if (!explicit && !human(text)) return;
  const entry = translations[text];
  const where = path.relative(root, file);
  if (!entry) missing.set(text, where);
  else if (!entry[0] || !entry[1]) partial.set(text, where);
};
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\b(?:t|tr)\(\s*(["'])((?:\\.|(?!\1).)*)\1\s*[,)]/g)) check(m[2].replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c)), file, true);
  for (const m of src.matchAll(/(["'])((?:\\.|(?!\1)[^\n])*)\1/g)) check(m[2].replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c)), file, false);
}
const show = (title, map) => {
  if (!map.size) return;
  console.log(`\n${title} (${map.size}):`);
  for (const [text, file] of map) console.log(`  ${file}: ${JSON.stringify(text)}`);
};
show('Missing Hindi and Marathi', missing);
show('Missing one of Hindi / Marathi', partial);
if (missing.size || partial.size) process.exitCode = 1;
else console.log('All website text has Hindi and Marathi translations.');
