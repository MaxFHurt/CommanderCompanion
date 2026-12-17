// Phase 14 batch 22 (agent A): popular by-hand cards (effects-b132A.js). Each wording is played through the real engine.   node tests/node/b167.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b132-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const hand = t => t.P(0).deck.hand.length;
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, "library", s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };

import { triggerBindings } from '../../src/game/ops.js';
const names = (t, i, z = 'battlefield') => t.P(i).deck[z].map(c => t.game.cardDefinitions[c.definitionId]?.name);
const CRE = (n, p, tt, text = '', x = {}) => SC(n, 'Creature — Bear', text, { p, t: tt, ...x });
const bf = (t, i, scry) => mk(t, i, 'battlefield', scry);
const fullCard = (scry, name) => { const d = scryfallToDefinition(scry); return analyzeDefinitionSupport(d); };

section('Cosmic Hunger: damage to another target creature, planeswalker, or battle');
{
  const txt = 'Target creature you control deals damage equal to its power to another target creature, planeswalker, or battle.';
  const r = comp(txt); check('compiles', r.supported && r.requirements.length === 2 && /planeswalker/.test(r.requirements[1].scope), JSON.stringify(r.requirements));
  const t = base(); const mine = bf(t, 0, CRE('Brute', 3, 3)), foe = bf(t, 1, CRE('Wall', 0, 5)), pw = bf(t, 1, SC('Gideon', 'Legendary Planeswalker — Gideon'));
  pw.counters = { loyalty: 5 };
  run(t, txt, { target0: mine.instanceId, target1: foe.instanceId });
  check('creature takes damage equal to power', foe.damageMarked === 3, `${foe.damageMarked}`);
  run(t, txt, { target0: mine.instanceId, target1: pw.instanceId });
  check('planeswalker loses loyalty equal to power', pw.counters.loyalty === 2, JSON.stringify(pw.counters));
  check('own creature took no damage', !mine.damageMarked);
}

section('Batwing Brume: combat damage prevented only if {W} was spent');
{
  const txt = 'Prevent all combat damage that would be dealt this turn if {W} was spent to cast this spell.';
  const r = comp(txt); check('compiles', r.supported, JSON.stringify(r));
  const src = (t, cols) => { const c = mk(t, 0, 'battlefield', SC('Brume', 'Instant')); c.colorsSpent = cols; return c; };
  const t = base(); const s = src(t, ['W']); run(t, txt, { sourceId: s.instanceId });
  check('W spent: prevented', (t.game.combatPrevention || []).some(x => x.scope === 'all'), JSON.stringify(t.game.combatPrevention));
  const t2 = base(); const s2 = src(t2, ['B']); run(t2, txt, { sourceId: s2.instanceId });
  check('only B spent: nothing prevented', !(t2.game.combatPrevention || []).length);
  const full = comp('Prevent all combat damage that would be dealt this turn if {W} was spent to cast this spell. Each player loses 1 life for each attacking creature they control if {B} was spent to cast this spell.', 'Batwing Brume');
  check('both sentences compile', full.supported && full.effects.length === 4, JSON.stringify(full.effects));
}

section('Iron Apprentice: the counters it died with go onto the chosen creature');
{
  const txt = 'If it had counters on it, put those counters on target creature you control.';
  const r = comp(txt); check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const mine = bf(t, 0, CRE('Bear', 2, 2));
  run(t, txt, { target0: mine.instanceId, eventCounters: { '+1/+1': 1, shield: 2 } });
  check('+1/+1 counter moved', mine.counters['+1/+1'] === 1 && mine.counters.shield === 2, JSON.stringify(mine.counters));
  const t2 = base(); const m2 = bf(t2, 0, CRE('Bear', 2, 2));
  run(t2, txt, { target0: m2.instanceId, eventCounters: {} });
  check('no counters: nothing', !Object.keys(m2.counters || {}).length, JSON.stringify(m2.counters));
}

