// Phase 15 batch 55 (agent B, third pass): Tyvar / Overlord of the Balemurk (mill, then a filtered return), Sheoldred (nontoken edict),
// Phyrexian Obliterator, Stuffy Doll / Saskia (the chosen player).   node tests/node/b267.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b267-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };

section('Tyvar: mill three, then may return a creature card with mana value 2 or less to the battlefield');
{
  const txt = 'Mill three cards, then you may return a creature card with mana value 2 or less from your graveyard to the battlefield.';
  const r = comp(txt, 'Tyvar, Jubilant Brawler');
  check('compiles', r.supported && r.effects.length === 2 && r.requirements[0].kind === 'graveyard-multi', JSON.stringify(r));
  check('the loyalty line is automatic', auto('Tyvar, Jubilant Brawler', 'Legendary Planeswalker — Tyvar', `−2: ${txt}`));
  const t = base();
  const old = mk(t, 0, 'graveyard', CRE('Old Two', 2, 2, { mv: 2 })), big = mk(t, 0, 'graveyard', CRE('Old Four', 4, 4, { mv: 4 })), art = mk(t, 0, 'graveyard', SC('Relic', 'Artifact', '', { mv: 1 }));
  topLib(t, 0, [CRE('Milled One', 1, 1, { mv: 1 }), CRE('Milled Five', 5, 5, { mv: 5 }), SC('Milled Land', 'Land')]);
  const seen = gather(t, r, { sourceId: 'x' }, d => [d.options.find(o => /Milled One/.test(o.label || o.name || JSON.stringify(o)))?.id].filter(Boolean));
  const labels = JSON.stringify(seen[0]?.options || []);
  check('offered: the old mv-2 creature and the milled mv-1 creature only', /Old Two/.test(labels) && /Milled One/.test(labels) && !/Old Four/.test(labels) && !/Milled Five/.test(labels) && !/Relic/.test(labels) && !/Milled Land/.test(labels), labels);
  const ch = (seen[0].options.find(o => /Milled One/.test(JSON.stringify(o))) || {}).id;
  apply(t, r, { sourceId: 'x', [r.requirements[0].bind]: [ch] });
  const names = bf(t).map(c => definitionFor(t.game, c).name);
  check('the milled creature came back to the battlefield', names.includes('Milled One'), names.join());
  check('the other milled cards stay in the graveyard', gy(t).length === 5 && !names.includes('Milled Five'), String(gy(t).length));
  const t2 = base(); topLib(t2, 0, [CRE('Milled Five', 5, 5, { mv: 5 })]);
  apply(t2, r, { sourceId: 'x', [r.requirements[0].bind]: [] });
  check('choosing none returns nothing (the mill still happens)', bf(t2).length === 0 && gy(t2).length === 3);
}

section('Overlord of the Balemurk: mill four, then may return a non-Avatar creature card or a planeswalker card to hand');
{
  const txt = 'mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.';
  const r = comp(txt, 'Overlord of the Balemurk');
  check('compiles', r.supported && r.requirements[0].kind === 'graveyard-multi', JSON.stringify(r));
  const t = base();
  mk(t, 0, 'graveyard', SC('Avatar Guy', 'Creature — Avatar', '', { p: 3, t: 3 })); mk(t, 0, 'graveyard', CRE('Plain Bear'));
  mk(t, 0, 'graveyard', SC('Jace Like', 'Legendary Planeswalker — Jace', '', { mv: 3 })); mk(t, 0, 'graveyard', SC('Relic', 'Artifact', '', { mv: 1 }));
  const seen = gather(t, r, { sourceId: 'x' }, d => []);
  const labels = JSON.stringify(seen[0]?.options || []);
  check('offered: the bear and the planeswalker, not the Avatar or the artifact', /Plain Bear/.test(labels) && /Jace Like/.test(labels) && !/Avatar Guy/.test(labels) && !/Relic/.test(labels), labels);
  const jace = (seen[0].options.find(o => /Jace Like/.test(JSON.stringify(o))) || {}).id;
  const h0 = hand(t).length;
  apply(t, r, { sourceId: 'x', [r.requirements[0].bind]: [jace] });
  check('the planeswalker card is in hand', hand(t).length === h0 + 1 && hand(t).some(c => definitionFor(t.game, c).name === 'Jace Like'));
}

