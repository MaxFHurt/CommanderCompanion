// Phase 14 batch 27B: conditions (effects-b114.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { validateBlock } from '../../src/engine/rules.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b183-def-${++uid}`;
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


const cnt = (t, i, zone = 'battlefield') => t.P(i).deck[zone].length;
const effTemps = c => (c.temporaryEffects || []).map(e => e.kind);

section('compile: new wordings');
for (const s of [
  "Tap it and up to one target creature an opponent controls. They don't untap during their controllers' next untap steps.",
  'Gain control of up to three target creatures.',
  'Create The Blackjack, a legendary 3/3 colorless Vehicle artifact token with flying and crew 2.',
  'Put nine +1/+1 counters on target land you control.',
  'If a land entered the battlefield under your control this turn and you control a prime number of lands, create Primo, the Indivisible, a legendary 0/0 green and blue Fractal creature token, then put that many +1/+1 counters on it.',
  "Counter that spell. That player creates X 1/1 white and blue Bird creature tokens with flying, where X is the spell's mana value.",
]) check(`supported: ${s.slice(0, 70)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check('Ashling: whole ability reads', comp('Put a +1/+1 counter on Ashling the Pilgrim. If this is the third time this ability has resolved this turn, remove all +1/+1 counters from Ashling the Pilgrim, and it deals that much damage to each creature and each player.', 'Ashling the Pilgrim').supported);
check('near miss stays by hand: "up to three target creatures" with a duration', !comp('Gain control of up to three target creatures until end of turn.').effects.some(e => e.kind === 'b137B-gain-control-many'));
check('near miss: a non-Vehicle named legendary artifact token with a new keyword list is not guessed', !comp('Create The Thing, a legendary 3/3 colorless Golem artifact creature token with flying.').effects.some(e => e.kind === 'create-token' && e.name === 'The Thing' && !/creature/i.test(e.typeLine)));

section('Dragon Turtle');
{
  const t = base(); const turtle = mk(t, 0, 'battlefield', SC('Dragon Turtle', 'Creature — Turtle', '', { p: 6, t: 8 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp("Tap it and up to one target creature an opponent controls. They don't untap during their controllers' next untap steps.", 'Dragon Turtle');
  check('asks one optional opposing target', r.requirements.length === 1 && r.requirements[0].optional === true && /opponent controls/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: turtle.instanceId, target0: bear.instanceId });
  check('both are tapped', turtle.tapped === true && bear.tapped === true);
  check('both skip their next untap', effTemps(turtle).includes('skip-next-untap') && effTemps(bear).includes('skip-next-untap'), `${effTemps(turtle)} / ${effTemps(bear)}`);
  const t2 = base(); const tu2 = mk(t2, 0, 'battlefield', SC('Dragon Turtle', 'Creature — Turtle', '', { p: 6, t: 8 })); const bear2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: tu2.instanceId, target0: null });
  check('no target chosen: only the Turtle taps', tu2.tapped === true && !bear2.tapped && !effTemps(bear2).includes('skip-next-untap'));
}

section('Ashling the Pilgrim');
{
  const txt = 'Put a +1/+1 counter on Ashling the Pilgrim. If this is the third time this ability has resolved this turn, remove all +1/+1 counters from Ashling the Pilgrim, and it deals that much damage to each creature and each player.';
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Ashling the Pilgrim', 'Legendary Creature — Human Shaman', '', { p: 1, t: 1 }));
  const big = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 9 }));
  a.counters = { '+1/+1': 2 };
  const r = comp(txt, 'Ashling the Pilgrim'); const life0 = [t.P(0).life, t.P(1).life];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });   // first resolution: 3 counters, no blast
  check('first resolution: counter added, nothing else', a.counters['+1/+1'] === 3 && t.P(0).life === life0[0] && t.P(1).life === life0[1], JSON.stringify(a.counters));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });
  check('second resolution: still no blast', a.counters['+1/+1'] === 4 && t.P(1).life === life0[1]);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });   // third: 5 counters, removed, 5 damage to everything
  check('third resolution: counters removed', !(a.counters && a.counters['+1/+1']), JSON.stringify(a.counters));
  check('third resolution: 5 damage to each player', t.P(0).life === life0[0] - 5 && t.P(1).life === life0[1] - 5, `${t.P(0).life} ${t.P(1).life}`);
  check('third resolution: 5 damage marked on the other creature', Number(big.damageMarked || 0) === 5, String(big.damageMarked));
}

section('Zimone, All-Questioning');
{
  const txt = 'If a land entered the battlefield under your control this turn and you control a prime number of lands, create Primo, the Indivisible, a legendary 0/0 green and blue Fractal creature token, then put that many +1/+1 counters on it.';
  const lands = n => { const t = base(); for (const c of t.P(0).deck.battlefield.slice()) if (/Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')) c.zone = 'exile'; t.P(0).deck.battlefield = t.P(0).deck.battlefield.filter(c => !/Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')); for (let i = 0; i < n; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); return t; };
  const primo = t => t.P(0).deck.battlefield.find(c => (t.game.cardDefinitions[c.definitionId]?.name || c.name) === 'Primo, the Indivisible' || c.tokenName === 'Primo, the Indivisible' || c.name === 'Primo, the Indivisible');
  const enteredFx = t => { t.game.landEntered = null; };
  for (const [n, prime] of [[5, true], [4, false], [1, false], [2, true]]) {
    const t = lands(n);
    // a land entered under your control this turn: play the real enter event
    queueTriggers(t.game, { type: 'enters-battlefield', sourceId: 'x-land', controllerId: t.P(0).playerId, typeLine: 'Basic Land — Forest', turn: t.game.turnNumber });
    const before = cnt(t, 0);
    applyEffects(t.game, t.P(0).playerId, comp(txt, 'Zimone, All-Questioning').effects, { sourceId: null });
    const made = cnt(t, 0) - before, p = primo(t);
    check(`${n} lands (${prime ? 'prime' : 'not prime'}): ${prime ? 'Primo with ' + n + ' counters' : 'no token'}`, prime ? made === 1 && p && Number(p.counters?.['+1/+1'] || 0) === n : made === 0, `made ${made} ${JSON.stringify(p?.counters)}`);
  }
}

{ // no land entered this turn: a prime count alone does nothing
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  t.P(0).deck.battlefield = t.P(0).deck.battlefield.filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  t.game.turnTally = null;   // the setup itself may have logged entries; this turn nothing entered
  const before = cnt(t, 0);
  applyEffects(t.game, t.P(0).playerId, comp('If a land entered the battlefield under your control this turn and you control a prime number of lands, create Primo, the Indivisible, a legendary 0/0 green and blue Fractal creature token, then put that many +1/+1 counters on it.', 'Zimone, All-Questioning').effects, { sourceId: null });
  check('3 lands (prime) but none entered this turn: no token', cnt(t, 0) === before);
}

section('Jace, Ingenious Mind-Mage: gain control of up to three target creatures');
{
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Gain control of up to three target creatures.');
  check('one multi-target requirement, up to 3', r.requirements.length === 1 && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 3 && r.requirements[0].min === 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('the two chosen creatures are now mine', t.P(0).deck.battlefield.some(x => x.instanceId === a.instanceId) && t.P(0).deck.battlefield.some(x => x.instanceId === b.instanceId), `${cnt(t, 0)} / ${cnt(t, 1)}`);
  check('the one not chosen stays with its owner', t.P(1).deck.battlefield.some(x => x.instanceId === c.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [] });
  check('choosing none does nothing', t.P(1).deck.battlefield.length === 1);
  const ex = comp('Gain control of two target creatures.');
  check('"two target creatures": exactly two', ex.requirements[0].min === 2 && ex.requirements[0].max === 2);
}

section('Setzer: The Blackjack token');
{
  const t = base(); const n0 = cnt(t, 0);
  run(t, 'Create The Blackjack, a legendary 3/3 colorless Vehicle artifact token with flying and crew 2.', { sourceId: null });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1], def = t.game.cardDefinitions[tok.definitionId] || tok;
  check('one token made', cnt(t, 0) === n0 + 1);
  const tl = String(def.typeLine || tok.typeLine || ''), nm = String(def.name || tok.name || '');
  check('named The Blackjack, legendary artifact Vehicle, 3/3', nm === 'The Blackjack' && /Legendary/.test(tl) && /Artifact/.test(tl) && /Vehicle/.test(tl) && !/Creature/.test(tl) && Number(def.power) === 3, `${nm} | ${tl} | ${def.power}/${def.toughness}`);
  check('has flying and crew 2', /Crew 2/.test(String(def.oracleText || '')) && (def.keywords || tok.keywords || []).map(k => String(k).toLowerCase()).includes('flying'), JSON.stringify(def.keywords) + String(def.oracleText));
}

section('Dovescape: counter, then the caster makes X Birds (X = the spell\'s mana value)');
{
  const t = base(); const n1 = cnt(t, 1);
  const r = comp("Counter that spell. That player creates X 1/1 white and blue Bird creature tokens with flying, where X is the spell's mana value.", 'Dovescape');
  check('reads as counter + tokens for that player', r.effects[0].kind === 'counter-event-spell' && r.effects.some(e => e.kind === 'create-token' && e.forPlayerBind === 'eventPlayer'));
  applyEffects(t.game, t.P(0).playerId, r.effects.filter(e => e.kind !== 'counter-event-spell'), { sourceId: null, eventPlayer: t.P(1).playerId, eventManaValue: 3 });
  check('the opponent who cast a 3-mana spell gets 3 Birds, I get none', cnt(t, 1) === n1 + 3 && cnt(t, 0) === cnt(base(), 0), `${cnt(t, 1) - n1}`);
  const t0 = base(); applyEffects(t0.game, t0.P(0).playerId, r.effects.filter(e => e.kind !== 'counter-event-spell'), { sourceId: null, eventPlayer: t0.P(1).playerId, eventManaValue: 0 });
  check('a mana value 0 spell: no Birds', cnt(t0, 1) === cnt(base(), 1));
  check('another card saying "the spell\'s mana value" elsewhere is untouched', !comp("Create X 1/1 Bird tokens, where X is the spell's mana value.").supported);
}

section('Applied Geometry');
{
  const txt = "Create a token that's a copy of target non-Aura permanent you control, except it's a 0/0 Fractal creature in addition to its other types. Put six +1/+1 counters on it.";
  const r = comp(txt, 'Applied Geometry');
  check('reads with a non-Aura permanent target', r.supported && r.requirements.length === 1 && /non-aura/i.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(); const ring = mk(t, 0, 'battlefield', SC('Ring', 'Artifact')); const n0 = cnt(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: ring.instanceId });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1], def = t.game.cardDefinitions[tok.definitionId];
  check('one token, a copy of the Ring', cnt(t, 0) === n0 + 1 && tok.token && def.name === 'Ring', `${cnt(t, 0) - n0} ${def?.name}`);
  check('the token has six +1/+1 counters (not the Ring)', Number(tok.counters?.['+1/+1'] || 0) === 6 && !ring.counters?.['+1/+1']);
  check('the token is a Fractal creature 6/6 (0/0 plus six counters)', effTemps(tok).includes('animate') && effectivePower(tok, def, t.game) === 6, `${effectivePower(tok, def, t.game)}`);
  check('a "except" copy with another rider stays untouched by this reader', !comp("Create a token that's a copy of target non-Aura permanent you control, except it's a 1/1 Fractal creature in addition to its other types. Put six +1/+1 counters on it.").effects.some(e => e.setPower === 0));
}

section('Parallel Evolution');
{
  const t = base(); const txt = "For each creature token on the battlefield, its controller creates a token that's a copy of that creature.";
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));   // a card, not a token
  run(t, 'Create a 1/1 white Soldier creature token.');
  const mine = t.P(0).deck.battlefield.filter(c => c.token).length;
  applyEffects(t.game, t.P(1).playerId, [{ kind: 'create-token', amount: 2, name: 'Goblin', typeLine: 'Token Creature — Goblin', power: 1, toughness: 1, keywords: [], colors: ['R'] }], { sourceId: null });
  const theirs = t.P(1).deck.battlefield.filter(c => c.token).length;
  check('setup: I have a token, the opponent has two', mine === 1 && theirs === 2, `${mine} ${theirs}`);
  const r = comp(txt, 'Parallel Evolution'); check('reads', r.supported && r.effects.length === 1);
  run(t, txt);
  check('each token controller gets one copy per token they control (me 1 -> 2, opponent 2 -> 4)', t.P(0).deck.battlefield.filter(c => c.token).length === 2 && t.P(1).deck.battlefield.filter(c => c.token).length === 4, `${t.P(0).deck.battlefield.filter(c => c.token).length} ${t.P(1).deck.battlefield.filter(c => c.token).length}`);
  check('a nontoken creature is not copied', t.P(0).deck.battlefield.filter(c => !c.token && /Bear/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 1);
}

section('Elemental Spectacle (Vivid label)');
{
  const txt = 'Vivid — Create a number of 5/5 red and green Elemental creature tokens equal to the number of colors among permanents you control. Then you gain life equal to the number of creatures you control.';
  const r = comp(txt, 'Elemental Spectacle'); check('reads', r.supported);
  const t = base(); t.P(0).deck.battlefield = [];
  mk(t, 0, 'battlefield', SC('Red', 'Creature — Goblin', '', { p: 1, t: 1, colors: ['R'] })); mk(t, 0, 'battlefield', SC('Blue', 'Creature — Merfolk', '', { p: 1, t: 1, colors: ['U'] }));
  const life = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const els = t.P(0).deck.battlefield.filter(c => c.token);
  check('two colours among my permanents: two 5/5 Elementals', els.length === 2, `${els.length}`);
  check('then I gain life equal to my creatures (2 + 2)', t.P(0).life === life + 4, `${t.P(0).life - life}`);
}

section('Parallax Wave / Tide: every card exiled with it returns to its owner');
{
  for (const w of ['it', 'this enchantment']) {
    const t = base(); const wave = mk(t, 0, 'battlefield', SC('Parallax Wave', 'Enchantment'));
    const mine = mk(t, 0, 'exile', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'exile', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 1, 'exile', SC('Elsewhere', 'Creature — Bear', '', { p: 2, t: 2 }));
    for (const c of [mine, theirs]) c.exiledBy = wave.instanceId;
    wave.linkedExile = [mine.instanceId, theirs.instanceId];
    const txt = `Each player returns to the battlefield all cards they own exiled with ${w}.`;
    check(`reads ("${w}")`, comp(txt, 'Parallax Wave').supported);
    run(t, txt, { sourceId: wave.instanceId }, 'Parallax Wave');
    const has = (i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
    check(`("${w}") my card returns to me, theirs to them, and an unlinked exiled card stays exiled`, has(0, mine) && has(1, theirs) && !has(1, other) && t.P(1).deck.exile.some(x => x.instanceId === other.instanceId), `${has(0, mine)} ${has(1, theirs)} ${has(1, other)}`);
  }
}

section('Kick in the Door: can\'t be blocked by Walls');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Human', '', { p: 2, t: 2 })), wall = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const txt = "Put a +1/+1 counter on target creature. That creature gains haste until end of turn and can't be blocked by Walls this turn. Venture into the dungeon.";
  const r = comp(txt, 'Kick in the Door'); check('reads', r.supported && r.requirements.length === 1);
  const can = (b) => { const d = t.game.cardDefinitions[b.definitionId], ad = t.game.cardDefinitions[a.definitionId]; const v = validateBlock({ blocker: b, definition: d, attackerDefinition: ad, attacker: a, game: t.game }); return v.ok ?? v.valid ?? !(v.reasons || []).length; };
  check('before the spell: a Wall can block', can(wall));
  applyEffects(t.game, t.P(0).playerId, r.effects.filter(e => e.kind !== 'request-special'), { sourceId: null, target0: a.instanceId });
  check('counter put on the target', Number(a.counters?.['+1/+1'] || 0) === 1);
  check('after: a Wall cannot block it', !can(wall));
  check('after: a Bear still can', can(bear));
}

section('Awakening of Vitu-Ghazi');
{
  const txt = "Put nine +1/+1 counters on target land you control. It becomes a legendary 0/0 Elemental creature with haste named Vitu-Ghazi. It's still a land.";
  const r = comp(txt, 'Awakening of Vitu-Ghazi'); check('reads', r.supported && r.requirements.length === 1);
  const t = base(); const l = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: l.instanceId });
  const d = definitionFor(t.game, l);
  check('now a legendary Elemental creature land named Vitu-Ghazi with haste', d.name === 'Vitu-Ghazi' && /Legendary/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Land/.test(d.typeLine) && /Elemental/.test(d.typeLine) && (d.keywords || []).map(String).some(k => /haste/i.test(k)), `${d.name} | ${d.typeLine} | ${d.keywords}`);
  check('9/9 with the counters and stays a land', Number(l.counters?.['+1/+1']) === 9 && effectivePower(l, d, t.game) === 9, `${effectivePower(l, d, t.game)}`);
  check('it stays that way (not just this turn)', !(l.temporaryEffects || []).some(e => e.expires));
}

section('counters: six to ten +1/+1 counters on a target');
{
  const t = base(); const l = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  run(t, 'Put nine +1/+1 counters on target land you control.', { sourceId: null, target0: l.instanceId });
  check('nine counters', Number(l.counters?.['+1/+1'] || 0) === 9);
}

done();
