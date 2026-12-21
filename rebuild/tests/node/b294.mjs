// Phase 14 batch 64 (agent B): Ruin Raider, Ana Sanctuary, Tsagan, Needle Specter, Bloodhusk Ritualist, Tragic Lesson, Mind Bomb, Temporary Truce.   node tests/node/b294.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b294-def-${++uid}`;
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
const gather = (t, r, b, answer, who = 0) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const apply = (t, r, b, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, b);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const pickByName = n => d => (d.options || []).find(o => new RegExp(n).test(JSON.stringify(o)))?.id;

section('Ruin Raider');
{
  const txt = "Reveal the top card of your library and put that card into your hand. You lose life equal to the card's mana value.";
  const full = 'If you attacked this turn, ' + txt.charAt(0).toLowerCase() + txt.slice(1);
  check('supported', comp(txt).supported && comp(full).supported, JSON.stringify(comp(full)));
  const t = base(); t.P(0).life = 20; top(t, 0, [SC('Big', 'Creature — Ogre', '', { cmc: 4, p: 4, t: 4 })]);
  const h0 = hand(t); apply(t, comp(txt), { sourceId: null });
  check('card goes to hand', hand(t) === h0 + 1 && t.P(0).deck.hand.some(c => c.definitionId && t.game.cardDefinitions[c.definitionId]?.name === 'Big'));
  check('loses life equal to mana value (4)', t.P(0).life === 16, `life ${t.P(0).life}`);
  const t2 = base(); t2.P(0).life = 20; top(t2, 0, [SC('Plains', 'Basic Land — Plains')]);
  apply(t2, comp(txt), { sourceId: null }); check('a land: no life lost', t2.P(0).life === 20);
  const t3 = base(); t3.P(0).life = 20; top(t3, 0, [SC('Big', 'Creature — Ogre', '', { cmc: 4 })]);
  const h3 = hand(t3); apply(t3, comp(full), { sourceId: null });
  check('condition (attacked) false: nothing happens', hand(t3) === h3 && t3.P(0).life === 20, `hand ${h3}->${hand(t3)} life ${t3.P(0).life}`);
  const t4 = base(); t4.P(0).deck.remainingLibrary.length = 0; apply(t4, comp(txt), { sourceId: null }); check('empty library: no crash', true);
}

