// Phase 14 batch 32 (agent A): Aether Tradewinds, Foul Renewal, Practiced Tactics, Arden Angel, Porcelain Zealot, Scepter of Empires,
// Jeskai Infiltrator, Vraska Regal Gorgon, Charging Cinderhorn, Urgoros, Moon Girl, Seeds of Innocence.   node tests/node/b197.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { costChanges } from '../../src/game/casting.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b197-def-${++uid}`;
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
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const withRandom = (v, f) => { const o = Math.random; Math.random = () => v; try { return f(); } finally { Math.random = o; } };

section('Aether Tradewinds');
{
  const txt = "Return target permanent you control and target permanent you don't control to their owners' hands.";
  const r = comp(txt, 'Aether Tradewinds');
  check('compiles with two separate targets', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, txt, { target0: a.instanceId, target1: b.instanceId }, 'Aether Tradewinds');
  check('mine returns to my hand, theirs to their hand', inZone(t, 0, 'hand', a) && inZone(t, 1, 'hand', b) && !inZone(t, 0, 'battlefield', a) && !inZone(t, 1, 'battlefield', b));
}

section('Foul Renewal');
{
  const txt = 'Return target creature card from your graveyard to your hand. Target creature gets -X/-X until end of turn, where X is the toughness of the card returned this way.';
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Wall', 'Creature — Wall', '', { p: 0, t: 3 })), v = mk(t, 1, 'battlefield', SC('Big', 'Creature — Beast', '', { p: 6, t: 6 }));
  const r = run(t, txt, { grave0: g.instanceId, target1: v.instanceId }, 'Foul Renewal');
  check('compiles', r.supported && r.requirements.length === 2);
  check('the card returns to hand', inZone(t, 0, 'hand', g));
  check('the target gets -3/-3 (the returned card\'s toughness)', effectiveToughness(v, def(t, v), t.game) === 3 && effectivePower(v, def(t, v), t.game) === 3, `${effectivePower(v, def(t, v), t.game)}/${effectiveToughness(v, def(t, v), t.game)}`);
}

