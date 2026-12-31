// Phase 14 batch 93 C: popular by-hand cards, each played through the real game.   node tests/node/b385.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(385);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { damageStopped } from '../../src/engine/entry.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b385-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b385);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b385 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && v !== undefined && !Array.isArray(v)) v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};


const comp = (text, name) => compileEffectText(text, { sourceName: name });
const sc = (name, cost, type, text, x = {}) => SC(name, type, text, { cost, ...x });
const pickers = (...ids) => d => { if (!d.options) return undefined; const hit = d.options.filter(o => ids.includes(o.id)).map(o => o.id); return hit.length ? (d.kind === 'choose-many' ? hit : hit[0]) : undefined; };
const label = re => d => d.options?.find(o => re.test(o.label))?.id;
const all = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const opp = t => pid(t, 1);
const auto = s => { const d = scryfallToDefinition(s), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d); const gaps = (r.unsupported || []).filter(u => !u.startsWith('Static: ')); check(`${s.name}: automatic`, !gaps.length, JSON.stringify(gaps)); };

/** Put P0's spell on the stack and leave it there. */
function onStack(t, s, pick) {
  const c = mk(t, 0, 'hand', s); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) console.log('stack: ' + r.error);
  for (let d, n = 0; n < 5 && (d = t.decision()); n++) t.ctl.dispatch({ type: 'answer', key: d.key, value: pick(d) ?? d.options[0].id }, t.as(0));
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  return c;
}

const play = (t, c, pick) => { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else console.log('play: ' + r.error); return r; };

