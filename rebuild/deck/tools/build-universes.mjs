// Builds rebuild/deck/data/universes.json: which fictional universe each printing and each card belongs to (V4 Phase 08,
// "on theme" by universe; owner decision 8, 6 Dec 2026). Data only, read by the Deck Builder; never touches the game side.
//
// Sources (all public, no key): Scryfall bulk "default_cards" (every printing), Scryfall search "is:universesbeyond" (the
// printings Scryfall tags as Universes Beyond) and MTGJSON set files for Secret Lair drop names ("subsets"). Hand-written
// input: tools/universes/curation.json. Nothing is invented: every printing named anywhere must exist in the Scryfall data,
// or the build stops.
//
// Usage: node tools/build-universes.mjs [--cache DIR] [--out FILE]
//   DIR keeps the downloads (default tools/universes/.cache, git-ignored); delete it to refresh. Run from rebuild/deck.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const CACHE = path.resolve(arg('--cache', path.join(HERE, 'universes', '.cache')));
const OUT = path.resolve(arg('--out', path.join(HERE, '..', 'data', 'universes.json')));
const CUR = JSON.parse(fs.readFileSync(path.join(HERE, 'universes', 'curation.json'), 'utf8'));
const UA = {'User-Agent': 'CommanderCompanion-universes/1.0', Accept: 'application/json'};
const MTGJSON_SETS = ['SLD', 'SLC', 'PMEI', 'CLU'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(CACHE, {recursive: true});

async function getJson(url) {
  for (let t = 0; ; t++) {
    const r = await fetch(url, {headers: UA});
    if (r.ok) return r.json();
    if (t > 3) throw new Error(url + ' ' + r.status);
    await sleep(1000 * (t + 1));
  }
}
async function cached(name, make) {
  const f = path.join(CACHE, name);
  if (!fs.existsSync(f)) {
    console.log('fetch ' + name);
    const v = await make();
    fs.writeFileSync(f, typeof v === 'string' || Buffer.isBuffer(v) ? v : JSON.stringify(v));
  }
  return f;
}

// 1. downloads
const meta = JSON.parse(fs.readFileSync(await cached('bulk-meta.json', () => getJson('https://api.scryfall.com/bulk-data/default-cards')), 'utf8'));
const bulkUrl = meta.jsonl_download_uri || meta.download_uri;
const bulkFile = await cached('default-cards' + (/\.jsonl\.gz$/.test(bulkUrl) ? '.jsonl.gz' : '.json'), async () => Buffer.from(await (await fetch(bulkUrl, {headers: UA})).arrayBuffer()));
const ubFile = await cached('ub-ids.json', async () => {
  let url = 'https://api.scryfall.com/cards/search?' + new URLSearchParams({q: 'is:universesbeyond', unique: 'prints', include_extras: 'true', include_variations: 'true'});
  const ids = [];
  while (url) {
    const d = await getJson(url);
    d.data.forEach(c => ids.push(c.id));
    url = d.has_more ? d.next_page : null;
    await sleep(120);
  }
  return ids;
});
const subsetOf = new Map(); // scryfall printing id -> MTGJSON subsets (Secret Lair drop names)
for (const s of MTGJSON_SETS) {
  const f = await cached('mtgjson-' + s + '.json', () => getJson('https://mtgjson.com/api/v5/' + s + '.json'));
  for (const c of JSON.parse(fs.readFileSync(f, 'utf8')).data.cards) if (c.subsets && c.subsets.length) subsetOf.set(c.identifiers.scryfallId, c.subsets);
}
const UB = new Set(JSON.parse(fs.readFileSync(ubFile, 'utf8')));

// 2. every paper printing
const P = []; // {k, id, oid, name, set, st, cn, at, fl, ub, tl, lay}
{
  const push = c => {
    if (c.digital || !(c.games || []).includes('paper')) return;
    const tl = c.type_line || (c.card_faces || []).map(f => f.type_line || '').join(' // ');
    P.push({k: c.set + '/' + c.collector_number, id: c.id, oid: c.oracle_id || (c.card_faces && c.card_faces[0].oracle_id), name: c.name, set: c.set, st: c.set_type,
      cn: c.collector_number, at: c.released_at, sn: c.set_name, rar: c.rarity, re: !!c.reprint, ill: c.illustration_id || (c.card_faces && c.card_faces[0].illustration_id) || '', fl: c.flavor_name || (c.card_faces || []).map(f => f.flavor_name).filter(Boolean).join(' // ') || '', ub: UB.has(c.id), tl, lay: c.layout,
      ci: (c.color_identity || []).join(''), cmd: (c.legalities || {}).commander === 'legal', usd: c.prices && c.prices.usd != null ? Math.round(parseFloat(c.prices.usd) * 100) : null, promo: !!c.promo});
  };
  if (/\.gz$/.test(bulkFile)) {
    const rl = readline.createInterface({input: fs.createReadStream(bulkFile).pipe(zlib.createGunzip()), crlfDelay: Infinity});
    for await (const line of rl) if (line.trim()) push(JSON.parse(line));
  } else JSON.parse(fs.readFileSync(bulkFile, 'utf8')).forEach(push);
}
const byKey = new Map(P.map(p => [p.k, p]));
const missingUB = [...UB].filter(id => !P.some(p => p.id === id)).length; // digital-only UB printings are expected here
console.log(P.length + ' paper printings, ' + P.filter(p => p.ub).length + ' Universes Beyond (' + missingUB + ' UB ids not in paper data)');

// 3. universes from curation
const U = CUR.universes;
const ids = Object.keys(U);
const parentOf = id => U[id].parent || null;
const withParents = id => (parentOf(id) ? [id, ...withParents(parentOf(id))] : [id]);
const setU = new Map(); // set code -> universe id
ids.forEach(id => (U[id].sets || []).forEach(s => {
  if (setU.has(s)) throw new Error('set ' + s + ' in two universes');
  setU.set(s, id);
}));
const prefixes = ids.flatMap(id => (U[id].subsets || []).map(p => [p, id])).sort((a, b) => b[0].length - a[0].length);
const subsetU = name => {
  const h = prefixes.find(([p]) => name === p || name.startsWith(p + ':') || name.startsWith(p + ' ('));
  return h ? h[1] : null;
};

const uni = new Map(); // printing key -> Set(universe)
const why = new Map(); // printing key -> rule
const add = (p, id, rule) => {
  if (!uni.has(p.k)) uni.set(p.k, new Set());
  withParents(id).forEach(u => uni.get(p.k).add(u));
  if (!why.has(p.k)) why.set(p.k, rule);
};
const excluded = {}; // universe -> printings in its sets that are not Universes Beyond
// a. whole sets: only the printings Scryfall tags as Universes Beyond (a product can hold other cards). For a universe Magic
//    makes itself (D&D) there is no tag: a reprint counts only with art of its own (no printing outside the universe has it).
const artOutside = new Map(); // universe -> illustration ids used outside its sets
for (const id of ids) if (U[id].magic) artOutside.set(id, new Set(P.filter(p => setU.get(p.set) !== id && p.ill).map(p => p.ill)));
for (const p of P) {
  const id = setU.get(p.set);
  if (!id) continue;
  if (p.ub || (U[id].magic && (!p.re || (p.ill && !artOutside.get(id).has(p.ill))))) add(p, id, 'set');
  else (excluded[id] = excluded[id] || []).push(p.k);
}
// b. Secret Lair drop names
const unmappedSubsets = new Map();
for (const p of P) {
  if (!p.ub || uni.has(p.k)) continue;
  for (const s of subsetOf.get(p.id) || []) {
    const id = subsetU(s);
    if (id) add(p, id, 'drop');
    else unmappedSubsets.set(s, (unmappedSubsets.get(s) || 0) + 1);
  }
}
// c. hand-checked printings
for (const e of CUR.printings.list) {
  if (!U[e.u]) throw new Error('curation names unknown universe ' + e.u);
  for (const k of e.p) {
    const p = byKey.get(k);
    if (!p) throw new Error('curation names a printing Scryfall does not have: ' + k);
    if (!p.ub && !U[e.u].magic) throw new Error('curation names a printing that is not Universes Beyond: ' + k);
    add(p, e.u, 'hand');
  }
}
const unknown = new Set();
for (const e of CUR.printings.unknown || []) for (const k of e.p) {
  if (!byKey.has(k)) throw new Error('curation names a printing Scryfall does not have: ' + k);
  unknown.add(k);
}
// d. same-day drop: an unplaced Secret Lair printing released the same day as drops of exactly one universe joins it
{
  const day = new Map();
  for (const p of P) if (p.ub && (p.set === 'sld' || p.set === 'slc') && (why.get(p.k) === 'drop' || why.get(p.k) === 'hand')) {
    if (!day.has(p.at)) day.set(p.at, new Set());
    uni.get(p.k).forEach(u => day.get(p.at).add(u));
  }
  for (const p of P) {
    if (!p.ub || uni.has(p.k) || unknown.has(p.k) || (p.set !== 'sld' && p.set !== 'slc')) continue;
    const us = day.get(p.at);
    if (!us) continue;
    const leaves = [...us].filter(u => ![...us].some(v => parentOf(v) === u)); // most specific
    if (leaves.length === 1) add(p, leaves[0], 'same-day');
  }
}

// 4. cards (gameplay identity): a card belongs to a universe when it was first printed there
const NOT_CARD = new Set(['token', 'memorabilia', 'minigame']);
const isCard = p => !NOT_CARD.has(p.st) && !/token|emblem|art_series/.test(p.lay) && p.oid;
const byOid = new Map();
P.filter(isCard).forEach(p => {
  if (!byOid.has(p.oid)) byOid.set(p.oid, []);
  byOid.get(p.oid).push(p);
});
const cardU = new Map(); // oid -> Set(universe)
const nameOf = new Map();
const unplacedCards = [];
for (const [oid, ps] of byOid) {
  nameOf.set(oid, ps[0].name);
  const first = ps.reduce((a, p) => (p.at < a ? p.at : a), '9999');
  const firsts = ps.filter(p => p.at === first);
  const native = firsts.some(p => p.ub || (setU.has(p.set) && U[setU.get(p.set)].magic));
  if (!native) continue;
  const us = new Set();
  // the card's universes: those of its printings that show it as itself (no flavor name), wherever placed
  ps.filter(p => !p.fl && uni.has(p.k)).forEach(p => uni.get(p.k).forEach(u => us.add(u)));
  if (us.size) cardU.set(oid, us);
  else unplacedCards.push(ps[0].name);
}
// 5. characters: a sub-universe (Spider-Man inside Marvel) takes the parent's cards and printings whose character is one of its own
const charKey = s => s.split(' // ').map(f => f.split(',')[0].trim());
const chars = {};
for (const id of ids) {
  const ch = U[id].characters;
  if (!ch) continue;
  const keys = new Set(ch.extra || []);
  for (const [oid, us] of cardU) {
    if (!us.has(id)) continue;
    const ps = byOid.get(oid).filter(p => U[id].sets.includes(p.set));
    if (ps.length && /Legendary/.test(ps[0].tl) && /Creature|Planeswalker/.test(ps[0].tl)) charKey(ps[0].name).forEach(k => keys.add(k));
  }
  const re = ch.match ? new RegExp(ch.match) : null;
  const hit = name => charKey(name).some(k => keys.has(k) || (re && re.test(k)));
  const par = parentOf(id);
  for (const [oid, us] of cardU) {
    if (!us.has(par) || !(us.has(id) || hit(nameOf.get(oid)))) continue;
    us.add(id);
    // every printing of the card that shows it as itself in a parent product shows the sub-universe too (Aunt May in
    // Marvel Super Heroes Commander is still Aunt May)
    byOid.get(oid).filter(p => !p.fl && uni.has(p.k) && uni.get(p.k).has(par) && !uni.get(p.k).has(id)).forEach(p => add(p, id, 'character'));
  }
  for (const p of P) if (p.fl && uni.has(p.k) && uni.get(p.k).has(par) && hit(p.fl)) add(p, id, 'character');
  chars[id] = [...keys].sort();
}
// 6. a Universes Beyond printing shown as itself, not yet placed, of a card that belongs to universes: it joins them (promos)
for (const p of P) {
  if (!p.ub || uni.has(p.k) || p.fl || !cardU.has(p.oid)) continue;
  cardU.get(p.oid).forEach(u => add(p, u, 'card'));
}

// 7. output
const uniKeyOf = p => p.set + '/' + p.cn;
const cnSort = (a, b) => a.localeCompare(b, 'en', {numeric: true});
const setSize = new Map();
P.forEach(p => setSize.set(p.set, (setSize.get(p.set) || 0) + 1));
const out = {
  v: CUR.v,
  built: new Date().toISOString().slice(0, 10),
  source: {scryfall: meta.updated_at, ub: 'Scryfall is:universesbeyond', drops: 'MTGJSON subsets ' + MTGJSON_SETS.join(' ')},
  rules: 'sets: every printing in the set is on theme. printings: single printings (set/collector number). cards: oracle ids first printed in the universe (gameplay identity). flavor: printings showing a character under another name. byDay: printings placed only by release day (lower confidence). A universe includes its sub-universes (parent). unattributed: Universes Beyond printings whose universe is not known; never claim one for them.',
  universes: {},
  unattributed: []
};
const stats = {};
for (const id of ids) {
  const ks = [...uni].filter(([, s]) => s.has(id)).map(([k]) => k);
  const per = new Map();
  ks.forEach(k => {
    const s = byKey.get(k).set;
    per.set(s, (per.get(s) || 0) + 1);
  });
  const whole = [...per].filter(([s, n]) => n === setSize.get(s)).map(([s]) => s).sort();
  const ws = new Set(whole);
  const e = {name: U[id].name};
  if (U[id].parent) e.parent = U[id].parent;
  if (U[id].magic) e.magic = true;
  e.sets = whole;
  e.printings = ks.filter(k => !ws.has(byKey.get(k).set)).sort(cnSort);
  e.cards = Object.fromEntries([...cardU].filter(([, s]) => s.has(id)).map(([o]) => [o, nameOf.get(o)]).sort((a, b) => a[1].localeCompare(b[1])));
  e.flavor = Object.fromEntries(ks.filter(k => byKey.get(k).fl).sort(cnSort).map(k => [k, byKey.get(k).fl]));
  const weak = e.printings.filter(k => why.get(k) === 'same-day');
  if (weak.length) e.byDay = weak; // placed only because they came out the same day as this universe's drops
  if (chars[id]) e.characters = chars[id];
  if (excluded[id]) e.excluded = excluded[id].sort(cnSort);
  out.universes[id] = e;
  stats[id] = {sets: whole.length, printings: ks.length, cards: Object.keys(e.cards).length};
}
out.unattributed = P.filter(p => p.ub && !uni.has(p.k)).map(p => p.k).sort(cnSort);
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, JSON.stringify(out));
// Per card: its printings that show some universe (oracle id -> "set/cn set/cn ..."), so the app can fetch prices for exactly
// those printings of the cards in a deck (Scryfall /cards/collection) instead of every printing of every card.
{
  const tp = {};
  for (const p of P) if (uni.has(p.k) && isCard(p)) (tp[p.oid] = tp[p.oid] || []).push(p.k);
  Object.values(tp).forEach(a => a.sort(cnSort));
  const TP = path.join(path.dirname(OUT), 'theme-prints.json');
  fs.writeFileSync(TP, JSON.stringify({v: CUR.v, built: out.built, cards: Object.fromEntries(Object.entries(tp).map(([o, a]) => [o, a.join(' ')]))}));
  console.log('theme-prints: ' + Object.keys(tp).length + ' cards, ' + fs.statSync(TP).size + ' bytes, gz ' + zlib.gzipSync(fs.readFileSync(TP)).length);
}
const gz = zlib.gzipSync(fs.readFileSync(OUT)).length;
const rules = {};
why.forEach(r => (rules[r] = (rules[r] || 0) + 1));
console.log(JSON.stringify({file: path.relative(process.cwd(), OUT), bytes: fs.statSync(OUT).size, gz, rules, unattributed: out.unattributed.length, unplacedCards: unplacedCards.length}));
Object.entries(stats).forEach(([id, s]) => console.log(id.padEnd(24) + ' sets ' + String(s.sets).padStart(3) + '  printings ' + String(s.printings).padStart(5) + '  cards ' + String(s.cards).padStart(5)));
if (unmappedSubsets.size) console.log('UB drop names with no universe: ' + [...unmappedSubsets].map(([s, n]) => s + ' (' + n + ')').join('; '));
// Test fixture (tools/tests/suite/v4/fixtures/universe-cards.json): real rows the scenario 4 and 14 checks read, so the tests
// run offline. Cards: Spider-Man and Marvel cards, some TMNT ones and named staples. Prints: every paper printing of a few
// staples with Scryfall's daily USD market estimate in cents.
const FIX = arg('--fixtures');
if (FIX) {
  const STAPLES = ['Sol Ring', 'Command Tower', 'Swords to Plowshares', 'Arcane Signet', 'Llanowar Elves', 'Solemn Simulacrum', 'Abundant Growth', 'Zurgo Helmsmasher', 'Lightning Greaves'];
  const want = new Set(STAPLES);
  for (const [oid, us] of cardU) if (us.has('marvel') || us.has('tmnt')) want.add(nameOf.get(oid));
  const cards = [...byOid].filter(([oid]) => want.has(nameOf.get(oid))).map(([oid, ps]) => {
    const p = ps.find(x => x.cmd) || ps[0];
    return {oid, name: p.name, tl: p.tl, ci: p.ci, cmd: ps.some(x => x.cmd)};
  }).sort((a, b) => a.name.localeCompare(b.name));
  const prints = {};
  const row = p => ({set: p.set, cn: p.cn, usd: p.usd, promo: p.promo, id: p.id, sn: p.sn, at: p.at, rar: p.rar, fl: p.fl || undefined});
  ['Sol Ring', 'Command Tower', 'Llanowar Elves', 'Lightning Greaves', 'Arcane Signet'].forEach(n => (prints[n] = P.filter(p => p.name === n && isCard(p)).map(row).sort((a, b) => cnSort(uniKeyOf(a), uniKeyOf(b)))));
  // every Spider-Man printing (for the browser check's stand-in of Scryfall's /cards/collection)
  const spidey = P.filter(p => uni.has(p.k) && uni.get(p.k).has('spider-man') && isCard(p)).map(p => Object.assign(row(p), {name: p.name}));
  fs.mkdirSync(FIX, {recursive: true});
  fs.writeFileSync(path.join(FIX, 'universe-cards.json'), JSON.stringify({source: 'Scryfall default_cards ' + meta.updated_at + ' (usd = market estimate, cents)', cards, prints, spidey}));
  console.log('fixture: ' + cards.length + ' cards, ' + Object.values(prints).reduce((a, x) => a + x.length, 0) + ' printings');
}
if (process.argv.includes('--report')) {
  console.log('\nUNATTRIBUTED (Universes Beyond printings placed in no universe):');
  out.unattributed.forEach(k => {
    const p = byKey.get(k);
    console.log('  ' + k.padEnd(14) + p.at + '  ' + p.name + (p.fl ? ' | ' + p.fl : ''));
  });
  console.log('\nSAME-DAY (placed only by release day; check these by eye):');
  [...why].filter(([, r]) => r === 'same-day').map(([k]) => byKey.get(k)).sort((a, b) => cnSort(a.k, b.k)).forEach(p =>
    console.log('  ' + p.k.padEnd(14) + p.at + '  ' + [...uni.get(p.k)].join(',').padEnd(26) + p.name + (p.fl ? ' | ' + p.fl : '')));
  console.log('\nUNPLACED CARDS (first printed as Universes Beyond, no universe): ' + unplacedCards.sort().join('; '));
}