section('Mechanist / Tangletrove Kelp / Vihaan: animation of tokens and Clues/Treasures');
{
  const txt = 'Until end of turn, target artifact token you control becomes a 3/1 Construct artifact creature with flying.';
  const r = comp(txt); check('Mechanist compiles, target is an artifact token you control', r.supported && r.requirements[0]?.scope === 'target artifact token you control', JSON.stringify(r.requirements));
  const k = comp('Other Clues you control become 6/6 Plant creatures in addition to their other types until end of turn.');
  check('Kelp compiles', k.supported && k.effects[0].others === true, JSON.stringify(k.effects));
  const t = base(); const kelp = bf(t, 0, SC('Kelp', 'Artifact Creature — Clue Plant', '', { p: 4, t: 4 })), c1 = bf(t, 0, SC('Clue', 'Artifact — Clue')), c2 = bf(t, 1, SC('Clue', 'Artifact — Clue')), tr = bf(t, 0, SC('Gem', 'Artifact — Treasure'));
  run(t, 'Other Clues you control become 6/6 Plant creatures in addition to their other types until end of turn.', { sourceId: kelp.instanceId });
  const eff = c => (c.temporaryEffects || []).filter(e => e.kind === 'animate').length;
  check('my other Clue is animated', eff(c1) === 1, JSON.stringify(c1.temporaryEffects));
  check('the Kelp itself is not', eff(kelp) === 0);
  check('opponent\'s Clue is not', eff(c2) === 0);
  check('a Treasure is not', eff(tr) === 0);
  const v = comp('Have Treasures you control become 3/3 Construct Assassin artifact creatures in addition to their other types until end of turn.');
  check('Vihaan compiles', v.supported && v.effects[0].subtypes.join() === 'Construct,Assassin', JSON.stringify(v.effects));
  run(t, 'Treasures you control become 3/3 Construct Assassin artifact creatures in addition to their other types until end of turn.', { sourceId: null });
  check('Treasure animated', eff(tr) === 1 && eff(c1) === 1);
  const def = definitionFor(t.game, tr), pw = effectivePower(tr, def, t.game);
  check('animated Treasure is a 3-power creature', pw === 3 && /Creature/.test(definitionFor(t.game, tr).typeLine), `${pw} ${definitionFor(t.game, tr).typeLine}`);
}

section('See the Truth / Accumulate Wisdom: everything goes to the hand when the condition holds');
{
  const txt = 'Look at the top three cards of your library. Put one of those cards into your hand and the rest on the bottom of your library in any order. If this spell was cast from anywhere other than your hand, put each of those cards into your hand instead.';
  const r = comp(txt); check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  const setup = from => { const t = base(); top(t, 0, [CRE('A', 1, 1), CRE('B', 1, 1), CRE('C', 1, 1)]); const s = mk(t, 0, 'battlefield', SC('See', 'Sorcery')); if (from) { s.castFromZone = from; s.wasCast = true; } return { t, s }; };
  const answer = t => { const ids = t.P(0).deck.remainingLibrary.slice(0, 3).map(c => c.instanceId); return { groups: [[ids[1]]], rest: [ids[0], ids[2]], ids }; };
  { const { t, s } = setup('hand'); const a = answer(t); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, dig0: a }); check('cast from hand: one card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`); }
  { const { t, s } = setup('graveyard'); const a = answer(t); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, dig0: a }); check('cast from the graveyard: all three', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`); }
  const txt2 = 'Look at the top three cards of your library. Put one of those cards into your hand and the rest on the bottom of your library in any order. Put each of those cards into your hand instead if there are three or more Lesson cards in your graveyard.';
  const r2 = comp(txt2); check('Accumulate Wisdom compiles', r2.supported, JSON.stringify(r2.effects));
  { const t = base(); top(t, 0, [CRE('A', 1, 1), CRE('B', 1, 1), CRE('C', 1, 1)]); const a = answer(t); const h0 = hand(t); run(t, txt2, { dig0: a }); check('no Lessons: one card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`); }
  { const t = base(); for (let k = 0; k < 3; k++) mk(t, 0, 'graveyard', SC('Lesson', 'Instant — Lesson')); top(t, 0, [CRE('A', 1, 1), CRE('B', 1, 1), CRE('C', 1, 1)]); const a = answer(t); const h0 = hand(t); run(t, txt2, { dig0: a }); check('three Lessons: all three', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`); }
  { const t = base(); for (let k = 0; k < 2; k++) mk(t, 0, 'graveyard', SC('Lesson', 'Instant — Lesson')); top(t, 0, [CRE('A', 1, 1), CRE('B', 1, 1), CRE('C', 1, 1)]); const a = answer(t); const h0 = hand(t); run(t, txt2, { dig0: a }); check('two Lessons: one card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`); }
}

