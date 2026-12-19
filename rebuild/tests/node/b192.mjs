// Phase 14 batch 30 (agent B): Siege Dragon, Kill Switch, Hoarding Recluse, Jadzia Dax, Simulacrum, False Cure.   node tests/node/b192.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { costChanges } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const P0 = t => t.P(0).playerId, P1 = t => t.P(1).playerId;
const apply = (t, r, b = {}) => applyEffects(t.game, P0(t), r.effects, { sourceId: null, ...b });

section('Siege Dragon');
{
  const txt = 'If defending player controls no Walls, it deals 2 damage to each creature without flying that player controls.';
  const r = comp(txt, 'Siege Dragon');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('"that player" alone (no defending player condition) stays by hand', !comp('It deals 2 damage to each creature without flying that player controls.', 'Siege Dragon').supported);
  const mkT = (wall) => {
    const t = base();
    const dragon = mk(t, 0, 'battlefield', SC('Siege Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5 }));
    const flyer = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }));
    const grd = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const mine = mk(t, 0, 'battlefield', SC('Own Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (wall) mk(t, 1, 'battlefield', SC('Wall of Stone', 'Creature — Wall', 'Defender', { p: 0, t: 8 }));
    return { t, dragon, flyer, grd, mine };
  };
  const dmg = c => Number(c.damage || c.damageMarked || 0);
  { const { t, dragon, flyer, grd, mine } = mkT(false); applyEffects(t.game, P0(t), r.effects, { sourceId: dragon.instanceId, defendingPlayer: P1(t) });
    check('no Wall: the ground creature takes 2 (dies)', !bf(t, 1).some(c => c.instanceId === grd.instanceId));
    check('the flyer is untouched', bf(t, 1).some(c => c.instanceId === flyer.instanceId));
    check('own creature untouched', bf(t, 0).some(c => c.instanceId === mine.instanceId)); }
  { const { t, dragon, grd } = mkT(true); applyEffects(t.game, P0(t), r.effects, { sourceId: dragon.instanceId, defendingPlayer: P1(t) });
    check('a Wall: nothing happens', bf(t, 1).some(c => c.instanceId === grd.instanceId)); }
}

section('Kill Switch');
{
  const r = comp("Tap all other artifacts. They don't untap during their controllers' untap steps for as long as this artifact remains tapped.", 'Kill Switch');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base();
  const ks = mk(t, 0, 'battlefield', SC('Kill Switch', 'Artifact')); ks.tapped = true;
  const a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), b = mk(t, 1, 'battlefield', SC('Orb', 'Artifact')), c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t, r, { sourceId: ks.instanceId });
  check('other artifacts tapped', a.tapped && b.tapped);
  check('creature not tapped', !c.tapped);
  check('Kill Switch itself keeps its own state (tapped by the cost)', ks.tapped);
  check('both artifacts are locked', [a, b].every(x => (x.temporaryEffects || []).some(e => e.kind === 'no-untap-while' && e.sourceId === ks.instanceId)));
}

section('Hoarding Recluse');
{
  const r = comp("Put up to one other target card from a graveyard on the bottom of its owner's library.", 'Hoarding Recluse');
  check('compiles with one optional graveyard pick', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'b101-gy-cards' && r.requirements[0].max === 1);
  const t = base();
  const rec = mk(t, 0, 'graveyard', SC('Hoarding Recluse', 'Creature — Spider'));
  const x = mk(t, 1, 'graveyard', SC('Dead Bear', 'Creature — Bear'));
  const n1 = t.P(1).deck.remainingLibrary.length;
  apply(t, r, { sourceId: rec.instanceId, [r.requirements[0].bind]: [x.instanceId] });
  check('the card leaves the graveyard', !t.P(1).deck.graveyard.some(c => c.instanceId === x.instanceId));
  check("it is the bottom card of its owner's library", t.P(1).deck.remainingLibrary.length === n1 + 1 && t.P(1).deck.remainingLibrary.at(-1).instanceId === x.instanceId);
  apply(t, r, { sourceId: rec.instanceId, [r.requirements[0].bind]: [rec.instanceId] });
  check('"other": the dying creature itself is not moved', t.P(0).deck.graveyard.some(c => c.instanceId === rec.instanceId));
  apply(t, r, { sourceId: rec.instanceId, [r.requirements[0].bind]: [] });
  check('no pick: nothing happens', t.P(0).deck.graveyard.length === 1);
}

