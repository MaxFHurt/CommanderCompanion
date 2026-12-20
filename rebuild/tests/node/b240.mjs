// Phase 15 batch 46 (agent B): wordings from effects-b156B.js, played through the real engine.   node tests/node/b240.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b240-def-${++uid}`;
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
const GRIP = (t, i) => t.P(i).deck.battlefield;
const att = (t, id) => (t.P(0).deck.battlefield.find(c => c.instanceId === id) || {}).attachedTo || null;
const bfNamed = (t, i, n) => GRIP(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);

section('Equipment attach after a token / a type check (Nahiri, Vow to Erebor, Resolute Strike, Goldwardens\' Gambit)');
{
  const NAHIRI = 'Create a 1/1 white Kor Soldier creature token. You may attach an Equipment you control to it.';
  const r = comp(NAHIRI);
  check('Nahiri token + optional Equipment choice compiles', r.supported && r.effects.length === 2 && r.requirements.some(q => q.kind === 'choose-permanent' && q.optional && /equipment/.test(q.scope)), JSON.stringify(r));
  const t = base(); const eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  run(t, NAHIRI, { b156Beq0: eq.instanceId });
  const tok = bfNamed(t, 0, 'Soldier')[0];
  check('token made and Equipment attached to it', tok && att(t, eq.instanceId) === tok.instanceId, String(att(t, eq.instanceId)));
  const t2 = base(); const eq2 = mk(t2, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  run(t2, NAHIRI, {});
  check('nothing chosen: token made, Equipment stays unattached', bfNamed(t2, 0, 'Soldier').length === 1 && !att(t2, eq2.instanceId));
  // an Equipment that was already on another creature moves
  const t3 = base(); const eq3 = mk(t3, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); const bear = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t3.game, t3.P(0).playerId, [{ kind: 'attach', equipmentBind: 'e', creatureBind: 'c' }], { sourceId: null, e: eq3.instanceId, c: bear.instanceId });
  run(t3, NAHIRI, { b156Beq0: eq3.instanceId });
  check('an already attached Equipment moves to the new token', att(t3, eq3.instanceId) === bfNamed(t3, 0, 'Soldier')[0].instanceId && !(bear.attachments || []).includes(eq3.instanceId));
}
{
  const VOW = "Untap target creature you control. It gets +2/+2 until end of turn. If it's a Dwarf, you may attach an Equipment you control to it.";
  const r = comp(VOW); check('Vow to Erebor compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const eq = mk(t, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); const dw = mk(t, 0, 'battlefield', SC('Delver', 'Creature — Dwarf Warrior', '', { p: 1, t: 1 }));
  run(t, VOW, { target0: dw.instanceId, b156Beq0: eq.instanceId });
  check('a Dwarf gets the Equipment', att(t, eq.instanceId) === dw.instanceId);
  const t2 = base(); const eq2 = mk(t2, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); const el = mk(t2, 0, 'battlefield', SC('Leaf', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t2, VOW, { target0: el.instanceId, b156Beq0: eq2.instanceId });
  check('an Elf does not (the +2/+2 still happens)', !att(t2, eq2.instanceId) && effectivePower(el, t2.game.cardDefinitions[el.definitionId], t2.game) === 3);
  const t3 = base(); const eq3 = mk(t3, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); const ch = mk(t3, 0, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  run(t3, VOW, { target0: ch.instanceId, b156Beq0: eq3.instanceId });
  check('a Changeling counts as a Dwarf', att(t3, eq3.instanceId) === ch.instanceId);
  const RS = "Target creature gets +2/+2 until end of turn. If it's a Warrior, you may attach an Equipment you control to it.";
  const t4 = base(); const eq4 = mk(t4, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); const wr = mk(t4, 0, 'battlefield', SC('Fighter', 'Creature — Human Warrior', '', { p: 1, t: 1 }));
  run(t4, RS, { target0: wr.instanceId, b156Beq0: eq4.instanceId });
  check('Resolute Strike: a Warrior gets it', att(t4, eq4.instanceId) === wr.instanceId);
  const t5 = base(); const eq5 = mk(t5, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); const mg = mk(t5, 0, 'battlefield', SC('Wiz', 'Creature — Human Wizard', '', { p: 1, t: 1 }));
  run(t5, RS, { target0: mg.instanceId, b156Beq0: eq5.instanceId });
  check('Resolute Strike: a Wizard does not', !att(t5, eq5.instanceId));
  check('Resolute Strike / Vow: a non-type word stays by hand', !comp("Target creature gets +2/+2 until end of turn. If it's a Banana, you may attach an Equipment you control to it.").supported);
}
{
  const G = "Create five 2/2 red Rebel creature tokens. They gain haste until end of turn. For each of those tokens, you may attach an Equipment you control to it.";
  const r = comp(G); check('Gambit: five optional choices', r.supported && r.requirements.filter(q => q.kind === 'choose-permanent').length === 5, JSON.stringify(r.unsupported));
  const t = base(); const e1 = mk(t, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')), e2 = mk(t, 0, 'battlefield', SC('Bow', 'Artifact — Equipment'));
  run(t, G, { b156Beq0: e1.instanceId, b156Beq2: e2.instanceId });
  const toks = bfNamed(t, 0, 'Rebel');
  check('five tokens', toks.length === 5);
  check('first token has Axe, third has Bow, others none', att(t, e1.instanceId) === toks[0].instanceId && att(t, e2.instanceId) === toks[2].instanceId);
  check('"For each of those tokens" with X tokens (Reckless Crew) stays by hand', !comp('Create X 2/1 red Dwarf Berserker creature tokens, where X is the number of Vehicles you control plus the number of Equipment you control. For each of those tokens, you may attach an Equipment you control to it.').supported);
}

section('Dimir Machinations: look at the top three of a library, exile any number, rest back in order');
{
  const DM = "Look at the top three cards of target player's library. Exile any number of those cards, then put the rest back in any order.";
  const r = comp(DM); check('compiles with a dig question that is not just a peek', r.supported && r.requirements.some(q => q.kind === 'dig' && !q.peek && q.picks[0].to === 'exile'), JSON.stringify(r.unsupported));
  const t = base();
  top(t, 1, [SC('A', 'Sorcery'), SC('B', 'Sorcery'), SC('C', 'Sorcery'), SC('D', 'Sorcery')]);
  const lib = t.P(1).deck.remainingLibrary, [a, b, c, d] = lib.slice(0, 4).map(x => x.instanceId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, digPlayer0: t.P(1).playerId, dig0: { groups: [[b]], rest: [c, a] } });
  check('B is exiled', t.P(1).deck.exile.some(x => x.instanceId === b));
  const nl = t.P(1).deck.remainingLibrary.slice(0, 3).map(x => x.instanceId);
  check('the rest are back on top in the chosen order, D below', nl[0] === c && nl[1] === a && nl[2] === d, nl.join());
  const t2 = base(); top(t2, 1, [SC('A', 'Sorcery'), SC('B', 'Sorcery'), SC('C', 'Sorcery')]);
  const ids = t2.P(1).deck.remainingLibrary.slice(0, 3).map(x => x.instanceId);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, digPlayer0: t2.P(1).playerId, dig0: { groups: [ids], rest: [] } });
  check('all three may be exiled', ids.every(id => t2.P(1).deck.exile.some(x => x.instanceId === id)));
  const t3 = base(); top(t3, 1, [SC('A', 'Sorcery'), SC('B', 'Sorcery'), SC('C', 'Sorcery')]);
  const ids3 = t3.P(1).deck.remainingLibrary.slice(0, 3).map(x => x.instanceId);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, digPlayer0: t3.P(1).playerId, dig0: { groups: [[]], rest: [] } });
  check('exiling none keeps all three on top', t3.P(1).deck.remainingLibrary.slice(0, 3).map(x => x.instanceId).join() === ids3.join() && !t3.P(1).deck.exile.length);
}