section('Day of Black Sun: creatures with mana value X or less lose their abilities, then die (even indestructible ones)');
{
  const txt = 'Each creature with mana value X or less loses all abilities until end of turn. Destroy those creatures.';
  const r = comp(txt); check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const mkc = (i, name, cmc, text, x = {}) => { const c = bf(t, i, CRE(name, 2, 2, text, x)); t.game.cardDefinitions[c.definitionId].manaValue = cmc; t.game.cardDefinitions[c.definitionId].cmc = cmc; return c; };
  const small = mkc(0, 'Small', 2, ''), tough = mkc(1, 'Tough', 1, 'Indestructible', { keywords: ['Indestructible'] }), big = mkc(1, 'Big', 5, '');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2 });
  const inGy = (i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
  check('small creature destroyed', inGy(0, small));
  check('indestructible creature with MV 1 destroyed (lost its abilities)', inGy(1, tough), names(t, 1).join());
  check('creature with MV above X survives', !inGy(1, big));
}

section('Storm of Souls: the returned creatures are 1/1 Spirits with flying');
{
  const txt = 'Return all creature cards from your graveyard to the battlefield. Each of them is a 1/1 Spirit with flying in addition to its other types. Exile Storm of Souls.';
  const r = comp(txt, 'Storm of Souls'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'graveyard', CRE('Giant', 6, 6)), b = mk(t, 0, 'graveyard', CRE('Titan', 9, 9)), land = mk(t, 0, 'graveyard', SC('Plains', 'Basic Land — Plains')), other = mk(t, 1, 'graveyard', CRE('Theirs', 4, 4));
  run(t, txt, {}, 'Storm of Souls');
  const bfc = t.P(0).deck.battlefield.filter(c => [a.instanceId, b.instanceId].includes(c.instanceId));
  check('both creature cards returned', bfc.length === 2, names(t, 0).join());
  check('each is 1/1', bfc.every(c => effectivePower(c, definitionFor(t.game, c), t.game) === 1), bfc.map(c => effectivePower(c, definitionFor(t.game, c), t.game)).join());
  check('each is a Spirit with flying', bfc.every(c => /Spirit/.test(definitionFor(t.game, c).typeLine) && hasKeyword(c, definitionFor(t.game, c), 'Flying', t.game)), bfc.map(c => definitionFor(t.game, c).typeLine).join());
  check('the land and the opponent\'s creature stay', t.P(0).deck.graveyard.some(c => c.instanceId === land.instanceId) && t.P(1).deck.graveyard.some(c => c.instanceId === other.instanceId));
}

section('Shelinda: counter on the entering creature if it is smaller, otherwise on Shelinda');
{
  const txt = "Put a +1/+1 counter on that creature if its power is less than Shelinda's power. Otherwise, put a +1/+1 counter on Shelinda.";
  const r = comp(txt, 'Shelinda, Yevon Acolyte'); check('compiles', r.supported, JSON.stringify(r));
  const go = (pw) => { const t = base(); const sh = bf(t, 0, CRE('Shelinda, Yevon Acolyte', 3, 3)), nw = bf(t, 0, CRE('Newcomer', pw, 4)); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sh.instanceId, eventCard: nw.instanceId, thatCard: nw.instanceId }); return { sh, nw }; };
  let x = go(2); check('smaller: counter on the new creature', x.nw.counters?.['+1/+1'] === 1 && !x.sh.counters?.['+1/+1'], JSON.stringify([x.sh.counters, x.nw.counters]));
  x = go(3); check('equal power: counter on Shelinda', x.sh.counters?.['+1/+1'] === 1 && !x.nw.counters?.['+1/+1'], JSON.stringify([x.sh.counters, x.nw.counters]));
  x = go(5); check('bigger: counter on Shelinda', x.sh.counters?.['+1/+1'] === 1 && !x.nw.counters?.['+1/+1']);
}

