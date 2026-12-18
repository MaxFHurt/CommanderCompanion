// Phase 14 batch 29 (agent C): popular by-hand cards (Narcomoeba, Greven, Sophina, Glistening Dawn, Kratos, Blood Tyrant, Warriors' Lesson, Saltskitter, Shepherd of the Clouds, Cantankerous Keepers ...).   node tests/node/b190.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b190-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;


// ---- real-game helpers (as tests/node/b129.mjs) ----
import { parseActivatedAbilities } from '../../src/engine/rules.js';
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function setup() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function activate(t, card, index = 0) {
  const ab = parseActivatedAbilities(t.game.cardDefinitions[card.definitionId]).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  settle(t);
}
const gy = (t, i) => t.P(i).deck.graveyard, bf = (t, i) => t.P(i).deck.battlefield, life = (t, i) => t.P(i).life;
const rt = (t, text, name) => { const r = comp(text, name); check(`compiles: ${text.slice(0, 70)}`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported)); return r; };

section('Narcomoeba: may return from the graveyard when milled from the library');
{
  const nar = 'Flying\nWhen this card is put into your graveyard from your library, you may put it onto the battlefield.';
  const mkNar = t => { const c = mk(t, 0, 'library', SC('Narcomoeba', 'Creature — Illusion', nar, { p: '1', t: '1' })); const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
  const t = base(), c = mkNar(t);
  applyEffects(t.game, t.P(0).playerId, comp('Mill a card.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const row = (t.game.pendingTriggers || []).find(r => r.sourceId === c.instanceId);
  check('milled: trigger waits, effect reads as a may-return', !!row && row.compiled?.supported && row.compiled.effects.some(e => e.kind === 'return-self-graveyard'), JSON.stringify(row?.compiled?.effects));
  applyEffects(t.game, t.P(0).playerId, row.compiled.effects, { sourceId: row.sourceId, mayDo0: true });
  check('yes: it is on the battlefield', bf(t, 0).includes(c) && !gy(t, 0).includes(c));
  const t2 = mkNar(base()) && base(), c2 = mkNar(t2);
  applyEffects(t2.game, t2.P(0).playerId, comp('Mill a card.').effects, { sourceId: null, onEvent: e => queueTriggers(t2.game, e) });
  const r2 = (t2.game.pendingTriggers || []).find(r => r.sourceId === c2.instanceId);
  applyEffects(t2.game, t2.P(0).playerId, r2.compiled.effects, { sourceId: r2.sourceId, mayDo0: false });
  check('no: it stays in the graveyard', gy(t2, 0).includes(c2) && !bf(t2, 0).includes(c2));
  const t3 = base(), c3 = mk(t3, 0, 'hand', SC('Narcomoeba', 'Creature — Illusion', nar, { p: '1', t: '1' }));
  moveCard(t3.game, c3.instanceId, 'graveyard', { onEvent: e => queueTriggers(t3.game, e) });
  check('discarded: no trigger', !(t3.game.pendingTriggers || []).some(r => r.sourceId === c3.instanceId));
}

section('Greven: the sacrificed creature\'s power draws and its toughness costs life');
{
  const txt = "You may sacrifice another creature. If you do, you draw cards equal to that creature's power and you lose life equal to that creature's toughness.";
  const r = rt(null, txt, 'Greven, Predator Captain');
  const mkG = () => { const t = base(); const g = mk(t, 0, 'battlefield', SC('Greven, Predator Captain', 'Legendary Creature', '', { p: '3', t: '3' })); const v = mk(t, 0, 'battlefield', SC('Victim', 'Creature — Human', '', { p: '4', t: '2' })); return { t, g, v }; };
  const { t, g, v } = mkG(); const h0 = hand(t), l0 = life(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, mayDo0: true, cards0: [v.instanceId] });
  check('sacrificed', !bf(t, 0).includes(v) && gy(t, 0).includes(v));
  check('drew 4 (its power)', hand(t) === h0 + 4, `${h0} -> ${hand(t)}`);
  check('lost 2 (its toughness)', life(t, 0) === l0 - 2, `${l0} -> ${life(t, 0)}`);
  const m = mkG(); const hm = hand(m.t), lm = life(m.t, 0);
  applyEffects(m.t.game, m.t.P(0).playerId, r.effects, { sourceId: m.g.instanceId, mayDo0: false });
  check('declined: nothing happens', hand(m.t) === hm && life(m.t, 0) === lm && bf(m.t, 0).includes(m.v));
}

section('Sophina: one Clue for each nontoken attacking creature');
{
  const r = rt(null, 'Investigate once for each nontoken attacking creature.', 'Sophina, Spearsage Deserter');
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature', '', { p: '1', t: '1' })), b = mk(t, 0, 'battlefield', SC('B', 'Creature', '', { p: '1', t: '1' })), tok = mk(t, 0, 'battlefield', SC('Tok', 'Token Creature', '', { p: '1', t: '1' })); tok.token = true;
  const idle = mk(t, 0, 'battlefield', SC('Idle', 'Creature', '', { p: '1', t: '1' }));
  t.game.combatState = { attackers: [a, b, tok].map(c => ({ instanceId: c.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId })), blocks: {}, defenders: [t.P(1).playerId] };
  const n0 = bf(t, 0).filter(c => c.token && /Clue/.test(c.name || '')).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });
  const clues = bf(t, 0).filter(c => /Clue/.test(c.name || definitionFor(t.game, c)?.name || '')).length;
  check('two nontoken attackers: two Clues (not the token, not the idle creature)', clues - n0 === 2, `${clues - n0}`);
}

