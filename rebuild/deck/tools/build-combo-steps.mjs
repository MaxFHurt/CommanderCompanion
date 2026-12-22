// How each combo is played, for the combo diagrams on Build stats (ui/combos.js), from Commander Spellbook. The app's combo list
// (card-data's combos.json.gz, tools/build-combos.mjs) says which cards combo and what they make, not the steps; this keeps the
// steps of the same combos in data/combo-steps/<shard>.json, so the page downloads only the few shards its deck needs.
//   shard file: {"front name|front name": {s: [steps], p: [what must be true first], m: mana needed, z: start zones, r: [results], c: index}}
//   names are lower case front faces, sorted; @0 @1 @2 in a step stand for them; z holds one code string a card (B battlefield,
//   H hand, G graveyard, E exile, L library, C command zone); c: the card that must be the commander, when there is one.
// Usage: node tools/build-combo-steps.mjs <variants.json.gz> <combos.json.gz>     (about 20 s)
//   curl -sL -o variants.json.gz https://json.commanderspellbook.com/variants.json.gz
//   curl -sL -o combos.json.gz https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/combos.json.gz
import fs from 'node:fs'; import zlib from 'node:zlib'; import {StringDecoder} from 'node:string_decoder'; import path from 'node:path';
import {splitter} from './build-combos.mjs';
const [, , SRC, LIST] = process.argv, DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '../data/combo-steps');
if (!SRC || !LIST) { console.error('usage: node tools/build-combo-steps.mjs <variants.json.gz> <combos.json.gz>'); process.exit(1); }
export const SHARDS = 64; // ui/combos.js CB_SHARDS
const front = n => n.split(' // ')[0].toLowerCase(), hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h % SHARDS; };
const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(LIST))), want = new Set(j.combos.map(c => c[0].map(i => front(j.cards[i])).sort().join('|'))), out = Array.from({length: SHARDS}, () => ({}));
let n = 0; const seen = new Map();
const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const feed = splitter(t => { const v = JSON.parse(t); if (v.status !== 'OK' || v.uses.length > 3 || (v.requires || []).length) return;
  const U = v.uses.slice().sort((a, b) => (front(a.card.name) < front(b.card.name) ? -1 : 1)), names = U.map(u => front(u.card.name)), key = names.join('|');
  if (!want.has(key) || (seen.get(key) || -1) >= (v.popularity || 0)) return;
  // card names in the text become @0 @1 @2: longest first, so one name inside another is not cut
  const subs = U.flatMap((u, i) => [[u.card.name, i], [u.card.name.split(' // ')[0], i]]).sort((a, b) => b[0].length - a[0].length);
  // then short names ("Krenko" for "Krenko, Mob Boss") that only one of the cards has
  const short = U.map(u => u.card.name.split(' // ')[0].split(',')[0]), alias = short.map((nm, i) => (U[i].card.name.includes(',') && short.filter(q => q.includes(nm)).length === 1 ? [new RegExp('\\b' + nm.replace(/[^\w\s]/g, '\\$&') + '\\b', 'g'), i] : null)).filter(Boolean);
  const tpl = s => { for (const [nm, i] of subs) s = s.split(nm).join('@' + i); for (const [re, i] of alias) s = s.replace(re, '@' + i); return s; };
  const c = U.findIndex(u => u.mustBeCommander), x = {s: lines(v.description).map(tpl), p: lines(v.easyPrerequisites).concat(lines(v.notablePrerequisites)).map(tpl), z: U.map(u => u.zoneLocations.join('')), r: v.produces.map(p => p.feature.name)};
  if (v.manaNeeded) x.m = v.manaNeeded; if (c >= 0) x.c = c; if (!x.p.length) delete x.p;
  if (!seen.has(key)) n++; seen.set(key, v.popularity || 0); out[hash(key)][key] = x; });
const dec = new StringDecoder('utf8');
await new Promise((res, rej) => fs.createReadStream(SRC).pipe(zlib.createGunzip()).on('data', c => feed(dec.write(c))).on('end', res).on('error', rej));
fs.rmSync(DIR, {recursive: true, force: true}); fs.mkdirSync(DIR, {recursive: true}); let raw = 0, gz = 0;
out.forEach((o, i) => { const s = JSON.stringify(Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)))); raw += s.length; gz += zlib.gzipSync(s).length; fs.writeFileSync(path.join(DIR, i + '.json'), s); });
console.log(n + ' of ' + want.size + ' combos, ' + SHARDS + ' files, ' + Math.round(raw / 1024) + ' KB (' + Math.round(gz / 1024) + ' KB compressed, about ' + Math.round(gz / 1024 / SHARDS) + ' KB each)');
