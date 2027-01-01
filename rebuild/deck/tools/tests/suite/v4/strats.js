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
  ['Mulldrifter', 'etb', 1], ['Panharmonicon', 'etb', 1], ['Ephemerate', 'flicker', 1], ['Swords to Plowshares', 'lifegained', 0], ['Hardened Scales', 'counters', 1], ['Merfolk Looter', 'selfdiscard', 1], ['Faithless Looting', 'selfdiscard', 1], ['Daretti, Scrap Savant', 'selfdiscard', 1], ['Ledger Shredder', 'selfdiscard', 1], ['Bloodtithe Harvester', 'selfdiscard', 1], ['Geier Reach Sanitarium', 'selfdiscard', 1], ['Windfall', 'selfdiscard', 1],
  ['Archon of Cruelty', 'discard', 1], ['Smallpox', 'discard', 1], ['Painful Quandary', 'discard', 1], ['Maha, Its Feathers Night', 'discard', 1], ['Maha, Its Feathers Night', 'selfdiscard', 0], ['Merfolk Looter', 'discard', 0], ['Tamiyo, Collector of Tales', 'selfdiscard', 0], ['Irrigated Farmland', 'selfdiscard', 0],
  ['Doubling Season', 'counters', 1], ['The Ozolith', 'counters', 1], ['Me, the Immortal', 'counters', 1], ['Nikara, Lair Scavenger', 'counters', 1], ['Pir, Imaginative Rascal', 'counters', 1], ['Maulfist Revolutionary', 'counters', 1], ['Solemnity', 'counters', 0], ['Vizier of Remedies', 'counters', 0], ['Thoughtseize', 'discard', 1], ['Mind Rot', 'discard', 1], ['Faithless Looting', 'discard', 0], ['Windfall', 'wheels', 1], ['Temple of Mystery', 'etb', 0],
  ['Sol Ring', 'etb', 0], ['Time Warp', 'extraturns', 1], ['Animate Dead', 'reanimator', 1], ['Crop Rotation', 'landkill', 0], ['Armageddon', 'landkill', 1], ['Necropotence', 'morph', 0], ['Willbender', 'morph', 1], ['Relentless Assault', 'extracombats', 1],
  // every plan (owner, 28 Dec): newer wordings of old plans, and cards that only look like one
  ['Aberrant Return', 'reanimator', 1], ['The Darkness Crystal', 'reanimator', 1], ['The Darkness Crystal', 'lifegained', 1], ['Oblivion Ring', 'reanimator', 0], ['Too Evil to Stay Dead', 'reanimator', 1], ['Shadow of the Goblin', 'reanimator', 0], ['Victimize', 'reanimator', 1], ['Harmless Offering', 'chaos', 1], ['Black Cat, Cunning Thief', 'steal', 1], ['Rhystic Study', 'annoy', 1],
  ['Painful Quandary', 'annoy', 1], ['Sol Ring', 'annoy', 0], ['Propaganda', 'safe', 1], ['Faithless Looting', 'castgrave', 1], ['Birthing Pod', 'pod', 1], ['Panharmonicon', 'triggers', 1], ['Cultivate', 'manaramp', 1], ['Grim Monolith', 'stun', 0]].filter(p => run(`!!find(${JSON.stringify(p[0])})`));
const wrong = pairs.filter(([n, k, w]) => (fit(n, k) >= 0.7 ? 1 : 0) !== w);
T('STRAT-04 known cards read as their strategy', !wrong.length, pairs.length + ' cards' + (wrong.length ? ', wrong: ' + wrong.map(x => x.join(' ')).join('; ') : ''));
const words = run(`typeof sumRead === 'function' ? stratCatalog(null).flatMap(g => g.items).filter(x => !sumRead(x.k, '').key).map(x => x.k).join() : ''`);
T('STRAT-05 every strategy says what it does', !words, words);
// Outlets that feed a plan (owner, 28 Dec: Trading Post is "perfect for reanimater"): s a sacrifice outlet, d a discard outlet
const FEED = {'Trading Post': 'sd', 'Phyrexian Altar': 's', 'Viscera Seer': 's', 'Goblin Bombardment': 's', 'Altar of Dementia': 's', 'Birthing Pod': 's', 'Faithless Looting': 'd', 'Thrill of Possibility': 'd', 'Merfolk Looter': 'd',
  'Smuggler\'s Copter': 'd', 'Putrid Imp': 'd', 'Fauna Shaman': 'd', 'Daretti, Scrap Savant': 'd', 'Yawgmoth, Thran Physician': 'sd', 'Sol Ring': '', 'Mind Rot': '', 'Blood Artist': '', 'Dictate of Erebos': '', 'Sakura-Tribe Elder': '',
  'Mind Stone': '', 'Street Wraith': '', 'Liliana of the Veil': '', 'Trade Routes': '', 'Windfall': 'd', 'Necropotence': '', 'Fleshbag Marauder': ''};
