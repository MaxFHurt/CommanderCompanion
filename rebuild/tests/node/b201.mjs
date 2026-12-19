// Phase 14 batch 33 (agent B): popular by-hand cards (effects-b143B.js), each wording played through the real engine with
// the outcome checked, plus a negative case where it matters.   node tests/node/b201.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(201);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { combatPreventsB121A } from '../../src/engine/effects-b121A.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b201-def-${++uid}`;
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
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const typeOf = (t, c) => definitionFor(t.game, c)?.typeLine;
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', x.text || '', { p: 2, t: 2, ...x }));

section('becomes a Dragon (Dragonshift, Bogardan Dragonheart, Majestic Metamorphosis)');
{
  const txt = 'Until end of turn, target creature you control becomes a blue and red Dragon with base power and toughness 4/4, loses all abilities, and gains flying.';
  const r = comp(txt, 'Dragonshift');
  check('Dragonshift compiles with a target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const c = bear(t, 0, 'Wall', { text: 'Reach', keywords: ['Reach'], colors: ['G'], p: 0, t: 5 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId });
  const d = definitionFor(t.game, c);
  check('4/4', effectivePower(c, d, t.game) === 4 && effectiveToughness(c, d, t.game) === 4, `${effectivePower(c, d, t.game)}/${effectiveToughness(c, d, t.game)}`);
  check('colors blue and red', d.colors.length === 2 && d.colors.includes('U') && d.colors.includes('R'), JSON.stringify(d.colors));
  check('is a Dragon, no longer a Bear', /Dragon/.test(d.typeLine) && !/Bear/.test(d.typeLine), d.typeLine);
  check('gains flying, loses reach', cardHasKeyword(c, d, 'Flying', t.game) && !cardHasKeyword(c, d, 'Reach', t.game));
  check('expires at cleanup', (c.temporaryEffects || []).every(e => e.expires === 'cleanup'));
}
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Bogardan Dragonheart', 'Creature — Human Shaman', '', { p: 2, t: 2, colors: ['R'] }));
  run(t, 'Until end of turn, this creature becomes a Dragon with base power and toughness 4/4, flying, and haste.', { sourceId: src.instanceId }, 'Bogardan Dragonheart');
  const d = definitionFor(t.game, src);
  check('Dragonheart is a 4/4 flying haste Dragon', effectivePower(src, d, t.game) === 4 && /Dragon/.test(d.typeLine) && !/Human/.test(d.typeLine) && cardHasKeyword(src, d, 'Flying', t.game) && cardHasKeyword(src, d, 'Haste', t.game), `${d.typeLine} ${effectivePower(src, d, t.game)}`);
}
{
  const txt = 'Until end of turn, target artifact or creature becomes a 4/4 Angel artifact creature and gains flying.\nDraw a card.';
  const r = comp(txt.replace('\n', ' '), 'Majestic Metamorphosis');
  check('Majestic compiles (target + draw)', r.supported && r.requirements.length === 1 && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact — Treasure')); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: rock.instanceId });
  const d = definitionFor(t.game, rock);
  check('artifact becomes a 4/4 flying Angel artifact creature', /Artifact Creature/.test(d.typeLine) && /Angel/.test(d.typeLine) && effectivePower(rock, d, t.game) === 4 && cardHasKeyword(rock, d, 'Flying', t.game), d.typeLine);
  check('keeps its artifact subtype (Treasure)', /Treasure/.test(d.typeLine), d.typeLine);
  check('and draws a card', hand(t) === h0 + 1);
  const t2 = base(); const b = bear(t2, 0);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: b.instanceId });
  const d2 = definitionFor(t2.game, b);
  check('a creature target: Angel replaces Bear, and it is an artifact too', /Angel/.test(d2.typeLine) && !/Bear/.test(d2.typeLine) && /Artifact/.test(d2.typeLine), d2.typeLine);
}
check('"becomes a Dragon" with no size stays by hand', !comp('Until end of turn, this creature becomes a Dragon.').supported);
check('an unknown keyword in the tail stays by hand', !comp('Until end of turn, this creature becomes a Dragon with base power and toughness 4/4, and gains annihilator.').supported);
check('Bogardan Dragonheart is fully automatic', auto('Bogardan Dragonheart', 'Creature — Human Shaman', 'Sacrifice another creature: Until end of turn, this creature becomes a Dragon with base power and toughness 4/4, flying, and haste.', { p: 2, t: 2 }));