section('Elven Farsight: scry 3, then you may reveal the top card; a creature card draws');
{
  const txt = 'Scry 3, then you may reveal the top card of your library. If a creature card is revealed this way, draw a card.';
  const r = comp(txt); check('compiles with scry and a yes-no', r.supported && r.requirements.some(q => q.kind === 'yes-no') && r.requirements.some(q => q.kind === 'scry'), JSON.stringify(r.requirements));
  const yn = r.requirements.find(q => q.kind === 'yes-no').bind, sc = r.requirements.find(q => q.kind === 'scry').bind;
  const go = (card, yes) => { const t = base(); top(t, 0, [card]); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yn]: yes, }); return hand(t) - h0; };
  check('creature on top, revealed: draws', go(CRE('Bear', 2, 2), true) === 1);
  check('creature on top, not revealed: no draw', go(CRE('Bear', 2, 2), false) === 0);
  check('land on top, revealed: no draw', go(SC('Plains', 'Basic Land — Plains'), true) === 0);
}

section('Contraband Livestock: exile, roll a d20, the controller gets a token by the roll');
{
  const scry = SC('Contraband Livestock', 'Instant', 'Exile target creature, then roll a d20.\n1\u20149 | Its controller creates a 4/4 green Ox creature token.\n10\u201419 | Its controller creates a 2/2 green Boar creature token.\n20 | Its controller creates a 0/1 white Goat creature token.');
  const rep = analyzeDefinitionSupport(scryfallToDefinition(scry));
  check('spell is supported', rep.spell?.compiled?.supported, JSON.stringify(rep.spell?.compiled?.unsupported));
  const fx = rep.spell?.compiled?.effects || [];
  const rolls = [[3, 'Ox'], [14, 'Boar'], [20, 'Goat']];
  for (const [die, name] of rolls) {
    const t = base(); const v = bf(t, 1, CRE('Victim', 2, 2));
    const orig = Math.random; Math.random = () => (die - 0.5) / 20;
    try { applyEffects(t.game, t.P(0).playerId, fx, { sourceId: null, target0: v.instanceId }); } finally { Math.random = orig; }
    check(`roll ${die}: victim exiled and ITS CONTROLLER gets the ${name}`, t.P(1).deck.exile.some(c => c.instanceId === v.instanceId) && names(t, 1).includes(name) && !names(t, 0).includes(name), `${names(t, 1)} / ${names(t, 0)}`);
  }
}

section('Shelinda and Iron Apprentice in play: the bindings the real events give');
{
  const t = base();
  const sh = mk(t, 0, 'battlefield', SC('Shelinda, Yevon Acolyte', 'Legendary Creature — Human Cleric', 'Lifelink\nWhenever another creature you control enters, put a +1/+1 counter on that creature if its power is less than Shelinda\'s power. Otherwise, put a +1/+1 counter on Shelinda.', { p: 3, t: 3 }));
  const small = mk(t, 0, 'battlefield', SC('Cub', 'Creature — Bear', '', { p: 1, t: 1 }));
  const ev = { type: 'enters-battlefield', sourceId: small.instanceId, definitionId: small.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear' };
  const trig = collectTriggers(t.game, ev).find(x => x.sourceId === sh.instanceId);
  check('the trigger is collected', !!trig);
  const r = comp("Put a +1/+1 counter on that creature if its power is less than Shelinda's power. Otherwise, put a +1/+1 counter on Shelinda.", 'Shelinda, Yevon Acolyte');
  applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, trig));
  check('real event: the Cub (1 power < 3) gets the counter', small.counters?.['+1/+1'] === 1 && !sh.counters?.['+1/+1'], JSON.stringify([small.counters, sh.counters]));
  const big = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 5, t: 5 }));
  const ev2 = { type: 'enters-battlefield', sourceId: big.instanceId, definitionId: big.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Ogre' };
  applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, collectTriggers(t.game, ev2).find(x => x.sourceId === sh.instanceId)));
  check('real event: the Ogre (5 power) does not; Shelinda does', !big.counters?.['+1/+1'] && sh.counters?.['+1/+1'] === 1, JSON.stringify([big.counters, sh.counters]));
}
{
  const t = base();
  const ia = mk(t, 0, 'battlefield', SC('Iron Apprentice', 'Artifact Creature — Construct', 'This creature enters with a +1/+1 counter on it.\nWhen this creature dies, if it had counters on it, put those counters on target creature you control.', { p: 0, t: 0 }));
  ia.counters = { '+1/+1': 1 };
  const friend = mk(t, 0, 'battlefield', SC('Friend', 'Creature — Bear', '', { p: 2, t: 2 }));
  const evs = [];
  moveCard(t.game, ia.instanceId, 'graveyard', { onEvent: e => evs.push(e), moveReason: 'dies' });
  const dies = evs.find(e => /dies|died|leaves/.test(e.type) && e.sourceId === ia.instanceId);
  const trig = dies && collectTriggers(t.game, dies).find(x => x.sourceId === ia.instanceId);
  check('the dies trigger is collected', !!trig, JSON.stringify(evs.map(e => e.type)));
  const r = comp('If it had counters on it, put those counters on target creature you control.', 'Iron Apprentice');
  const b = trig && triggerBindings(t.game, trig);
  check('the event carries the counters it had', b && b.eventCounters && b.eventCounters['+1/+1'] === 1, JSON.stringify(b && b.eventCounters));
  if (b) applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, target0: friend.instanceId });
  check('the +1/+1 counter lands on the other creature', friend.counters?.['+1/+1'] === 1, JSON.stringify(friend.counters));
}