const got = JSON.parse(run(`JSON.stringify(Object.fromEntries(${JSON.stringify(Object.keys(FEED))}.map(n => { const f = feeds(find(n)); return [n, (f.sac ? 's' : '') + (f.dis ? 'd' : '')]; })))`)), off = Object.keys(FEED).filter(n => got[n] !== FEED[n]);
T('STRAT-06 outlets that feed a graveyard or sacrifice plan are read', !off.length, Object.keys(FEED).length + ' cards' + (off.length ? ', wrong: ' + off.map(n => n + ' "' + got[n] + '"').join('; ') : ''));
// Cards that serve a plan without being on its theme page or among its own cards (owner, 28 Dec: Pain 101 "is tailored for this type of
// deck"; his whole list was read against his plans). [card, plan, 1 when it serves it]
const SERVE = [['Pain 101', 'edh:reanimator', 1], ['Pain 101', 'edh:sacrifice', 1], ['Pain 101', 'edh:etb', 1], ['Pain 101', 'etb', 1], ['Feign Death', 'etb', 1], ['Saw in Half', 'edh:etb', 1], ['Aberrant Return', 'edh:reanimator', 1], ['Aberrant Return', 'etb', 1],
  ['Agent Venom', 'edh:sacrifice', 1], ['Eerie Gravestone', 'reanimator', 1], ['Along the Crooked Way', 'reanimator', 1], ['Super Shredder', 'sacrifice', 1], ['Endless Ranks of HYDRA', 'sacrifice', 1], ['Shadow of the Goblin', 'annoy', 1],
  ['Harmless Offering', 'annoy', 1], ['Black Cat, Cunning Thief', 'edh:etb', 1], ['Peter Parker\'s Camera', 'etb', 1], ['Spider-Verse', 'clones', 1], ['Spider-Verse', 'edh:clones', 1], ['Spider-Verse', 'copy', 1], ['Reverberate', 'clones', 0], ['Sol Ring', 'edh:artifacts', 0], ['Sol Ring', 'edh:reanimator', 0], ['Dark Ritual', 'edh:sacrifice', 0], ['Terminate', 'edh:etb', 0], ['Savage Beating', 'annoy', 0], ['Lightning Greaves', 'edh:etb', 0]];
const no = SERVE.filter(([n, a, w]) => run(`(c => (matchAim(c, ${JSON.stringify(a)}, '') >= 0.7 || aimFeed(c, ${JSON.stringify(a)}) ? 1 : 0))(find(${JSON.stringify(n)}))`) !== w);
T('STRAT-08 cards that serve a plan are read as serving it', !no.length, SERVE.length + ' pairs' + (no.length ? ', wrong: ' + no.map(x => x.join(' ')).join('; ') : ''));
const ft = JSON.parse(run(`JSON.stringify(Object.fromEntries(['Spider-Verse', 'Along the Crooked Way', 'Goblin Chieftain', 'Elvish Archdruid', 'Sliver Gravemother', 'Spider-Punk'].map(n => [n, foreignTribe(find(n))])))`));
T('STRAT-09 a card is of a creature type only when it rewards that type', !ft['Spider-Verse'] && !ft['Along the Crooked Way'] && ft['Goblin Chieftain'] === 'Goblin' && ft['Elvish Archdruid'] === 'Elf' && ft['Sliver Gravemother'] === 'Sliver' && ft['Spider-Punk'] === 'Spider', JSON.stringify(ft));
// the card window's verdict in a deck whose plans the player picked; an artifact that feeds none of them stays as it was
const tip = JSON.parse(run(`(() => { const d = {id: 'tp', name: 'tp', format: 'commander', commander: 'Deadpool, Trading Card', tier: 'mid', aims: ['annoy', 'sacrifice', 'reanimator', 'etb', 'lifegained'], aimAuto: false, aimLocked: true, tribe: '', colors: [], cards: [], dismissed: []};
  const f = n => { const r = evalFit(d, find(n)); return {level: r.level, pros: r.pros.join(' ')}; }; return JSON.stringify({post: f('Trading Post'), other: f('Whetstone')}); })()`));