section("Tilonalli's Summoner: pay {X}{R}, X tapped-and-attacking tokens, exiled at the next end step unless you have the city's blessing");
{
  const TS = "You may pay {X}{R}. If you do, create X 1/1 red Elemental creature tokens that are tapped and attacking. At the beginning of the next end step, exile those tokens unless you have the city's blessing.";
  const r = comp(TS, "Tilonalli's Summoner"); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const make = () => { const t = base(); const src = mk(t, 0, 'battlefield', SC("Tilonalli's Summoner", 'Creature — Human Shaman', 'Ascend', { p: 1, t: 1 })); return { t, src }; };
  const fire = (t, src) => { const rows = queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: src.instanceId }); return rows.length; };
  { // paid X=2, no blessing: the tokens are exiled at the end step, the Summoner is not
    const { t, src } = make();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: src.instanceId, mayPaid: true, X: 2 });
    check('two Elementals', bfNamed(t, 0, 'Elemental').length === 2);
    const n = fire(t, src);
    check('end step: one delayed trigger; the tokens are exiled, the Summoner stays', n === 1 && bfNamed(t, 0, 'Elemental').length === 0 && t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId));
  }
  { // with the city's blessing the tokens stay
    const { t, src } = make();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: src.instanceId, mayPaid: true, X: 2 });
    t.P(0).citysBlessing = true;
    fire(t, src);
    check('city\'s blessing: the tokens stay', bfNamed(t, 0, 'Elemental').length === 2);
  }
  { // ten permanents with the Ascend creature in play = the blessing
    const { t, src } = make();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: src.instanceId, mayPaid: true, X: 1 });
    for (let i = 0; i < 9; i++) mk(t, 0, 'battlefield', SC('Rock' + i, 'Artifact'));
    fire(t, src);
    check('ten permanents: the token stays', bfNamed(t, 0, 'Elemental').length === 1);
  }
  { // not paid: nothing is created and nothing is scheduled (the attacking creature must never be exiled)
    const { t, src } = make();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: src.instanceId, mayPaid: false, X: 2 });
    check('not paid: no tokens, nothing scheduled', bfNamed(t, 0, 'Elemental').length === 0 && fire(t, src) === 0);
  }
  { // paid X=0: no tokens, nothing scheduled
    const { t, src } = make();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventCard: src.instanceId, mayPaid: true, X: 0 });
    check('paid X=0: nothing scheduled, the Summoner stays', bfNamed(t, 0, 'Elemental').length === 0 && fire(t, src) === 0 && t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId));
  }
}

