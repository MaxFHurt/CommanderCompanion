// V4 universe data checks (owner decision 8, 6 Dec: "on theme" by set and by universe, our own data). Reads
// data/universes.json (tools/build-universes.mjs) and engine/universes.js; real Scryfall rows come from
// fixtures/universe-cards.json (written by the same build with --fixtures), so the checks run offline.
// Directive scenarios: 4 (every creature from the Spider-Man universe), 5 (support cards stay unrestricted),
// 14 (a thematic printing exceeds the budget). Usage (from proto/tests or anywhere): node v4/universes.js
// Prints one line per check and "N passed, M failed"; exits 1 on any failure.
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const D = require(path.join(ROOT, 'data/universes.json'));
const U = require(path.join(ROOT, 'engine/universes.js'));
const F = require(path.join(__dirname, 'fixtures/universe-cards.json'));
const ix = U.uniIndex(D);
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
const card = n => F.cards.find(c => c.name === n);
const inId = (ci, id) => [...ci].every(x => id.includes(x));

// --- the data file itself
const ids = Object.keys(D.universes);
T('UNI-01', 'versioned, dated and sourced', D.v === 1 && /^\d{4}-\d\d-\d\d$/.test(D.built) && /Scryfall/.test(D.source.ub), JSON.stringify({v: D.v, built: D.built}));
T('UNI-02', 'every parent named is a universe', ids.every(id => !D.universes[id].parent || D.universes[id].parent in D.universes));
const KEY = /^[a-z0-9]+\/[0-9A-Za-z★†z-]+$/;
const bad = ids.flatMap(id => D.universes[id].printings.filter(k => !KEY.test(k)));
T('UNI-03', 'printings are "set/collector number" keys', !bad.length, bad.slice(0, 5));
const sub = ids.filter(id => D.universes[id].parent).flatMap(id => {
  const p = D.universes[D.universes[id].parent], c = D.universes[id];
  return [...c.printings.filter(k => !p.printings.includes(k) && !p.sets.includes(k.split('/')[0])), ...Object.keys(c.cards).filter(o => !(o in p.cards))].map(x => id + ':' + x);
});
T('UNI-04', 'a sub-universe is inside its parent (Spider-Man inside Marvel), printings and cards', !sub.length, sub.slice(0, 5));
const both = D.unattributed.filter(k => U.printUniverses(ix, ...k.split('/')).length);
T('UNI-05', 'unattributed printings claim no universe', !both.length, both.slice(0, 5));
T('UNI-06', 'Teenage Mutant Ninja Turtles is not Marvel (core.js UNIVERSES groups them)', U.printUniverses(ix, 'tmt', '1').join() === 'tmnt' && !U.cardUniverses(ix, card('Leonardo, Sewer Samurai').oid).includes('marvel'),
  U.printUniverses(ix, 'tmt', '1'));
T('UNI-07', 'a non-UB card in a UB product is left out (Star Trek 450† Gwyndala)', !U.printUniverses(ix, 'trk', '450†').length && (D.universes['star-trek'].excluded || []).includes('trk/450†'));
T('UNI-08', 'Secret Lair drops are split by universe (Abundant Groot is Marvel, Hadoken is Street Fighter)',
  U.printUniverses(ix, 'sld', '870').includes('marvel') && U.printUniverses(ix, 'sld', '675').join() === 'street-fighter');

// --- scenario 4: every creature from the Spider-Man universe; 5: support cards from any legal set
const PP = card('Peter Parker // Amazing Spider-Man');
const RULE = {Creature: {universes: ['spider-man']}};
const pool = F.cards.filter(c => c.cmd && inId(c.ci, PP.ci));
const fits = pool.filter(c => U.typeRuleCheck(ix, RULE, c).ok);
const cre = fits.filter(c => U.uniTypesOf(c.tl).includes('Creature'));
T('S4-01', 'Peter Parker // Amazing Spider-Man is a Spider-Man card', U.cardUniverses(ix, PP.oid).includes('spider-man'));
T('S4-02', 'enough Spider-Man creatures inside its colours to fill a deck\'s creatures (at least 30)', cre.length >= 30, cre.length);
const wrong = cre.filter(c => !U.cardUniverses(ix, c.oid).includes('spider-man'));
T('S4-03', 'every creature the rule lets through is a Spider-Man card', !wrong.length, wrong.map(c => c.name));
const nonSpidey = ['Captain America, Super-Soldier', 'Iron Man, Titan of Innovation', 'Leonardo, Sewer Samurai', 'Llanowar Elves'].map(card);
T('S4-04', 'other Marvel, TMNT and ordinary creatures are refused', nonSpidey.every(c => c && !U.typeRuleCheck(ix, RULE, c).ok), nonSpidey.map(c => c && c.name));
const vulture = card('Vulture, Feathered Fiend');
T('S4-05', 'a Spider-Man character first printed in a Marvel product counts (Vulture, Marvel Super Heroes Commander)', vulture && U.typeRuleCheck(ix, RULE, vulture).ok);
const sol = card('Solemn Simulacrum'), artCre = fits.find(c => /Artifact Creature/.test(c.tl));
T('S4-06', 'multi-type: an artifact creature must meet the creature rule (Solemn Simulacrum refused, a Spider-Man one passes)',
  !U.typeRuleCheck(ix, RULE, sol).ok && U.typeRuleCheck(ix, RULE, sol).fails.join() === 'Creature' && !!artCre, artCre && artCre.name);