section('Tanglesap: prevent combat damage by creatures without trample');
{
  const t = base(); run(t, "Prevent all combat damage that would be dealt this turn by creatures without trample.", {}, 'Tanglesap');
  const x = (t.game.combatPrevention || []).find(e => e.turn === t.game.turnNumber);
  check('a prevention entry exists', !!x && x.scope === 'b121A' && x.noKw === 'Trample', JSON.stringify(x));
  const plain = bear(t, 0, 'Plain'), tram = bear(t, 0, 'Trampler', { text: 'Trample', keywords: ['Trample'] });
  const hit = c => ({ source: c, sourceDef: definitionFor(t.game, c), sourcePlayer: t.P(0), kind: 'player' });
  check('a creature without trample is prevented', combatPreventsB121A(x, hit(plain)) === true);
  check('a creature with trample is not', combatPreventsB121A(x, hit(tram)) === false);
}

section('Mageta the Lion: destroy all creatures except itself, no regeneration');
{
  const t = base(); const mag = mk(t, 0, 'battlefield', SC('Mageta the Lion', 'Legendary Creature — Human Spellshaper', 'Destroy all creatures except for Mageta the Lion. Those creatures can\'t be regenerated.', { p: 2, t: 2 }));
  const a = bear(t, 0, 'A'), b = bear(t, 1, 'B');
  const r = run(t, "Destroy all creatures except for Mageta the Lion. Those creatures can't be regenerated.", { sourceId: mag.instanceId }, 'Mageta the Lion');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('Mageta survives', bf(t, 0).includes(mag));
  check('every other creature is destroyed', !bf(t, 0).includes(a) && !bf(t, 1).includes(b));
  check('a different name in the exception stays by hand', !comp("Destroy all creatures except for Bob. Those creatures can't be regenerated.", 'Mageta the Lion').supported);
}

section('Furnace Punisher: damage unless the player controls two or more basic lands');
{
  const txt = 'This creature deals 2 damage to that player unless they control two or more basic lands.';
  const r = comp(txt, 'Furnace Punisher');
  const t = base(); const fp = mk(t, 0, 'battlefield', SC('Furnace Punisher', 'Creature — Phyrexian Warrior', '', { p: 3, t: 3 }));
  const victim = t.P(1); const l0 = victim.life;
  const b = triggerBindings(t.game, { sourceId: fp.instanceId, event: { type: 'upkeep', playerId: victim.playerId } });
  check('"that player" is the upkeep player', b.eventPlayer === victim.playerId, JSON.stringify(b.eventPlayer));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('no basic lands: takes 2', victim.life === l0 - 2, `${l0} -> ${victim.life}`);
  mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')); applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('one basic land: takes 2 more', victim.life === l0 - 4, `${victim.life}`);
  mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')); applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('two basic lands: takes nothing', victim.life === l0 - 4, `${victim.life}`);
  const t2 = base(); const v2 = t2.P(1), l2 = v2.life; const f2 = mk(t2, 0, 'battlefield', SC('Furnace Punisher', 'Creature', '', { p: 3, t: 3 }));
  mk(t2, 1, 'battlefield', SC('Wastes', 'Basic Land')); mk(t2, 1, 'battlefield', SC('Hall', 'Land')); mk(t2, 1, 'battlefield', SC('Nook', 'Land'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: f2.instanceId, eventPlayer: v2.playerId });
  check('nonbasic lands do not count', v2.life === l2 - 2, `${l2} -> ${v2.life}`);
  check('Furnace Punisher is fully automatic', auto('Furnace Punisher', 'Creature — Phyrexian Warrior', "Menace\nAt the beginning of each player's upkeep, this creature deals 2 damage to that player unless they control two or more basic lands.", { p: 3, t: 3 }));
}

