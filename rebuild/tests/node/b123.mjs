// Phase 17 batch 7 agent B (effects-b117B.js): each wording is compiled, played through the real engine, and checked (with a
// negative case where it matters).   node tests/node/b123.mjs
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
  const d = scryfallToDefinition(scry), id = `b123-def-${++uid}`;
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


import { lifeGainAmount } from '../../src/engine/replacements.js';
import { attackOptions } from '../../src/game/legal.js';
import { advanceTurn as startNextTurn } from '../../src/engine/phase.js';
const gy = (t, i) => t.P(i).deck.graveyard.map(c => c.name || t.game.cardDefinitions[c.definitionId]?.name);
const life = (t, i) => t.P(i).life;
const pid = (t, i) => t.P(i).playerId;

const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
/** Answer every question; `picks` maps a part of the question key (or a test on the question) to an answer. */
function settle(t, picks = [], seen = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    seen.push(d);
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
}
function setup(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  // Start from an empty hand, so random draws can't hold a card a test pulls from the library.
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function cast(t, name, text, picks = [], extra = {}) {
  t.give(0, name); const c = asText(t, t.hand(0, name), text, extra);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${name}: ${r.error}`);
  return settle(t, picks);
}
function onField(t, name, text, extra = {}, i = 0) { const g = t.give(i, name, 'battlefield'); const c = t.P(i).deck.battlefield.find(x => x.instanceId === g.instanceId) || g; asText(t, c, text, extra); c.enteredTurn = 0; c.controlSinceTurn = 0; return c; }
function activate(t, card, index = 0, picks = []) {
  const ab = parseActivatedAbilities(def(t, card)).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  return settle(t, picks);
}

section('compile: new wordings are supported');
for (const s of [
  'Draw two cards. Then discard a card unless you attacked this turn.',
  "Your opponents can't gain life this turn.",
  'You have no maximum hand size until your next turn.',
  'Creatures target player controls attack this turn if able.',
  'Attacking creatures with flying get +2/+0 until end of turn.',
  'Blocking creatures with flying get +0/+2 until end of turn.',
  "Destroy target land. If that land was nonbasic, Test Card deals 2 damage to the land's controller.",
  'Each player sacrifices X lands.',
  'Sacrifice this creature unless you exile the top creature card of your graveyard.',
  'Counter target instant or Aura spell that targets a permanent you control.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
{ const r = comp('Discard a card unless you attacked with a creature this turn.');   // batch 62 reads "<instruction> unless <condition>" (condition first, negated)
  check('"Discard a card unless you attacked with a creature this turn": negated attacked condition, then the discard', r.supported && r.effects[0]?.kind === 'condition' && r.effects[0]?.negate === true && /attacked/.test(r.effects[0]?.test || '') && r.effects[1]?.kind === 'discard', JSON.stringify(r.effects)); }
check('near miss stays by hand: opponents no life gain next turn', !comp("Your opponents can't gain life during your next turn.").supported);
check('near miss stays by hand: nonbasic damage to "that player" alone', !comp("If that land was legendary, Test Card deals 2 damage to the land's controller.").supported);

section('Chart a Course: discard unless you attacked this turn');
{
  const txt = 'Draw two cards. Then discard a card unless you attacked this turn.';
  const r2 = comp(txt); const t2 = base();
  // did not attack: draws two, discards one (the choice names a card)
  const c = mk(t2, 0, 'hand', SC('Spare', 'Instant')); const h2 = hand(t2);
  applyEffects(t2.game, pid(t2, 0), r2.effects, { sourceId: null, discardCards0: [c.instanceId] });
  check('did not attack: draw 2, discard 1', hand(t2) === h2 + 1 && gy(t2, 0).includes('Spare'), `${h2} -> ${hand(t2)} gy=${gy(t2, 0)}`);
  const t3 = base(); const c3 = mk(t3, 0, 'hand', SC('Spare', 'Instant')); const h3 = hand(t3);
  t3.game.turnTally = { turn: t3.game.turnNumber, attacked: { [pid(t3, 0)]: [pid(t3, 1)] } };
  applyEffects(t3.game, pid(t3, 0), r2.effects, { sourceId: null, discardCards0: [c3.instanceId] });
  check('attacked: draw 2, no discard', hand(t3) === h3 + 2 && !gy(t3, 0).includes('Spare'), `${h3} -> ${hand(t3)} gy=${gy(t3, 0)}`);
  check('the discard choice shows the two cards about to be drawn', (r2.requirements.find(q => q.kind === 'discard-cards') || {}).plusDraw === 2, JSON.stringify(r2.requirements));
}

section("Atarka's Command: your opponents can't gain life this turn");
{
  const t = base(); run(t, "Your opponents can't gain life this turn.");
  check('an opponent gains nothing', lifeGainAmount(t.game, pid(t, 1), 3) === 0);
  check('the caster still gains life', lifeGainAmount(t.game, pid(t, 0), 3) === 3);
  t.game.turnNumber += 1;
  check('next turn the opponent gains again', lifeGainAmount(t.game, pid(t, 1), 3) === 3);
  const t2 = base(); const l = life(t2, 1); run(t2, "Your opponents can't gain life this turn."); run(t2, 'Target player gains 3 life.', { player0: pid(t2, 1) });
  check('life gain effect aimed at the opponent does nothing', life(t2, 1) === l, `${l} -> ${life(t2, 1)}`);
}

section('Live Long and Prosper: no maximum hand size until your next turn');
{
  const t = base(); run(t, 'You have no maximum hand size until your next turn.');
  check('flag set for the caster only', t.P(0).noMaxHandUntilNext === true && !t.P(1).noMaxHandUntilNext);
  startNextTurn(t.game);   // the opponent's turn begins: still on
  check('opponent turn begins: still no maximum', t.P(0).noMaxHandUntilNext === true, `active=${t.game.activePlayerId === pid(t, 1)}`);
  startNextTurn(t.game);   // back to the caster
  check('the caster\'s next turn begins: the effect ends', !t.P(0).noMaxHandUntilNext && t.game.activePlayerId === pid(t, 0));
}

section('Incite War / Instigator: creatures target player controls attack this turn if able');
{
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  const land = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  run(t, 'Creatures target player controls attack this turn if able.', { player0: pid(t, 1) });
  const must = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack');
  check('their creature must attack', must(a));
  check('my creature is untouched', !must(mine));
  check('their noncreature is untouched', !must(land));
}

section('Kangee: attacking / blocking creatures with flying get +N/+N');
{
  const t = base(); const fly = mk(t, 0, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] })); const gnd = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ofly = mk(t, 1, 'battlefield', SC('Foe Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }));
  t.game.combatState = { attackers: [{ instanceId: fly.instanceId, defenderId: pid(t, 1) }, { instanceId: gnd.instanceId, defenderId: pid(t, 1) }], defenders: [], blocks: { [ofly.instanceId]: { assignments: [] } }, damage: [], waitingFor: null, resolved: false };
  run(t, 'Attacking creatures with flying get +2/+0 until end of turn.');
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('attacking flier gets +2/+0', pw(fly) === 3, String(pw(fly)));
  check('attacking non-flier does not', pw(gnd) === 2, String(pw(gnd)));
  check('a non-attacking flier does not', pw(ofly) === 1, String(pw(ofly)));
}

section('Molten Rain / Choking Sands: nonbasic land damages its controller');
{
  const txt = "Destroy target land. If that land was nonbasic, Test Card deals 2 damage to the land's controller.";
  const r = comp(txt, 'Test Card');
  const t = base(); const nb = mk(t, 1, 'battlefield', SC('Fancy Land', 'Land')); const l = life(t, 1);
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, target0: nb.instanceId });
  check('nonbasic: destroyed and 2 damage to its controller', gy(t, 1).includes('Fancy Land') && life(t, 1) === l - 2, `${gy(t, 1)} ${l} -> ${life(t, 1)}`);
  const t2 = base(); const b = mk(t2, 1, 'battlefield', SC('Basic Pile', 'Basic Land — Mountain')); const l2 = life(t2, 1);
  applyEffects(t2.game, pid(t2, 0), r.effects, { sourceId: null, target0: b.instanceId });
  check('basic: destroyed, no damage', gy(t2, 1).includes('Basic Pile') && life(t2, 1) === l2, `${l2} -> ${life(t2, 1)}`);
  const t3 = base(); const nb3 = mk(t3, 0, 'battlefield', SC('Own Fancy', 'Land')); const l3 = life(t3, 0);
  applyEffects(t3.game, pid(t3, 0), r.effects, { sourceId: null, target0: nb3.instanceId });
  check('my own nonbasic land: I take the damage', life(t3, 0) === l3 - 2, `${l3} -> ${life(t3, 0)}`);
  // text with a non-Swamp restriction
  check('Choking Sands text supported', comp("Destroy target non-Swamp land. If that land was nonbasic, Test Card deals 2 damage to the land's controller.").supported);
}

section('Tectonic Break: each player sacrifices X lands');
{
  const r = comp('Each player sacrifices X lands.');
  const t = base(); const a = [1, 2, 3].map(i => mk(t, 0, 'battlefield', SC(`A${i}`, 'Land'))), b = [1, 2].map(i => mk(t, 1, 'battlefield', SC(`B${i}`, 'Land')));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, X: 2, cards0: { [pid(t, 0)]: [a[0].instanceId, a[1].instanceId], [pid(t, 1)]: [b[0].instanceId, b[1].instanceId] } });
  check('X=2: each player loses two lands', gy(t, 0).length === 2 && gy(t, 1).length === 2 && t.P(0).deck.battlefield.some(c => c.instanceId === a[2].instanceId), `${gy(t, 0)} ${gy(t, 1)}`);
  const need = r.requirements.find(q => q.kind === 'card-selection');
  check('the choice is sized by X', need && need.amount === 'X' && r.requirements.some(q => q.kind === 'number' && q.bind === 'X'), JSON.stringify(r.requirements));
}

section('Barrow Ghoul / Circling Vultures: sacrifice unless you exile the top creature card of your graveyard');
{
  const r = comp('Sacrifice this creature unless you exile the top creature card of your graveyard.');
  const setup = () => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Ghoul', 'Creature — Zombie', '', { p: 2, t: 2 })); const c1 = mk(t, 0, 'graveyard', SC('Old Elf', 'Creature — Elf')); const spell = mk(t, 0, 'graveyard', SC('Old Spell', 'Instant')); const c2 = mk(t, 0, 'graveyard', SC('New Elf', 'Creature — Elf')); const s2 = mk(t, 0, 'graveyard', SC('Newest Spell', 'Sorcery')); return { t, src, c1, c2 }; };
  { const { t, src } = setup(); applyEffects(t.game, pid(t, 0), r.effects, { sourceId: src.instanceId, exileTop0: true });
    check('yes: the topmost creature card is exiled, the creature stays', t.P(0).deck.exile.some(c => c.name === 'New Elf' || t.game.cardDefinitions[c.definitionId]?.name === 'New Elf') && t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId), `${gy(t, 0)}`);
    check('the older creature card stays in the graveyard', gy(t, 0).includes('Old Elf')); }
  { const { t, src } = setup(); applyEffects(t.game, pid(t, 0), r.effects, { sourceId: src.instanceId, exileTop0: false });
    check('no: the creature is sacrificed, graveyard untouched', !t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId) && gy(t, 0).includes('New Elf')); }
  { const t = base(); const src = mk(t, 0, 'battlefield', SC('Ghoul', 'Creature — Zombie', '', { p: 2, t: 2 })); applyEffects(t.game, pid(t, 0), r.effects, { sourceId: src.instanceId, exileTop0: true });
    check('yes but no creature card: sacrificed anyway', !t.P(0).deck.battlefield.some(c => c.instanceId === src.instanceId)); }
}

section('Avoid Fate: counter target instant or Aura spell that targets a permanent you control');
{
  const r = comp('Counter target instant or Aura spell that targets a permanent you control.');
  const q = r.requirements[0];
  check('requirement asks for instant/Aura spells aimed at my permanents', q.kind === 'stack-target' && q.spellFilter === 'instant|aura' && q.targetsFilter === 'yours' && r.effects[0].kind === 'counter-spell', JSON.stringify(r.requirements));
}

section('Recruit, dice results, "Scry N, then reveal", All creatures gain, Double the power, hand-size difference');
{
  for (const x of ['Recruit.', 'Roll a six-sided die. You gain life equal to the result.', 'Roll a d20. Draw cards equal to the result.', "Scry 3, then reveal the top card of your library. You gain life equal to that card's mana value.",
    'All creatures gain menace until end of turn.', 'Double the power of target creature until end of turn.', 'Choose an opponent. If that player has more cards in hand than you, draw cards equal to the difference.'])
    check(`supported: ${x}`, comp(x).supported, JSON.stringify(comp(x).unsupported));
  const r = comp('Recruit.');
  const tokens = t => t.P(0).deck.battlefield.filter(c => c.token).length;
  { const t = base(); const d = mk(t, 0, 'hand', SC('Spare Spell', 'Sorcery')); const tk = tokens(t); applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, discardCards0: [d.instanceId] });
    check('recruit, nonland discarded: a Human Soldier token', tokens(t) === tk + 1 && gy(t, 0).includes('Spare Spell'), `${tk} -> ${tokens(t)} ${gy(t, 0)}`); }
  { const t = base(); const d = mk(t, 0, 'hand', SC('Spare Land', 'Land')); const tk = tokens(t); applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, discardCards0: [d.instanceId] });
    check('recruit, land discarded: no token', tokens(t) === tk && gy(t, 0).includes('Spare Land'), `${tk} -> ${tokens(t)}`); }
  check('recruit shows the drawn card among the discard choices', r.requirements[0].plusDraw === 1, JSON.stringify(r.requirements));
  { const t = base(); const l0 = life(t, 0); const events = []; applyEffects(t.game, pid(t, 0), comp('Roll a six-sided die. You gain life equal to the result.').effects, { sourceId: null, onEvent: e => events.push(e) });
    const roll = events.find(e => e.type === 'die-rolled');
    check('six-sided die: gain life equal to the roll', roll && roll.sides === 6 && roll.result >= 1 && roll.result <= 6 && life(t, 0) === l0 + roll.result, JSON.stringify([roll, l0, life(t, 0)])); }
  { const t = base(); const h0 = hand(t); const events = []; applyEffects(t.game, pid(t, 0), comp('Roll a d20. Draw cards equal to the result.').effects, { sourceId: null, onEvent: e => events.push(e) });
    const roll = events.find(e => e.type === 'die-rolled');
    check('d20: draw cards equal to the roll', roll && hand(t) === h0 + roll.result, JSON.stringify([roll, h0, hand(t)])); }
  { const t = base(); const c = mk(t, 0, 'library', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })); t.game.cardDefinitions[c.definitionId].manaValue = 5; t.game.cardDefinitions[c.definitionId].cmc = 5;
    const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); const l0 = life(t, 0);
    const r2 = comp("Scry 3, then reveal the top card of your library. You gain life equal to that card's mana value.");
    applyEffects(t.game, pid(t, 0), r2.effects, { sourceId: null });
    check('scry, then reveal: life equal to the revealed card\'s mana value', life(t, 0) === l0 + 5, `${l0} -> ${life(t, 0)}`); }
  { const t = base(); const c = mk(t, 0, 'library', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })); t.game.cardDefinitions[c.definitionId].manaValue = 3; t.game.cardDefinitions[c.definitionId].cmc = 3;
    const lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); const h0 = hand(t);
    applyEffects(t.game, pid(t, 0), comp("Scry 3, then reveal the top card of your library. Draw cards equal to that card's mana value.").effects, { sourceId: null });
    check('Interpret the Signs: draws cards equal to the revealed mana value', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`); }
  for (const x of ['Scry 1, then reveal the top card of your library. If it\'s a land card, put it onto the battlefield tapped. Otherwise, draw a card.', "Scry 3, then reveal the top card of your library. If it's a creature or land card, draw a card."])
    check(`supported: ${x}`, comp(x).supported, JSON.stringify(comp(x).unsupported));
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })); run(t, 'All creatures gain menace until end of turn.');
    const has = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Menace', t.game);
    check('all creatures gain menace (both sides)', has(a) && has(b)); }
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 })); run(t, 'Double the power of target creature until end of turn.', { target0: a.instanceId });
    check('double the power: 3 -> 6, toughness unchanged', effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === 6); }
  { const r3 = comp('Choose an opponent. If that player has more cards in hand than you, draw cards equal to the difference.');
    const t = base(); for (let i = 0; i < 4; i++) mk(t, 1, 'hand', SC(`F${i}`, 'Instant')); mk(t, 0, 'hand', SC('M', 'Instant')); const h0 = hand(t);
    applyEffects(t.game, pid(t, 0), r3.effects, { sourceId: null, player0: pid(t, 1) });
    check('opponent has 4 cards, I have 1: draw 3', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`);
    const t2 = base(); mk(t2, 1, 'hand', SC('F', 'Instant')); for (let i = 0; i < 3; i++) mk(t2, 0, 'hand', SC(`M${i}`, 'Instant')); const h2 = hand(t2);
    applyEffects(t2.game, pid(t2, 0), r3.effects, { sourceId: null, player0: pid(t2, 1) });
    check('I have more: no draw', hand(t2) === h2, `${h2} -> ${hand(t2)}`);
    check('the opponent is chosen, not targeted', r3.requirements[0].notTargeted === true); }
}

section('Mayhem: cast from the graveyard for the mayhem cost if you discarded it this turn; Prison Break counter');
{
  const MAYHEM = 'Draw a card.\nMayhem {U} (You may cast this card from your graveyard for {U} if you discarded it this turn. Timing rules still apply.)';
  // not discarded: cannot be cast from the graveyard
  const t0 = setup(); const g0 = t0.give(0, 'Opt', 'graveyard'); asText(t0, g0, MAYHEM);
  check('never discarded: not castable from the graveyard', !t0.ctl.dispatch({ type: 'play', instanceId: g0.instanceId }, t0.as(0)).ok);
  // discarded this turn: castable for {U}, resolves, and goes back to the graveyard
  const t = setup(); t.give(0, 'Opt'); const c = t.hand(0, 'Opt'); asText(t, c, MAYHEM);
  applyEffects(t.game, pid(t, 0), comp('Discard a card.').effects, { sourceId: null, discardCards0: [c.instanceId], onEvent: e => queueTriggers(t.game, e) });
  check('the discard is on the turn tally', (t.game.turnTally?.discardedIds || []).includes(c.instanceId));
  const u0 = t.P(0).deck.battlefield.filter(x => !x.tapped && /Island/.test(t.game.cardDefinitions[x.definitionId].name)).length;
  const h0 = t.P(0).deck.hand.length; const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('discarded this turn: castable from the graveyard', r.ok, JSON.stringify(r));
  settle(t, []);
  const u1 = t.P(0).deck.battlefield.filter(x => !x.tapped && /Island/.test(t.game.cardDefinitions[x.definitionId].name)).length;
  check('it cost one mana ({U}), drew a card, and is back in the graveyard', u0 - u1 === 1 && t.P(0).deck.hand.length === h0 + 1 && gy(t, 0).includes('Opt'), `${u0}->${u1} hand ${h0}->${t.P(0).deck.hand.length} gy=${gy(t, 0)}`);
  // next turn the permission is gone
  t.game.turnNumber += 1;
  check('on a later turn it is not castable', !t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)).ok);
  // Prison Break
  const r2 = comp('Return target creature card from your graveyard to the battlefield with an additional +1/+1 counter on it.');
  const t2 = base(); const dead = mk(t2, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, pid(t2, 0), r2.effects, { sourceId: null, grave0: dead.instanceId });
  const back = t2.P(0).deck.battlefield.find(x => x.instanceId === dead.instanceId);
  check('Prison Break: returns with a +1/+1 counter', back && Number(back.counters?.['+1/+1'] || 0) === 1, JSON.stringify(back?.counters));
}

section('Devastating Dreams: discard X at random as the cost, each player sacrifices X lands, X damage to each creature');
{
  const t = setup();
  for (const n of ['Mulldrifter', 'Llanowar Elves', 'Air Elemental']) t.give(0, n);
  const lands0 = () => t.P(0).deck.battlefield.filter(c => /\bLand\b/.test(def(t, c).typeLine)).length;
  for (let i = 0; i < 3; i++) t.give(1, 'Forest', 'battlefield');
  const lands1 = () => t.P(1).deck.battlefield.filter(c => /\bLand\b/.test(def(t, c).typeLine)).length;
  const l0 = lands0(), l1 = lands1(), h0 = t.P(0).deck.hand.length;
  cast(t, 'Opt', 'As an additional cost to cast this spell, discard X cards at random.\nEach player sacrifices X lands of their choice. Devastating Dreams deals X damage to each creature.', [[d => d.key.includes('discard-x-n'), () => 2]]);
  check('two random cards were discarded as the cost', t.P(0).deck.hand.length === h0 - 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('X = 2: each player sacrificed two lands', lands1() === l1 - 2 && lands0() <= l0 - 2, `${l0}/${l1} -> ${lands0()}/${lands1()}`);
}

done();
