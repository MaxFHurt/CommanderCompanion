// Phase 14 batch 66 (agent A): Teamwork (optional additional cost + "cast using teamwork" wordings), and the single-card readers of effects-b176A.js.
//   node tests/node/b299.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(7);
import { effectivePower } from '../../src/engine/combat.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { compileEffectText, applyEffects } from '../../src/engine/effects.js';
import { castText } from '../../src/game/ops.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';
import { extraCosts } from '../../src/game/casting.js';


const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const tough = (t, c) => effectiveToughness(c, withOverlay(c, def(t, c)), t.game);
const require_lock = t => t.P(0).lifeLocked && t.P(0).lifeLockedTurn === t.game.turnNumber;
const d0 = c => (c && c.instanceId);
const has = (t, c, k) => cardHasKeyword(c, def(t, c), k, t.game);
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


const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const TW = 'Teamwork 3 (As an additional cost to cast this spell, you may tap any number of creatures you control with total power 3 or more.)\n';

section('teamwork: text before and after the cost is paid');
{
  const base = TW + 'You gain 3 life. If this spell was cast using teamwork, draw a card.';
  check('teamwork cost is read from the keyword line', extraCosts({ oracleText: base }).teamwork === '3');
  check('not paid: only the plain sentence', castText(base) === 'You gain 3 life.', castText(base));
  check('paid: the teamwork sentence is kept', castText(base, { teamwork: true }) === 'You gain 3 life. Draw a card.', castText(base, { teamwork: true }));
  const modal = TW + 'Choose one. If this spell was cast using teamwork, choose both instead.\n• You gain 2 life.\n• Draw a card.';
  check('modal: choose one / choose two', /^Choose one/.test(castText(modal)) && /^Choose two/.test(castText(modal, { teamwork: true })), castText(modal, { teamwork: true }));
  const suffix = TW + 'Target creature gets +2/+2 until end of turn. Also put a +1/+1 counter on that creature if this spell was cast using teamwork.';
  check('suffix form: dropped when not paid', !/counter/.test(castText(suffix)), castText(suffix));
}

{
  const heli = 'If this spell was cast using teamwork, it deals 4 damage to that creature instead.';
  const hs = TW + 'Helicarrier Strike deals 2 damage to target attacking or blocking creature. ' + heli;
  check('Helicarrier Strike: only the amount changes, the target stays', castText(hs) === 'Helicarrier Strike deals 2 damage to target attacking or blocking creature.' && castText(hs, { teamwork: true }) === 'Helicarrier Strike deals 4 damage to target attacking or blocking creature.', castText(hs, { teamwork: true }));
  const tl = TW + 'Draw three cards. Then discard a card unless this spell was cast using teamwork.';
  check('Timeline Inquiry: discard only when teamwork was not used', /discard a card/.test(castText(tl)) && !/discard/.test(castText(tl, { teamwork: true })), castText(tl));
  const ws = 'Counter target spell unless its controller pays {2}. Counter that spell unless its controller pays {4} instead if this spell was cast using teamwork.';
  check('We Say Thee Nay!: pays {2}, or {4} with teamwork', castText(TW + ws) === 'Counter target spell unless its controller pays {2}.' && castText(TW + ws, { teamwork: true }) === 'Counter target spell unless its controller pays {4}.', castText(TW + ws, { teamwork: true }));
  const cruel = 'Exile target creature with mana value 3 or less. If this spell was cast using teamwork, instead exile target creature and you gain 3 life.';
  const rc = comp(castText(TW + cruel, { teamwork: true }), 'Cruel Alliance');
  check('Cruel Alliance with teamwork: any creature, and 3 life', rc.supported && rc.effects.some(e => e.kind === 'life') && !/mana value/.test(rc.requirements[0].scope), JSON.stringify(rc.requirements));
  const rb = comp(castText(TW + 'Repulsor Blast deals 5 damage to target creature. If this spell was cast using teamwork, it also deals 2 damage to that creature\'s controller.', { teamwork: true }), 'Repulsor Blast');
  check('Repulsor Blast with teamwork: 5 to the creature and 2 to its controller', rb.supported && rb.effects.filter(e => e.kind === 'damage').map(e => e.amount).join() === '5,2', JSON.stringify(rb.effects));
}