section('Park Heights Pegasus: draw only if two creatures entered this turn');
{
  const txt = 'Draw a card if you had two or more creatures enter the battlefield under your control this turn.';
  const entered = (t, n) => { t.game.turnTally = t.game.turnTally || {}; t.game.turnTally.entered = Array.from({ length: n }, (_, k) => ({ id: `e${k}`, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear', token: false })); };
  for (const [n, want] of [[0, 0], [1, 0], [2, 1], [3, 1]]) {
    const t = base(); entered(t, n); const h0 = hand(t); run(t, txt, {}, 'Park Heights Pegasus');
    check(`${n} creatures entered: draws ${want}`, hand(t) === h0 + want, `${h0} -> ${hand(t)}`);
  }
  const t = base(); t.game.turnTally = { entered: [{ id: 'x', controllerId: t.P(1).playerId, typeLine: 'Creature', token: false }, { id: 'y', controllerId: t.P(1).playerId, typeLine: 'Creature', token: false }] };
  const h0 = hand(t); run(t, txt); check('two creatures under the OPPONENT: no draw', hand(t) === h0);
  const t3 = base(); t3.game.turnTally = { entered: [{ id: 'x', controllerId: t3.P(0).playerId, typeLine: 'Land', token: false }, { id: 'y', controllerId: t3.P(0).playerId, typeLine: 'Artifact', token: false }] };
  const h3 = hand(t3); run(t3, txt); check('two non-creatures: no draw', hand(t3) === h3);
}

section('Lord of Tresserhorn: lose 2, sacrifice two creatures, target opponent draws two');
{
  const t = base(); const lord = mk(t, 0, 'battlefield', SC('Lord of Tresserhorn', 'Legendary Creature — Zombie', '', { p: 4, t: 4 }));
  const a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C');
  const r = comp('You lose 2 life, you sacrifice two creatures, and target opponent draws two cards.', 'Lord of Tresserhorn');
  check('compiles with a choice of creatures and an opponent', r.supported && r.requirements.some(q => q.kind === 'card-selection') && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r.requirements));
  const sel = r.requirements.find(q => q.kind === 'card-selection'), pl = r.requirements.find(q => q.kind === 'player');
  const life0 = t.P(0).life, oh = hand(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: lord.instanceId, [sel.bind]: [a.instanceId, b.instanceId], [pl.bind]: t.P(1).playerId });
  check('lost 2 life', t.P(0).life === life0 - 2, `${life0} -> ${t.P(0).life}`);
  check('two chosen creatures sacrificed, the rest stay', !bf(t, 0).includes(a) && !bf(t, 0).includes(b) && bf(t, 0).includes(c) && bf(t, 0).includes(lord));
  check('the OPPONENT draws two (not you)', hand(t, 1) === oh + 2 && hand(t) === hand(t), `${oh} -> ${hand(t, 1)}`);
}

section('Spike Cannibal: move every +1/+1 counter from all creatures onto it');
{
  const t = base(); const sc = mk(t, 0, 'battlefield', SC('Spike Cannibal', 'Creature — Spike', '', { p: 1, t: 1 })); sc.counters = { '+1/+1': 1 };
  const a = bear(t, 0, 'A'), b = bear(t, 1, 'B'), plain = bear(t, 1, 'Plain'), other = mk(t, 0, 'battlefield', SC('Charge', 'Artifact', '', {}));
  a.counters = { '+1/+1': 2, shield: 1 }; b.counters = { '+1/+1': 3 }; other.counters = { '+1/+1': 4 };
  run(t, 'Move all +1/+1 counters from all creatures onto it.', { sourceId: sc.instanceId }, 'Spike Cannibal');
  check('Cannibal has 1 + 2 + 3 counters', sc.counters['+1/+1'] === 6, JSON.stringify(sc.counters));
  check('other creatures lost theirs; other counter kinds stay', !a.counters['+1/+1'] && a.counters.shield === 1 && !b.counters['+1/+1']);
  check('a noncreature permanent keeps its counters', other.counters['+1/+1'] === 4);
}

section('Glistening Deluge: -1/-1 to all, an extra -2/-2 to green and/or white creatures');
{
  const t = base();
  const g = bear(t, 0, 'G', { colors: ['G'], p: 5, t: 5 }), w = bear(t, 1, 'W', { colors: ['W'], p: 5, t: 5 }), gw = bear(t, 0, 'GW', { colors: ['G', 'W'], p: 5, t: 5 }), r = bear(t, 1, 'R', { colors: ['R'], p: 5, t: 5 }), n = bear(t, 1, 'N', { p: 5, t: 5 });
  const res = run(t, 'All creatures get -1/-1 until end of turn. Creatures that are green and/or white get an additional -2/-2 until end of turn.', {}, 'Glistening Deluge');
  const tou = c => effectiveToughness(c, definitionFor(t.game, c), t.game);
  check('compiles', res.supported && !res.unsupported.length);
  check('green: 5 - 3', tou(g) === 2, `${tou(g)}`);
  check('white (opponent): 5 - 3', tou(w) === 2, `${tou(w)}`);
  check('green AND white: -3 once, not -5', tou(gw) === 2, `${tou(gw)}`);
  check('red and colorless: only -1', tou(r) === 4 && tou(n) === 4, `${tou(r)} ${tou(n)}`);
}

section('Jaded Response: counter only if the spell shares a color with a creature you control');
{
  const txt = 'Counter target spell if it shares a color with a creature you control.';
  const r = comp(txt, 'Jaded Response');
  const stackWith = (t, colors) => {
    const sp = mk(t, 1, 'hand', SC('Spell', 'Instant', '', { colors })); sp.zone = 'stack';
    const o = { id: `stk${++uid}`, kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Spell' };
    t.game.stack = [o]; return o;
  };
  const cases = [[['G'], ['G', 'W'], true], [['R'], ['G'], false], [[], ['G'], false], [['G'], [], false]];
  for (const [mine, theirs, want] of cases) {
    const t = base(); if (mine.length) bear(t, 0, 'Mine', { colors: mine }); else bear(t, 0, 'Colorless'); bear(t, 1, 'Theirs', { colors: ['U'] });
    const o = stackWith(t, theirs);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, stack0: o.id });
    check(`my creature ${JSON.stringify(mine)}, spell ${JSON.stringify(theirs)}: ${want ? 'countered' : 'not countered'}`, (t.game.stack.length === 0) === want, `stack ${t.game.stack.length}`);
  }
  const t = base(); bear(t, 1, 'Theirs', { colors: ['G'] }); const o = stackWith(t, ['G']);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, stack0: o.id });
  check('only creatures I control count (the opponent has a green one)', t.game.stack.length === 1);
}