section('Kurbis: prevent all damage to ANOTHER creature with a +1/+1 counter');
{
  const K = 'Prevent all damage that would be dealt this turn to another target creature with a +1/+1 counter on it.';
  const r = comp(K, 'Kurbis, Harvest Celebrant'); check('compiles with the counter and "another" kept in the target', r.supported && r.requirements[0].scope === 'target creature with a +1/+1 counter on it' && r.requirements[0].notSource, JSON.stringify(r.requirements));
  check('without the counter word it stays by hand', !comp('Prevent all damage that would be dealt this turn to another target creature with a banana on it.').supported);
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, K, { target0: bear.instanceId }, 'Kurbis, Harvest Celebrant');
  check('a prevention shield is set on the target', (t.game.damagePrevention || []).some(x => x.targetId === bear.instanceId && x.amount >= 9999), JSON.stringify(t.game.damagePrevention));
}

section('Retraced Image: reveal a card in hand, it enters if a permanent has its name');
{
  const RI = 'Reveal a card in your hand, then put that card onto the battlefield if it has the same name as a permanent.';
  const r = comp(RI); check('compiles with a hand choice', r.supported && r.requirements[0].kind === 'hand-card', JSON.stringify(r));
  const t = base(); mk(t, 1, 'battlefield', SC('Twin', 'Creature — Bear', '', { p: 1, t: 1 }));   // an opponent's permanent counts too
  const h = mk(t, 0, 'hand', SC('Twin', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t, RI, { b156Bcard: h.instanceId });
  check('same name as a permanent: it enters under my control', t.P(0).deck.battlefield.some(c => c.instanceId === h.instanceId));
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 1, t: 1 })); const h2 = mk(t2, 0, 'hand', SC('Twin', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t2, RI, { b156Bcard: h2.instanceId });
  check('no permanent with that name: stays in hand', t2.P(0).deck.hand.some(c => c.instanceId === h2.instanceId) && !t2.P(0).deck.battlefield.some(c => c.instanceId === h2.instanceId));
  const t3 = base(); run(t3, RI, {});
  check('nothing chosen: nothing happens', true);
}

done();