T('STRAT-07 Trading Post suits a reanimator and sacrifice deck', /good|great/.test(tip.post.level) && /Reanimator, it puts creatures/.test(tip.post.pros) && !/good|great/.test(tip.other.level), tip.post.level + ', ' + tip.other.level + ' · ' + tip.post.pros);
// The main plan's own job, apart from the cards that help it (owner, 28 Dec: "I had a ton of mana and didn't find many reanimating spells"),
// and ramp that gives mana once, which is no part of the mana base
const DID = [['Animate Dead', 'reanimator', 1], ['Victimize', 'reanimator', 1], ['Too Evil to Stay Dead', 'reanimator', 1], ['Living Death', 'reanimator', 1], ['Sun Titan', 'reanimator', 1], ['Entomb', 'reanimator', 0], ['The Darkness Crystal', 'reanimator', 1], ['Gisa, Glorious Resurrector', 'reanimator', 1], ['Oblivion Ring', 'reanimator', 0], ['Conjurer\'s Closet', 'reanimator', 0], ['Ashiok, Nightmare Weaver', 'reanimator', 0], ['Faithless Looting', 'reanimator', 0],
  ['Pain 101', 'reanimator', 0], ['Supper for Spiders', 'reanimator', 0], ['Raise Dead', 'reanimator', 0], ['Molten Gatekeeper', 'reanimator', 0], ['Viscera Seer', 'sacrifice', 1], ['Blood Artist', 'sacrifice', 0]];
const nd = DID.filter(([n, k, w]) => run(`planJobDid(find(${JSON.stringify(n)}), '${k}') ? 1 : 0`) !== w);
T('STRAT-10 cards that do the main plan are told from cards that help it', !nd.length, DID.length + ' cards' + (nd.length ? ', wrong: ' + nd.map(x => x.join(' ')).join('; ') : ''));
const BURST = {'Dark Ritual': 1, 'Culling the Weak': 1, 'Maximum Carnage': 1, 'Lotus Petal': 1, 'Farseek': 0, 'Cultivate': 0, 'Skyshroud Claim': 0, 'Sol Ring': 0, 'Goldspan Dragon': 0, 'Commander\'s Sphere': 0, 'Sakura-Tribe Elder': 0},
  nb = Object.keys(BURST).filter(n => run(`burstRamp(find(${JSON.stringify(n)})) ? 1 : 0`) !== BURST[n]);
T('STRAT-11 mana made once is told from mana that lasts', !nb.length, nb.join('; '));
// Cards that copy abilities are on plan in a Clones / copies deck (owner, 28 Dec), and the look-alikes are not
const COPIES = {'Strionic Resonator': 1, 'Rings of Brighthearth': 1, 'Lithoform Engine': 1, 'Peter Parker\'s Camera': 1, 'Illusionist\'s Bracers': 1, 'Rowan Kenrith': 1, 'Panharmonicon': 1, 'Yarok, the Desecrated': 1, 'Necrotic Ooze': 1, 'Agatha\'s Soul Cauldron': 1,
    'Cryptoplasm': 1, 'Spider-Verse': 1, 'Phantasmal Image': 1, 'Reverberate': 0, 'Dungeon Delver': 0, 'Harmonic Prodigy': 0, 'Sol Ring': 0, 'Blood Artist': 0, 'Cursed Totem': 0, 'Stifle': 0, 'Mirrorform': 1},
  nc = Object.keys(COPIES).filter(n => run(`find(${JSON.stringify(n)}) ? (matchAim(find(${JSON.stringify(n)}), 'clones', '') >= 0.7 ? 1 : 0) : -1`) === 1 - COPIES[n]),
  seen = +run(`LIB.filter(c => copiesMore(c) && !tags(c).th.clones).length`);