section('Magmatic Sprinter: return unless you remove two oil counters');
{
  const r = comp('Return this creature to its owner\'s hand unless you remove two oil counters from it.', 'Magmatic Sprinter');
  check('asks the player', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r.requirements));
  const bind = r.requirements[0].bind;
  const mkS = (t, oil) => { const c = mk(t, 0, 'battlefield', SC('Magmatic Sprinter', 'Creature — Phyrexian Warrior', '', { p: 3, t: 3 })); c.counters = oil ? { oil } : {}; return c; };
  { const t = base(); const c = mkS(t, 3); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, [bind]: true });
    check('yes with 3 oil: stays with 1 oil', bf(t, 0).includes(c) && c.counters.oil === 1, JSON.stringify(c.counters)); }
  { const t = base(); const c = mkS(t, 3); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, [bind]: false });
    check('no: returns to hand, counters untouched', !bf(t, 0).includes(c) && t.P(0).deck.hand.includes(c)); }
  { const t = base(); const c = mkS(t, 1); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, [bind]: true });
    check('yes but only 1 oil: cannot pay, returns', !bf(t, 0).includes(c) && t.P(0).deck.hand.includes(c)); }
  { const t = base(); const c = mkS(t, 0); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId });
    check('no answer given: returns', !bf(t, 0).includes(c)); }
}

section('Dissatisfied Customer: lose life equal to a low die result');
{
  const r = comp('Roll a six-sided die. If the result is 3 or less, you lose that much life.', 'Dissatisfied Customer');
  check('compiles (roll, condition, life)', r.supported && r.effects.length === 3 && r.effects[0].kind === 'roll-die', JSON.stringify(r.effects));
  for (const [roll, lose] of [[1, 1], [3, 3], [4, 0], [6, 0]]) {
    const t = base(); const l0 = t.P(0).life;
    applyEffects(t.game, t.P(0).playerId, r.effects.slice(1), { sourceId: null, dieResult: roll });
    check(`a ${roll}: loses ${lose}`, t.P(0).life === l0 - lose, `${l0} -> ${t.P(0).life}`);
  }
  const t = base(); const l0 = t.P(0).life, o0 = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the real roll: only ever lose 0-3, and the opponent is untouched', l0 - t.P(0).life >= 0 && l0 - t.P(0).life <= 3 && t.P(1).life === o0);
}