section('Glistening Dawn: Incubate X twice');
{
  const r = rt(null, 'Incubate X twice, where X is the number of lands you control.', 'Glistening Dawn');
  const t = base();
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Land', 'Basic Land — Forest'));
  const n0 = bf(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const inc = bf(t, 0).filter(c => /Incubator/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('two Incubator tokens', inc.length === 2 && bf(t, 0).length === n0 + 2, `${inc.length}`);
  check('each with 3 +1/+1 counters', inc.every(c => Number(c.counters?.['+1/+1'] || 0) === 3), JSON.stringify(inc.map(c => c.counters)));
}

section('Kratos: a +1/+1 counter for each experience counter');
{
  const r = rt(null, 'Put a number of +1/+1 counters on target creature equal to the number of experience counters you have.', 'Kratos, Stoic Father');
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature', '', { p: '2', t: '2' }));
  t.P(0).counters = { ...(t.P(0).counters || {}), experience: 3 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
  check('three counters', Number(c.counters?.['+1/+1'] || 0) === 3, JSON.stringify(c.counters));
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature', '', { p: '2', t: '2' }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c2.instanceId });
  check('no experience: none', Number(c2.counters?.['+1/+1'] || 0) === 0);
}

section('Blood Tyrant: a counter for each life lost this way');
{
  const r = rt(null, 'Each player loses 1 life. Put a +1/+1 counter on this creature for each 1 life lost this way.', 'Blood Tyrant');
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Blood Tyrant', 'Creature', '', { p: '5', t: '5' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
  check('both players lost 1', life(t, 0) === 39 && life(t, 1) === 39);
  check('two counters', Number(c.counters?.['+1/+1'] || 0) === 2, JSON.stringify(c.counters));
}

section("Warriors' Lesson: up to two chosen creatures gain the quoted ability");
{
  const r = rt(null, 'Until end of turn, up to two target creatures you control each gain "Whenever this creature deals combat damage to a player, draw a card."', "Warriors' Lesson");
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature', '', { p: '1', t: '1' })), b = mk(t, 0, 'battlefield', SC('B', 'Creature', '', { p: '1', t: '1' })), c = mk(t, 0, 'battlefield', SC('C', 'Creature', '', { p: '1', t: '1' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const gt = x => JSON.stringify(x.grantedTexts || x.grants || x.temp || x);
  const has = x => /draw a card/i.test(JSON.stringify(Object.entries(x).filter(([k]) => /grant|text|temp|until/i.test(k))));
  check('A and B got it, C did not', has(a) && has(b) && !has(c), gt(a).slice(0, 200));
}

section('Saltskitter: exile this creature, back at the beginning of the next end step');
{
  const r = rt(null, "Exile this creature. Return this creature to the battlefield under its owner's control at the beginning of the next end step.", 'Saltskitter');
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Saltskitter', 'Creature — Wurm', '', { p: '2', t: '4' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId });
  check('exiled now', !bf(t, 0).includes(s) && (t.P(0).deck.exile || []).some(x => x.instanceId === s.instanceId));
  check('a delayed return is waiting', (t.game.delayedTriggers || []).length === 1, JSON.stringify(t.game.delayedTriggers));
}

section('Shepherd of the Clouds: to hand, or to the battlefield with a Mount');
{
  const txt = 'Return target permanent card with mana value 3 or less from your graveyard to your hand. Return that card to the battlefield instead if you control a Mount.';
  const r = rt(null, txt, 'Shepherd of the Clouds');
  const go = withMount => {
    const t = base(); if (withMount) mk(t, 0, 'battlefield', SC('Horse', 'Creature — Mount', '', { p: '1', t: '1' }));
    const c = mk(t, 0, 'graveyard', SC('Gem', 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    return { inHand: t.P(0).deck.hand.includes(c), onBf: bf(t, 0).includes(c), t };
  };
  const a = go(false), b = go(true);
  check('no Mount: to hand only', a.inHand && !a.onBf);
  check('Mount: onto the battlefield only', b.onBf && !b.inHand);
}

section('Cantankerous Keepers: mill, then the Elf cards go to hand');
{
  const r = rt(null, 'Mill four cards, then put all Elf cards from among them into your hand.', 'Cantankerous Keepers');
  const t = base(); top(t, 0, [SC('Elf1', 'Creature — Elf Warrior'), SC('Bear', 'Creature — Bear'), SC('Elf2', 'Creature — Elf Druid'), SC('Rock', 'Artifact')]);
  const old = t.P(0).deck.graveyard.length; const elfInGy = mk(t, 0, 'graveyard', SC('Old Elf', 'Creature — Elf'));
  const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const names = t.P(0).deck.hand.map(c => definitionFor(t.game, c)?.name);
  check('both milled Elves in hand', hand(t) === h0 + 2 && names.includes('Elf1') && names.includes('Elf2'), names.join(','));
  check('the old Elf in the graveyard stays', t.P(0).deck.graveyard.includes(elfInGy));
  check('the Bear and the Rock stay milled', t.P(0).deck.graveyard.length === old + 1 + 2);
}

section('Figure of Destiny: each step needs the form before it, and the change stays');
{
  const r1 = rt(null, 'This creature becomes a Kithkin Spirit with base power and toughness 2/2.', 'Figure of Destiny');
  const r2 = rt(null, 'If this creature is a Spirit, it becomes a Kithkin Spirit Warrior with base power and toughness 4/4.', 'Figure of Destiny');
  const r3 = rt(null, 'If this creature is a Warrior, it becomes a Kithkin Spirit Warrior Avatar with base power and toughness 8/8, flying, and first strike.', 'Figure of Destiny');
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Figure of Destiny', 'Creature — Kithkin', '', { p: '1', t: '1' }));
  const go = r => applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: f.instanceId });
  const pt = () => { const d = definitionFor(t.game, f); return `${effectivePower(f, d, t.game)}/${d.toughness}`; };
  go(r3); go(r2);
  check('not a Spirit/Warrior yet: the later steps do nothing', pt() === '1/1', pt());
  go(r1); check('2/2 Kithkin Spirit', pt() === '2/2' && /Kithkin Spirit$/.test(definitionFor(t.game, f).typeLine), definitionFor(t.game, f).typeLine);
  go(r3); check('a Spirit is not a Warrior: step 3 does nothing', pt() === '2/2');
  go(r2); check('4/4 Warrior', pt() === '4/4' && /Warrior/.test(definitionFor(t.game, f).typeLine));
  go(r3); check('8/8 Avatar with flying and first strike', pt() === '8/8' && hasKeyword(f, definitionFor(t.game, f), 'flying', t.game) && hasKeyword(f, definitionFor(t.game, f), 'first strike', t.game), definitionFor(t.game, f).typeLine);
}

section('Daredevil: exile the top card, damage to you equal to its mana value, you may play it');
{
  const r = rt(null, "Exile the top card of your library. Daredevil deals damage to you equal to that card's mana value. You may play it this turn.", 'Daredevil, Fearless Fighter');
  const t = base(); const d = mk(t, 0, 'battlefield', SC('Daredevil, Fearless Fighter', 'Legendary Creature', '', { p: '3', t: '2' }));
  top(t, 0, [{ ...SC('Big Spell', 'Sorcery'), cmc: 3 }]);
  const l0 = life(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: d.instanceId });
  const ex = (t.P(0).deck.exile || []).find(c => definitionFor(t.game, c)?.name === 'Big Spell');
  check('exiled with permission to play', !!ex && !!ex.playPermission, JSON.stringify(ex?.playPermission));
  check('3 damage to you', life(t, 0) === l0 - 3, `${l0} -> ${life(t, 0)}`);
  const t2 = base(); const d2 = mk(t2, 0, 'battlefield', SC('Daredevil, Fearless Fighter', 'Legendary Creature', '', { p: '3', t: '2' }));
  top(t2, 0, [SC('Forest', 'Basic Land — Forest')]); const l2 = life(t2, 0);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: d2.instanceId });
  check('a land (mana value 0): no damage', life(t2, 0) === l2);
}