T('S4-07', 'a printing showing someone else does not make the card belong (Zurgo as a 40k Ork, Abundant Growth as Groot)',
  !U.cardUniverses(ix, card('Zurgo Helmsmasher').oid).length && !U.cardUniverses(ix, card('Abundant Growth').oid).length);
const support = ['Sol Ring', 'Command Tower', 'Swords to Plowshares', 'Arcane Signet', 'Lightning Greaves'].map(card);
T('S5-01', 'support cards stay open under a creature-only rule (Sol Ring, Command Tower, Swords, Signet, Greaves)', support.every(c => c && U.typeRuleCheck(ix, RULE, c).ok), support.map(c => c && c.name));
T('S4-08', 'types read right: basic and nonbasic lands, Artifact Creature, a double-faced card by its front',
  U.uniTypesOf('Basic Land — Forest').join() === 'Basic Land' && U.uniTypesOf('Land').join() === 'Nonbasic Land' && U.uniTypesOf('Artifact Creature — Golem').join() === 'Creature,Artifact' &&
  U.uniTypesOf('Legendary Creature — Human // Legendary Planeswalker — X').join() === 'Creature');

// --- default theme from the commander (owner, 6 Dec): narrowest universe with a set of its own, one tap to widen
const td = n => JSON.stringify(U.themeDefault(ix, card(n).oid));
T('THM-01', 'Peter Parker defaults to Spider-Man (it has its own set), widening to Marvel', td('Peter Parker // Amazing Spider-Man') === '{"universes":["spider-man"],"widen":"marvel"}', td('Peter Parker // Amazing Spider-Man'));
T('THM-02', 'Vulture (Spider-Man character first printed in a Marvel product) also defaults to Spider-Man', td('Vulture, Feathered Fiend') === '{"universes":["spider-man"],"widen":"marvel"}', td('Vulture, Feathered Fiend'));
T('THM-03', 'Captain America defaults to all of Marvel, nothing wider', td('Captain America, Super-Soldier') === '{"universes":["marvel"],"widen":null}', td('Captain America, Super-Soldier'));
T('THM-04', 'a generic commander has no universe default', U.themeDefault(ix, card('Zurgo Helmsmasher').oid) === null);

// --- scenario 14: a thematic printing exceeds the budget (Sol Ring in a Spider-Man deck)
const SR = F.prints['Sol Ring'];
const real = p => SR.some(q => q.set === p.set && q.cn === p.cn && q.usd === p.usd);
const a = U.themePick(ix, SR, {universes: ['spider-man']}, null);
T('S14-01', 'a Spider-Man Sol Ring exists in the data and is a real printing with a price', a.themeKnown && real(a.theme) && a.theme.match.universe === 'spider-man', JSON.stringify(a.theme));
T('S14-02', 'the cheapest Sol Ring is a real printing and is off theme', a.cheapest && real(a.cheapest) && !U.printUniverses(ix, a.cheapest.set, a.cheapest.cn).includes('spider-man'), JSON.stringify(a.cheapest));
T('S14-03', 'the chip says the theme version is over budget, with the real difference', a.chip && a.chip.kind === 'theme-over-budget' && a.chip.diff === a.theme.usd - a.cheapest.usd &&
  a.chip.text === 'Theme version +$' + ((a.theme.usd - a.cheapest.usd) / 100).toFixed(2), JSON.stringify(a.chip));
const room = a.theme.usd - 1;
const b = U.themePick(ix, SR, {universes: ['spider-man']}, room, {cents: 1e9, share: 0});
T('S14-04', 'a budget cap alone also raises the chip (theme price over the room left)', b.chip && b.chip.kind === 'theme-over-budget', JSON.stringify(b.chip));
const c = U.themePick(ix, F.prints['Llanowar Elves'], {universes: ['spider-man']}, null);
T('S14-05', 'no Spider-Man printing: no chip and no claim (Llanowar Elves)', !c.themeKnown && !c.chip && !!c.cheapest, JSON.stringify(c));
const d = U.themePick(ix, SR, {sets: ['msc']}, null);
T('S14-06', 'by set: the theme printing comes from the chosen set and the match names the set', d.themeKnown && d.theme.set === 'msc' && d.theme.match.set === true, JSON.stringify(d.theme));
const e = U.themePick(ix, SR.map(p => Object.assign({}, p, {usd: null})), {universes: ['spider-man']}, null);
T('S14-07', 'printings without a price are never picked', !e.cheapest && !e.theme && !e.chip);
const s0 = {cents: 50, share: 0.25};
const fx = [{set: 'x', cn: '1', usd: 200}, {set: 'sld', cn: '1988', usd: 250}];
const atEdge = U.themePick(ix, fx, {universes: ['spider-man']}, null, s0), past = U.themePick(ix, [fx[0], {set: 'sld', cn: '1988', usd: 251}], {universes: ['spider-man']}, null, s0);
T('S14-08', 'slack edge: exactly 50 cents over is no chip, one cent more is', !atEdge.chip && !!past.chip, JSON.stringify([atEdge.chip, past.chip]));

const n = res.filter(Boolean).length;
console.log(n + ' passed, ' + (res.length - n) + ' failed');
process.exit(res.length - n ? 1 : 0);