section('teamwork: cast through the game');
let uidN = 0;
function body(t, name, power, i = 0) {   // a creature with its own definition (lands share one)
  const g = t.give(i, name, 'battlefield'), c = t.P(i).deck.battlefield.find(x => x.instanceId === g.instanceId) || g;
  const id = `b299-def-${++uidN}`; t.game.cardDefinitions[id] = { ...t.game.cardDefinitions[c.definitionId], definitionId: id, typeLine: 'Creature — Bear', power: String(power), toughness: '2', oracleText: '' };
  c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0; return c;
}
function gain(t, picks, text) {
  const a = body(t, 'Forest', 2), b = body(t, 'Island', 1), c = body(t, 'Forest', 1);
  t.P(0).life = 20; const h0 = t.P(0).deck.hand.length;
  const seen = cast(t, 'Opt', text, picks(a, b, c), { power: null });
  return { a, b, c, seen, life: t.P(0).life, hand: t.P(0).deck.hand.length - h0 };
}
const TEXT = TW + 'You gain 3 life. If this spell was cast using teamwork, draw a card.';
{
  const t = setup();
  const r = gain(t, (a, b) => [[d => d.key.includes('teamwork'), () => [a.instanceId, b.instanceId]]], TEXT);
  check('teamwork paid (2+1 power): both tapped, 3 life and a card drawn', r.a.tapped && r.b.tapped && !r.c.tapped && r.life === 23 && r.hand === 1, JSON.stringify([r.a.tapped, r.b.tapped, r.life, r.hand]));
}
{
  const t = setup();
  const r = gain(t, () => [], TEXT);
  check('teamwork declined: nothing tapped, only the life gain', !r.a.tapped && !r.b.tapped && r.life === 23 && r.seen.some(d => d.key.includes('teamwork')), JSON.stringify([r.a.tapped, r.life]));
  check('declined: no card drawn', r.hand === 0, String(r.hand));
  const hand = r.hand;
  const t2 = setup();
  const r2 = gain(t2, (a, b) => [[d => d.key.includes('teamwork'), () => [a.instanceId, b.instanceId]]], TEXT);
  check('paying draws one more card than declining', r2.hand === hand + 1, `${hand} vs ${r2.hand}`);
}
{
  const t = setup();
  const r = gain(t, (a, b, c) => [[d => d.key.includes('teamwork'), () => [b.instanceId, c.instanceId]]], TEXT);   // total power 2 < 3
  check('too little power: the cost is not paid (nothing tapped, no teamwork)', !r.b.tapped && !r.c.tapped, JSON.stringify([r.b.tapped, r.c.tapped]));
}
{
  // modal "choose both instead": declined = one mode; paid = both modes
  const MODAL = TW + 'Choose one. If this spell was cast using teamwork, choose both instead.\n• You gain 4 life.\n• Draw a card.';
  const t = setup();
  const r = gain(t, (a, b) => [[d => d.key.includes('teamwork'), () => [a.instanceId, b.instanceId]], [d => d.kind === 'choose-many' && !d.key.includes('teamwork'), d => d.options.slice(0, 2).map(o => o.id)]], MODAL);
  check('modal spell cast using teamwork: both modes happen (4 life and a card)', r.life === 24 && r.hand === 1, JSON.stringify([r.life, r.hand, r.seen.map(d => d.key)]));
}
{
  const MODAL = TW + 'Choose one. If this spell was cast using teamwork, choose both instead.\n• You gain 4 life.\n• Draw a card.';
  const t = setup();
  const r = gain(t, () => [[d => d.key.includes('modes'), d => [d.options[0].id]]], MODAL);
  check('modal spell cast without teamwork: one mode only', r.life === 24 && r.hand === 0, JSON.stringify([r.life, r.hand]));
}

section('Allied Assault (party count as X, up to two targets)');
{
  const t = setup();
  const mkT = (name, types, p) => { const c = body(t, name, p); t.game.cardDefinitions[c.definitionId].typeLine = `Creature — ${types}`; return c; };
  const a = mkT('Forest', 'Human Cleric', 1), b = mkT('Island', 'Elf Rogue', 1), c3 = mkT('Forest', 'Human Cleric', 1), d = mkT('Island', 'Goblin', 1);
  const r = comp('Up to two target creatures each get +X/+X until end of turn, where X is the number of creatures in your party.', 'Allied Assault');
  check('compiles with a 0-2 multi-target', r.supported && r.requirements[0].min === 0 && r.requirements[0].max === 2, JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [a.instanceId, d.instanceId] });
  const pw = c => effectivePower(c, withOverlay(c, def(t, c)), t.game);
  check('party = Cleric + Rogue = 2 (the second Cleric does not count): both targets get +2/+2', pw(a) === 3 && pw(d) === 3 && pw(b) === 1 && pw(c3) === 1, JSON.stringify([pw(a), pw(d), pw(b), pw(c3)]));
  const t2 = setup(); const e = body(t2, 'Forest', 1);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, multi0: [e.instanceId] });
  check('no party members: X = 0, nothing changes', effectivePower(e, withOverlay(e, def(t2, e)), t2.game) === 1);
}

section("Vortex Elemental (this creature and its blockers go back and the libraries are shuffled)");
{
  const t = setup();
  const vortex = body(t, 'Forest', 2), blk = body(t, 'Island', 1, 1), other = body(t, 'Island', 1, 1);
  const r = comp("Put this creature and each creature blocking or blocked by it on top of their owners' libraries, then those players shuffle.", 'Vortex Elemental');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b176A-vortex', JSON.stringify(r));
  t.game.combatState = { attackers: [{ instanceId: vortex.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [vortex.instanceId]: { assignments: [{ attackerId: vortex.instanceId, blockerId: blk.instanceId }] } } };
  const l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: vortex.instanceId });
  const inLib = (i, c) => t.P(i).deck.remainingLibrary.some(x => x.instanceId === c.instanceId);
  check('this creature and the creature blocking it are in their owners\' libraries', inLib(0, vortex) && inLib(1, blk) && t.P(0).deck.remainingLibrary.length === l0 + 1 && t.P(1).deck.remainingLibrary.length === l1 + 1);
  check('an unrelated creature stays', t.P(1).deck.battlefield.some(x => x.instanceId === other.instanceId));
}