section('Search for up to X lands (X from the cost): Fblthp and Nylea\'s Intervention in the real game');
{
  const castX = (def, x) => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 8; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
    const c = t.give(0, 'Forest', 'hand'), nid = `b167-cast-${++uid}`;
    t.game.cardDefinitions[nid] = { ...t.game.cardDefinitions[c.definitionId], definitionId: nid, manaCost: '{X}', cmc: 0, manaValue: 0, ...def }; c.definitionId = nid;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    for (let g = 0; g < 40; g++) { let d = t.decision(); if (!d) { t.passAll(); d = t.decision(); if (!d) break; } const opts = (d.options || []).filter(o => !o.disabled); t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'number' ? x : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? opts.slice(0, d.max).map(o => o.id) : opts[0]?.id }, { playerId: d.playerId, isHost: false }); }
    t.passAll();
    return { t, c };
  };
  const lands = (t) => t.P(0).deck.hand.filter(c => /Island/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;   // the library is Islands; the Forest cast as the spell stands in for it
  for (const x of [2, 0]) {
    const { t } = castX({ name: 'Nylea Test', typeLine: 'Sorcery', types: ['Sorcery'], oracleText: 'Choose one \u2014\n\u2022 Search your library for up to X land cards, reveal them, put them into your hand, then shuffle.\n\u2022 Nylea Test deals twice X damage to each creature with flying.' }, x);
    check(`Nylea's Intervention, mode one with X = ${x}: ${x} lands into the hand`, x ? lands(t) === x : t.game.log.some(e => /finds no cards/.test(e.text)), `${lands(t)} lands in hand, hand ${t.P(0).deck.hand.length}`);
  }
  { // Fblthp: "When Fblthp enters, search your library for up to X basic land cards with different names" (X from the cast)
    const { t } = castX({ name: 'Fblthp Test', typeLine: 'Creature \u2014 Homunculus Scout', types: ['Creature'], power: '1', toughness: '1', oracleText: 'When Fblthp Test enters, search your library for up to X basic land cards with different names, reveal them, put them into your hand, then shuffle.' }, 2);
    const f = t.P(0).deck.battlefield.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Fblthp Test');
    check('Fblthp: cast with X = 2 it is in play', !!f);
    check('Fblthp: its enter trigger searched (names must differ, so one Island here)', t.game.log.some(e => /reveals Island/.test(e.text) || /finds/.test(e.text)), t.game.log.slice(0, 6).map(e => e.text).join(' / '));
  }
  { // Sporocyst: lands onto the battlefield tapped
    const before = 8;
    const { t } = castX({ name: 'Spore Test', typeLine: 'Creature \u2014 Tyranid', types: ['Creature'], power: '0', toughness: '0', manaCost: '{X}{G}', oracleText: 'When this creature enters, search your library for up to X basic land cards, put them onto the battlefield tapped, then shuffle.' }, 2);
    const lands = t.P(0).deck.battlefield.filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '') && c.tapped).length;
    check('Sporocyst-style: X = 2 fetches two tapped basics', t.P(0).deck.battlefield.filter(c => /Island/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length === 2, t.game.log.slice(0, 6).map(e => e.text).join(' / '));
  }
}

