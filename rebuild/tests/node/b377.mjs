// Phase 14 batch 91 A: by-hand cards from the popularity list, each played through the real game.   node tests/node/b377.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(377);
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
  const d = scryfallToDefinition(scry), id = `b377-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b377);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b377 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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


const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const sc = (name, cost, type, text, x = {}) => SC(name, type, text, { cost, ...x });
// as tools/rules-audit.mjs reads it: a spell is checked with castText (keyword and cost lines are the casting code's), "Static:" lines are judged apart
const auto = s => { const d = scryfallToDefinition(s), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d); const gaps = (r.unsupported || []).filter(u => !u.startsWith('Static: ')); check(`${s.name}: automatic`, !gaps.length, JSON.stringify(gaps)); };
const pickId = id => d => (d.options && d.options.some(o => o.id === id) ? id : undefined);
const opp = t => pid(t, 1);
const pickers = (...ids) => d => { if (!d.options) return undefined; const hit = d.options.filter(o => ids.includes(o.id)).map(o => o.id); return hit.length ? (d.kind === 'choose-many' ? hit : hit[0]) : undefined; };

const nextTurn = t => { const n = t.game.turnNumber; t.autoPass = true; t.ctl.dispatch({ type: 'end-turn' }, t.as(t.game.players.findIndex(p => p.playerId === t.game.activePlayerId))); for (let i = 0; i < 80 && t.game.turnNumber === n; i++) { const d = t.decision(); if (d) { t.answer(d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.options?.[0]?.id ?? true); continue; } if (t.game.flow.discard) { t.discardIfNeeded(t.game.players.findIndex(p => p.playerId === t.game.activePlayerId)); continue; } if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.game.activePlayerId, passed: [] }; const who = t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId); const r = t.ctl.dispatch({ type: 'pass' }, t.as(who)); if (!r.ok) t.ctl.dispatch({ type: 'end-turn' }, t.as(0)); } t.autoPass = false; };
const hurt = (t, c, n, src = null) => applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: n }], { x: c.instanceId, ...(src ? { sourceId: src.instanceId } : {}) });
const attack = (t, attackers, blocks = {}) => { t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, defenderId: opp(t) })), blocks: Object.fromEntries(Object.entries(blocks).map(([id, bs]) => [id, { assignments: bs.map(b => ({ attackerId: id, blockerId: b.instanceId })) }])) }; };
const answer = (kinds, v) => d => (kinds.includes(d.kind) ? v : undefined);
const inHand = (t, i, c) => has(t.P(i).deck.hand, c);
const both = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const green = (t, c) => (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.colors || []).includes('G'));

section('Aisling Leprechaun');
{
  const S = sc('Aisling Leprechaun', '{G}', 'Creature — Faerie', 'Whenever this creature blocks or becomes blocked by a creature, that creature becomes green. (This effect lasts indefinitely.)', { p: '1', t: '1' }); auto(S);
  for (const blocking of [false, true]) {
    const t = base(); main(t);
    const me = mk(t, 0, 'battlefield', S), foe = creature(t, 1, 'Red', 2, 2, 'Creature — Bear', { colors: ['R'] }), other = creature(t, 1, 'Other');
    const [a, b] = blocking ? [foe, me] : [me, foe];
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: opp(t) }], blocks: { [a.instanceId]: { assignments: [{ attackerId: a.instanceId, blockerId: b.instanceId }] } } };
    fire(t, { type: 'blocks', blockerId: b.instanceId, attackerId: a.instanceId, sourceId: b.instanceId, controllerId: blocking ? pid(t, 0) : opp(t) });
    check(`${blocking ? 'blocking' : 'blocked'}: the other creature turns green, itself and bystanders do not`, green(t, foe) && !green(t, me) && !green(t, other));
  }
}

section('Nimbus Champion');
{
  const S = sc('Nimbus Champion', '{5}{U}', 'Creature — Avatar Warrior', "Flying\nWhenever this creature attacks, you may return target creature to its owner's hand if that creature's power is less than or equal to the number of Warriors your team controls.", { p: '4', t: '4', keywords: ['Flying'] }); auto(S);
  for (const [power, gone] of [[2, true], [3, false]]) {
    const t = base(); main(t);
    const me = mk(t, 0, 'battlefield', S); creature(t, 0, 'W', 1, 1, 'Creature — Human Warrior'); creature(t, 1, 'Theirs', 1, 1, 'Creature — Human Warrior');
    const foe = creature(t, 1, 'Foe', power, 5);
    fire(t, { type: 'attacks', sourceId: me.instanceId, controllerId: pid(t, 0), defenderId: opp(t) }, both(pickId(foe.instanceId), answer(['confirm'], true), answer(['choose-one'], 'yes')));
    check(`two Warriors: a power ${power} creature ${gone ? 'returns' : 'stays'}`, inHand(t, 1, foe) === gone && has(bf(t, 1), foe) !== gone);
  }
}

section('Hidden Stag');
{
  const S = sc('Hidden Stag', '{1}{G}', 'Enchantment', 'Whenever an opponent plays a land, if this permanent is an enchantment, it becomes a 3/2 Elk Beast creature.\nWhenever you play a land, if this permanent is a creature, it becomes an enchantment.'); auto(S);
  const t = base(); main(t);
  const stag = mk(t, 0, 'battlefield', S), isCreature = () => /Creature/.test(definitionFor(t.game, stag).typeLine);
  const play = i => { const l = mk(t, i, 'battlefield', LAND()); fire(t, { type: 'enters-battlefield', played: true, sourceId: l.instanceId, playerId: pid(t, i), controllerId: pid(t, i), ownerId: pid(t, i), typeLine: 'Land', definitionId: l.definitionId }); };
  play(0); check('your land does nothing while it is an enchantment', !isCreature());
  play(1); check('an opponent\'s land wakes it (not the land)', bf(t, 0).concat(bf(t, 1)).filter(c => /Land/.test(definitionFor(t.game, c).typeLine) && /Creature/.test(definitionFor(t.game, c).typeLine)).length === 0 && isCreature() && effectivePower(stag, definitionFor(t.game, stag), t.game) === 3);
  play(0); check('your land turns it back into an enchantment', !isCreature(), definitionFor(t.game, stag).typeLine);
}

section('Avizoa');
{
  const S = sc('Avizoa', '{3}{U}', 'Creature — Jellyfish', 'Flying\n{0}: This creature gets +2/+2 until end of turn. You skip your next untap step. Activate only once each turn.', { p: '2', t: '2', keywords: ['Flying'] }); auto(S);
  const t = base(); main(t); const a = mk(t, 0, 'battlefield', S);
  activate(t, a, /\+2/);
  check('+2/+2 and the untap step will be skipped', effectivePower(a, definitionFor(t.game, a), t.game) === 4 && (t.P(0).skipNextUntap || []).includes('permanent'));
  const l = mk(t, 0, 'battlefield', LAND()); l.tapped = true;
  nextTurn(t); nextTurn(t);
  check('your next untap step is skipped', t.game.activePlayerId === pid(t, 0) && l.tapped === true, `${l.tapped}`);
}

section('Ogre Geargrabber');
{
  const S = sc('Ogre Geargrabber', '{4}{R}{R}', 'Creature — Ogre Warrior', 'Whenever this creature attacks, gain control of target Equipment an opponent controls until end of turn. Attach it to this creature. When you lose control of that Equipment, unattach it.', { p: '4', t: '4' }); auto(S);
  const t = base(); main(t);
  const ogre = mk(t, 0, 'battlefield', S), axe = perm(t, 1, 'Axe', 'Artifact — Equipment', 'Equipped creature gets +2/+0.\nEquip {1}'), mine = perm(t, 0, 'My Axe', 'Artifact — Equipment', 'Equip {1}');
  fire(t, { type: 'attacks', sourceId: ogre.instanceId, controllerId: pid(t, 0), defenderId: opp(t) });
  check('the opponent\'s Equipment is borrowed and attached', has(bf(t, 0), axe) && axe.attachedTo === ogre.instanceId && !mine.attachedTo);
  nextTurn(t);
  check('control goes back at end of turn and it is unattached', has(bf(t, 1), axe) && !axe.attachedTo, `${axe.attachedTo} ${has(bf(t, 1), axe)}`);
}

section('Runed Arch');
{
  const S = sc('Runed Arch', '{3}', 'Artifact', 'This artifact enters tapped.\n{X}, {T}, Sacrifice this artifact: X target creatures with power 2 or less can\'t be blocked this turn.'); auto(S);
  const t = base(); main(t); mana(t);
  const arch = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), big = creature(t, 0, 'Big', 3, 3);
  let offered = [];
  const r = activate(t, arch, /X target/, both(answer(['number'], 2), d => { if (d.kind === 'choose-many') { offered = d.options.map(o => o.id); return [a.instanceId, b.instanceId]; } return undefined; }));
  const free = c => (c.temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked');
  check('X = 2: the two chosen small creatures cannot be blocked, the big one was not offered', r.ok && free(a) && free(b) && !free(big) && !offered.includes(big.instanceId), `${r.ok} ${r.error} ${offered.length}`);
}

section('Wellgabber Apothecary');
{
  const S = sc('Wellgabber Apothecary', '{4}{W}', 'Creature — Merfolk Cleric', '{1}{W}: Prevent all damage that would be dealt to target tapped Merfolk or Kithkin creature this turn.', { p: '2', t: '3' }); auto(S);
  const t = base(); main(t); mana(t);
  const me = mk(t, 0, 'battlefield', S), fish = creature(t, 0, 'Fish', 1, 3, 'Creature — Merfolk'), kith = creature(t, 1, 'Kith', 1, 3, 'Creature — Kithkin Soldier'), dry = creature(t, 0, 'Dry', 1, 3, 'Creature — Merfolk'), bear = creature(t, 0, 'Bear');
  fish.tapped = kith.tapped = bear.tapped = true;
  let offered = [];
  activate(t, me, /Prevent/, d => { if (d.options?.some(o => o.id === fish.instanceId)) { offered = d.options.map(o => o.id); return fish.instanceId; } return undefined; });
  check('only tapped Merfolk or Kithkin are offered', offered.length === 2 && offered.includes(kith.instanceId), `${offered.length}`);
  hurt(t, fish, 2); hurt(t, dry, 1);
  check('the target takes no damage', !fish.damageMarked && dry.damageMarked === 1);
}

section('Hazduhr the Abbot');
{
  const S = sc('Hazduhr the Abbot', '{3}{W}{W}', 'Legendary Creature — Human Cleric', '{X}, {T}: The next X damage that would be dealt this turn to target white creature you control is dealt to Hazduhr instead.', { p: '2', t: '5' }); auto(S);
  const t = base(); main(t); mana(t);
  const h = mk(t, 0, 'battlefield', S), w = creature(t, 0, 'W', 2, 5, 'Creature — Bear', { colors: ['W'] });
  activate(t, h, /next X/, both(answer(['number'], 2), pickId(w.instanceId)));
  hurt(t, w, 3);
  check('2 of the 3 damage goes to Hazduhr', w.damageMarked === 1 && h.damageMarked === 2, `${w.damageMarked} ${h.damageMarked}`);
}

section('Temper');
{
  const S = sc('Temper', '{X}{1}{W}', 'Instant', 'Prevent the next X damage that would be dealt to target creature this turn. For each 1 damage prevented this way, put a +1/+1 counter on that creature.'); auto(S);
  const t = base(); main(t); const a = creature(t, 0, 'A', 2, 6);
  cast(t, S, both(answer(['number'], 3), pickId(a.instanceId)));
  hurt(t, a, 5);
  check('3 prevented, three counters, 2 damage', a.damageMarked === 2 && a.counters['+1/+1'] === 3, `${a.damageMarked} ${a.counters?.['+1/+1']}`);
}

section('Sewers of Estark');
{
  const S = sc('Sewers of Estark', '{2}{B}{B}', 'Instant', "Choose target creature. If it's attacking, it can't be blocked this turn. If it's blocking, prevent all combat damage that would be dealt this combat by it and each creature it's blocking."); auto(S);
  {
    const t = base(); main(t); const a = creature(t, 0, 'A'); attack(t, [a]);
    cast(t, S, pickId(a.instanceId));
    check('an attacker cannot be blocked', (a.temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked'));
  }
  {
    const t = base(); main(t); const a = creature(t, 1, 'A', 3, 3), mine = creature(t, 0, 'Mine', 2, 2), far = creature(t, 1, 'Far');
    attack(t, [a, far], { [a.instanceId]: [mine] });
    cast(t, S, pickId(mine.instanceId));
    const shields = (t.game.damagePrevention || []).filter(s => s.b201A);
    check('combat damage from the blocker and the blocked attacker is prevented', shields.length === 2 && shields.every(s => [a.instanceId, mine.instanceId].includes(s.sourceId)) && t.game.combatState.shieldB201A === shields[0].b201A);
    hurt(t, mine, 1, a);
    check('noncombat damage is not prevented', mine.damageMarked === 1);
  }
}

section('Flash Conscription');
{
  const S = sc('Flash Conscription', '{5}{R}', 'Instant', 'Untap target creature and gain control of it until end of turn. That creature gains haste until end of turn. If {W} was spent to cast this spell, the creature gains "Whenever this creature deals combat damage, you gain that much life" until end of turn.'); auto(S);
  for (const white of [true, false]) {
    const t = base(); main(t); const a = creature(t, 1, 'A', 3, 3); a.tapped = true;
    const c = mk(t, 0, 'hand', S);
    for (const k of white ? ['W', 'R'] : ['R']) t.edit({ kind: 'mana', playerId: pid(t, 0), color: k, delta: k === 'W' ? 1 : white ? 5 : 6 });
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pickId(a.instanceId));
    const L = life(t);
    check('borrowed, untapped', r.ok && has(bf(t, 0), a) && !a.tapped, r.error);
    fire(t, { type: 'combat-damage-player', sourceId: a.instanceId, controllerId: pid(t, 0), playerId: opp(t), amount: 3 });
    fire(t, { type: 'combat-damage-dealt', sourceId: a.instanceId, controllerId: pid(t, 0), amount: 3 });
    check(white ? '{W} spent: its combat damage gains you that much life' : 'no {W}: no life', life(t) === L + (white ? 3 : 0), `${life(t) - L}`);
  }
}

section('Taste of Paradise');
{
  const S = sc('Taste of Paradise', '{3}{G}', 'Sorcery', 'As an additional cost to cast this spell, you may pay {1}{G} any number of times.\nYou gain 3 life plus an additional 3 life for each additional {1}{G} you paid.'); auto(S);
  for (const n of [0, 2]) {
    const t = base(); main(t); const L = life(t), c = mk(t, 0, 'hand', S);
    t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'G', delta: 10 });
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, answer(['number'], n));
    check(`paid ${n} times: gain ${3 + 3 * n}, mana spent ${4 + 2 * n}`, r.ok && life(t) === L + 3 + 3 * n && t.P(0).mana.floating.G === 6 - 2 * n, `${r.error} ${life(t) - L} ${JSON.stringify(t.P(0).mana.floating)}`);
  }
}

section('Lost Order of Jarkeld');
{
  const S = sc('Lost Order of Jarkeld', '{2}{W}{W}', 'Creature — Human Knight', "As this creature enters, choose an opponent.\nLost Order of Jarkeld's power and toughness are each equal to 1 plus the number of creatures the chosen player controls.", { p: '1+*', t: '1+*' }); auto(S);
  const t = base(); main(t); creature(t, 0, 'Mine'); creature(t, 1, 'X'); creature(t, 1, 'Y'); perm(t, 1, 'Rock', 'Artifact', '');
  const { c } = cast(t, S);
  const knight = bf(t, 0).find(x => x.instanceId === c.instanceId), size = () => [effectivePower(knight, definitionFor(t.game, knight), t.game), effectiveToughness(knight, definitionFor(t.game, knight), t.game)];
  check('the chosen opponent is remembered', knight?.chosenPlayerId === opp(t));
  check('1 plus their two creatures', size().join() === '3,3', size().join());
  creature(t, 1, 'Z');
  check('it grows with them', size().join() === '4,4', size().join());
}

section('Sealed Fate');
{
  const S = sc('Sealed Fate', '{X}{U}{B}', 'Sorcery', "Look at the top X cards of target opponent's library. Exile one of those cards and put the rest back on top of that player's library in any order."); auto(S);
  const t = base(); main(t);
  const [a, b, c, d] = top(t, 1, [BEAR('One'), BEAR('Two'), BEAR('Three'), BEAR('Four')]);
  cast(t, S, both(answer(['number'], 3), answer(['choose-many'], [b.instanceId]), d2 => (d2.kind === 'arrange' ? { top: [c.instanceId, a.instanceId], bottom: [] } : undefined), pickId(opp(t))));
  check('one is exiled', has(t.P(1).deck.exile, b));
  check('the rest are back on top in the chosen order', lib(t, 1).slice(0, 3).map(x => x.instanceId).join() === [c, a, d].map(x => x.instanceId).join(), lib(t, 1).slice(0, 3).map(x => def(t, x)).join());
}

section('Errant Minion');
{
  const S = sc('Errant Minion', '{2}{U}', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player may pay any amount of mana. This Aura deals 2 damage to that player. Prevent X of that damage, where X is the amount of mana that player paid this way."); auto(S);
  for (const paid of [0, 1, 2]) {
    const t = base(); main(t);
    const host = creature(t, 1, 'Host'), aura = mk(t, 0, 'battlefield', S); aura.attachedTo = host.instanceId; mana(t, 1); step(t, 1);
    const L = life(t, 1), M = life(t, 0); let who = null;
    fire(t, { type: 'upkeep', playerId: opp(t), controllerId: opp(t) }, d => { if (d.kind === 'number') { who = d.playerId; return paid; } return undefined; });
    check(`its creature's controller pays ${paid}: takes ${2 - paid}`, who === opp(t) && life(t, 1) === L - (2 - paid) && life(t) === M, `${who === opp(t)} ${L - life(t, 1)}`);
  }
}