section('Practiced Tactics (party)');
{
  const txt = 'Choose target attacking or blocking creature. Practiced Tactics deals damage to that creature equal to twice the number of creatures in your party.';
  const dmgFor = setup => {
    const t = base(); setup(t);
    const v = mk(t, 1, 'battlefield', SC('Big', 'Creature — Beast', '', { p: 1, t: 9 }));
    run(t, txt, { target0: v.instanceId }, 'Practiced Tactics');
    return v.damage ?? v.damageMarked ?? v.damageTaken ?? 0;
  };
  check('compiles', comp(txt, 'Practiced Tactics').supported);
  check('no party: 0 damage', dmgFor(() => {}) === 0);
  check('Cleric + Rogue: 4 damage', dmgFor(t => { mk(t, 0, 'battlefield', SC('C', 'Creature — Human Cleric', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('R', 'Creature — Human Rogue', '', { p: 1, t: 1 })); }) === 4);
  check('two Clerics count once: 2 damage', dmgFor(t => { for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('C' + i, 'Creature — Human Cleric', '', { p: 1, t: 1 })); }) === 2);
  check('one Cleric Rogue Warrior Wizard fills one slot: 2 damage', dmgFor(t => mk(t, 0, 'battlefield', SC('All', 'Creature — Human Cleric Rogue Warrior Wizard', '', { p: 1, t: 1 }))) === 2);
  check('a Cleric Rogue plus a Rogue Wizard fill three: 6 damage', dmgFor(t => { mk(t, 0, 'battlefield', SC('A', 'Creature — Cleric Rogue', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('B', 'Creature — Rogue Wizard', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('C', 'Creature — Cleric', '', { p: 1, t: 1 })); }) === 6);
}

section('Arden Angel (die)');
{
  const txt = 'Roll a four-sided die. If the result is 1, return Arden Angel from your graveyard to the battlefield.';
  check('compiles', comp(txt, 'Arden Angel').supported);
  for (const [v, want] of [[0, true], [0.99, false]]) {
    const t = base(); const a = mk(t, 0, 'graveyard', SC('Arden Angel', 'Creature — Angel', '', { p: 4, t: 4 }));
    withRandom(v, () => run(t, txt, { sourceId: a.instanceId }, 'Arden Angel'));
    check(`roll ${v ? 4 : 1}: ${want ? 'returns' : 'stays in the graveyard'}`, inZone(t, 0, 'battlefield', a) === want);
  }
}

section('Porcelain Zealot ("If that creature has toxic, instead it gets +2/+2")');
{
  const txt = 'Target creature you control gets +1/+1 until end of turn. If that creature has toxic, instead it gets +2/+2 until end of turn.';
  check('compiles', comp(txt, 'Porcelain Zealot').supported);
  for (const toxic of [false, true]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Bug', 'Creature — Insect', toxic ? 'Toxic 1' : '', { p: 1, t: 1, keywords: toxic ? ['Toxic'] : [] }));
    run(t, txt, { target0: c.instanceId }, 'Porcelain Zealot');
    check(toxic ? 'toxic: +2/+2 (not +3/+3)' : 'no toxic: +1/+1', effectivePower(c, def(t, c), t.game) === (toxic ? 3 : 2) && effectiveToughness(c, def(t, c), t.game) === (toxic ? 3 : 2), `${effectivePower(c, def(t, c), t.game)}`);
  }
}

section('Scepter of Empires (named artifacts)');
{
  const txt = 'This artifact deals 1 damage to target player or planeswalker. It deals 3 damage instead if you control artifacts named Crown of Empires and Throne of Empires.';
  check('compiles', comp(txt, 'Scepter of Empires').supported);
  for (const have of [[], ['Crown of Empires'], ['Crown of Empires', 'Throne of Empires']]) {
    const t = base(); for (const n of have) mk(t, 0, 'battlefield', SC(n, 'Artifact'));
    const life = t.P(1).life; run(t, txt, { target0: t.P(1).playerId }, 'Scepter of Empires');
    check(`${have.length} of the two artifacts: ${have.length === 2 ? 3 : 1} damage`, life - t.P(1).life === (have.length === 2 ? 3 : 1), `${life - t.P(1).life}`);
  }
}

section('Jeskai Infiltrator (manifest the pile)');
{
  const txt = 'Exile it and the top card of your library in a face-down pile, shuffle that pile, then manifest those cards.';
  const t = base(); const j = mk(t, 0, 'battlefield', SC('Jeskai Infiltrator', 'Creature — Human Monk', '', { p: 2, t: 2 }));
  const top = mk(t, 0, 'library', SC('Topcard', 'Creature — Elf', '', { p: 5, t: 5 })); const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(top), 1); lib.unshift(top);
  const n0 = lib.length;
  check('compiles', comp(txt, 'Jeskai Infiltrator').supported);
  run(t, txt, { sourceId: j.instanceId }, 'Jeskai Infiltrator');
  const bf = t.P(0).deck.battlefield;
  check('both cards are on the battlefield face down', [j, top].every(c => bf.some(x => x.instanceId === c.instanceId && x.definitionId === 'face-down-2-2')), JSON.stringify(bf.map(x => x.definitionId)));
  check('the library lost one card', t.P(0).deck.remainingLibrary.length === n0 - 1);
  // negative: the creature already left the battlefield: only the top card is manifested
  const t2 = base(); const j2 = mk(t2, 0, 'graveyard', SC('Jeskai Infiltrator', 'Creature — Human Monk', '', { p: 2, t: 2 }));
  const top2 = mk(t2, 0, 'library', SC('Topcard', 'Creature — Elf', '', { p: 5, t: 5 })); const lib2 = t2.P(0).deck.remainingLibrary; lib2.splice(lib2.indexOf(top2), 1); lib2.unshift(top2);
  run(t2, txt, { sourceId: j2.instanceId }, 'Jeskai Infiltrator');
  check('it was not on the battlefield: only the top card is manifested', t2.P(0).deck.battlefield.length === 1 && t2.P(0).deck.battlefield[0].instanceId === top2.instanceId && inZone(t2, 0, 'graveyard', j2));
}

section('Vraska, Regal Gorgon -10');
{
  const txt = 'For each creature card in your graveyard, put a +1/+1 counter on each creature you control.';
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 1, t: 1 }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC('G' + i, 'Creature — Bear', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Land', 'Land'));
  check('compiles', comp(txt, 'Vraska, Regal Gorgon').supported);
  run(t, txt, {}, 'Vraska, Regal Gorgon');
  check('three counters on mine (not the land card), none on theirs', (a.counters?.['+1/+1'] || 0) === 3 && !(o.counters?.['+1/+1']), JSON.stringify(a.counters));
}

section('Charging Cinderhorn');
{
  const txt = 'Put a fury counter on this creature. Then this creature deals damage equal to the number of fury counters on it to that player.';
  check('compiles', comp(txt, 'Charging Cinderhorn').supported);
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Charging Cinderhorn', 'Creature — Elemental Ox', '', { p: 4, t: 4 }));
  const l0 = t.P(1).life;
  run(t, txt, { sourceId: c.instanceId, eventPlayer: t.P(1).playerId }, 'Charging Cinderhorn');
  const l1 = t.P(1).life;
  run(t, txt, { sourceId: c.instanceId, eventPlayer: t.P(1).playerId }, 'Charging Cinderhorn');
  check('1 damage, then 2 damage, to that player; the controller is unhurt', l0 - l1 === 1 && l1 - t.P(1).life === 2 && t.P(0).life === 40, `${l0} ${l1} ${t.P(1).life}`);
}

section('Urgoros, the Empty One');
{
  const txt = "That player discards a card at random. If the player can't, you draw a card.";
  check('compiles', comp(txt, 'Urgoros, the Empty One').supported);
  const t = base(); const h0 = t.P(0).deck.hand.length;
  run(t, txt, { eventPlayer: t.P(1).playerId }, 'Urgoros, the Empty One');
  check('empty hand: the controller draws', t.P(0).deck.hand.length === h0 + 1);
  const t2 = base(); mk(t2, 1, 'hand', SC('Spare', 'Sorcery')); const g0 = t2.P(1).deck.graveyard.length, h2 = t2.P(0).deck.hand.length;
  run(t2, txt, { eventPlayer: t2.P(1).playerId }, 'Urgoros, the Empty One');
  check('a card to discard: it is discarded and nobody draws', t2.P(1).deck.graveyard.length === g0 + 1 && t2.P(0).deck.hand.length === h2);
}

section('Moon Girl and Devil Dinosaur');
{
  const name = 'Moon Girl and Devil Dinosaur', txt = `Until end of turn, ${name}'s base power and toughness become 6/6 and they gain trample.`;
  check('compiles', comp(txt, name).supported);
  const t = base(); const c = mk(t, 0, 'battlefield', SC(name, 'Legendary Creature — Human Dinosaur Hero', '', { p: 2, t: 2 }));
  run(t, txt, { sourceId: c.instanceId }, name);
  const dd = definitionFor(t.game, c);   // the overlay applies the "until end of turn" change
  check('6/6 with trample', effectivePower(c, dd, t.game) === 6 && effectiveToughness(c, dd, t.game) === 6 && hasKeyword(c, dd, 'trample', t.game), `${effectivePower(c, dd, t.game)}`);
}

section('Spellbinding Soprano (instant and sorcery spells cost {1} less this turn)');
{
  const txt = 'Instant and sorcery spells you cast this turn cost {1} less to cast.';
  const r = comp(txt, 'Spellbinding Soprano');
  check('reads', r.supported && r.effects[0].kind === 'b142A-cost-less-turn', JSON.stringify(r));
  const t = base();
  const cs = (name, type) => mk(t, 0, 'hand', { ...SC(name, type, '', { p: 2, t: 2 }), mana_cost: '{3}{R}', cmc: 4 });
  const bolt = cs('Bolt', 'Instant'), rit = cs('Rite', 'Sorcery'), bear = cs('Cub', 'Creature — Bear');
  const ch = c => JSON.stringify(costChanges(t.game, t.P(0), def(t, c), c));
  const before = ch(bolt);
  run(t, txt, {}, 'Spellbinding Soprano');
  check('an instant and a sorcery are each {1} cheaper', ch(bolt) !== before && /-1/.test(ch(bolt)) && /-1/.test(ch(rit)), `${before} -> ${ch(bolt)}`);
  check('a creature spell is not', !/-1/.test(ch(bear)), ch(bear));
  check('not used up by looking: the same {1} less again', ch(bolt) === ch(bolt) && /-1/.test(ch(rit)));
}

section("Galion, Elvenking's Butler");
{
  const txt = "Choose up to one other target creature you control. Its base power and toughness become equal to Galion's power and toughness until end of turn.";
  const r = comp(txt, "Galion, Elvenking's Butler");
  check('reads with an optional other target', r.supported && r.requirements[0].optional && r.requirements[0].notSource, JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'battlefield', SC("Galion, Elvenking's Butler", 'Legendary Creature — Elf Advisor', '', { p: 4, t: 5 })), o = mk(t, 0, 'battlefield', SC('Squirrel', 'Creature — Squirrel', '', { p: 1, t: 1 }));
  run(t, txt, { sourceId: g.instanceId, target0: o.instanceId }, "Galion, Elvenking's Butler");
  const dd = definitionFor(t.game, o);
  check('the other creature becomes 4/5', effectivePower(o, dd, t.game) === 4 && effectiveToughness(o, dd, t.game) === 5, `${effectivePower(o, dd, t.game)}/${effectiveToughness(o, dd, t.game)}`);
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC("Galion, Elvenking's Butler", 'Legendary Creature — Elf Advisor', '', { p: 4, t: 5 })), o2 = mk(t2, 0, 'battlefield', SC('Squirrel', 'Creature — Squirrel', '', { p: 1, t: 1 }));
  run(t2, txt, { sourceId: g2.instanceId, target0: null }, "Galion, Elvenking's Butler");
  check('no target chosen: nothing changes', effectivePower(o2, definitionFor(t2.game, o2), t2.game) === 1);
}

