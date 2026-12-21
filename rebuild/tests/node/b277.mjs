// Phase 14 batch 58 (agent C): Paladin Danse "that's an artifact or Human", Kefnet "then you may return a land", Deathbringer Regent "cast from your hand + N other creatures".   node tests/node/b277.mjs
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
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const an = (name, type, text) => analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: `an-${++uid}` });

section('Paladin Danse: each creature you control that\'s an artifact or Human');
{
  const t = base();
  const kw = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Indestructible', t.game);
  const art = mk(t, 0, 'battlefield', SC('Robo', 'Artifact Creature — Robot', '', { p: 2, t: 2 }));
  const hum = mk(t, 0, 'battlefield', SC('Guy', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const oppHum = mk(t, 1, 'battlefield', SC('Opp Guy', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const r = run(t, "Each creature you control that's an artifact or Human gains indestructible until end of turn.");
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('artifact creature and Human gain it', kw(art) && kw(hum));
  check('a Bear and the opponent\'s Human do not', !kw(bear) && !kw(oppHum));
  check('whole card is automatic', an('Paladin Danse, Steel Maverick', 'Legendary Creature — Human Knight', "Exile Paladin Danse: Each creature you control that's an artifact or Human gains indestructible until end of turn.").fullyAutomated);
}

section('Kefnet the Mindful: draw, then you may return a land you control');
{
  const txt = "Draw a card, then you may return a land you control to its owner's hand.";
  const r = comp(txt);
  check('compiles with a yes/no then a pick', r.supported && r.requirements[0].kind === 'yes-no' && r.requirements[1].kind === 'choose-permanent' && r.requirements[1].optional, JSON.stringify(r));
  const t = base(); const land = mk(t, 0, 'battlefield', SC('Isle', 'Basic Land — Island')); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayBounceB168C: true, bounceB168C: land.instanceId });
  check('yes: draws, land returns to hand', hand(t) === h0 + 2 && !t.P(0).deck.battlefield.some(c => c.instanceId === land.instanceId), `${h0} -> ${hand(t)}`);
  const t2 = base(); const land2 = mk(t2, 0, 'battlefield', SC('Isle', 'Basic Land — Island')); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, mayBounceB168C: false, bounceB168C: land2.instanceId });
  check('no (even with a land auto-picked): draws only, land stays', hand(t2) === h2 + 1 && t2.P(0).deck.battlefield.some(c => c.instanceId === land2.instanceId));
  const t3 = base(); const h3 = hand(t3);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, mayBounceB168C: true, bounceB168C: null });
  check('yes but no land: only the draw', hand(t3) === h3 + 1);
}

check('Kefnet ability is automatic (the card stays by hand: "can\'t attack or block unless")', an('Kefnet the Mindful', 'Legendary Creature — God', "{3}{U}: Draw a card, then you may return a land you control to its owner's hand.").fullyAutomated);
check('Deathbringer Regent: whole card is automatic', an('Deathbringer Regent', 'Creature — Dragon', 'Flying\nWhen this creature enters, if you cast it from your hand and there are five or more other creatures on the battlefield, destroy all other creatures.').fullyAutomated);
section('Deathbringer Regent: cast from hand and five or more other creatures');
{
  const txt = 'When this creature enters, if you cast it from your hand and there are five or more other creatures on the battlefield, destroy all other creatures.';
  const r = comp(txt, 'Deathbringer Regent');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const setup = (n, cast) => {
    const t = base(); const reg = mk(t, 0, 'battlefield', SC('Deathbringer Regent', 'Creature — Dragon', '', { p: 6, t: 6 }));
    if (cast) { reg.wasCast = true; reg.castFromZone = cast; }
    const others = []; for (let i = 0; i < n; i++) others.push(mk(t, i % 2, 'battlefield', SC('Bear' + i, 'Creature — Bear', '', { p: 2, t: 2 })));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: reg.instanceId });
    const alive = c => [...t.P(0).deck.battlefield, ...t.P(1).deck.battlefield].some(x => x.instanceId === c.instanceId);
    return { reg, others, alive };
  };
  { const s = setup(5, 'hand'); check('cast from hand + 5 others: all others die, Regent stays', s.others.every(c => !s.alive(c)) && s.alive(s.reg)); }
  { const s = setup(4, 'hand'); check('only 4 others: nothing dies', s.others.every(c => s.alive(c)) && s.alive(s.reg)); }
  { const s = setup(6, 'graveyard'); check('cast from the graveyard: nothing dies', s.others.every(c => s.alive(c))); }
  { const s = setup(6, null); check('not cast (put onto the battlefield): nothing dies', s.others.every(c => s.alive(c))); }
}

section('Mistbreath Elder: return another creature; if you do a counter, otherwise you may return itself');
{
  const txt = "Return another creature you control to its owner's hand. If you do, put a +1/+1 counter on this creature. Otherwise, you may return this creature to its owner's hand.";
  const r = comp(txt, 'Mistbreath Elder');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  check('Mistbreath Elder whole card is automatic', an('Mistbreath Elder', 'Creature — Dragon', 'Flying\nAt the beginning of your upkeep, ' + txt).fullyAutomated);
  const go = (pickOther, yn) => {
    const t = base(); const el = mk(t, 0, 'battlefield', SC('Mistbreath Elder', 'Creature — Dragon', '', { p: 2, t: 2 })), o = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: el.instanceId, elderPickB168C: pickOther ? o.instanceId : null, elderSelfB168C: yn });
    const bf = c => t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId);
    return { el, o, bf, ctr: Number(el.counters?.['+1/+1'] || 0) };
  };
  { const s = go(true, false); check('another creature returns, Elder gets a counter', !s.bf(s.o) && s.bf(s.el) && s.ctr === 1); }
  { const s = go(true, true); check('the yes/no is ignored when another creature was returned', !s.bf(s.o) && s.bf(s.el) && s.ctr === 1); }
  { const s = go(false, true); check('no other creature, yes: Elder returns, no counter', !s.bf(s.el) && s.ctr === 0); }
  { const s = go(false, false); check('no other creature, no: nothing moves', s.bf(s.el) && s.bf(s.o) && s.ctr === 0); }
}
done();
