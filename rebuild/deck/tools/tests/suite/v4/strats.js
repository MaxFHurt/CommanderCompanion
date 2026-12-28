// The strategies a player can pick (engine/strats.js; owner, 26 Dec). node v4/strats.js ../candidate [samples]
// Fails when a strategy has no words, no category, a name used twice, or hardly any cards; or when two that are meant to be separate
// (lifegain and life drain) read the same cards. With "samples" prints each one's count and its best known cards.
const path = require('path');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), run = H.run, show = process.argv[3] === 'samples';
let bad = 0;
const T = (id, ok, info) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + (info ? ' · ' + info : '')); };
const R = run(`(() => { const L = LIB.filter(c => legalIn(c, 'commander')), out = [];
  stratCatalog(null).forEach(g => g.items.forEach(x => { const hit = L.filter(c => matchAim(c, x.k, '') >= 0.7).sort((a, b) => (matchAim(b, x.k, '') - matchAim(a, x.k, '')) || (a.r || 1e6) - (b.r || 1e6));
    out.push({g: g.id, k: x.k, label: x.label, n: hit.length, full: hit.filter(c => matchAim(c, x.k, '') === 1).length, top: hit.slice(0, 12).map(c => c.n)}); }));
  return JSON.stringify({out, picks: Object.keys(PICKS), themes: themeKeys(), split: Object.keys(STRAT_SPLIT)}); })()`);
const J = JSON.parse(R), keys = J.out.map(x => x.k), fit = (n, k) => run(`matchAim(find(${JSON.stringify(n)}), ${JSON.stringify(k)}, '')`);
if (show) J.out.forEach(x => console.log(x.g.padEnd(11) + x.k.padEnd(14) + String(x.n).padStart(6) + String(x.full).padStart(6) + '  ' + x.top.join('; ')));
T('STRAT-01 every strategy is in one category', new Set(keys).size === keys.length && J.picks.concat(J.themes.filter(k => k !== 'tribal' && !J.split.includes(k))).every(k => keys.includes(k)), J.picks.concat(J.themes).filter(k => !keys.includes(k)).join());
T('STRAT-02 names are all different', new Set(J.out.map(x => x.label.toLowerCase())).size === J.out.length);
const thin = J.out.filter(x => x.n < 20 && x.k !== 'combo');
T('STRAT-03 every strategy finds cards', !thin.length, thin.map(x => x.k + ' ' + x.n).join());
const pairs = [['Soul Warden', 'lifegained', 1], ['Soul Warden', 'lifedrain', 0], ['Ajani\'s Pridemate', 'lifegained', 1], ['Bloodchief Ascension', 'lifedrain', 1], ['Exsanguinate', 'lifedrain', 1], ['Night\'s Whisper', 'lifedrain', 0], ['Night\'s Whisper', 'lifegained', 0],
  ['Mulldrifter', 'etb', 1], ['Panharmonicon', 'etb', 1], ['Ephemerate', 'flicker', 1], ['Swords to Plowshares', 'lifegained', 0], ['Hardened Scales', 'counters', 1], ['Thoughtseize', 'discard', 1], ['Mind Rot', 'discard', 1], ['Faithless Looting', 'discard', 0], ['Windfall', 'wheels', 1], ['Temple of Mystery', 'etb', 0],
  ['Sol Ring', 'etb', 0], ['Time Warp', 'extraturns', 1], ['Animate Dead', 'reanimator', 1], ['Crop Rotation', 'landkill', 0], ['Armageddon', 'landkill', 1], ['Necropotence', 'morph', 0], ['Willbender', 'morph', 1], ['Relentless Assault', 'extracombats', 1],
  // every plan (owner, 28 Dec): newer wordings of old plans, and cards that only look like one
  ['Aberrant Return', 'reanimator', 1], ['Too Evil to Stay Dead', 'reanimator', 1], ['Shadow of the Goblin', 'reanimator', 0], ['Victimize', 'reanimator', 1], ['Harmless Offering', 'chaos', 1], ['Black Cat, Cunning Thief', 'steal', 1], ['Rhystic Study', 'annoy', 1],
  ['Painful Quandary', 'annoy', 1], ['Sol Ring', 'annoy', 0], ['Propaganda', 'safe', 1], ['Faithless Looting', 'castgrave', 1], ['Birthing Pod', 'pod', 1], ['Panharmonicon', 'triggers', 1], ['Cultivate', 'manaramp', 1], ['Grim Monolith', 'stun', 0]].filter(p => run(`!!find(${JSON.stringify(p[0])})`));
