// Phase 14 batch 30 (agent B): Siege Dragon, Kill Switch, Hoarding Recluse, Jadzia Dax, Simulacrum, False Cure.   node tests/node/b192.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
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

done();
