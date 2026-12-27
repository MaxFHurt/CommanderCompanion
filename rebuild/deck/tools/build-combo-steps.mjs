// How each combo is played, for the combo diagrams on Build stats (ui/combos.js), from Commander Spellbook. The app's combo list
// (card-data's combos.json.gz, tools/build-combos.mjs) says which cards combo and what they make, not the steps; this keeps the
// steps of the same combos in <out folder>/<shard>.json, so the page downloads only the few shards its deck needs.
// Deck-Companion's weekly card-data job (tools/fetch-card-data.mjs) publishes them with the combo list, both read from one download,
// as combo-steps/ on its card-data branch; the copy in the app's own data/combo-steps/ is the backup. This file and
// build-combos.mjs are the same in both repositories.
//   shard file: {"front name|front name": {s: [steps], p: [what must be true first], m: mana needed, z: start zones, r: [results], c: index}}
//   names are lower case front faces, sorted; @0 @1 @2 in a step stand for them; z holds one code string a card (B battlefield,
//   H hand, G graveyard, E exile, L library, C command zone); c: the card that must be the commander, when there is one.
// Usage: node tools/build-combo-steps.mjs <variants.json.gz> <combos.json.gz> [out folder]     (about 20 s)
//   curl -sL -o variants.json.gz https://json.commanderspellbook.com/variants.json.gz
//   curl -sL -o combos.json.gz https://raw.githubusercontent.com/MaxFHurt/Deck-Companion/card-data/combos.json.gz
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
import {readVariants} from './build-combos.mjs';
export const SHARDS = 64; // the app's ui/combos.js CB_SHARDS
const front = n => n.split(' // ')[0].toLowerCase(), hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h % SHARDS; };
const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
// list: what buildCombos returns. Gives {files: [64 JSON texts], n: combos with steps, of: combos in the list}
export async function buildComboSteps(src, list){
  const want = new Set(list.combos.map(c => c[0].map(i => front(list.cards[i])).sort().join('|'))), out = Array.from({length: SHARDS}, () => ({})), seen = new Map();
  await readVariants(src, t => { const v = JSON.parse(t); if (v.status !== 'OK' || v.uses.length > 3 || (v.requires || []).length) return;
    const U = v.uses.slice().sort((a, b) => (front(a.card.name) < front(b.card.name) ? -1 : 1)), names = U.map(u => front(u.card.name)), key = names.join('|');
    if (!want.has(key) || (seen.get(key) || -1) >= (v.popularity || 0)) return;
    // card names in the text become @0 @1 @2: longest first, so one name inside another is not cut
    const subs = U.flatMap((u, i) => [[u.card.name, i], [u.card.name.split(' // ')[0], i]]).sort((a, b) => b[0].length - a[0].length);
    // then short names ("Krenko" for "Krenko, Mob Boss") that only one of the cards has
    const short = U.map(u => u.card.name.split(' // ')[0].split(',')[0]), alias = short.map((nm, i) => (U[i].card.name.includes(',') && short.filter(q => q.includes(nm)).length === 1 ? [new RegExp('\\b' + nm.replace(/[^\w\s]/g, '\\$&') + '\\b', 'g'), i] : null)).filter(Boolean);
    const tpl = s => { for (const [nm, i] of subs) s = s.split(nm).join('@' + i); for (const [re, i] of alias) s = s.replace(re, '@' + i); return s; };
    const c = U.findIndex(u => u.mustBeCommander), x = {s: lines(v.description).map(tpl), p: lines(v.easyPrerequisites).concat(lines(v.notablePrerequisites)).map(tpl), z: U.map(u => u.zoneLocations.join('')), r: v.produces.map(p => p.feature.name)};
    if (v.manaNeeded) x.m = v.manaNeeded; if (c >= 0) x.c = c; if (!x.p.length) delete x.p;
    seen.set(key, v.popularity || 0); out[hash(key)][key] = x; });
  return {n: seen.size, of: want.size, files: out.map(o => JSON.stringify(Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)))))};
}
// Replaces the folder's files. Far fewer combos than the list has means the source changed: the old files stay.
export function writeComboSteps(r, dir){
  if (r.n < r.of * 0.9) throw new Error('steps for only ' + r.n + ' of ' + r.of + ' combos (format changed?)');
  fs.rmSync(dir, {recursive: true, force: true}); fs.mkdirSync(dir, {recursive: true}); r.files.forEach((s, i) => fs.writeFileSync(path.join(dir, i + '.json'), s));
}
if (process.argv[1] && process.argv[1].endsWith('build-combo-steps.mjs')){
  const [, , SRC, LIST, DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '../data/combo-steps')] = process.argv;
  if (!SRC || !LIST) { console.error('usage: node tools/build-combo-steps.mjs <variants.json.gz> <combos.json.gz> [out folder]'); process.exit(1); }
  const r = await buildComboSteps(SRC, JSON.parse(zlib.gunzipSync(fs.readFileSync(LIST)))); writeComboSteps(r, DIR);
  const raw = r.files.reduce((a, s) => a + s.length, 0), gz = r.files.reduce((a, s) => a + zlib.gzipSync(s).length, 0);
  console.log(r.n + ' of ' + r.of + ' combos, ' + SHARDS + ' files, ' + Math.round(raw / 1024) + ' KB (' + Math.round(gz / 1024) + ' KB compressed, about ' + Math.round(gz / 1024 / SHARDS) + ' KB each)');
}