section('Telemin Performance');
{
  const txt = 'Target opponent reveals cards from the top of their library until they reveal a creature card. That player puts all noncreature cards revealed this way into their graveyard, then you put the creature card onto the battlefield under your control.';
  const r = comp(txt, 'Telemin Performance');
  check('reads with a target opponent', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); const lib = t.P(1).deck.remainingLibrary;
  const a = mk(t, 1, 'library', SC('Rock', 'Artifact')), b = mk(t, 1, 'library', SC('Island', 'Land')), c = mk(t, 1, 'library', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), d = mk(t, 1, 'library', SC('Next', 'Creature — Elf', '', { p: 1, t: 1 }));
  for (const x of [a, b, c, d]) lib.splice(lib.indexOf(x), 1);
  lib.unshift(a, b, c, d);
  run(t, txt, { player0: t.P(1).playerId }, 'Telemin Performance');
  check('the noncreature cards go to their graveyard', inZone(t, 1, 'graveyard', a) && inZone(t, 1, 'graveyard', b));
  check('the creature enters under my control', inZone(t, 0, 'battlefield', c) && !inZone(t, 1, 'battlefield', c));
  check('the next card stays on top of their library', t.P(1).deck.remainingLibrary[0]?.instanceId === d.instanceId);
  const t2 = base(); const lib2 = t2.P(1).deck.remainingLibrary; const e = mk(t2, 1, 'library', SC('Rock', 'Artifact')); lib2.splice(lib2.indexOf(e), 1); lib2.unshift(e);
  // keep only non-creature cards in this library so no creature is ever found
  for (const x of lib2.slice(1)) if (/Creature/.test(t2.game.cardDefinitions[x.definitionId]?.typeLine || '')) lib2.splice(lib2.indexOf(x), 1);
  run(t2, txt, { player0: t2.P(1).playerId }, 'Telemin Performance');
  check('no creature: all revealed cards go to the graveyard, nothing enters', inZone(t2, 1, 'graveyard', e) && t2.P(0).deck.battlefield.length === 0);
}