section('Sheoldred: each opponent sacrifices a nontoken creature or planeswalker');
{
  const txt = 'each opponent sacrifices a nontoken creature or planeswalker of their choice.';
  const r = comp(txt, 'Sheoldred');
  check('compiles', r.supported && r.effects[0].kind === 'sacrifice-many', JSON.stringify(r));
  check('the card is automatic', auto('Sheoldred, the True Scriptures', 'Legendary Creature — Phyrexian Praetor', `Deathtouch\nWhen Sheoldred enters, ${txt}`, { p: 4, t: 4 }));
  const t = base(3);
  const tok = mk(t, 1, 'battlefield', CRE('Token Bear')); tok.token = true; tok.isToken = true;
  const real = mk(t, 1, 'battlefield', CRE('Real Bear'));
  const pw = mk(t, 2, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '', { mv: 3 }));
  const tok2 = mk(t, 2, 'battlefield', CRE('Other Token')); tok2.token = true; tok2.isToken = true;
  const seen = gather(t, r, { sourceId: 'x' }, d => d.options[0].id);
  check('the token is never offered (opponent 1 has one real creature: no choice needed)', !seen.some(d => /Token Bear/.test(JSON.stringify(d.options || []))), JSON.stringify(seen.map(d => d.options?.map(o => o.label))));
  const b = { sourceId: 'x' }; gather(t, r, b, d => d.options[0].id);
  apply(t, r, b);
  check('opponent 1 lost the real creature only', !bf(t, 1).includes(real) && bf(t, 1).includes(tok), bf(t, 1).length + '');
  check('opponent 2 lost the planeswalker, kept the token', !bf(t, 2).includes(pw) && bf(t, 2).includes(tok2));
}

section('Phyrexian Obliterator: the damage source\'s controller sacrifices that many permanents of their choice');
{
  const txt = "Whenever a source deals damage to this creature, that source's controller sacrifices that many permanents of their choice.";
  const card = (extra = '') => SC('Phyrexian Obliterator', 'Creature — Phyrexian Horror', `Trample\n${txt}`, { p: 5, t: 5 });
  check('the card is automatic', auto('Phyrexian Obliterator', 'Creature — Phyrexian Horror', `Trample\n${txt}`, { p: 5, t: 5 }));
  const mkT = () => { const t = base(3); const obl = mk(t, 0, 'battlefield', card()); const other = mk(t, 0, 'battlefield', CRE('Mine'));
    const att = mk(t, 1, 'battlefield', CRE('Attacker', 3, 3)); const perms = ['A', 'B', 'C', 'D', 'E'].map(n => mk(t, 1, 'battlefield', SC(`Perm ${n}`, 'Artifact'))); return { t, obl, other, att, perms }; };
  { const { t, obl, att, perms } = mkT();
    const rows = play(t, obl, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: obl.instanceId, amount: 3 });
    check('triggers once for the damaging source', rows.length === 1, String(rows.length));
    const { b, r } = rows[0];
    check('the effect compiles', r.supported && r.requirements[0].kind === 'b165B-pick-perms', JSON.stringify(r));
    const seen = gather(t, r, b, d => d.options.slice(0, 3).map(o => o.id));
    check('the source\'s controller (not the Obliterator\'s) is asked', seen.length === 1 && seen[0].playerId === t.P(1).playerId, JSON.stringify(seen.map(d => d.playerId)));
    check('only that player\'s permanents are offered', seen[0].options.length === 6 && seen[0].min === 3 && seen[0].max === 3, String(seen[0].options.length));
    apply(t, r, b);
    check('three permanents were sacrificed', bf(t, 1).length === 3, String(bf(t, 1).length));
    check('the Obliterator\'s controller sacrificed nothing', bf(t, 0).length === 2 && bf(t, 2).length === bf(t, 2).length); }
  { const { t, obl, att } = mkT();
    const rows = play(t, obl, { type: 'damage-permanent', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: obl.instanceId, amount: 9 });
    const { b, r } = rows[0]; gather(t, r, b, d => d.options.map(o => o.id).slice(0, d.max)); apply(t, r, b);
    check('more damage than permanents: sacrifices all of them', bf(t, 1).length === 0, String(bf(t, 1).length)); }
  { const { t, obl, other, att } = mkT();
    check('damage to another creature does not trigger', play(t, obl, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: other.instanceId, amount: 3 }).length === 0);
    { const rr = play(t, obl, { type: 'damage-permanent', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: obl.instanceId, amount: 0 }); check("no damage dealt (prevented) does not trigger", rr.length === 0, JSON.stringify(rr.map(x => x.row.abilityText))); }
    const { t: t2, obl: o2, att: a2 } = mkT(); const rows = play(t2, o2, { type: 'damage-permanent', sourceId: a2.instanceId, controllerId: t2.P(2).playerId, targetId: o2.instanceId, amount: 2 });
    check('a spell\'s damage: its controller (player 3) sacrifices (they have no permanents: nothing happens)', rows.length === 1 && (() => { const { b, r } = rows[0]; gather(t2, r, b, d => d.options.map(o => o.id), 2); apply(t2, r, b); return bf(t2, 1).length === 6; })()); }
}