T('STRAT-12 cards that copy abilities count in a Clones / copies deck', !nc.length && seen > 80 && seen < 260, seen + ' more cards' + (nc.length ? ', wrong: ' + nc.join('; ') : ''));
// A game plan brings its whole package (owner, 28 Dec: "the entire kill and revive loop"): each plan covers real mechanics and has cards for
// every part, known cards fill the right part, single picks fold into their plan, and an extra is not counted twice
const pf = run(`(() => { const K = new Set(STRAT_GROUPS.flatMap(g => g.keys.map(x => Array.isArray(x) ? x[0] : x))), L = LIB.filter(c => c.r && c.r < 15000 && legalIn(c, 'commander') && !tags(c).land), out = [];
  for (const id in PACKS) { const a = 'pack:' + id; packKeys(a).concat(packCore(id)).filter(k => !K.has(k)).forEach(k => out.push(id + ' covers unknown ' + k)); PACKS[id].parts.forEach((p, i) => { if (L.filter(c => packDoes(c, a).includes(i)).length < 40) out.push(id + ' has few cards for ' + p[0]); }); if (!PACK_GROUPS.some(g => g[0] === PACKS[id].group)) out.push(id + ' is in no group'); }
  return out.join('; '); })()`),
  PART = [['Animate Dead', 0], ['The Darkness Crystal', 0], ['Faithless Looting', 1], ['Viscera Seer', 1], ['Entomb', 1], ['Gray Merchant of Asphodel', 2], ['Black Cat, Cunning Thief', 2], ['Feign Death', 3], ['Supper for Spiders', 4], ['Blood Artist', 4], ['Lembas', -1], ['Sol Ring', -1], ['Lightning Bolt', -1]]
    .filter(([n, i]) => { const v = JSON.parse(run(`JSON.stringify(packDoes(find(${JSON.stringify(n)}), 'pack:reanimator'))`)); return i < 0 ? v.length : !v.includes(i); }),
  fold = run(`packGroup(['reanimator', 'sacrifice', 'etb', 'annoy', 'lifegained', 'landfall', 'snow']).join() + '|' + packGroup(['pack:reanimator', 'sacrifice']).join() + '|' + packToggle(['snow', 'reanimator'], 'pack:reanimator').join()`),
  twice = run(`(c => [aimM(c, ['pack:reanimator', 'sacrifice'], 0, ''), aimM(c, ['pack:reanimator', 'sacrifice'], 1, ''), aimM(c, ['pack:big', 'sacrifice'], 1, '')].map(x => +!!x).join(''))(find('Viscera Seer'))`);
T('STRAT-13 a game plan brings its whole package', !pf && !PART.length && fold === 'pack:reanimator,pack:annoy,pack:lifegain,pack:lands,snow|pack:reanimator,sacrifice|snow,pack:reanimator' && twice === '101', [pf, PART.join('; '), fold, twice].filter(Boolean).join(' · '));
// A commander that exchanges its text box as it enters (Deadpool; engine/textswap.js): what makes it enter again is read, near misses are not, and
// no other commander reads anything
const SWP = [['Twinflame', 1], ['Blade of Selves', 1], ['Saw in Half', 1], ["Conjurer's Closet", 0.9], ['Mirror Box', 0.9], ['Feign Death', 0.8], ['Reanimate', 0.55], ['Phyrexian Dreadnought', 0.5], ['Viscera Seer', 0.5], ["Ashnod's Altar", 0.5], ['Village Rites', 0], ['Panharmonicon', 0], ['Transmogrify', 0], ['Leveler', 0], ['Spider-Verse', 0], ['Cybermen Squadron', 0], ['Sol Ring', 0]]
    .filter(([n, v]) => run(`(c => c ? swapRole(c)[0] : -1)(find(${JSON.stringify(n)}))`) !== v).map(x => x[0]),
  only = run(`(() => { const L = LIB.filter(c => swapCmd(c)).map(c => c.n), o = UP.swap; UP.swap = 1; const f = n => swapFit(find('Twinflame'), {format: 'commander', commander: n, cards: []}); const r = L.join() + '|' + f('Deadpool, Trading Card') + '|' + f('Krenko, Mob Boss'); UP.swap = o; return r; })()`);
T('STRAT-14 a commander that swaps text boxes wants to enter again', !SWP.length && only === 'Deadpool, Trading Card|1|0', [SWP.join('; '), only].filter(Boolean).join(' · '));
process.exit(bad ? 1 : 0);