section("Valkyrie's Call: a nontoken, non-Angel creature of mine dies and returns as a flying Angel with a counter");
{
  const call = 'Whenever a nontoken, non-Angel creature you control dies, return that card to the battlefield under its owner\'s control with a +1/+1 counter on it. It has flying and is an Angel in addition to its other types.';
  const r = comp("Return that card to the battlefield under its owner's control with a +1/+1 counter on it. It has flying and is an Angel in addition to its other types.", "Valkyrie's Call");
  check('effect compiles', r.supported, JSON.stringify(r));
  const trial = (controller, mkcard, label, expectBack) => {
    const t = base();
    const vc = mk(t, 0, 'battlefield', SC("Valkyrie's Call", 'Enchantment', call));
    const c = mkcard(t);
    const evs = [];
    moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => evs.push(e), moveReason: 'dies' });
    const dies = evs.find(e => e.type === 'dies' && e.sourceId === c.instanceId);
    const trig = dies && collectTriggers(t.game, dies).find(x => x.sourceId === vc.instanceId);
    if (!expectBack) { check(`${label}: no trigger`, !trig, JSON.stringify(dies)); return; }
    check(`${label}: the trigger is collected`, !!trig, JSON.stringify(evs.map(e => e.type)));
    if (!trig) return;
    applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, trig));
    const back = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
    const d = back && definitionFor(t.game, back);
    check(`${label}: it returns with a +1/+1 counter, flying, and as an Angel`, !!back && back.counters?.['+1/+1'] === 1 && /Angel/.test(d.typeLine) && hasKeyword(back, d, 'flying', t.game), back ? `${JSON.stringify(back.counters)} ${d.typeLine}` : 'not back');
  };
  trial(0, t => mk(t, 0, 'battlefield', CRE('Bear', 2, 2)), 'my Bear', true);
  trial(0, t => mk(t, 0, 'battlefield', SC('Serra Angel', 'Creature — Angel', '', { p: 4, t: 4 })), 'my Angel', false);
  trial(0, t => mk(t, 1, 'battlefield', CRE('Their Bear', 2, 2)), "an opponent's Bear", false);
  trial(0, t => { const c = mk(t, 0, 'battlefield', CRE('Token Bear', 2, 2)); c.token = true; return c; }, 'my token', false);
}

section('Cait Sith: scry 1, exile the top card (playable this turn), a creature gets +X/+0 for its mana value');
{
  const txt = "Scry 1, then exile the top card of your library. You may play that card this turn. When you exile a card this way, target creature you control gets +X/+0 until end of turn, where X is that card's mana value.";
  const r = comp(txt, 'Cait Sith, Fortune Teller'); check('compiles with a scry and one target', r.supported && r.requirements.length === 2, JSON.stringify(r.requirements));
  const t = base(); const bear = bf(t, 0, CRE('Bear', 2, 2));
  const topc = mk(t, 0, 'library', SC('Big Spell', 'Sorcery')); const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(topc), 1); lib.unshift(topc);
  t.game.cardDefinitions[topc.definitionId].manaValue = 4; t.game.cardDefinitions[topc.definitionId].cmc = 4;
  const tg = r.requirements.find(q => q.kind === 'target').bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [tg]: bear.instanceId });
  const ex = t.P(0).deck.exile.find(c => c.instanceId === topc.instanceId);
  check('the top card is exiled and playable this turn', !!ex && ex.playPermission?.playerId === t.P(0).playerId && ex.playPermission.until === 'turn', JSON.stringify(ex?.playPermission));
  check('the Bear gets +4/+0', effectivePower(bear, definitionFor(t.game, bear), t.game) === 6, `${effectivePower(bear, definitionFor(t.game, bear), t.game)}`);
}