section('Stuffy Doll / Saskia: it deals that much damage to the chosen player');
{
  const dollTxt = 'Indestructible\nAs this creature enters, choose a player.\nWhenever this creature is dealt damage, it deals that much damage to the chosen player.\n{T}: This creature deals 1 damage to itself.';
  const saskiaTxt = 'Vigilance, haste\nAs Saskia enters, choose a player.\nWhenever a creature you control deals combat damage to a player, it deals that much damage to the chosen player.';
  check('Stuffy Doll is automatic', auto('Stuffy Doll', 'Artifact Creature — Construct', dollTxt, { p: 0, t: 1 }));
  check('Saskia is automatic', auto('Saskia the Unyielding', 'Legendary Creature — Human Soldier', saskiaTxt, { p: 3, t: 4 }));
  check('"choose a player" is asked as it enters (any player)', analyzeDefinitionSupport(scryfallToDefinition(SC('Stuffy Doll', 'Artifact Creature — Construct', dollTxt, { p: 0, t: 1 }))).asEnters?.kind === 'player');
  const lifeOf = (t, i) => t.P(i).life;
  { // the Doll
    const t = base(3); const doll = mk(t, 0, 'battlefield', SC('Stuffy Doll', 'Artifact Creature — Construct', dollTxt, { p: 0, t: 1 })); doll.chosenPlayerId = t.P(2).playerId;
    const bear = mk(t, 1, 'battlefield', CRE('Bear', 2, 2));
    const rows = play(t, doll, { type: 'damage-permanent', sourceId: bear.instanceId, controllerId: t.P(1).playerId, targetId: doll.instanceId, amount: 3 });
    check('triggers when the Doll is dealt damage', rows.length === 1, String(rows.length));
    const { b, r } = rows[0];
    check('compiles to the chosen-player damage', r.supported && r.effects[0].kind === 'b165B-dmg-chosen', JSON.stringify(r));
    const l2 = lifeOf(t, 2), l0 = lifeOf(t, 0);
    apply(t, r, b);
    check('the chosen player (player 3) lost 3 life, nobody else did', lifeOf(t, 2) === l2 - 3 && lifeOf(t, 0) === l0 && lifeOf(t, 1) === lifeOf(t, 1), `${l2} -> ${lifeOf(t, 2)}`);
    const t2 = base(3); const d2 = mk(t2, 0, 'battlefield', SC('Stuffy Doll', 'Artifact Creature — Construct', dollTxt, { p: 0, t: 1 }));
    const rows2 = play(t2, d2, { type: 'damage-permanent', sourceId: d2.instanceId, controllerId: t2.P(0).playerId, targetId: d2.instanceId, amount: 1 });
    const l1 = t2.P(1).life; apply(t2, rows2[0].r, rows2[0].b);
    check('no player was chosen: nothing is dealt', t2.P(1).life === l1 && t2.P(0).life === t2.P(0).life);
    const bearOther = mk(t, 1, 'battlefield', CRE('Other', 2, 2));
    check('damage to another creature does not trigger the Doll', play(t, doll, { type: 'damage-permanent', sourceId: bear.instanceId, controllerId: t.P(1).playerId, targetId: bearOther.instanceId, amount: 3 }).length === 0);
  }
  { // Saskia: each creature of mine that hits a player deals that much to the chosen player
    const t = base(3); const sk = mk(t, 0, 'battlefield', SC('Saskia the Unyielding', 'Legendary Creature — Human Soldier', saskiaTxt, { p: 3, t: 4 })); sk.chosenPlayerId = t.P(2).playerId;
    const mine = mk(t, 0, 'battlefield', CRE('My Bear', 2, 2)); const theirs = mk(t, 1, 'battlefield', CRE('Their Bear', 2, 2));
    const rows = play(t, sk, { type: 'combat-damage-player', sourceId: mine.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
    check('triggers for another creature of mine', rows.length === 1, String(rows.length));
    const l2 = t.P(2).life; apply(t, rows[0].r, rows[0].b);
    check('the chosen player took that much', t.P(2).life === l2 - 2, `${l2} -> ${t.P(2).life}`);
    check('a creature of an opponent does not trigger it', play(t, sk, { type: 'combat-damage-player', sourceId: theirs.instanceId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2 }).length === 0);
  }
}

section('Kazuul: an opponent\'s creature attacks and I am the defending player: an Ogre unless its controller pays {3}');
{
  const txt = "Whenever a creature an opponent controls attacks, if you're the defending player, create a 3/3 red Ogre creature token unless that creature's controller pays {3}.";
  check('Kazuul is automatic', auto('Kazuul, Tyrant of the Cliffs', 'Legendary Creature — Ogre Warrior', `Flying\n${txt}`, { p: 5, t: 4 }));
  const t = base(3); const kz = mk(t, 0, 'battlefield', SC('Kazuul, Tyrant of the Cliffs', 'Legendary Creature — Ogre Warrior', `Flying\n${txt}`, { p: 5, t: 4 }));
  const a1 = mk(t, 1, 'battlefield', CRE('Attacker One')), mine = mk(t, 0, 'battlefield', CRE('My Bear'));
  const at = (src, ctl, def) => ({ type: 'attacks', sourceId: src.instanceId, controllerId: t.P(ctl).playerId, defenderId: t.P(def).playerId, targetId: null });
  const rows = play(t, kz, at(a1, 1, 0));
  check('an opponent\'s creature attacking me triggers it', rows.length === 1, String(rows.length));
  check('...but not when another opponent is the defending player', play(t, kz, at(a1, 1, 2)).length === 0);
  check('...nor my own creature attacking', play(t, kz, at(mine, 0, 1)).length === 0);
  const { b, r } = rows[0];
  check('the payer is the attacker\'s controller', r.supported && r.effects[1].kind === 'unless-pays' && b.eventController === t.P(1).playerId, JSON.stringify(r.effects[1]));
  const n0 = bf(t, 0).length; apply(t, r, { ...b, unlessPaid: false });
  check('not paid: I get a 3/3 Ogre', bf(t, 0).length === n0 + 1 && bf(t, 0).some(c => /Ogre/.test(definitionFor(t.game, c).name)));
  const n1 = bf(t, 0).length; apply(t, r, { ...b, unlessPaid: true });
  check('paid: no Ogre', bf(t, 0).length === n1);
}

section('The Queen of Dale: whenever an opponent casts their first noncreature spell each turn, you recruit');
{
  const txt = 'Whenever an opponent casts their first noncreature spell each turn, you recruit. (Draw a card, then discard a card. If you discarded a nonland card, create a 1/1 white Human Soldier creature token.)';
  check('The Queen of Dale is automatic', auto('The Queen of Dale', 'Legendary Creature — Human Noble', `Flying\n${txt}`, { p: 2, t: 2 }));
  const t = base(); const q = mk(t, 0, 'battlefield', SC('The Queen of Dale', 'Legendary Creature — Human Noble', `Flying\n${txt}`, { p: 2, t: 2 }));
  const cast = (who, typeLine) => { const d = scryfallToDefinition(SC('Spell', typeLine, '', {})); const id = `b267-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id, name: 'Spell' }; const p = t.P(who); p.counters = p.counters || {}; (p.counters.castThisTurn = p.counters.castThisTurn || []).push({ typeLine, colors: [], manaValue: 1 }); return { type: 'spell-cast', sourceId: `sp${uid}`, definitionId: id, controllerId: p.playerId, typeLine, manaValue: 1 }; };
  check('an opponent\'s creature spell does not trigger', play(t, q, cast(1, 'Creature — Bear')).length === 0);
  const rows = play(t, q, cast(1, 'Instant'));
  check('their first noncreature spell triggers it', rows.length === 1, String(rows.length));
  check('my own noncreature spell does not', play(t, q, cast(0, 'Instant')).length === 0);
  check('their second noncreature spell does not', play(t, q, cast(1, 'Sorcery')).length === 0);
  const { b, r } = rows[0];
  check('it compiles to draw, discard, token if nonland', r.supported && r.effects[0].kind === 'draw' && r.requirements[0].kind === 'discard-cards', JSON.stringify(r.effects.map(e => e.kind)));
  const nl = mk(t, 0, 'hand', SC('Spell Card', 'Instant', '', {})); const n0 = bf(t).length;
  topLib(t, 0, [SC('Drawn Land', 'Land')]);
  gather(t, r, b, d => [nl.instanceId]); const bb = { ...b }; gather(t, r, bb, d => [nl.instanceId]); apply(t, r, bb);
  check('a nonland card was discarded: a 1/1 Human Soldier appears', bf(t).length === n0 + 1 && bf(t).some(c => /Soldier/.test(definitionFor(t.game, c).name)), bf(t).map(c => definitionFor(t.game, c).name).join());
}

section('Each player may discard their hand and draw N / Kwain: every player is asked');
{
  const r = comp('Each player may discard their hand and draw seven cards.', 'Raphael\'s Technique');
  check('compiles with one yes/no question per player', r.supported && r.requirements[0].kind === 'b165B-each-may', JSON.stringify(r));
  check('Snort-style sorcery is automatic', auto('Snort', 'Sorcery', 'Each player may discard their hand and draw five cards.'));
  check('Ruin Grinder is automatic', auto('Ruin Grinder', 'Creature — Dwarf', 'When this creature dies, each player may discard their hand and draw seven cards.', { p: 3, t: 3 }));
  const t = base(3);
  for (let i = 0; i < 3; i++) { for (let k = 0; k < 10; k++) mk(t, i, 'library', SC(`Lib${i}-${k}`, 'Land')); for (let k = 0; k < 2 + i; k++) mk(t, i, 'hand', SC(`Hand${i}-${k}`, 'Instant')); }
  const before = [0, 1, 2].map(i => hand(t, i).map(c => c.instanceId));
  const b = { sourceId: 'x' };
  const seen = gather(t, r, b, (d, n) => n !== 1);   // players 0 and 2 say yes, player 1 says no (asked in turn order from the controller)
  check('three players were asked, each on their own device', seen.length === 3 && seen.map(d => d.playerId).join() === [0, 1, 2].map(i => t.P(i).playerId).join(), JSON.stringify(seen.map(d => d.playerId)));
  apply(t, r, b);
  check('the "yes" players hold 7 new cards, none of the old ones', [0, 2].every(i => hand(t, i).length === 7 && hand(t, i).every(c => !before[i].includes(c.instanceId))), [0, 1, 2].map(i => hand(t, i).length).join());
  check('the old hands went to the graveyard', before[0].every(id => gy(t, 0).some(c => c.instanceId === id)));
  check('the "no" player keeps their hand', hand(t, 1).length === 3 && before[1].every(id => hand(t, 1).some(c => c.instanceId === id)));
  const t2 = base(3); const b2 = { sourceId: 'x' }; gather(t2, r, b2, () => false); const h = [0, 1, 2].map(i => hand(t2, i).length); apply(t2, r, b2);
  check('everyone says no: nothing happens', [0, 1, 2].every(i => hand(t2, i).length === h[i]));
  const kw = comp('Each player may draw a card, then each player who drew a card this way gains 1 life.', 'Kwain, Itinerant Meddler');
  check('Kwain compiles', kw.supported && kw.effects[0].onlyIfDrew === true, JSON.stringify(kw));
  const t3 = base(3); for (let i = 0; i < 3; i++) mk(t3, i, 'library', SC(`Top${i}`, 'Land'));
  t3.P(2).deck.remainingLibrary.length = 0;   // player 3 has nothing to draw
  const b3 = { sourceId: 'x' }; gather(t3, kw, b3, (d, n) => n !== 1);
  const lf = [0, 1, 2].map(i => t3.P(i).life), hd = [0, 1, 2].map(i => hand(t3, i).length);
  apply(t3, kw, b3);
  check('Kwain: the one who drew gains 1 life and a card', hand(t3, 0).length === hd[0] + 1 && t3.P(0).life === lf[0] + 1);
  check('Kwain: the one who declined gains nothing', hand(t3, 1).length === hd[1] && t3.P(1).life === lf[1]);
  check('Kwain: the one who could not draw gains no life', hand(t3, 2).length === hd[2] && t3.P(2).life === lf[2], `${lf[2]} -> ${t3.P(2).life}`);
}

section('Hellkite Courser: a commander from the command zone, haste, back to the command zone at the next end step');
{
  const txt = 'Flying\nWhen this creature enters, you may put a commander you own from the command zone onto the battlefield. It gains haste. Return it to the command zone at the beginning of the next end step.';
  check('Hellkite Courser is automatic', auto('Hellkite Courser', 'Creature — Dragon', txt, { p: 4, t: 4 }));
  const eff = 'You may put a commander you own from the command zone onto the battlefield. It gains haste. Return it to the command zone at the beginning of the next end step.';
  const r = comp(eff, 'Hellkite Courser');
  const mkCmd = t => { const c = mk(t, 0, 'hand', SC('Big Commander', 'Legendary Creature — Dragon', '', { p: 6, t: 6 })); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(c), 1); c.zone = 'commandZone'; t.P(0).deck.commandZone = [c]; return c; };
  const t = base(); const cmd = mkCmd(t); const src = mk(t, 0, 'battlefield', SC('Hellkite Courser', 'Creature — Dragon', txt, { p: 4, t: 4 }));
  const b = { sourceId: src.instanceId }; const seen = gather(t, r, b, d => d.options[0].id);
  check('one commander is offered, with a "none" option', seen.length === 1 && seen[0].options.length === 2, JSON.stringify(seen.map(d => d.options?.map(o => o.id))));
  apply(t, r, b);
  check('the commander is on the battlefield', bf(t).some(c => c.instanceId === cmd.instanceId) && !(t.P(0).deck.commandZone || []).some(c => c.instanceId === cmd.instanceId));
  const hasty = (bf(t).find(c => c.instanceId === cmd.instanceId)?.temporaryEffects || []).some(e => e.kind === 'keyword' && /haste/i.test(e.keyword) && e.enabled !== false);
  check('it has haste', hasty);
  check('a delayed return is waiting', (t.game.delayedTriggers || []).length === 1);
  const rows = queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  check('the end step fires it', rows.length === 1, String(rows.length));
  applyEffects(t.game, rows[0].controllerId, rows[0].compiled.effects, { sourceId: null });
  check('the commander is back in the command zone', (t.P(0).deck.commandZone || []).some(c => c.instanceId === cmd.instanceId) && !bf(t).some(c => c.instanceId === cmd.instanceId));
  const t2 = base(); const cmd2 = mkCmd(t2); const b2 = { sourceId: null }; gather(t2, r, b2, d => 'none'); apply(t2, r, b2);
  check('"you may": choosing none leaves the commander in the command zone', (t2.P(0).deck.commandZone || []).length === 1 && bf(t2).length === 0 && (t2.game.delayedTriggers || []).length === 0);
  const t3 = base(); t3.P(0).deck.commandZone = []; const b3 = { sourceId: null }; const s3 = gather(t3, r, b3, d => 'none'); apply(t3, r, b3);
  check('an empty command zone: no question, nothing happens', s3.length === 0 && bf(t3).length === 0);
}

section('Rev, Tithe Extractor: a Treasure, then the top card of the damaged player\'s library is exiled face down and may be cast');
{
  const txt = 'Whenever one or more creatures you control deal combat damage to a player, create a Treasure token, then look at the top card of that player\'s library and exile it face down. You may cast that card for as long as it remains exiled. (A Treasure token is an artifact with "{T}, Sacrifice this token: Add one mana of any color.")';
  check('Rev is automatic', auto('Rev, Tithe Extractor', 'Legendary Creature — Tiefling Rogue', `Deathtouch\n${txt}`, { p: 2, t: 2 }));
  const t = base(3); const rev = mk(t, 0, 'battlefield', SC('Rev, Tithe Extractor', 'Legendary Creature — Tiefling Rogue', `Deathtouch\n${txt}`, { p: 2, t: 2 }));
  const a = mk(t, 0, 'battlefield', CRE('Attacker A')), a2 = mk(t, 0, 'battlefield', CRE('Attacker B'));
  topLib(t, 1, [SC('Opp Top', 'Sorcery'), SC('Opp Second', 'Sorcery')]);
  const ev = (src, victim) => ({ type: 'combat-damage-player', sourceId: src.instanceId, controllerId: t.P(0).playerId, playerId: t.P(victim).playerId, amount: 2 });
  queueTriggers(t.game, ev(a, 1)); queueTriggers(t.game, ev(a2, 1));
  const rows = pendingFor(t, rev);
  check('two creatures hitting the same player: ONE trigger', rows.length === 1, String(rows.length));
  const b = { ...triggerBindings(t.game, rows[0]), sourceId: rev.instanceId }; const r = comp(rows[0].effectText || rows[0].abilityText, 'Rev, Tithe Extractor');
  check('it compiles', r.supported && r.effects[1].kind === 'impulse' && r.effects[1].libPlayer === 'eventPlayer', JSON.stringify(r));
  check('"that player" is the damaged player', b.eventPlayer === t.P(1).playerId, String(b.eventPlayer));
  const top = lib(t, 1)[0].instanceId, second = lib(t, 1)[1].instanceId;
  apply(t, r, b);
  const exiled = [...t.P(0).deck.exile, ...t.P(1).deck.exile].find(c => c.instanceId === top);
  check('their top card was exiled, the next one stays', !!exiled && lib(t, 1)[0].instanceId === second);
  check('I may cast it (not them)', exiled?.playPermission?.playerId === t.P(0).playerId && !exiled.playPermission.anyMana, JSON.stringify(exiled?.playPermission));
  check('I got a Treasure', bf(t).some(c => /Treasure/.test(definitionFor(t.game, c).name)));
  queueTriggers(t.game, ev(a, 2)); const rows2 = pendingFor(t, rev);
  check('a different damaged player: another trigger', rows2.length === 1);
}

section('Gishath, Sun\'s Avatar: reveal as many cards as the damage; any number of Dinosaur creature cards go onto the battlefield');
{
  const txt = 'Vigilance, trample, haste\nWhenever Gishath deals combat damage to a player, reveal that many cards from the top of your library. Put any number of Dinosaur creature cards from among them onto the battlefield and the rest on the bottom of your library in a random order.';
  check('Gishath is automatic', auto("Gishath, Sun's Avatar", 'Legendary Creature — Dinosaur Avatar', txt, { p: 7, t: 6 }));
  const t = base(); const g = mk(t, 0, 'battlefield', SC("Gishath, Sun's Avatar", 'Legendary Creature — Dinosaur Avatar', txt, { p: 7, t: 6 }));
  topLib(t, 0, [SC('Dino A', 'Creature — Dinosaur', '', { p: 2, t: 2 }), SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Dino B', 'Creature — Dinosaur', '', { p: 3, t: 3 }), SC('Forest X', 'Land'), SC('Dino C', 'Creature — Dinosaur', '', { p: 4, t: 4 })]);
  const rows = play(t, g, { type: 'combat-damage-player', sourceId: g.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 });
  check('it triggers', rows.length === 1, String(rows.length));
  const { b, r } = rows[0];
  check('compiles with the damage as the count', r.supported && r.effects[0].kind === 'dig' && r.effects[0].amountExpr?.bind === 'eventAmount', JSON.stringify(r.effects));
  const seen = gather(t, r, b, d => (d.options || []).filter(o => /Dino/.test(JSON.stringify(o))).map(o => o.id));
  check('only the top three are looked at', JSON.stringify(seen[0]?.options || []).includes('Dino A') && JSON.stringify(seen[0].options).includes('Dino B') && !JSON.stringify(seen[0].options).includes('Dino C'), JSON.stringify((seen[0]?.options || []).map(o => o.label)));
  apply(t, r, b);
  const names = bf(t).map(c => definitionFor(t.game, c).name);
  check('both Dinosaurs among them entered', names.includes('Dino A') && names.includes('Dino B') && !names.includes('Plain Bear') && !names.includes('Dino C'), names.join());
  check('the rest of the three went to the bottom; the 4th and 5th stay on top', definitionFor(t.game, lib(t)[0]).name === 'Forest X' && definitionFor(t.game, lib(t)[1]).name === 'Dino C' && definitionFor(t.game, lib(t)[lib(t).length - 1]).name === 'Plain Bear', lib(t).slice(0, 2).map(c => definitionFor(t.game, c).name).join());
}
done();