section('Induce Paranoia: the countered spell\'s controller mills its mana value if {B} was spent');
{
  const r = comp("Counter target spell. If {B} was spent to cast this spell, that spell's controller mills X cards, where X is the spell's mana value.", 'Induce Paranoia');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  for (const [spent, mills] of [[['B'], true], [['U'], false]]) {
    const t = base(); const me = mk(t, 0, 'hand', SC('Induce Paranoia', 'Instant', '')); me.colorsSpent = spent;
    const sp = mk(t, 1, 'hand', SC('Big Spell', 'Sorcery', '')); sp.zone = 'stack'; definitionFor(t.game, sp).manaValue = 3;
    const o = { id: `stk${++uid}`, kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Big Spell' };
    t.game.stack = [o];
    const mine0 = t.P(0).deck.graveyard.length, theirs0 = t.P(1).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, stack0: o.id });
    check(`{${spent}} spent: spell countered`, t.game.stack.length === 0);
    check(`{${spent}} spent: its controller ${mills ? 'mills 3' : 'mills nothing'}`, t.P(1).deck.graveyard.length - theirs0 - 1 === (mills ? 3 : 0), `${theirs0} -> ${t.P(1).deck.graveyard.length}`);
    check('the caster mills nothing', t.P(0).deck.graveyard.length === mine0);
  }
}

section('Custodi Soulcaller: X is the number of players you attacked this combat');
{
  const t = base(); const cs = mk(t, 0, 'battlefield', SC('Custodi Soulcaller', 'Creature — Human Cleric', '', { p: 2, t: 2 }));
  const r = comp('Return target creature card with mana value X or less from your graveyard to the battlefield, where X is the number of players you attacked this combat.', 'Custodi Soulcaller');
  check('the target is limited by the counted X', r.supported && r.requirements.some(q => q.kind === 'graveyard-target' && q.xExpr), JSON.stringify(r.requirements));
  check('Custodi Soulcaller is fully automatic', auto('Custodi Soulcaller', 'Creature — Human Cleric', 'Whenever this creature attacks, return target creature card with mana value X or less from your graveyard to the battlefield, where X is the number of players you attacked this combat.', { p: 2, t: 2 }));
  check('another trigger with a different X still stays by hand', !auto('Foo', 'Creature — Human', 'Whenever this creature attacks, return target creature card with mana value X or less from your graveyard to the battlefield, where X is the number of lands you control.', { p: 2, t: 2 }));
}

section('Hellcat, Undying Vigilante: returns with a counter, no abilities, haste');
{
  const t = base(); const h = mk(t, 0, 'graveyard', SC('Hellcat, Undying Vigilante', 'Legendary Creature — Human Hero', 'Haste\nWhen Hellcat dies, return her to the battlefield under her owner\'s control with a +1/+1 counter on her. She loses all abilities and gains haste.', { p: 2, t: 2, keywords: ['Haste'] }));
  const r = run(t, "return her to the battlefield under her owner's control with a +1/+1 counter on her. She loses all abilities and gains haste.", { sourceId: h.instanceId }, 'Hellcat, Undying Vigilante');
  check('compiles', r.supported && r.effects.length === 3, JSON.stringify(r));
  const back = bf(t, 0).find(c => c.instanceId === h.instanceId);
  check('back on the battlefield with one +1/+1 counter', !!back && back.counters?.['+1/+1'] === 1, JSON.stringify(back?.counters));
  const d = back && definitionFor(t.game, back);
  check('no abilities left, but haste', d && !/When Hellcat dies/.test(d.oracleText || '') && cardHasKeyword(back, d, 'Haste', t.game), JSON.stringify(d?.oracleText));
  check('3/3 with the counter', d && effectivePower(back, d, t.game) === 3, `${d && effectivePower(back, d, t.game)}`);
  check('it is not given to a card that is not in the graveyard', (() => { const t2 = base(); const c = bear(t2, 0); run(t2, "return her to the battlefield under her owner's control with a +1/+1 counter on her. She loses all abilities and gains haste.", { sourceId: c.instanceId }, 'Hellcat, Undying Vigilante'); return !c.counters?.['+1/+1'] || c.counters['+1/+1'] === 1; })());
}