section('Leyline Dowser (mill a card, may put an instant or sorcery into hand)');
{
  const txt = 'Mill a card. You may put an instant or sorcery card milled this way into your hand.';
  const r = comp(txt, 'Leyline Dowser');
  check('reads with a yes/no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  for (const [type, yes, want] of [['Instant', true, true], ['Instant', false, false], ['Land', true, false]]) {
    const t = base(); const c = mk(t, 0, 'library', SC('Top', type)); const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c);
    run(t, txt, { mayB142A: yes }, 'Leyline Dowser');
    check(`${type}, answer ${yes ? 'yes' : 'no'}: ${want ? 'in hand' : 'stays in the graveyard'}`, want ? inZone(t, 0, 'hand', c) : inZone(t, 0, 'graveyard', c));
  }
}

section('Seeds of Innocence');
{
  const txt = "Destroy all artifacts. They can't be regenerated. The controller of each of those artifacts gains life equal to its mana value.";
  check('compiles', comp(txt, 'Seeds of Innocence').supported);
  const t = base();
  mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '', { cmc: 2 })); mk(t, 1, 'battlefield', SC('Big Rock', 'Artifact', '', { cmc: 5 }));
  const sturdy = mk(t, 1, 'battlefield', SC('Sturdy', 'Artifact Creature — Golem', 'Indestructible', { p: 1, t: 1, cmc: 4, keywords: ['Indestructible'] }));
  const l = [t.P(0).life, t.P(1).life];
  run(t, txt, {}, 'Seeds of Innocence');
  check('each destroyed artifact gives its controller its mana value in life; an indestructible one gives none', t.P(0).life - l[0] === 2 && t.P(1).life - l[1] === 5 && inZone(t, 1, 'battlefield', sturdy), `${t.P(0).life - l[0]} ${t.P(1).life - l[1]}`);
}