section("Puca's Eye (becomes the chosen color)");
{
  const t = setup();
  const eye = body(t, 'Forest', 0); t.game.cardDefinitions[eye.definitionId].typeLine = 'Artifact'; t.game.cardDefinitions[eye.definitionId].colors = [];
  const r = comp('Draw a card, then choose a color. This artifact becomes the chosen color.', "Puca's Eye");
  check('compiles with a color question', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'color', JSON.stringify(r.requirements));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: eye.instanceId, color0: 'U' });
  const cols = () => withOverlay(eye, def(t, eye)).colors;
  check('draws a card and is blue', t.P(0).deck.hand.length === h0 + 1 && cols().length === 1 && cols()[0] === 'U', JSON.stringify(cols()));
  t.game.turnNumber += 3; for (const c of t.P(0).deck.battlefield) c.temporaryEffects = (c.temporaryEffects || []).filter(e => e.expires !== 'cleanup');
  check('it stays blue later (not only until end of turn)', cols()[0] === 'U');
}

section("Puca's Eye second ability: five colors among your permanents");
{
  const t = setup();
  const eye = body(t, 'Forest', 0); t.game.cardDefinitions[eye.definitionId].typeLine = 'Artifact'; t.game.cardDefinitions[eye.definitionId].colors = [];
  const ab = { id: 'x', text: '{3}, {T}: Draw a card. Activate only if there are five colors among permanents you control.' };
  const why = () => activationOnlyReasonB64R(t.game, t.P(0), eye, ab, t.game.cardDefinitions[eye.definitionId]);
  check('no colors: refused', !!why(), String(why()));
  for (const col of ['W', 'U', 'B', 'R']) { const c = body(t, 'Island', 1); t.game.cardDefinitions[c.definitionId].colors = [col]; }
  check('four colors: still refused', !!why(), String(why()));
  const g = body(t, 'Forest', 1); t.game.cardDefinitions[g.definitionId].colors = ['G'];
  check('five colors: allowed', why() === null, String(why()));
}

section('Remorseless Punishment (the opponent answers two rounds)');
{
  const mkOpp = () => {
    const t = setup(); t.P(0).life = 20; t.P(1).life = 20;
    const cs = [body(t, 'Forest', 2, 1), body(t, 'Island', 2, 1)];
    for (let i = 0; i < 3; i++) t.give(1, 'Forest', 'hand');
    return { t, cs };
  };
  const TEXT = 'Target opponent loses 5 life unless that player discards two cards or sacrifices a creature or planeswalker of their choice. Repeat this process once.';
  { // discard two, then sacrifice a creature: no life lost
    const { t, cs } = mkOpp();
    const hand = t.P(1).deck.hand.map(c => c.instanceId);
    cast(t, 'Opt', TEXT, [[d => d.key.endsWith(':0') && d.playerId === t.P(1).playerId, () => 'discard'], [d => d.key.endsWith(':0:disc'), () => hand.slice(0, 2)], [d => d.key.endsWith(':1') && d.playerId === t.P(1).playerId, () => 'sacrifice'], [d => d.key.endsWith(':1:sac'), () => cs[0].instanceId]]);
    check('round 1 discard two, round 2 sacrifice: no life lost, 1 card left in hand, one creature gone', t.P(1).life === 20 && t.P(1).deck.hand.length === 1 && !t.P(1).deck.battlefield.some(x => x.instanceId === cs[0].instanceId) && t.P(1).deck.battlefield.some(x => x.instanceId === cs[1].instanceId), JSON.stringify([t.P(1).life, t.P(1).deck.hand.length]));
  }
  { // refuse both: loses 10
    const { t } = mkOpp();
    cast(t, 'Opt', TEXT, [[d => d.playerId === t.P(1).playerId && /:[01]$/.test(d.key) && d.key.includes('punish'), () => 'life']]);
    check('declining both rounds: loses 5 twice', t.P(1).life === 10, String(t.P(1).life));
  }
  { // the second round cannot reuse the first sacrifice
    const { t, cs } = mkOpp();
    const seen = cast(t, 'Opt', TEXT, [[d => d.playerId === t.P(1).playerId && d.key.endsWith(':0'), () => 'sacrifice'], [d => d.key.endsWith(':0:sac'), () => cs[0].instanceId], [d => d.key.endsWith(':1'), () => 'life']]);
    check('the creature sacrificed in round 1 is not offered again in round 2', !seen.some(d => d.key.endsWith(':1:sac')) || !seen.find(d => d.key.endsWith(':1:sac')).options.some(o => o.id === cs[0].instanceId) && t.P(1).life === 15, String(t.P(1).life));
  }
}
done();