section('Necroplasm: destroy each creature with mana value equal to its +1/+1 counters');
{
  const r = rt(null, 'Destroy each creature with mana value equal to the number of +1/+1 counters on this creature.', 'Necroplasm');
  const t = base(); const n = mk(t, 0, 'battlefield', SC('Necroplasm', 'Creature — Ooze', '', { p: '0', t: '0' }));
  n.counters = { '+1/+1': 2 };
  const two = mk(t, 0, 'battlefield', { ...SC('Two', 'Creature', '', { p: '2', t: '2' }), cmc: 2 }), three = mk(t, 1, 'battlefield', { ...SC('Three', 'Creature', '', { p: '2', t: '2' }), cmc: 3 }), two2 = mk(t, 1, 'battlefield', { ...SC('Two B', 'Creature', '', { p: '2', t: '2' }), cmc: 2 });
  const art = mk(t, 1, 'battlefield', { ...SC('Rock', 'Artifact'), cmc: 2 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: n.instanceId });
  check('both mana value 2 creatures (either side) destroyed', gy(t, 0).includes(two) && gy(t, 1).includes(two2));
  check('the mana value 3 creature, the 2-cost artifact and Necroplasm (mana value 3) live', bf(t, 1).includes(three) && bf(t, 1).includes(art) && bf(t, 0).includes(n));
}