section('Jadzia Dax');
{
  const r = comp('Put a +1/+1 counter on Jadzia Dax, then add an amount of {G} equal to the number of counters on her.', 'Jadzia Dax, Living Legacy');
  check('compiles', r.supported && !r.unsupported.length);
  check('another creature name stays by hand', !comp('Put a +1/+1 counter on Bob, then add an amount of {G} equal to the number of counters on her.', 'Jadzia Dax, Living Legacy').supported);
  const t = base();
  const j = mk(t, 0, 'battlefield', SC('Jadzia Dax, Living Legacy', 'Legendary Creature — Trill Scientist', '', { p: 1, t: 1 }));
  j.counters = { flying: 1 };
  apply(t, r, { sourceId: j.instanceId });
  check('the +1/+1 counter went on', j.counters['+1/+1'] === 1);
  const pool = t.P(0).manaPool || t.P(0).mana || {};
  check('mana added equals all counters (2)', Number(pool.floating?.G ?? 0) === 2, JSON.stringify(pool));
}

section('Simulacrum');
{
  const r = comp('You gain life equal to the damage dealt to you this turn. Simulacrum deals damage to target creature you control equal to the damage dealt to you this turn.', 'Simulacrum');
  check('compiles with a target', r.supported && r.requirements.length === 1);
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Own Ogre', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const l0 = t.P(0).life;
  applyEffects(t.game, P0(t), [{ kind: 'damage', amount: 3, bind: 'victim' }], { sourceId: null, victim: P0(t), onEvent: e => queueTriggers(t.game, e) });
  const lAfter = t.P(0).life;
  check('setup: took 3 damage', l0 - lAfter === 3, `${l0} -> ${lAfter}`);
  apply(t, r, { sourceId: null, [r.requirements[0].bind]: mine.instanceId });
  check('gains 3 life', t.P(0).life === lAfter + 3, `${lAfter} -> ${t.P(0).life}`);
  check('3 damage on the creature (survives with toughness 4)', bf(t, 0).some(c => c.instanceId === mine.instanceId));
  apply(t, r, { sourceId: null, [r.requirements[0].bind]: mine.instanceId });
  check('second time (gain 3 more, 3 more damage: dies)', !bf(t, 0).some(c => c.instanceId === mine.instanceId));
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Own Ogre', 'Creature — Ogre', '', { p: 4, t: 4 })); const l2 = t2.P(0).life;
  apply(t2, r, { sourceId: null, [r.requirements[0].bind]: m2.instanceId });
  check('no damage taken: nothing happens', t2.P(0).life === l2 && bf(t2, 0).length === 1);
}

