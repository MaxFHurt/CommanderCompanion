// The cards each strategy's players run far more than other decks do, for the strategies a player picks (engine/strats.js PICKS):
// only those the strategy's own reader does not see from the card's text. Read from EDHREC's theme pages. Run by hand when a
// strategy or its reader changes, or once in a while for new cards; then sh tools/build.sh.
//   node tools/strat-cards.mjs <cards.json.gz> [folder that keeps the downloaded pages]
// <cards.json.gz>: Scryfall card objects, such as the test layout's proto/snapshot/cards.json.gz.
import fs from 'node:fs'; import vm from 'node:vm'; import zlib from 'node:zlib'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const DECK = fileURLToPath(new URL('..', import.meta.url)), [cards, dir0] = process.argv.slice(2);
if (!cards) { console.error('usage: node tools/strat-cards.mjs <cards.json.gz> [page folder]'); process.exit(1); }
const dir = dir0 || path.join(os.homedir(), '.cache/cc-themes'); fs.mkdirSync(dir, {recursive: true});
// how much more often than in other decks a card is played, in how many decks at least, and how many cards a theme gives
const LIFT = 3, DECKS = 20, TOP = 60, KEEP = 30; // KEEP: the most typical of the unread ones, per strategy
const ctx = vm.createContext({console}), run = c => vm.runInContext(c, ctx), F = JSON.parse(fs.readFileSync(path.join(DECK, 'files.json'), 'utf8'));
for (const f of F.data.concat(F.engine)) if (f !== 'strat-cards.js') vm.runInContext(fs.readFileSync(path.join(DECK, f), 'utf8'), ctx, {filename: f});
ctx.__raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(cards)));
run('buildIndex(__raw.map(fromScryfall).filter(Boolean))');
const picks = JSON.parse(run('JSON.stringify(Object.keys(PICKS).map(k => [k, PICKS[k].tag || [], !!PICKS[k].land]))')), out = {};
for (const [k, tags, land] of picks) {
  const names = new Map();
  for (const t of tags) {
    const f = path.join(dir, t + '.json');
    if (!fs.existsSync(f)) try { execFileSync('curl', ['-sSf', '-m', '30', '-o', f, 'https://json.edhrec.com/pages/tags/' + t + '.json']); } catch (e) { console.log('no page: ' + t); continue; }
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log('bad page: ' + t); continue; }
    const lift = new Map();
    for (const L of j.container.json_dict.cardlists) if (!/commander/i.test(L.tag)) for (const c of L.cardviews) if (c.lift >= LIFT && c.num_decks >= DECKS) lift.set(c.name, c.lift);
    [...lift].sort((a, b) => b[1] - a[1]).slice(0, TOP).forEach(x => names.set(x[0], Math.max(x[1], names.get(x[0]) || 0)));
  }
  ctx.__n = [...names].sort((a, b) => b[1] - a[1]).map(x => x[0]); ctx.__k = k; ctx.__l = land;
  const miss = JSON.parse(run('JSON.stringify(__n.map(find).filter(c => c && (__l || !tags(c).land) && pickFit(c, __k) < 0.7).map(c => c.n))'));
  if (miss.length) out[k] = [...new Set(miss)].slice(0, KEEP).sort().join('|');
  console.log(k.padEnd(14) + String(names.size).padStart(4) + ' typical cards, ' + String(miss.length).padStart(3) + ' not read from their text');
}
// the share of all Commander cards each strategy covers, so a deck's own plans stand out from what any pile of cards has
ctx.__out = out; run('var STRAT_CARDS = __out; STRATC.clear(); LIB.forEach(c => { c._strat = null; })');
const share = JSON.parse(run(`(() => { const L = LIB.filter(c => legalIn(c, 'commander') && !tags(c).land); return JSON.stringify(Object.fromEntries(stratCatalog(null).flatMap(g => g.items).map(x => [x.k, +(L.filter(c => matchAim(c, x.k, '') >= 0.7).length / L.length).toFixed(4)]))); })()`));
fs.writeFileSync(path.join(DECK, 'strat-cards.js'), '// Made by tools/strat-cards.mjs (EDHREC theme pages): do not edit. {strategy: cards its players run that its reader does not see}\nconst STRAT_CARDS = ' + JSON.stringify(out, null, 1) + ';\n// strategy: the share of all Commander cards that do it\nconst STRAT_SHARE = ' + JSON.stringify(share) + ';\n');