section('Atomic Microsizer: up to one creature, unblockable and 1/1, or nothing');
{
  const r = rt(null, "Choose up to one target creature. That creature can't be blocked this turn and has base power and toughness 1/1 until end of turn.", 'Atomic Microsizer');
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Big', 'Creature', '', { p: '5', t: '5' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
  const d = definitionFor(t.game, c);
  check('1/1 now', String(d.power) === '1' && String(d.toughness) === '1', `${d.power}/${d.toughness}`);
  check('cannot be blocked', JSON.stringify(c.temporaryEffects || c.combatRestrictions || c).includes('cant-be-blocked') || JSON.stringify(c).includes('cant-be-blocked'));
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC('Big', 'Creature', '', { p: '5', t: '5' }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no target chosen: nothing changes', String(definitionFor(t2.game, c2).power) === '5');
}

section('Apocalypse Demon: tap unless you sacrifice another creature');
{
  const r = rt(null, 'Tap this creature unless you sacrifice another creature.', 'Apocalypse Demon');
  const mkD = () => { const t = base(); const d = mk(t, 0, 'battlefield', SC('Apocalypse Demon', 'Creature — Demon', '', { p: '3', t: '3' })); const f = mk(t, 0, 'battlefield', SC('Fodder', 'Creature', '', { p: '1', t: '1' })); return { t, d, f }; };
  let { t, d, f } = mkD();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: d.instanceId, mayDo0: true, [r.requirements[1].bind]: [f.instanceId] });
  check('sacrificed another: the Demon stays untapped', gy(t, 0).includes(f) && !d.tapped);
  ({ t, d, f } = mkD());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: d.instanceId, mayDo0: false });
  check('declined: the Demon is tapped, the other creature lives', d.tapped === true && bf(t, 0).includes(f));
  check('the creature choice leaves the Demon itself out', r.requirements[1].notSource === true);
}