section('Intervening "if" in front of Arden Angel / Charging Cinderhorn');
{
  const arden = 'If Arden Angel is in your graveyard, roll a four-sided die. If the result is 1, return Arden Angel from your graveyard to the battlefield.';
  check('Arden Angel with its condition compiles', comp(arden, 'Arden Angel').supported);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Arden Angel', 'Creature — Angel', '', { p: 4, t: 4 }));
  withRandom(0, () => run(t, arden, { sourceId: a.instanceId }, 'Arden Angel'));
  check('not in the graveyard: nothing happens (stays on the battlefield)', inZone(t, 0, 'battlefield', a));
  const cin = "If no creatures attacked this turn, put a fury counter on this creature. Then this creature deals damage equal to the number of fury counters on it to that player.";
  check('Cinderhorn with its condition compiles', comp(cin, 'Charging Cinderhorn').supported);
  for (const attacked of [false, true]) {
    const t2 = base(); const c = mk(t2, 0, 'battlefield', SC('Charging Cinderhorn', 'Creature — Elemental Ox', '', { p: 4, t: 4 }));
    if (attacked) t2.game.attackedWithTurn = { [t2.P(1).playerId]: { turn: t2.game.turnNumber, n: 1 } };
    const l = t2.P(1).life; run(t2, cin, { sourceId: c.instanceId, eventPlayer: t2.P(1).playerId }, 'Charging Cinderhorn');
    check(attacked ? 'a creature attacked: no counter, no damage' : 'no attack: one counter, 1 damage', attacked ? !(c.counters?.fury) && t2.P(1).life === l : c.counters?.fury === 1 && l - t2.P(1).life === 1, JSON.stringify(c.counters));
  }
}
done();