section("Vincent's Limit Break");
{
  const S = sc("Vincent's Limit Break", '{1}{B}', 'Instant', "Tiered (Choose one additional cost.)\nUntil end of turn, target creature you control gains \"When this creature dies, return it to the battlefield tapped under its owner's control\" and has the chosen base power and toughness.\n• Galian Beast — {0} — 3/2.\n• Death Gigas — {1} — 5/2.\n• Hellmasker — {3} — 7/2.");
  const t = base(); main(t); const a = creature(t, 0, 'A', 1, 1);
  cast(t, S, label(/5\/2|Gigas/));
  check('base 5/2 from the chosen tier', effectivePower(a, definitionFor(t.game, a), t.game) === 5 && effectiveToughness(a, definitionFor(t.game, a), t.game) === 2, `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
  die(t, a);
  const back = named(t, 0, 'A')[0];
  check('it returns tapped when it dies', !!back && back.tapped, `${!!back}`);
}

section('Fork and Dromoka\'s Command');
{
  const F = sc('Fork', '{R}{R}', 'Instant', 'Copy target instant or sorcery spell, except that the copy is red. You may choose new targets for the copy.');
  const t = base(); main(t); const L = life(t, 1);
  const fork = mk(t, 0, 'hand', F);
  onStack(t, sc('Test Jolt', '{U}', 'Instant', 'Test Jolt deals 2 damage to any target.', { colors: ['U'] }), pickers(opp(t)));
  play(t, fork, pickers(opp(t)));
  check('the spell and its copy both deal damage', life(t, 1) === L - 4, `${L} -> ${life(t, 1)}`);
  check('the copy is red', Object.values(t.game.cardDefinitions).some(d => /b203C-red$/.test(d.definitionId) && d.colors.join() === 'R'));
}
{
  const D = sc("Dromoka's Command", '{G}{W}', 'Instant', "Choose two —\n• Prevent all damage target instant or sorcery spell would deal this turn.\n• Target player sacrifices an enchantment of their choice.\n• Put a +1/+1 counter on target creature.\n• Target creature you control fights target creature you don't control.");
  const t = base(); main(t); const a = creature(t, 0, 'A', 2, 2), L = life(t, 0), L1 = life(t, 1);
  const dromoka = mk(t, 0, 'hand', D); mk(t, 0, 'hand', sc('Fork', '{R}{R}', 'Instant', 'Copy target instant or sorcery spell, except that the copy is red. You may choose new targets for the copy.'));
  onStack(t, sc('Test Jolt', '{U}', 'Instant', 'Test Jolt deals 2 damage to any target.'), pickers(opp(t)));
  play(t, dromoka, d => {
    if (d.kind === 'choose-many' && d.options.some(o => /Prevent/.test(o.label))) return d.options.filter(o => /Prevent|counter/i.test(o.label)).map(o => o.id);
    return d.options?.find(o => o.id === a.instanceId || /Prevent/i.test(o.label))?.id;
  });
  check('the chosen spell deals no damage; the counter still lands', life(t, 1) === L1 && a.counters['+1/+1'] === 1, `${L1} -> ${life(t, 1)} ${a.counters['+1/+1']} ${asked.map(d => d.title).join('|')}`);
}

section('Davros, Dalek Creator');
{
  const S = SC('Davros, Dalek Creator', 'Legendary Artifact Creature — Alien Scientist', 'Menace\nAt the beginning of your end step, create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn. Then each opponent who lost 3 or more life this turn faces a villainous choice — You draw a card, or that player discards a card.', { p: '3', t: '4' });
  auto(S);
  const end = t => ({ type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  for (const [lost, choice] of [[3, /draws/], [3, /discard/], [2, /draws/]]) {
    const t = base(); main(t); mk(t, 0, 'battlefield', S); mk(t, 1, 'hand', BEAR('Junk'));
    t.game.lifeLostAmountTurn = { [pid(t, 1)]: { turn: t.game.turnNumber, n: lost } };
    const h = hand(t), h1 = hand(t, 1);
    fire(t, end(t), label(choice));
    const token = bf(t, 0).filter(c => c.token).length;
    if (lost < 3) check('lost 2: nothing happens', !token && hand(t) === h && hand(t, 1) === h1, `${token} ${hand(t)} ${hand(t, 1)}`);
    else if (/draws/.test(choice.source)) check('a Dalek, and the opponent lets you draw', token === 1 && hand(t) === h + 1 && hand(t, 1) === h1, `${token} ${hand(t) - h} ${hand(t, 1) - h1}`);
    else check('a Dalek, and the opponent discards', token === 1 && hand(t) === h && hand(t, 1) === h1 - 1, `${token} ${hand(t) - h} ${hand(t, 1) - h1}`);
  }
}

section("Yuna's Decision");
{
  const S = sc("Yuna's Decision", '{3}{G}', 'Sorcery', 'Choose one —\n• Continue the Pilgrimage — Sacrifice a creature. If you do, draw a card, then you may put a creature card and/or a land card from your hand onto the battlefield.\n• Find Another Way — Return one or two target permanent cards from your graveyard to your hand.');
  const t = base(); main(t); const a = creature(t, 0, 'A'); const big = mk(t, 0, 'hand', BEAR('Big'));
  const [isle] = top(t, 0, [card('Test Isle', 'Land')]);
  cast(t, S, all(label(/Pilgrimage|Sacrifice/), pickers(a.instanceId, big.instanceId, isle.instanceId)));
  check('sacrificed, drew, put the creature and the drawn land', has(gy(t), a) && has(bf(t, 0), big) && has(bf(t, 0), isle), `${has(gy(t), a)} ${has(bf(t, 0), big)} ${has(bf(t, 0), isle)}`);
  const t3 = base(); main(t3); const g1 = mk(t3, 0, 'graveyard', BEAR('One')), g2 = mk(t3, 0, 'graveyard', card('Two', 'Artifact'));
  cast(t3, S, all(label(/Find|Return/), pickers(g1.instanceId, g2.instanceId)));
  check('Find Another Way returns permanent cards', has(t3.P(0).deck.hand, g1), `${has(t3.P(0).deck.hand, g1)} ${has(t3.P(0).deck.hand, g2)}`);
  const t2 = base(); main(t2); const h = hand(t2); const c = mk(t2, 0, 'hand', BEAR('Big'));
  cast(t2, S, label(/Pilgrimage|Sacrifice/));
  check('no creature to sacrifice: nothing drawn or put', has(t2.P(0).deck.hand, c) && hand(t2) === h + 1, `${hand(t2)} ${h}`);
}

section('Cemetery Gatekeeper');
{
  const S = SC('Cemetery Gatekeeper', 'Creature — Vampire', 'First strike\nWhen this creature enters, exile a card from a graveyard.\nWhenever a player plays a land or casts a spell, if it shares a card type with the exiled card, this creature deals 2 damage to that player.', { p: '2', t: '1' });
  auto(S);
  const t = base(); main(t); const g = mk(t, 0, 'battlefield', S); const dead = mk(t, 1, 'graveyard', BEAR('Dead'));
  enter(t, g, pickers(dead.instanceId));
  check('the graveyard card is exiled', has(t.P(1).deck.exile, dead));
  const L = life(t, 0);
  cast(t, sc('Cub', '{1}', 'Creature — Bear', '', { p: '2', t: '2' }));
  check('casting a creature spell costs 2', life(t, 0) === L - 2, `${L} -> ${life(t, 0)}`);
  const L2 = life(t, 0);
  cast(t, sc('Trinket', '{1}', 'Artifact', ''));
  check('an artifact spell does not', life(t, 0) === L2, `${L2} -> ${life(t, 0)}`);
}

{
  const t = base(); main(t); const g = mk(t, 0, 'battlefield', SC('Cemetery Gatekeeper', 'Creature — Vampire', 'First strike\nWhen this creature enters, exile a card from a graveyard.\nWhenever a player plays a land or casts a spell, if it shares a card type with the exiled card, this creature deals 2 damage to that player.', { p: '2', t: '1' })); const dead = mk(t, 1, 'graveyard', card('Old Isle', 'Land'));
  enter(t, g, pickers(dead.instanceId));
  const L = life(t, 0), isle = mk(t, 0, 'hand', card('New Isle', 'Land'));
  const r = t.ctl.dispatch({ type: 'play', instanceId: isle.instanceId }, t.as(0)); settle(t);
  check('playing a land costs 2 when a land was exiled', r.ok && life(t, 0) === L - 2, `${r.error} ${L} -> ${life(t, 0)}`);
}

section('Radagast the Brown');
{
  const S = SC('Radagast the Brown', 'Legendary Creature — Avatar Wizard', "Whenever Radagast the Brown or another nontoken creature you control enters, look at the top X cards of your library, where X is that creature's mana value. You may reveal a creature card that doesn't share a creature type with a creature you control from among those cards and put it into your hand. Put the rest on the bottom of your library in a random order.", { p: '2', t: '5' });
  auto(S);
  const t = base(); main(t); mk(t, 0, 'battlefield', S);
  const [bear, elf, deep] = top(t, 0, [BEAR('Lib Bear'), card('Lib Elf', 'Creature — Elf'), card('Deep Goblin', 'Creature — Goblin')]);
  const offered = [];
  cast(t, sc('Cub', '{1}{G}', 'Creature — Bear', '', { p: '2', t: '2', cmc: 2 }), d => { if (/Radagast/.test(d.title || d.source || '')) offered.push(...d.options.map(o => o.id)); return pickers(elf.instanceId)(d); });
  check('offered the Elf only (not the Bear, not the third card)', offered.includes(elf.instanceId) && !offered.includes(bear.instanceId) && !offered.includes(deep.instanceId), offered.length + ' ' + asked.map(d => d.title).join('|'));
  check('the Elf is in hand, the Bear went to the bottom', has(t.P(0).deck.hand, elf) && lib(t)[lib(t).length - 1].instanceId === bear.instanceId && lib(t)[0].instanceId === deep.instanceId, `${has(t.P(0).deck.hand, elf)}`);
}

section('Basri Ket');
{
  const S = SC('Basri Ket', 'Legendary Planeswalker — Basri', '+1: Put a +1/+1 counter on up to one target creature. It gains indestructible until end of turn.\n−2: Whenever one or more nontoken creatures attack this turn, create that many 1/1 white Soldier creature tokens that are tapped and attacking.\n−6: You get an emblem with "At the beginning of combat on your turn, create a 1/1 white Soldier creature token, then put a +1/+1 counter on each creature you control."', { loyalty: '7' });
  auto(S);
  {
    const t = base(); main(t); const b = mk(t, 0, 'battlefield', S); b.counters = { loyalty: 7 };
    const a = creature(t, 0, 'A'), c = creature(t, 0, 'C'), tok = creature(t, 0, 'Tok'); tok.token = true;
    const r = activate(t, b, /Whenever one or more/);
    check('-2 activates and pays loyalty', r.ok && b.counters.loyalty === 5, `${r.error} ${b.counters.loyalty}`);
    t.game.phase = 'declare-attackers';
    t.game.combatState = { attackers: [a, c, tok].map(x => ({ instanceId: x.instanceId, playerId: pid(t, 0), defenderId: opp(t) })), blocks: {} };
    fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [a.instanceId, c.instanceId, tok.instanceId], defenders: [opp(t)] });
    const soldiers = named(t, 0, 'Soldier');
    check('two nontoken attackers: two tapped attacking Soldiers', soldiers.length === 2 && soldiers.every(x => x.tapped && t.game.combatState.attackers.some(k => k.instanceId === x.instanceId)), `${soldiers.length}`);
    t.game.turnNumber++;
    fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [a.instanceId], defenders: [opp(t)] });
    check('next turn: no more tokens', named(t, 0, 'Soldier').length === 2);
  }
  {
    const t = base(); main(t); const b = mk(t, 0, 'battlefield', S); b.counters = { loyalty: 7 }; const a = creature(t, 0, 'A');
    activate(t, b, /emblem/);
    fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check('emblem: a Soldier and a counter on each creature', named(t, 0, 'Soldier').length === 1 && a.counters['+1/+1'] === 1 && named(t, 0, 'Soldier')[0].counters['+1/+1'] === 1, `${named(t, 0, 'Soldier').length} ${a.counters['+1/+1']}`);
  }
}

section("Kamahl's Will");
{
  const S = sc("Kamahl's Will", '{3}{G}', 'Instant', "Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Until end of turn, any number of target lands you control become 1/1 Elemental creatures with vigilance, indestructible, and haste. They're still lands.\n• Choose target creature you don't control. Each creature you control deals damage equal to its power to that creature.");
  const t = base(); main(t); const a = perm(t, 0, 'Isle A', 'Land', ''), b = perm(t, 0, 'Isle B', 'Land', ''), c = perm(t, 0, 'Isle C', 'Land', '');
  cast(t, S, all(label(/lands you control/), pickers(a.instanceId, b.instanceId)));
  check('the two chosen lands are 1/1 creatures, the third is not', effectivePower(a, definitionFor(t.game, a), t.game) === 1 && cardHasKeyword(b, definitionFor(t.game, b), 'Indestructible', t.game) && !cardHasKeyword(c, definitionFor(t.game, c), 'Indestructible', t.game), `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
}

section('Golden Guardian');
{
  const S = DFC('Golden Guardian', 'Artifact Creature — Golem', "Defender\n{2}: This creature fights another target creature you control. When this creature dies this turn, return it to the battlefield transformed under your control.", 'Gold-Forge Garrison', 'Land', '{T}: Add two mana of any one color.\n{4}, {T}: Create a 4/4 colorless Golem artifact creature token.', { p: '4', t: '4' });
  auto(S);
  const t = base(); main(t); const g = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A', 5, 9); mana(t);
  const r = activate(t, g, /fights/, pickers(a.instanceId));
  const land = named(t, 0, 'Gold-Forge Garrison')[0];
  check('fought, died and came back as the Garrison', r.ok && a.damageMarked === 4 && !!land, `${r.error} ${a.damageMarked} ${bf(t, 0).map(x => definitionFor(t.game, x)?.name)}`);
}

section("Dragon's Fire and Wastescape Battlemage");
{
  const S = sc("Dragon's Fire", '{1}{R}', 'Instant', "As an additional cost to cast this spell, you may reveal a Dragon card from your hand or choose a Dragon you control.\nDragon's Fire deals 3 damage to target creature or planeswalker. If you revealed a Dragon card or chose a Dragon as you cast this spell, Dragon's Fire deals damage equal to the power of that card or creature instead.");
  for (const [use, want] of [['hand', 6], ['field', 5], ['none', 3]]) {
    const t = base(); main(t); const victim = creature(t, 1, 'V', 1, 20);
    const inHand = mk(t, 0, 'hand', card('Hand Drake', 'Creature — Dragon', '', { p: '6', t: '6' })), on = creature(t, 0, 'Field Drake', 5, 5, 'Creature — Dragon');
    cast(t, S, d => (/additional cost/i.test(d.title) ? (use === 'hand' ? inHand.instanceId : use === 'field' ? on.instanceId : 'none') : victim.instanceId));
    check(`dragon ${use}: ${want} damage`, victim.damageMarked === want, `${victim.damageMarked}`);
  }
}
{
  const S = sc('Wastescape Battlemage', '{1}{C}', 'Creature — Eldrazi Wizard', "Kicker {G} and/or {1}{U}\nWhen you cast this spell, if it was kicked with its {G} kicker, exile target artifact or enchantment an opponent controls.\nWhen you cast this spell, if it was kicked with its {1}{U} kicker, return target creature an opponent controls to its owner's hand.", { p: '2', t: '2' });
  auto(S);
  for (const [k1, k2] of [['kick', 'kick'], ['kick', 'no'], ['no', 'kick']]) {
    const t = base(); main(t); const relic = perm(t, 1, 'Relic', 'Artifact', ''), foe = creature(t, 1, 'Foe');
    cast(t, S, d => (/kicker/i.test(d.title) ? (/other/.test(d.prompt) ? k2 : k1) : pickers(relic.instanceId, foe.instanceId)(d)));
    check(`kickers ${k1}/${k2}: only the paid halves happen`, has(t.P(1).deck.exile, relic) === (k1 === 'kick') && has(t.P(1).deck.hand, foe) === (k2 === 'kick'), `${has(t.P(1).deck.exile, relic)} ${has(t.P(1).deck.hand, foe)}`);
  }
}

section('Linvala, Shield of Sea Gate');
{
  const S = SC('Linvala, Shield of Sea Gate', 'Legendary Creature — Angel Wizard', "Flying\nAt the beginning of combat on your turn, if you have a full party, choose target nonland permanent an opponent controls. Until your next turn, it can't attack or block, and its activated abilities can't be activated.\nSacrifice Linvala: Choose hexproof or indestructible. Creatures you control gain that ability until end of turn.", { p: '3', t: '3', keywords: ['Flying'] });
  auto(S);
  const combat = t => ({ type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  for (const party of [true, false]) {
    const t = base(); main(t); mk(t, 0, 'battlefield', S); const foe = creature(t, 1, 'Foe');
    if (party) for (const k of ['Cleric', 'Rogue', 'Warrior']) creature(t, 0, k, 1, 1, `Creature — Human ${k}`);
    fire(t, combat(t), pickers(foe.instanceId));
    const held = (foe.temporaryEffects || []).length > 0;
    check(party ? 'full party: the chosen permanent is held' : 'no full party: nothing happens and nothing is asked', party ? held : !held && !asked.length, JSON.stringify(foe.temporaryEffects) + asked.length);
  }
  const t = base(); main(t); const l = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A');
  const r = activate(t, l, /Choose hexproof/, label(/Indestructible/));
  check('sacrificed: creatures gain the chosen ability only', r.ok && has(gy(t), l) && cardHasKeyword(a, definitionFor(t.game, a), 'Indestructible', t.game) && !cardHasKeyword(a, definitionFor(t.game, a), 'Hexproof', t.game), `${r.error}`);
}

section('Lazav and Cephalid Facetaker');
{
  const S = SC('Lazav, Dimir Mastermind', 'Legendary Creature — Shapeshifter', "Hexproof\nWhenever a creature card is put into an opponent's graveyard from anywhere, you may have Lazav become a copy of that card, except its name is Lazav, Dimir Mastermind, it's legendary in addition to its other types, and it has hexproof and this ability.", { p: '3', t: '3', keywords: ['Hexproof'] });
  auto(S);
  for (const yes of [true, false]) {
    const t = base(); main(t); const z = mk(t, 0, 'battlefield', S), foe = creature(t, 1, 'Wurm', 6, 6, 'Creature — Wurm');
    die(t, foe, label(yes ? /Become/ : /Don/));
    const d = definitionFor(t.game, z);
    check(yes ? 'becomes the Wurm, keeping its name, legend and hexproof' : 'declined: unchanged', yes ? d.name === 'Lazav, Dimir Mastermind' && /Legendary/.test(d.typeLine) && /Wurm/.test(d.typeLine) && effectivePower(z, d, t.game) === 6 && cardHasKeyword(z, d, 'Hexproof', t.game) && /become a copy of that card/.test(d.oracleText) : effectivePower(z, d, t.game) === 3, `${d.name} ${d.typeLine} ${effectivePower(z, d, t.game)}`);
    if (yes) { const second = creature(t, 1, 'Ox', 2, 4, 'Creature — Ox'); die(t, second, label(/Become/)); check('the copy still has the ability', /Ox/.test(definitionFor(t.game, z).typeLine), definitionFor(t.game, z).typeLine); }
  }
}
{
  const S = SC('Cephalid Facetaker', 'Creature — Octopus Rogue', "This creature can't be blocked.\nAt the beginning of combat on your turn, you may have this creature become a copy of another target creature until end of turn, except it's 1/4 and has \"This creature can't be blocked.\"", { p: '1', t: '4' });
  auto(S);
  const t = base(); main(t); const z = mk(t, 0, 'battlefield', S), foe = creature(t, 1, 'Wurm', 6, 6, 'Creature — Wurm');
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, all(label(/Become/), pickers(foe.instanceId)));
  const d = definitionFor(t.game, z);
  check('a 1/4 Wurm copy that cannot be blocked', d.name === 'Wurm' && effectivePower(z, d, t.game) === 1 && effectiveToughness(z, d, t.game) === 4 && /can't be blocked/.test(d.oracleText), `${d.name} ${effectivePower(z, d, t.game)}`);
}

section('Rakshasa Debaser and Eventide\'s Shadow');
{
  const S = SC('Rakshasa Debaser', 'Creature — Demon', "Whenever this creature attacks, put target creature card from defending player's graveyard onto the battlefield under your control.", { p: '6', t: '6' });
  auto(S);
  const t = base(); main(t); const z = mk(t, 0, 'battlefield', S); const theirs = mk(t, 1, 'graveyard', BEAR('Theirs')), mine = mk(t, 0, 'graveyard', BEAR('Mine'));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ instanceId: z.instanceId, playerId: pid(t, 0), defenderId: opp(t) }], blocks: {} };
  const offered = [];
  fire(t, { type: 'attacks', sourceId: z.instanceId, controllerId: pid(t, 0), playerId: opp(t), defenderId: opp(t) }, d => { offered.push(...(d.options || []).map(o => o.id)); return pickers(theirs.instanceId)(d); });
  check("the defender's creature card comes to you; yours was not offered", has(bf(t, 0), theirs) && !offered.includes(mine.instanceId), `${has(bf(t, 0), theirs)}`);
}
{
  const S = sc("Eventide's Shadow", '{4}{B}', 'Sorcery', 'Remove any number of counters from among permanents on the battlefield. You draw cards and lose life equal to the number of counters removed this way.');
  const t = base(); main(t); const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'); a.counters = { '+1/+1': 3 }; b.counters = { '+1/+1': 2 };
  const L = life(t, 0), h = hand(t);
  cast(t, S, d => (d.kind === 'number' ? (/from A /.test(d.prompt) ? 1 : 2) : undefined));
  check('3 counters removed (1 + 2): draw 3, lose 3', a.counters['+1/+1'] === 2 && !b.counters['+1/+1'] && hand(t) === h + 3 && life(t, 0) === L - 3, `${a.counters['+1/+1']} ${b.counters['+1/+1']} ${hand(t) - h} ${L - life(t, 0)}`);
}