section('Blood Funnel: counter that spell unless you sacrifice a creature');
{
  const r = rt(null, 'Counter that spell unless you sacrifice a creature.', 'Blood Funnel');
  const mkB = () => { const t = base(); const f = mk(t, 0, 'battlefield', SC('Fodder', 'Creature', '', { p: '1', t: '1' })); const c = mk(t, 0, 'hand', SC('Bolt', 'Instant')); const obj = { id: 'stX', kind: 'spell', card: c, controllerId: t.P(0).playerId, label: 'Bolt' }; t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(c), 1); t.game.stack = [obj]; return { t, f, c }; };
  let { t, f, c } = mkB();
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventStackId: 'stX', mayDo0: true, [r.requirements[1].bind]: [f.instanceId] });
  check('sacrificed: the spell is not countered', gy(t, 0).includes(f) && (t.game.stack || []).some(x => x.id === 'stX'));
  ({ t, f, c } = mkB());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventStackId: 'stX', mayDo0: false });
  check('declined: the spell is countered', !(t.game.stack || []).some(x => x.id === 'stX') && bf(t, 0).includes(f));
}

section('Selfless Police Captain: its +1/+1 counters go onto another creature when it leaves');
{
  const txt = 'This creature enters with a +1/+1 counter on it.\nWhen this creature leaves the battlefield, put its +1/+1 counters on target creature you control.';
  const t = base(); const cap = mk(t, 0, 'battlefield', SC('Selfless Police Captain', 'Creature — Human Detective', txt, { p: '1', t: '1' })); const other = mk(t, 0, 'battlefield', SC('Other', 'Creature', '', { p: '1', t: '1' }));
  cap.counters = { '+1/+1': 3 };
  moveCard(t.game, cap.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const row = (t.game.pendingTriggers || []).find(r => r.sourceId === cap.instanceId);
  check('its leave trigger is waiting and compiled', !!row && row.compiled?.supported, JSON.stringify(row?.compiled?.unsupported));
  applyEffects(t.game, t.P(0).playerId, row.compiled.effects, { ...triggerBindings(t.game, row), [row.compiled.requirements[0].bind]: other.instanceId });
  check('Other got all three counters', Number(other.counters?.['+1/+1'] || 0) === 3, JSON.stringify(other.counters));
  check('a different creature leaving is not read this way', !/\+1\/\+1 counters? on this creature/.test(JSON.stringify(comp('Put its +1/+1 counters on target creature you control.').effects)));
}

section('Borg Incursion: artifact creatures gain protection from the chosen colour');
{
  const r = rt(null, 'Create two 1/1 colorless Borg artifact creature tokens, then artifact creatures you control gain protection from the color of your choice until end of turn.', 'Borg Incursion');
  check('the colour is asked for', r.requirements.some(q => q.kind === 'b110-pick-color'), JSON.stringify(r.requirements));
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: '2', t: '2' })), plain = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '2', t: '2' })), theirs = mk(t, 1, 'battlefield', SC('Their Golem', 'Artifact Creature — Golem', '', { p: '2', t: '2' }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, b139CColor: 'red' });
  const prot = c => JSON.stringify(c).includes('protection from red');
  const borgs = bf(t, 0).filter(c => c.token);
  check('two Borg tokens, both with protection from red', borgs.length === 2 && borgs.every(prot), `${borgs.length}`);
  check('my artifact creature has it; my non-artifact and their artifact do not', prot(art) && !prot(plain) && !prot(theirs));
}