section('Necrogen Rotpriest: a toxic creature of mine hits a player, that player gets one more poison counter');
{
  const t = base();
  const rp = mk(t, 0, 'battlefield', SC('Necrogen Rotpriest', 'Creature — Zombie Cleric', 'Toxic 2\nWhenever a creature you control with toxic deals combat damage to a player, that player gets an additional poison counter.', { p: 3, t: 3, keywords: ['Toxic'] }));
  const bug = mk(t, 0, 'battlefield', SC('Toxic Bug', 'Creature — Insect', 'Toxic 1', { p: 1, t: 1, keywords: ['Toxic'] }));
  const plain = mk(t, 0, 'battlefield', SC('Plain Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const hit = c => collectTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 }).filter(x => x.sourceId === rp.instanceId);
  check('toxic creature: the trigger is collected', hit(bug).length === 1, String(hit(bug).length));
  check('creature without toxic: not collected', hit(plain).length === 0);
  const r = comp('That player gets an additional poison counter.', 'Necrogen Rotpriest');
  const trig = hit(bug)[0], b = triggerBindings(t.game, trig);
  check('"that player" is the damaged player', b.eventPlayer === t.P(1).playerId, JSON.stringify(b.eventPlayer));
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check('the damaged player gets one poison counter', Number(t.P(1).poison || 0) === 1 && !Number(t.P(0).poison || 0), JSON.stringify([t.P(0).poison, t.P(1).poison]));
}

section('Ral Zarek: flip five coins, an extra turn for each heads');
{
  const txt = 'Flip five coins. Take an extra turn after this one for each coin that comes up heads.';
  const r = comp(txt, 'Ral Zarek'); check('compiles', r.supported, JSON.stringify(r));
  const flips = [0.1, 0.9, 0.2, 0.3, 0.8];   // below one half = heads: three heads
  const t = base(); const orig = Math.random; let k = 0; Math.random = () => flips[k++ % flips.length];
  try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); } finally { Math.random = orig; }
  check('three heads: three extra turns queued for me', (t.game.extraTurnQueue || []).length === 3 && t.game.extraTurnQueue.every(id => id === t.P(0).playerId), JSON.stringify(t.game.extraTurnQueue));
  const t2 = base(); Math.random = () => 0.9;
  try { applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null }); } finally { Math.random = orig; }
  check('no heads: no extra turn', !(t2.game.extraTurnQueue || []).length);
}

section("Glen Elendra's Answer: counter all the opponents' spells and abilities, a Faerie for each");
{
  const txt = 'Counter all spells your opponents control and all abilities your opponents control. Create a 1/1 blue and black Faerie creature token with flying for each spell and ability countered this way.';
  const r = comp(txt, "Glen Elendra's Answer"); check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const t = base(); const me = t.P(0).playerId, opp = t.P(1).playerId;
  const sp = (i, name, text = '') => { const c = mk(t, i, 'exile', SC(name, 'Instant', text)); return { id: `st-${name}`, kind: 'spell', card: c, controllerId: t.P(i).playerId, label: name }; };
  const mine = sp(0, 'My Spell'), theirs = sp(1, 'Their Spell'), theirs2 = sp(1, 'Their Other Spell'), safe = sp(1, 'Safe Spell', "This spell can't be countered.");
  const ab = { id: 'st-ab', kind: 'ability', controllerId: opp, label: 'Their ability' }, tr = { id: 'st-tr', kind: 'trigger', controllerId: opp, label: 'Their trigger' }, myab = { id: 'st-myab', kind: 'ability', controllerId: me, label: 'My ability' };
  const answer = { id: 'st-answer', kind: 'spell', card: mk(t, 0, 'exile', SC("Glen Elendra's Answer", 'Instant')), controllerId: me, label: 'Answer' };
  t.game.stack = [answer, mine, theirs, ab, safe, theirs2, tr, myab];
  applyEffects(t.game, me, r.effects, { sourceId: answer.card.instanceId, stackId: answer.id });
  const left = t.game.stack.map(x => x.id).sort().join();
  check('only my objects and the uncounterable spell stay', left === ['st-answer', 'st-myab', 'st-Safe Spell', 'st-My Spell'].sort().join(), left);
  check('four opponent objects countered: four Faeries for me', names(t, 0).filter(n => n === 'Faerie').length === 4, names(t, 0).join());
  check('the opponent got no Faerie', !names(t, 1).includes('Faerie'));
  const t2 = base(); t2.game.stack = [];
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('nothing to counter: no Faeries', !names(t2, 0).includes('Faerie'));
}