section('Sin Prodder');
{
  const S = SC('Sin Prodder', 'Creature — Devil', "Menace\nAt the beginning of your upkeep, reveal the top card of your library. Any opponent may have you put that card into your graveyard. If a player does, this creature deals damage to that player equal to that card's mana value. Otherwise, put that card into your hand.", { p: '3', t: '2' });
  auto(S);
  for (const yes of [true, false]) {
    const t = base(); main(t); mk(t, 0, 'battlefield', S); const [big] = top(t, 0, [card('Big', 'Sorcery', '', { cmc: 5, cost: '{4}{R}' })]); const L = life(t, 1);
    fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, label(yes ? /graveyard/ : /^No$/));
    check(yes ? 'taken: graveyard and 5 damage to that opponent' : 'declined: into your hand', yes ? has(gy(t), big) && life(t, 1) === L - 5 : has(t.P(0).deck.hand, big) && life(t, 1) === L, `${L - life(t, 1)}`);
  }
}

section('Shaun and Altaïr');
{
  const S = SC('Shaun, Father of Synths', 'Legendary Creature — Human Scientist', "Whenever you attack, you may create a tapped and attacking token that's a copy of target attacking legendary creature you control other than Shaun, except it's not legendary and it's a Synth artifact creature in addition to its other types.\nWhen Shaun leaves the battlefield, exile all Synth tokens you control.", { p: '3', t: '4' });
  auto(S);
  const t = base(); main(t); const z = mk(t, 0, 'battlefield', S), hero = creature(t, 0, 'Hero', 3, 3, 'Legendary Creature — Knight'), mook = creature(t, 0, 'Mook');
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [z, hero, mook].map(x => ({ instanceId: x.instanceId, playerId: pid(t, 0), defenderId: opp(t) })), blocks: {} };
  const offered = [];
  fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), attackers: [z.instanceId, hero.instanceId, mook.instanceId], defenders: [opp(t)] }, d => { if (d.options?.some(o => o.id === hero.instanceId)) offered.push(...d.options.map(o => o.id)); return all(label(/Create/), pickers(hero.instanceId))(d); });
  const copy = bf(t, 0).find(c => c.token);
  const d = copy && definitionFor(t.game, copy);
  check('a tapped, attacking, nonlegendary artifact Synth copy; only the other legend offered', !!copy && copy.tapped && !/Legendary/.test(d.typeLine) && /Artifact/.test(d.typeLine) && /Synth/.test(d.typeLine) && t.game.combatState.attackers.some(a => a.instanceId === copy.instanceId) && offered.join() === hero.instanceId, `${d?.typeLine} ${offered.length}`);
}
{
  const S = SC("Altaïr Ibn-La'Ahad", 'Legendary Creature — Human Assassin', "First strike\nWhenever Altaïr attacks, exile up to one target Assassin creature card from your graveyard with a memory counter on it. Then for each creature card you own in exile with a memory counter on it, create a tapped and attacking token that's a copy of it. Exile those tokens at end of combat.", { p: '3', t: '3' });
  auto(S);
  const t = base(); main(t); const z = mk(t, 0, 'battlefield', S); const ass = mk(t, 0, 'graveyard', card('Blade', 'Creature — Human Assassin', '', { p: '2', t: '1' })), bear = mk(t, 0, 'graveyard', BEAR('Not An Assassin'));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ instanceId: z.instanceId, playerId: pid(t, 0), defenderId: opp(t) }], blocks: {} };
  const offered = [];
  fire(t, { type: 'attacks', sourceId: z.instanceId, controllerId: pid(t, 0), playerId: opp(t), defenderId: opp(t) }, d => { offered.push(...(d.options || []).map(o => o.id)); return pickers(ass.instanceId)(d); });
  const tokens = () => bf(t, 0).filter(c => c.token);
  check('the Assassin is exiled with a memory counter and copied, attacking', has(t.P(0).deck.exile, ass) && t.P(0).deck.exile.find(c => c.instanceId === ass.instanceId).counters.memory === 1 && tokens().length === 1 && tokens()[0].tapped && !offered.includes(bear.instanceId), `${tokens().length}`);
  t.game.phase = 'end-combat'; fire(t, { type: 'end-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('the token is exiled at end of combat', tokens().length === 0, `${tokens().length}`);
}

done();