section('Adrenaline Jockey: a counter whenever you activate an exhaust ability');
{
  const JOCKEY = "Whenever a player casts a spell, if it's not their turn, this creature deals 4 damage to them.\nWhenever you activate an exhaust ability, put a +1/+1 counter on this creature.";
  const t = setup(); const j = mk(t, 0, 'battlefield', SC('Adrenaline Jockey', 'Creature — Minotaur Pilot', JOCKEY, { p: '2', t: '3' }));
  const ex = mk(t, 0, 'battlefield', SC('Exhauster', 'Creature — Bear', 'Exhaust — {0}: You gain 1 life. (Activate each exhaust ability only once.)', { p: '2', t: '2' }));
  const plain = mk(t, 0, 'battlefield', SC('Plain', 'Creature — Bear', '{0}: You gain 1 life.', { p: '2', t: '2' }));
  const l0 = t.P(0).life;
  activate(t, plain);
  check('a plain ability: no counter', t.P(0).life === l0 + 1 && Number(j.counters?.['+1/+1'] || 0) === 0, JSON.stringify(j.counters));
  activate(t, ex);
  check('an exhaust ability: one counter', t.P(0).life === l0 + 2 && Number(j.counters?.['+1/+1'] || 0) === 1, JSON.stringify(j.counters));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'ability-activated', sourceId: 'x', definitionId: j.definitionId, controllerId: t.P(1).playerId, exhaust: true });
  check("an opponent's exhaust activation does not trigger it", !(t.game.pendingTriggers || []).some(r => r.sourceId === j.instanceId && /exhaust/i.test(r.abilityText || '')));
}

section('Declaration in Stone: exile all same-named creatures its controller controls; Clues for the nontoken ones');
{
  const r = rt(null, 'Exile target creature and all other creatures its controller controls with the same name as that creature. That player investigates for each nontoken creature exiled this way.', 'Declaration in Stone');
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: '1', t: '1' })), b = mk(t, 1, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: '1', t: '1' })), tk = mk(t, 1, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: '1', t: '1' })); tk.token = true;
  const other = mk(t, 1, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: '1', t: '1' })), mine = mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: '1', t: '1' }));
  const clues = i => bf(t, i).filter(c => /Clue/.test(definitionFor(t.game, c)?.name || c.name || '')).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  const ex = (t.P(1).deck.exile || []).length;
  check('both nontoken Goblins exiled; the token ceases to exist', ex === 2 && !bf(t, 1).includes(a) && !bf(t, 1).includes(b) && !bf(t, 1).includes(tk), `${ex}`);
  check('the other creature and my own Goblin stay', bf(t, 1).includes(other) && bf(t, 0).includes(mine));
  check('their controller (not me) made two Clues', clues(1) === 2 && clues(0) === 0, `${clues(1)} / ${clues(0)}`);
}

section('Addendum: only when cast in a main phase (synthetic wording without choices)');
{
  const r = comp('You gain 3 life. Addendum — If you cast this spell during your main phase, instead you gain 5 life.');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
}
done();