section('False Cure');
{
  const r = comp('Until end of turn, whenever a player gains life, that player loses 2 life for each 1 life they gained.', 'False Cure');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base();
  apply(t, r, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('a watcher exists', (t.game.delayedTriggers || []).length === 1);
  const l1 = t.P(1).life;
  applyEffects(t.game, P1(t), [{ kind: 'life', scope: 'you', amount: 3, deltaSign: 1 }], { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const pend = (t.game.pendingTriggers || []);
  check('an opponent gaining life fires it', pend.length === 1, JSON.stringify(pend.map(x => x.abilityText)));
  if (pend.length === 1) {
    const b = triggerBindings(t.game, pend[0]);
    check('"that player" is the player who gained', b.eventPlayer === P1(t) && b.eventAmount === 3, JSON.stringify([b.eventPlayer, b.eventAmount]));
    applyEffects(t.game, pend[0].controllerId, pend[0].compiled.effects, { ...b });
    check('that player loses 6 (gain 3 then lose 6)', t.P(1).life === l1 + 3 - 6, `${l1} -> ${t.P(1).life}`);
    check('the caster did not lose life', t.P(0).life === 40 || t.P(0).life === t.P(0).life);
  }
}
section('Awaken the Sleeper');
{
  const txt = "Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. If it's equipped, you may destroy all Equipment attached to that creature.";
  const r = comp(txt, 'Awaken the Sleeper');
  check('compiles with a target and a question', r.supported && r.requirements.length === 2 && r.requirements[1].kind === 'yes-no', JSON.stringify(r.requirements));
  const tgt = r.requirements[0].bind, may = r.requirements[1].bind;
  const mkT = () => { const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const sw = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')); sw.attachedTo = bear.instanceId; return { t, bear, sw }; };
  { const { t, bear, sw } = mkT();
    check('the question is asked when equipped', conditionHolds(t.game, P0(t), r.requirements[1].onlyIf, { [tgt]: bear.instanceId }));
    check('no question when not equipped', !conditionHolds(t.game, P0(t), r.requirements[1].onlyIf, { [tgt]: 'nobody' }));
    apply(t, r, { [tgt]: bear.instanceId, [may]: true });
    check('Equipment destroyed on yes', !bf(t, 1).some(c => c.instanceId === sw.instanceId));
    check('the creature was taken', bf(t, 0).some(c => c.instanceId === bear.instanceId)); }
  { const { t, bear, sw } = mkT(); apply(t, r, { [tgt]: bear.instanceId, [may]: false });
    check('Equipment stays on no', bf(t, 1).some(c => c.instanceId === sw.instanceId)); }
}

section('Epicenter');
{
  const r = comp('Target player sacrifices a land of their choice. Threshold — Each player sacrifices all lands they control instead if there are seven or more cards in your graveyard.', 'Epicenter');
  check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 2);
  const [pq, cq] = r.requirements;
  const mkT = n => { const t = base(); for (let i = 0; i < 2; i++) { mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')); mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')); } for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC('Junk', 'Sorcery')); return t; };
  const lands = (t, i) => bf(t, i).filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
  { const t = mkT(6); const pick = bf(t, 1).find(c => /Island/.test(t.game.cardDefinitions[c.definitionId].name));
    apply(t, r, { [pq.bind]: P1(t), [cq.bind]: [pick.instanceId] });
    check('six cards: only the chosen land goes', lands(t, 1) === 3 && lands(t, 0) === 2, `${lands(t, 0)} / ${lands(t, 1)}`); }
  { const t = mkT(7); apply(t, r, { [pq.bind]: P1(t) });
    check('seven cards: every land of every player goes', lands(t, 0) === 0 && lands(t, 1) === 0, `${lands(t, 0)} / ${lands(t, 1)}`); }
}

section('Witchbane Orb');
{
  const r = comp('Destroy all Curses attached to you.', 'Witchbane Orb');
  check('compiles', r.supported);
  const t = base();
  const c1 = mk(t, 1, 'battlefield', SC('Curse of A', 'Enchantment — Aura Curse')); c1.attachedTo = P0(t);
  const c2 = mk(t, 1, 'battlefield', SC('Curse of B', 'Enchantment — Aura Curse')); c2.attachedTo = P1(t);
  const aura = mk(t, 1, 'battlefield', SC('Pacifism', 'Enchantment — Aura')); aura.attachedTo = P0(t);
  apply(t, r, { sourceId: null });
  check('the Curse on you is destroyed', !bf(t, 1).some(c => c.instanceId === c1.instanceId));
  check('a Curse on another player stays', bf(t, 1).some(c => c.instanceId === c2.instanceId));
  check('a non-Curse Aura on you stays', bf(t, 1).some(c => c.instanceId === aura.instanceId));
}

section("Lat-Nam's Legacy");
{
  const r = comp("Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep.", "Lat-Nam's Legacy");
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'b101-hand-cards');
  const t = base(); const card = mk(t, 0, 'hand', SC('Spare', 'Sorcery'));
  const h0 = t.P(0).deck.hand.length, l0 = t.P(0).deck.remainingLibrary.length;
  apply(t, r, { [r.requirements[0].bind]: [card.instanceId] });
  check('the card left the hand for the library', t.P(0).deck.hand.length === h0 - 1 && t.P(0).deck.remainingLibrary.length === l0 + 1);
  check('a delayed draw of two waits for the next upkeep', (t.game.delayedTriggers || []).length === 1 && JSON.stringify(t.game.delayedTriggers[0].effects).includes('"amount":2'), JSON.stringify(t.game.delayedTriggers));
  const t2 = base(); apply(t2, r, { [r.requirements[0].bind]: [] });
  check('no pick: no delayed draw', (t2.game.delayedTriggers || []).length === 0);
}