section('Preferred Selection');
{
  const S = sc('Preferred Selection', '{2}{G}{G}', 'Enchantment', "At the beginning of your upkeep, look at the top two cards of your library. You may sacrifice this enchantment and pay {2}{G}{G}. If you do, put one of those cards into your hand. If you don't, put one of those cards on the bottom of your library."); auto(S);
  for (const pay of [true, false]) {
    const t = base(); main(t); const src = mk(t, 0, 'battlefield', S); mana(t);
    const [a, b] = top(t, 0, [BEAR('One'), BEAR('Two')]);
    fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, both(answer(['confirm'], pay), pickId(b.instanceId)));
    if (pay) check('paid: sacrificed, chosen card to hand, other stays on top', has(gy(t, 0), src) && inHand(t, 0, b) && lib(t)[0].instanceId === a.instanceId);
    else check('not paid: chosen card goes to the bottom', has(bf(t, 0), src) && !inHand(t, 0, b) && lib(t)[lib(t).length - 1].instanceId === b.instanceId && lib(t)[0].instanceId === a.instanceId);
  }
}

section('Wand of Ith');
{
  const S = sc('Wand of Ith', '{4}', 'Artifact', "{3}, {T}: Target player reveals a card at random from their hand. If it's a land card, that player discards it unless they pay 1 life. If it isn't a land card, the player discards it unless they pay life equal to its mana value. Activate only during your turn."); auto(S);
  for (const [card2, cost] of [[LAND(), 1], [sc('Big', '{5}', 'Creature — Bear', '', { p: '2', t: '2', cmc: 5 }), 5]]) for (const pay of [true, false]) {
    const t = base(); main(t); mana(t);
    const wand = mk(t, 0, 'battlefield', S), h = mk(t, 1, 'hand', card2); const L = life(t, 1); let who = null;
    activate(t, wand, /reveals/, both(d => { if (d.kind === 'confirm') { who = d.playerId; return pay; } return undefined; }, pickId(opp(t))));
    check(`${def(t, h)}: ${pay ? `pays ${cost} and keeps it` : 'discards it'}`, who === opp(t) && (pay ? inHand(t, 1, h) && life(t, 1) === L - cost : has(gy(t, 1), h) && life(t, 1) === L), `${L - life(t, 1)}`);
  }
}

done();