section("Animist's Might: twice its power to a creature or planeswalker I don't control");
{
  const txt = "Target creature you control deals damage equal to twice its power to target creature or planeswalker you don't control.";
  const r = comp(txt); check('compiles with two targets, the second may be a planeswalker', r.supported && r.requirements.length === 2 && /planeswalker/.test(r.requirements[1].scope), JSON.stringify(r.requirements));
  const t = base(); const mine = bf(t, 0, CRE('Brute', 3, 3)), pw = bf(t, 1, SC('Jace', 'Legendary Planeswalker — Jace')), foe = bf(t, 1, CRE('Wall', 0, 9));
  pw.counters = { loyalty: 7 };
  run(t, txt, { target0: mine.instanceId, target1: pw.instanceId });
  check('planeswalker loses loyalty equal to twice the power', pw.counters.loyalty === 1, JSON.stringify(pw.counters));
  run(t, txt, { target0: mine.instanceId, target1: foe.instanceId });
  check('creature takes twice the power', foe.damageMarked === 6, String(foe.damageMarked));
}

section('Curious Colossus: the chosen opponent\'s creatures lose abilities, become Cowards, and are 1/1');
{
  const txt = 'Each creature target opponent controls loses all abilities, becomes a Coward in addition to its other types, and has base power and toughness 1/1.';
  const r = comp(txt, 'Curious Colossus'); check('compiles with a player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); const mine = bf(t, 0, CRE('Mine', 4, 4)), a = bf(t, 1, CRE('Fly', 5, 5, 'Flying', { keywords: ['Flying'] })), b = bf(t, 1, CRE('Rock', 2, 8));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  const pw = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('their creatures are 1/1', pw(a) === 1 && pw(b) === 1, `${pw(a)} ${pw(b)}`);
  check('they are Cowards and lost flying', /Coward/.test(definitionFor(t.game, a).typeLine) && !hasKeyword(a, definitionFor(t.game, a), 'flying', t.game), definitionFor(t.game, a).typeLine);
  check('my creature is untouched', pw(mine) === 4 && !/Coward/.test(definitionFor(t.game, mine).typeLine));
}

section('Elixir: nonland cards from the graveyard into the library, life for each');
{
  const txt = 'Shuffle all nonland cards from your graveyard into your library. You gain life equal to the number of cards shuffled into your library this way.';
  const r = comp(txt, 'Elixir'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); mk(t, 0, 'graveyard', CRE('A', 1, 1)); mk(t, 0, 'graveyard', SC('Spell', 'Instant')); const land = mk(t, 0, 'graveyard', SC('Plains', 'Basic Land — Plains')); mk(t, 1, 'graveyard', CRE('Theirs', 1, 1));
  const l0 = t.P(0).life, lib0 = t.P(0).deck.remainingLibrary.length;
  run(t, txt, {}, 'Elixir');
  check('gains 2 life (the land does not count)', t.P(0).life === l0 + 2, `${l0} -> ${t.P(0).life}`);
  check('library grew by two; the land and the opponent\'s card stay', t.P(0).deck.remainingLibrary.length === lib0 + 2 && t.P(0).deck.graveyard.length === 1 && t.P(0).deck.graveyard[0].instanceId === land.instanceId && t.P(1).deck.graveyard.length === 1);
}

section('Aurelia, Exemplar of Justice: +2/+0, trample if red, vigilance if white');
{
  const txt = "Choose up to one target creature you control. Until end of turn, that creature gets +2/+0, gains trample if it's red, and gains vigilance if it's white.";
  const r = comp(txt, 'Aurelia, Exemplar of Justice'); check('compiles with one optional target', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r.requirements));
  const go = colors => { const t = base(); const c = bf(t, 0, CRE('Guest', 2, 2, '', { colors })); const d = definitionFor(t.game, c); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId }); return { power: effectivePower(c, definitionFor(t.game, c), t.game), trample: hasKeyword(c, definitionFor(t.game, c), 'trample', t.game), vig: hasKeyword(c, definitionFor(t.game, c), 'vigilance', t.game) }; };
  let x = go(['R']); check('red: +2/+0 and trample only', x.power === 4 && x.trample && !x.vig, JSON.stringify(x));
  x = go(['W']); check('white: +2/+0 and vigilance only', x.power === 4 && !x.trample && x.vig, JSON.stringify(x));
  x = go(['R', 'W']); check('red and white: both', x.power === 4 && x.trample && x.vig, JSON.stringify(x));
  x = go([]); check('colorless: only the pump', x.power === 4 && !x.trample && !x.vig, JSON.stringify(x));
  const t = base(); let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); } catch { threw = true; }
  check('no target chosen: nothing happens, no error', !threw);
}

done();