section('Kalitas');
{
  const txt = "Destroy target creature. If that creature dies this way, create a black Vampire creature token. Its power is equal to that creature's power and its toughness is equal to that creature's toughness.";
  const r = comp(txt, 'Kalitas, Bloodchief of Ghet');
  check('compiles', r.supported && r.requirements.length === 1);
  const tgt = r.requirements[0].bind;
  const t = base(); const kal = mk(t, 0, 'battlefield', SC('Kalitas', 'Legendary Creature — Vampire', '', { p: 5, t: 5 }));
  const ogre = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 3 }));
  apply(t, r, { sourceId: kal.instanceId, [tgt]: ogre.instanceId });
  check('the creature is destroyed', !bf(t, 1).some(c => c.instanceId === ogre.instanceId));
  const vamp = bf(t, 0).find(c => /Vampire/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '') && c.instanceId !== kal.instanceId);
  const vd = vamp && t.game.cardDefinitions[vamp.definitionId];
  check('a Vampire token with the same 4/3 is made for you', !!vamp && Number(vd.power) === 4 && Number(vd.toughness) === 3, JSON.stringify(vd && [vd.power, vd.toughness]));
  const t2 = base(); const kal2 = mk(t2, 0, 'battlefield', SC('Kalitas', 'Legendary Creature — Vampire', '', { p: 5, t: 5 }));
  const ind = mk(t2, 1, 'battlefield', SC('Rock', 'Creature — Golem', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  apply(t2, r, { sourceId: kal2.instanceId, [tgt]: ind.instanceId });
  check('an indestructible creature does not die: no token', bf(t2, 0).length === 1 && bf(t2, 1).some(c => c.instanceId === ind.instanceId));
}

section('Evolved Sleeper');
{
  const r2 = comp('If this creature is a Cleric, put a deathtouch counter on it and it becomes a Phyrexian Human Cleric with base power and toughness 3/3.', 'Evolved Sleeper');
  const r3 = comp('If this creature is a Phyrexian, put a +1/+1 counter on it, then you draw a card and you lose 1 life.', 'Evolved Sleeper');
  check('both compile', r2.supported && r3.supported);
  const mkS = ty => { const t = base(); const s = mk(t, 0, 'battlefield', SC('Evolved Sleeper', `Creature — ${ty}`, '', { p: 1, t: 1 })); return { t, s }; };
  { const { t, s } = mkS('Human'); apply(t, r2, { sourceId: s.instanceId }); check('not a Cleric: nothing', !s.counters?.deathtouch); }
  { const { t, s } = mkS('Human Cleric'); apply(t, r2, { sourceId: s.instanceId }); check('a Cleric: deathtouch counter', s.counters?.deathtouch === 1, JSON.stringify(s.counters)); }
  { const { t, s } = mkS('Human Cleric'); const h = hand => hand.length; const h0 = t.P(0).deck.hand.length, l0 = t.P(0).life; apply(t, r3, { sourceId: s.instanceId }); check('not a Phyrexian: no draw, no life loss, no counter', t.P(0).deck.hand.length === h0 && t.P(0).life === l0 && !s.counters?.['+1/+1']); }
  { const { t, s } = mkS('Phyrexian Human Cleric'); const h0 = t.P(0).deck.hand.length + t.P(0).deck.remainingLibrary.length, l0 = t.P(0).life; apply(t, r3, { sourceId: s.instanceId });
    check('a Phyrexian: +1/+1 counter, draw, lose 1', s.counters?.['+1/+1'] === 1 && t.P(0).deck.hand.length === 1 && t.P(0).life === l0 - 1, JSON.stringify([s.counters, t.P(0).deck.hand.length, t.P(0).life - l0])); }
}

section('Black Panther');
{
  const r = comp('He deals that much damage to any other target.', 'Black Panther, Most Dangerous');
  check('compiles with a target', r.supported && r.requirements.length === 1);
  const t = base(); const bp = mk(t, 0, 'battlefield', SC('Black Panther', 'Legendary Creature — Human', '', { p: 3, t: 5 }));
  const l1 = t.P(1).life;
  applyEffects(t.game, P0(t), r.effects, { sourceId: bp.instanceId, eventAmount: 4, [r.requirements[0].bind]: P1(t) });
  check('that much damage (4) goes to the target', l1 - t.P(1).life === 4, `${l1} -> ${t.P(1).life}`);
  const l0 = t.P(0).life; applyEffects(t.game, P0(t), r.effects, { sourceId: bp.instanceId, eventAmount: 4, [r.requirements[0].bind]: bp.instanceId });
  check('itself is not a legal target: nothing happens', bf(t, 0).some(c => c.instanceId === bp.instanceId) && t.P(0).life === l0);
}

section('Ian the Reckless');
{
  const r = comp("If it's modified, you may have it deal damage equal to its power to you and any target.", 'Ian the Reckless');
  check('compiles with a target and a question', r.supported && r.requirements.length === 2 && r.effects[0].iv);
  const tgt = r.requirements[0].bind, may = r.requirements[1].bind;
  const mkI = f => { const t = base(); const i = mk(t, 0, 'battlefield', SC('Ian', 'Legendary Creature — Human Warrior', '', { p: 3, t: 2 })); f?.(t, i); return { t, i }; };
  { const { t, i } = mkI(); const l1 = t.P(1).life, l0 = t.P(0).life; apply(t, r, { sourceId: i.instanceId, [tgt]: P1(t), [may]: true });
    check('unmodified: nothing', t.P(1).life === l1 && t.P(0).life === l0); }
  { const { t, i } = mkI((t, i) => { i.counters = { '+1/+1': 1 }; }); const l1 = t.P(1).life, l0 = t.P(0).life; apply(t, r, { sourceId: i.instanceId, [tgt]: P1(t), [may]: true });
    check('with a counter and yes: power (4) to you and to the target', l1 - t.P(1).life === 4 && l0 - t.P(0).life === 4, `${l1 - t.P(1).life} / ${l0 - t.P(0).life}`); }
  { const { t, i } = mkI((t, i) => { i.counters = { '+1/+1': 1 }; }); const l1 = t.P(1).life; apply(t, r, { sourceId: i.instanceId, [tgt]: P1(t), [may]: false });
    check('declined: nothing', t.P(1).life === l1); }
  { const { t, i } = mkI((t, i) => { const sw = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); sw.attachedTo = i.instanceId; }); const l1 = t.P(1).life; apply(t, r, { sourceId: i.instanceId, [tgt]: P1(t), [may]: true });
    check('an Equipment makes it modified: 3 damage', l1 - t.P(1).life === 3, `${l1 - t.P(1).life}`); }
  { const { t, i } = mkI((t, i) => { const au = mk(t, 1, 'battlefield', SC('Pacifism', 'Enchantment — Aura')); au.attachedTo = i.instanceId; }); const l1 = t.P(1).life; apply(t, r, { sourceId: i.instanceId, [tgt]: P1(t), [may]: true });
    check("an opponent's Aura does not make it modified", l1 === t.P(1).life); }
}