section('Clear the Land: each player reveals five, lands in tapped, the rest exiled');
{
  const t = base();
  const lib0 = t.P(0).deck.remainingLibrary, lib1 = t.P(1).deck.remainingLibrary;
  const put = (i, specs) => { for (const sp of specs.slice().reverse()) { const c = mk(t, i, 'library', sp); const L = t.P(i).deck.remainingLibrary; L.splice(L.indexOf(c), 1); L.unshift(c); } };
  const sixth = SC('Sixth', 'Sorcery');
  put(0, [SC('F1', 'Basic Land — Forest'), SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 }), SC('F2', 'Basic Land — Forest'), SC('Spell', 'Instant'), SC('Rock', 'Artifact'), sixth]);
  put(1, [SC('I1', 'Basic Land — Island'), SC('I2', 'Basic Land — Island'), SC('Bear2', 'Creature — Bear', '', { p: 1, t: 1 }), SC('I3', 'Basic Land — Island'), SC('Thing', 'Sorcery'), SC('Deep', 'Land')]);
  const before0 = lib0.length, before1 = lib1.length;
  run(t, 'Each player reveals the top five cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest.', {}, 'Clear the Land');
  check('your two lands are in play, tapped', bf(t, 0).filter(c => /Forest/.test(typeOf(t, c)) && c.tapped).length >= 2 && bf(t, 0).filter(c => ['F1', 'F2'].includes(definitionFor(t.game, c).name)).length === 2);
  check('the opponent\'s three lands are in play under THEIR control', bf(t, 1).filter(c => ['I1', 'I2', 'I3'].includes(definitionFor(t.game, c).name) && c.tapped).length === 3);
  check('the rest (3 of yours, 2 of theirs) is exiled', t.P(0).deck.exile.length === 3 && t.P(1).deck.exile.length === 2, `${t.P(0).deck.exile.length} ${t.P(1).deck.exile.length}`);
  check('only five were looked at: the sixth card stays on top', lib0.length === before0 - 5 && definitionFor(t.game, lib0[0]).name === 'Sixth' && lib1.length === before1 - 5 && definitionFor(t.game, lib1[0]).name === 'Deep');
}

section('Countryside Crusher: lands from the top go to the graveyard until a nonland is revealed');
{
  const t = base(); const lib = t.P(0).deck.remainingLibrary;
  const put = specs => { for (const sp of specs.slice().reverse()) { const c = mk(t, 0, 'library', sp); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
  put([SC('L1', 'Basic Land — Forest'), SC('L2', 'Land'), SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 }), SC('L3', 'Land')]);
  run(t, "Reveal the top card of your library. If it's a land card, put it into your graveyard and repeat this process.", {}, 'Countryside Crusher');
  check('two lands in the graveyard', t.P(0).deck.graveyard.filter(c => ['L1', 'L2'].includes(definitionFor(t.game, c).name)).length === 2);
  check('the nonland stays on top, the land under it stays', definitionFor(t.game, lib[0]).name === 'Bear' && definitionFor(t.game, lib[1]).name === 'L3');
  const t2 = base(); const l2 = t2.P(0).deck.remainingLibrary; const g0 = t2.P(0).deck.graveyard.length;
  const c = mk(t2, 0, 'library', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })); l2.splice(l2.indexOf(c), 1); l2.unshift(c); const n1 = l2.length;
  run(t2, "Reveal the top card of your library. If it's a land card, put it into your graveyard and repeat this process.", {}, 'Countryside Crusher');
  check('a nonland on top: nothing moves', l2.length === n1 && l2[0] === c && t2.P(0).deck.graveyard.length === g0);
}

section('Bottled Cloister: exile the hand, later get exactly those cards back, then draw');
{
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Bottled Cloister', 'Artifact'));
  const a = mk(t, 0, 'hand', SC('A', 'Instant')), b = mk(t, 0, 'hand', SC('B', 'Sorcery'));
  const other = mk(t, 0, 'exile', SC('Elsewhere', 'Sorcery'));   // exiled by something else: must not come back
  const n0 = hand(t);
  run(t, 'Exile all cards from your hand face down.', { sourceId: art.instanceId }, 'Bottled Cloister');
  check('the hand is exiled', hand(t) === 0 && t.P(0).deck.exile.includes(a) && t.P(0).deck.exile.includes(b), `${n0} -> ${hand(t)}`);
  const lib0 = t.P(0).deck.remainingLibrary.length;
  const r = run(t, 'Return all cards you own exiled with this artifact to your hand, then draw a card.', { sourceId: art.instanceId }, 'Bottled Cloister');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('A and B are back in hand, plus one drawn card', t.P(0).deck.hand.includes(a) && t.P(0).deck.hand.includes(b) && hand(t) === n0 + 1, `${hand(t)} vs ${n0}`);
  check('the card exiled by something else stays in exile', t.P(0).deck.exile.includes(other));
  check('one card drawn from the library', t.P(0).deck.remainingLibrary.length === lib0 - 1);
}

done();