const wrong = pairs.filter(([n, k, w]) => (fit(n, k) >= 0.7 ? 1 : 0) !== w);
T('STRAT-04 known cards read as their strategy', !wrong.length, pairs.length + ' cards' + (wrong.length ? ', wrong: ' + wrong.map(x => x.join(' ')).join('; ') : ''));
const words = run(`typeof sumRead === 'function' ? stratCatalog(null).flatMap(g => g.items).filter(x => !sumRead(x.k, '').key).map(x => x.k).join() : ''`);
T('STRAT-05 every strategy says what it does', !words, words);
// Outlets that feed a plan (owner, 28 Dec: Trading Post is "perfect for reanimater"): s a sacrifice outlet, d a discard outlet
const FEED = {'Trading Post': 'sd', 'Phyrexian Altar': 's', 'Viscera Seer': 's', 'Goblin Bombardment': 's', 'Altar of Dementia': 's', 'Birthing Pod': 's', 'Faithless Looting': 'd', 'Thrill of Possibility': 'd', 'Merfolk Looter': 'd',
  'Smuggler\'s Copter': 'd', 'Putrid Imp': 'd', 'Fauna Shaman': 'd', 'Daretti, Scrap Savant': 'd', 'Yawgmoth, Thran Physician': 'sd', 'Sol Ring': '', 'Mind Rot': '', 'Blood Artist': '', 'Dictate of Erebos': '', 'Sakura-Tribe Elder': '',
  'Mind Stone': '', 'Street Wraith': '', 'Liliana of the Veil': '', 'Trade Routes': '', 'Windfall': '', 'Necropotence': '', 'Fleshbag Marauder': ''};
const got = JSON.parse(run(`JSON.stringify(Object.fromEntries(${JSON.stringify(Object.keys(FEED))}.map(n => { const f = feeds(find(n)); return [n, (f.sac ? 's' : '') + (f.dis ? 'd' : '')]; })))`)), off = Object.keys(FEED).filter(n => got[n] !== FEED[n]);
T('STRAT-06 outlets that feed a graveyard or sacrifice plan are read', !off.length, Object.keys(FEED).length + ' cards' + (off.length ? ', wrong: ' + off.map(n => n + ' "' + got[n] + '"').join('; ') : ''));
// the card window's verdict in a deck whose plans the player picked; an artifact that feeds none of them stays as it was
const tip = JSON.parse(run(`(() => { const d = {id: 'tp', name: 'tp', format: 'commander', commander: 'Deadpool, Trading Card', tier: 'mid', aims: ['annoy', 'sacrifice', 'reanimator', 'etb', 'lifegained'], aimAuto: false, aimLocked: true, tribe: '', colors: [], cards: [], dismissed: []};
  const f = n => { const r = evalFit(d, find(n)); return {level: r.level, pros: r.pros.join(' ')}; }; return JSON.stringify({post: f('Trading Post'), other: f('Whetstone')}); })()`));
T('STRAT-07 Trading Post suits a reanimator and sacrifice deck', /good|great/.test(tip.post.level) && /Reanimator, it puts creatures/.test(tip.post.pros) && !/good|great/.test(tip.other.level), tip.post.level + ', ' + tip.other.level + ' · ' + tip.post.pros);
process.exit(bad ? 1 : 0);