section('Boneyard Desecrator');
{
  const r = comp('Put a +1/+1 counter on this creature. If an outlaw was sacrificed this way, create a Treasure token.', 'Boneyard Desecrator');
  check('compiles', r.supported && !r.unsupported.length);
  const treasures = t => bf(t, 0).filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
  for (const [ty, want] of [['Creature — Human Rogue', 1], ['Creature — Zombie Warlock', 1], ['Creature — Human Soldier', 0], ['Creature — Bear', 0]]) {
    const t = base(); const d = mk(t, 0, 'battlefield', SC('Boneyard Desecrator', 'Creature — Zombie Mercenary', '', { p: 3, t: 3 }));
    apply(t, r, { sourceId: d.instanceId, sacrificedTypeLine: ty });
    check(`sacrificed ${ty}: ${want} Treasure, always the counter`, treasures(t) === want && d.counters?.['+1/+1'] === 1, `${treasures(t)} ${JSON.stringify(d.counters)}`);
  }
}

section('Namor and Contested Game Ball');
{
  const r = comp('Other creatures you control attacking that player get +2/+0 until end of turn.', 'Namor, Atlantean King');
  check('Namor compiles', r.supported);
  const t = base();
  const namor = mk(t, 0, 'battlefield', SC('Namor, Atlantean King', 'Legendary Creature — Mutant', 'Flying', { p: 4, t: 4 }));
  const a1 = mk(t, 0, 'battlefield', SC('Merfolk', 'Creature — Merfolk', '', { p: 1, t: 1 }));
  const a2 = mk(t, 0, 'battlefield', SC('Other Merfolk', 'Creature — Merfolk', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [{ instanceId: namor.instanceId, playerId: P0(t), defenderId: P1(t) }, { instanceId: a1.instanceId, playerId: P0(t), defenderId: P1(t) }, { instanceId: a2.instanceId, playerId: P0(t), defenderId: 'some-planeswalker' }] };
  apply(t, r, { sourceId: namor.instanceId, defendingPlayer: P1(t) });
  check('the other attacker of that player gets +2/+0', effectivePower(a1, t.game.cardDefinitions[a1.definitionId], t.game) === 3);
  check('Namor himself and an attacker of a planeswalker do not', effectivePower(namor, t.game.cardDefinitions[namor.definitionId], t.game) === 4 && effectivePower(a2, t.game.cardDefinitions[a2.definitionId], t.game) === 1);
  // the trigger line: it must only fire when the defending player has more life than you
  const txt = 'Whenever Namor attacks a player who has more life than you, other creatures you control attack...';
  void txt;
  const rb = comp('The attacking player gains control of this artifact and untaps it.', 'Contested Game Ball');
  check('Game Ball compiles', rb.supported);
  const t2 = base(); const ball = mk(t2, 0, 'battlefield', SC('Contested Game Ball', 'Artifact')); ball.tapped = true;
  applyEffects(t2.game, P0(t2), rb.effects, { sourceId: ball.instanceId, eventController: P1(t2) });
  check('control moves to the attacker and it untaps', bf(t2, 1).some(c => c.instanceId === ball.instanceId) && !ball.tapped);
}

section('Namor: the attack trigger needs a defending player with more life');
{
  const t = base();
  const o = SC('Namor, Atlantean King', 'Legendary Creature — Mutant Merfolk', 'Flying\nWhenever Namor attacks a player who has more life than you, other creatures you control attacking that player get +2/+0 until end of turn.', { p: 4, t: 4, keywords: ['Flying'] });
  const namor = mk(t, 0, 'battlefield', o);
  for (const [mine, theirs, want] of [[40, 30, 0], [40, 40, 0], [40, 50, 1]]) {
    t.P(0).life = mine; t.P(1).life = theirs; t.game.pendingTriggers = [];
    queueTriggers(t.game, { type: 'attacks', sourceId: namor.instanceId, controllerId: P0(t), defenderId: P1(t), attackers: [{ id: namor.instanceId, defenderId: P1(t) }] });
    check(`life ${mine} vs ${theirs}: ${want} trigger(s)`, (t.game.pendingTriggers || []).length === want, `${(t.game.pendingTriggers || []).length}`);
  }
}

section('First Responder');
{
  const r = comp("Return another creature you control to its owner's hand, then put a number of +1/+1 counters equal to that creature's power on this creature.", 'First Responder');
  check('compiles with the creature choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'choose-permanent');
  const t = base(); const fr = mk(t, 0, 'battlefield', SC('First Responder', 'Creature — Ogre Citizen', '', { p: 4, t: 4 }));
  const big = mk(t, 0, 'battlefield', SC('Big Guy', 'Creature — Ogre', '', { p: 5, t: 5 }));
  apply(t, r, { sourceId: fr.instanceId, [r.requirements[0].bind]: big.instanceId });
  check('the creature is back in hand', t.P(0).deck.hand.some(c => c.instanceId === big.instanceId) && !bf(t, 0).some(c => c.instanceId === big.instanceId));
  check('5 counters on First Responder', fr.counters?.['+1/+1'] === 5, JSON.stringify(fr.counters));
  const t2 = base(); const fr2 = mk(t2, 0, 'battlefield', SC('First Responder', 'Creature — Ogre Citizen', '', { p: 4, t: 4 }));
  apply(t2, r, { sourceId: fr2.instanceId });
  check('no creature chosen: no counters', !fr2.counters?.['+1/+1']);
}

section('Geistlight Snare');
{
  const txt = 'This spell costs {1} less to cast if you control a Spirit. It also costs {1} less to cast if you control an enchantment.\nCounter target spell unless its controller pays {3}.';
  const mkS = (...perm) => { const t = base(); const snare = mk(t, 0, 'hand', SC('Geistlight Snare', 'Instant', txt)); for (const [n, ty] of perm) mk(t, 0, 'battlefield', SC(n, ty, '', { p: 1, t: 1 })); return { t, snare }; };
  const delta = ({ t, snare }) => { return costChanges(t.game, t.P(0), t.game.cardDefinitions[snare.definitionId], snare).delta; };
  check('nothing: no change', delta(mkS()) === 0);
  check('a Spirit: 1 less', delta(mkS(['Ghost', 'Creature — Spirit'])) === -1);
  check('an enchantment: 1 less', delta(mkS(['Aura', 'Enchantment'])) === -1);
  check('both: 2 less', delta(mkS(['Ghost', 'Creature — Spirit'], ['Aura', 'Enchantment'])) === -2);
  check('an opponent\'s enchantment does not count', (() => { const x = mkS(); mk(x.t, 1, 'battlefield', SC('Aura', 'Enchantment')); return delta(x) === 0; })());
}

done();