section('Ana Sanctuary');
{
  const txt = 'If you control a blue or black permanent, target creature gets +1/+1 until end of turn. If you control a blue permanent and a black permanent, that creature gets +5/+5 until end of turn instead.';
  const r = comp(txt, 'Ana Sanctuary');
  check('supported with one target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'target', JSON.stringify(r));
  const go = cols => {
    const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    for (const c of cols) mk(t, 0, 'battlefield', SC('P' + c, 'Enchantment', '', { colors: [c] }));
    apply(t, r, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
    return effectivePower(bear, t.game.cardDefinitions[bear.definitionId], t.game);
  };
  check('no blue or black permanent: +0', go([]) === 2);
  check('blue only: +1', go(['U']) === 3);
  check('black only: +1', go(['B']) === 3);
  check('both: +5 total (not +6)', go(['U', 'B']) === 7);
  check('green only: +0', go(['G']) === 2);
  const def = scryfallToDefinition(SC('Ana Sanctuary', 'Enchantment', 'At the beginning of your upkeep, ' + txt.charAt(0).toLowerCase() + txt.slice(1)));
  check('card trigger supported', analyzeDefinitionSupport(def).triggers.every(x => x.supported), JSON.stringify(analyzeDefinitionSupport(def).triggers));
}

section('Tsagan, Raider Warlord');
{
  const txt = 'Creatures you control get +1/+0 until end of turn for each creature you control with first strike or double strike.';
  const r = comp(txt, 'Tsagan, Raider Warlord');
  check('supported', r.supported, JSON.stringify(r));
  const t = base();
  const ts = mk(t, 0, 'battlefield', SC('Tsagan, Raider Warlord', 'Legendary Creature — Dinosaur', 'Double strike\nWhenever Tsagan attacks, ' + txt.charAt(0).toLowerCase() + txt.slice(1), { p: 4, t: 4 }));
  const fs = mk(t, 0, 'battlefield', SC('Knight', 'Creature — Knight', 'First strike', { p: 2, t: 2 }));
  const van = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Knight', 'Creature — Knight', 'First strike', { p: 2, t: 2 }));
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  apply(t, r, { sourceId: ts.instanceId });
  check('two own first/double strikers: +2 on each creature I control', pw(van) === 4 && pw(ts) === 6 && pw(fs) === 4, `${pw(van)} ${pw(ts)} ${pw(fs)}`);
  check("opponent's creature is neither counted nor pumped", pw(foe) === 2, String(pw(foe)));
  const t2 = base(); const lone = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  apply(t2, r, { sourceId: null }); check('nobody with the keywords: no change', effectivePower(lone, t2.game.cardDefinitions[lone.definitionId], t2.game) === 2);
  check('unknown keyword word stays by hand', !comp('Creatures you control get +1/+0 until end of turn for each creature you control with banana').supported);
}

section('Needle Specter');
{
  const r = comp('That player discards that many cards.', 'Needle Specter');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const spec = mk(t, 0, 'battlefield', SC('Needle Specter', 'Creature — Specter', '', { p: 2, t: 2 }));
  for (const n of ['A', 'B', 'C', 'D']) mk(t, 1, 'hand', SC(n, 'Sorcery'));
  const ev = { type: 'combat-damage-player', sourceId: spec.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 };
  const b = triggerBindings(t.game, { sourceId: spec.instanceId, event: ev });
  check('bindings: eventPlayer is the damaged player, eventAmount the damage', b.eventPlayer === t.P(1).playerId && b.eventAmount === 2);
  const h1 = hand(t, 1);
  const seen = gather(t, r, b, d => { check('asked of the damaged player', d.playerId === t.P(1).playerId); return (d.options || []).slice(0, 2).map(o => o.id); });
  check('one question, two cards', seen.length === 1 && seen[0].min === 2 && seen[0].max === 2, JSON.stringify(seen.map(s => [s.min, s.max])));
  apply(t, r, b);
  check('the damaged player discards exactly 2', hand(t, 1) === h1 - 2 && t.P(1).deck.graveyard.length === 2, `hand ${h1}->${hand(t, 1)}`);
  check('the attacker discards nothing', t.P(0).deck.graveyard.length === 0);
  const t2 = base(); const sp2 = mk(t2, 0, 'battlefield', SC('Needle Specter', 'Creature — Specter', '', { p: 5, t: 2 }));
  t2.P(1).deck.hand.length = 0; mk(t2, 1, 'hand', SC('Only', 'Sorcery'));
  const b2 = triggerBindings(t2.game, { sourceId: sp2.instanceId, event: { type: 'combat-damage-player', sourceId: sp2.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 5 } });
  const s2 = gather(t2, r, b2, () => []); apply(t2, r, b2);
  check('fewer cards than damage: discards the whole hand, no question', s2.length === 0 && hand(t2, 1) === 0 && t2.P(1).deck.graveyard.length === 1);
  const t3 = base(); const sp3 = mk(t3, 0, 'battlefield', SC('Needle Specter', 'Creature — Specter', '', { p: 2, t: 2 }));
  t3.P(1).deck.hand.length = 0; const b3 = triggerBindings(t3.game, { sourceId: sp3.instanceId, event: { type: 'combat-damage-player', sourceId: sp3.instanceId, controllerId: t3.P(0).playerId, playerId: t3.P(1).playerId, amount: 2 } });
  gather(t3, r, b3, () => []); apply(t3, r, b3); check('empty hand: nothing, no crash', true);
}

section('Bloodhusk Ritualist');
{
  const r = comp('Target opponent discards a card for each time it was kicked.', 'Bloodhusk Ritualist');
  check('supported: a player target and the discard choice', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const go = kicks => {
    const t = base(); const rit = mk(t, 0, 'battlefield', SC('Bloodhusk Ritualist', 'Creature — Vampire Shaman', '', { p: 2, t: 3 })); rit.kickCount = kicks;
    for (const n of ['A', 'B', 'C']) mk(t, 1, 'hand', SC(n, 'Sorcery'));
    const h = hand(t, 1);
    const b = { sourceId: rit.instanceId, [r.requirements[0].bind]: t.P(1).playerId };
    gather(t, { requirements: [r.requirements[1]] }, b, d => (d.options || []).slice(0, d.min).map(o => o.id));
    apply(t, r, b);
    return h - hand(t, 1);
  };
  check('kicked 0 times: no discard', go(0) === 0);
  check('kicked once: 1 card', go(1) === 1);
  check('kicked twice: 2 cards', go(2) === 2);
  check('kicked 5 times with 3 cards: the whole hand (3)', go(5) === 3);
}

section('Tragic Lesson');
{
  const txt = "Draw two cards. Then discard a card unless you return a land you control to its owner's hand.";
  const r = comp(txt, 'Tragic Lesson');
  check('supported', r.supported && r.effects.length === 2 && r.requirements.length === 1, JSON.stringify(r));
  const setup = () => { const t = base(); top(t, 0, [SC('D1', 'Sorcery'), SC('D2', 'Sorcery')]); return t; };
  { const t = setup(); const land = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
    const b = { sourceId: null }; gather(t, r, b, d => d.options.find(o => o.id === 'return') ? 'return' : d.options[0].id);
    const h = hand(t); apply(t, r, b);
    check('return a land: +2 drawn, no discard, land back in hand', hand(t) === h + 3 && !t.P(0).deck.battlefield.some(c => c.instanceId === land.instanceId), `hand ${h}->${hand(t)}`); }
  { const t = setup(); mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t, 0, 'hand', SC('Old', 'Sorcery'));
    const b = { sourceId: null }; gather(t, r, b, d => d.options.find(o => o.id === 'discard') && /return a land/i.test(d.prompt) ? 'discard' : (d.options.find(o => /Old/.test(JSON.stringify(o))) || d.options[0]).id);
    const h = hand(t); apply(t, r, b);
    check('discard instead: +2 -1, land stays, graveyard has 1', hand(t) === h + 1 && t.P(0).deck.graveyard.length === 1 && t.P(0).deck.battlefield.some(c => /Island/.test(JSON.stringify(t.game.cardDefinitions[c.definitionId]?.name))), `hand ${h}->${hand(t)}`); }
  { const t = setup(); const seen = []; const b = { sourceId: null }; gather(t, r, b, d => { seen.push(d); return d.options[0].id; });
    const h = hand(t); apply(t, r, b);
    check('no land: no mode question, just a discard of a card', seen.every(d => !/return a land/i.test(d.prompt)) && hand(t) === h + 1, `hand ${h}->${hand(t)} asked ${seen.length}`); }
  { const t = setup(); mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); const b = { sourceId: null };
    gather(t, r, b, d => d.options.find(o => o.id === 'discard') && /return a land/i.test(d.prompt) ? 'discard' : d.options.find(o => /D1/.test(JSON.stringify(o))).id);
    const h = hand(t); apply(t, r, b);
    check('may discard one of the cards about to be drawn', hand(t) === h + 1 && t.P(0).deck.graveyard.length === 1); }
}

section('Mind Bomb');
{
  const txt = 'Each player may discard up to three cards. Mind Bomb deals damage to each player equal to 3 minus the number of cards they discarded this way.';
  const r = comp(txt, 'Mind Bomb');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); t.P(0).life = 20; t.P(1).life = 20;
  for (const n of ['A', 'B', 'C', 'D']) mk(t, 0, 'hand', SC('M' + n, 'Sorcery'));
  for (const n of ['A', 'B']) mk(t, 1, 'hand', SC('O' + n, 'Sorcery'));
  const b = { sourceId: null };
  const seen = gather(t, r, b, d => d.playerId === t.P(0).playerId ? d.options.slice(0, 3).map(o => o.id) : []);
  check('both players are asked, up to 3 / up to their hand', seen.length === 2 && seen[0].max === 3 && seen[0].min === 0, JSON.stringify(seen.map(s => [s.playerId, s.min, s.max])));
  apply(t, r, b);
  check('discarded 3: takes 0 damage', t.P(0).life === 20 && hand(t, 0) === 1, `life ${t.P(0).life}`);
  check('discarded none: takes 3 damage, keeps hand', t.P(1).life === 17 && hand(t, 1) === 2, `life ${t.P(1).life}`);
}

section('Temporary Truce');
{
  const txt = 'Each player may draw up to two cards. For each card less than two a player draws this way, that player gains 2 life.';
  const r = comp(txt, 'Temporary Truce');
  check('supported', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); t.P(0).life = 20; t.P(1).life = 20;
  const b = { sourceId: null };
  const h0 = hand(t, 0), h1 = hand(t, 1);
  const seen = gather(t, r, b, d => d.playerId === t.P(0).playerId ? '2' : '0');
  check('both players are asked', seen.length === 2);
  apply(t, r, b);
  check('draws two: no life', hand(t, 0) === h0 + 2 && t.P(0).life === 20, `hand ${h0}->${hand(t, 0)} life ${t.P(0).life}`);
  check('draws none: gains 4, draws nothing', hand(t, 1) === h1 && t.P(1).life === 24, `hand ${h1}->${hand(t, 1)} life ${t.P(1).life}`);
  const t2 = base(); t2.P(0).life = 20; const bb = { sourceId: null }; gather(t2, r, bb, d => d.playerId === t2.P(0).playerId ? '1' : '2'); apply(t2, r, bb);
  check('draws one: gains 2', t2.P(0).life === 22);
}

done();
