// V4 Phase 08 checks: which printing a deck entry uses and its chips (engine/universes.js deckThemeOf, uniThemeKeys, printPick,
// printSummaryOf), on real data (data/universes.json, data/theme-prints.json, fixtures/universe-cards.json). Offline.
// Usage: node v4/printchips.js        Prints one line per check and "N passed, M failed"; exits 1 on any failure.
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const U = require(path.join(ROOT, 'engine/universes.js'));
const ix = U.uniIndex(require(path.join(ROOT, 'data/universes.json')));
const TP = require(path.join(ROOT, 'data/theme-prints.json')).cards;
const F = require(path.join(__dirname, 'fixtures/universe-cards.json'));
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
const card = n => F.cards.find(c => c.name === n);
const PP = card('Peter Parker // Amazing Spider-Man'), CAP = card('Captain America, Super-Soldier'), SOL = card('Sol Ring');
const priceOf = (n, k) => { const p = F.prints[n].find(x => x.set + '/' + x.cn === k); return p ? p.usd : null; };
const cheapest = n => F.prints[n].filter(p => Number.isInteger(p.usd)).map(p => ({key: p.set + '/' + p.cn, usd: p.usd})).sort((a, b) => a.usd - b.usd || a.key.localeCompare(b.key))[0];
const themeOf = (n, th) => U.uniThemeKeys(ix, TP[card(n).oid], th).map(key => ({key, usd: priceOf(n, key)}));

// the deck's theme
const tSpidey = U.deckThemeOf(ix, {}, PP.oid), tWide = U.deckThemeOf(ix, {themeWide: true}, PP.oid), tCap = U.deckThemeOf(ix, {}, CAP.oid);
T('P08-01', 'Spider-Man deck: theme Spider-Man, offers widening to Marvel', tSpidey.universes.join() === 'spider-man' && tSpidey.widen === 'marvel', JSON.stringify(tSpidey));
T('P08-02', 'after "all of Marvel": theme Marvel, offers narrowing back', tWide.universes.join() === 'marvel' && tWide.narrow === 'spider-man' && !tWide.widen, JSON.stringify(tWide));
T('P08-03', 'Captain America deck: all of Marvel, nothing to widen', tCap.universes.join() === 'marvel' && !tCap.widen, JSON.stringify(tCap));
T('P08-04', 'the deck\'s own choice wins over the default', U.deckThemeOf(ix, {theme: {universes: ['tmnt']}}, PP.oid).universes.join() === 'tmnt');
T('P08-05', 'a generic commander: no universe, the deck\'s sets still count', JSON.stringify(U.deckThemeOf(ix, {sets: ['MSC']}, card('Zurgo Helmsmasher').oid)) === JSON.stringify({universes: [], sets: ['msc'], widen: null, narrow: null}));

// theme printings of a card come only from real data
const solSp = themeOf('Sol Ring', tSpidey);
T('P08-06', 'Sol Ring has exactly its real Spider-Man printings (sld 1988, 1993)', solSp.map(p => p.key).sort().join() === 'sld/1988,sld/1993', JSON.stringify(solSp));
T('P08-07', 'Sol Ring under all of Marvel also has the Marvel Super Heroes printings', themeOf('Sol Ring', tWide).some(p => p.key === 'msc/214'));

// the pick and its chips (scenario 14 again, through the deck path)
const ch = cheapest('Sol Ring');
const a = U.printPick({cheapest: ch, theme: solSp, prefer: 'theme', room: null});
T('P08-08', 'Spider-Man Sol Ring at +$14 stays on the cheapest printing with "Theme version +$x"', a.use.key === ch.key && a.chips[0].kind === 'theme-over' && a.chips[0].text === 'Theme version +$' + ((Math.min(...solSp.map(p => p.usd)) - ch.usd) / 100).toFixed(2), JSON.stringify(a));
const b = U.printPick({cheapest: ch, theme: themeOf('Sol Ring', tWide), prefer: 'theme', room: null});
T('P08-09', 'under all of Marvel the $1.36 Marvel Sol Ring is picked, "On theme"', b.why === 'theme' && b.use.key === 'msc/214' && b.chips.map(c => c.kind).join() === 'on-theme', JSON.stringify(b));
const c = U.printPick({cheapest: ch, theme: themeOf('Sol Ring', tWide), prefer: 'theme', room: 10});
T('P08-10', 'a strict budget with 10 cents left keeps the cheapest; the chip says the theme version is over budget', c.why === 'cheapest' && c.chips[0].kind === 'theme-over', JSON.stringify(c));
const d = U.printPick({cheapest: ch, theme: themeOf('Sol Ring', tWide), prefer: 'cheapest', room: null});
T('P08-11', 'a deck preferring the cheapest keeps it, and says a theme version exists ("Off-theme printing")', d.why === 'cheapest' && d.chips[0].kind === 'off-theme', JSON.stringify(d));
const e = U.printPick({exact: {key: 'sld/1988', usd: priceOf('Sol Ring', 'sld/1988')}, cheapest: ch, theme: solSp, prefer: 'theme'});
T('P08-12', 'the player\'s own printing is kept: "On theme" and "Cheaper printing −$x"', e.why === 'exact' && e.use.key === 'sld/1988' && e.chips.map(x => x.kind).join() === 'on-theme,cheaper', JSON.stringify(e));
const f = U.printPick({cheapest: cheapest('Llanowar Elves'), theme: themeOf('Llanowar Elves', tSpidey), prefer: 'theme'});
T('P08-13', 'no Spider-Man Llanowar Elves: cheapest, a quiet "No known theme printing" (not on the row)', f.why === 'cheapest' && f.chips.length === 1 && f.chips[0].kind === 'no-theme' && f.chips[0].quiet, JSON.stringify(f));
const g = U.printPick({cheapest: ch, theme: [{key: 'sld/1988', usd: null}], prefer: 'theme'});
T('P08-14', 'a theme printing with no price today is never picked; it is named, not priced', g.why === 'cheapest' && g.chips[0].kind === 'off-theme' && /no price/.test(g.chips[0].note), JSON.stringify(g));
const h = U.printPick({cheapest: null, theme: [], prefer: 'cheapest'});
T('P08-15', 'nothing priced at all: no pick, only the quiet no-theme note, no crash', !h.use && h.chips.every(x => x.quiet));

// Confirm & Save read-out
const S = U.printSummaryOf({'Sol Ring': a, 'Arcane Signet': b, 'Llanowar Elves': f});
T('P08-16', 'summary counts on theme, off theme (over budget) and no theme printing, labelled as estimates',
  S.uniOnTheme === 1 && S.off === 1 && S.overBudget === 1 && S.noTheme === 1 && /daily market estimates/.test(S.text) && /\+\$/.test(S.text), JSON.stringify(S));
T('P08-17', 'an empty deck says so', U.printSummaryOf({}).text === 'No printing notes.');

const n = res.filter(Boolean).length;
console.log(n + ' passed, ' + (res.length - n) + ' failed');
process.exit(res.length - n ? 1 : 0);
