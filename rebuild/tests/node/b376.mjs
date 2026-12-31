// Phase 14 batch 90 C: by-hand cards from the popularity list, each played through the real game.   node tests/node/b376.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(376);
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
  const d = scryfallToDefinition(scry), id = `b376-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b376);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b376 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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

section('Fatigue, Ember Gale, Structural Collapse, Dissension in the Ranks');
{
  const S = sc('Fatigue', '{1}{U}', 'Sorcery', 'Target player skips their next draw step.'); auto(S);
  const t = base(); main(t); cast(t, S, pickId(opp(t)));
  check('the chosen player will skip a draw step', t.P(1).skipNextDraw === 1 && !t.P(0).skipNextDraw, `${t.P(1).skipNextDraw}`);
}
{
  const S = sc('Ember Gale', '{3}{R}', 'Sorcery', "Creatures target player controls can't block this turn. Ember Gale deals 1 damage to each white and/or blue creature that player controls."); auto(S);
  const t = base(); main(t);
  const w = creature(t, 1, 'W', 2, 2, 'Creature — Bear', { colors: ['W'] }), g = creature(t, 1, 'G', 2, 2, 'Creature — Bear', { colors: ['G'] }), mine = creature(t, 0, 'U', 2, 2, 'Creature — Bear', { colors: ['U'] });
  cast(t, S, pickId(opp(t)));
  check('white creature of that player damaged, others not', w.damageMarked === 1 && !(g.damageMarked) && !mine.damageMarked, `${w.damageMarked} ${g.damageMarked} ${mine.damageMarked}`);
}
{
  const S = sc('Structural Collapse', '{5}{R}', 'Sorcery', 'Target player sacrifices an artifact and a land of their choice. Structural Collapse deals 2 damage to that player.'); auto(S);
  const t = base(); main(t);
  const a = perm(t, 1, 'Trinket', 'Artifact', ''), l = perm(t, 1, 'Isle', 'Land', ''), mine = perm(t, 0, 'Mine', 'Artifact', ''), L = life(t, 1);
  cast(t, S, pickId(opp(t)));
  check('artifact and land sacrificed, 2 damage', has(gy(t, 1), a) && has(gy(t, 1), l) && has(bf(t, 0), mine) && life(t, 1) === L - 2, `${life(t, 1)}`);
}
{
  const S = sc('Dissension in the Ranks', '{3}{R}{R}', 'Instant', 'Target blocking creature fights another target blocking creature.'); auto(S);
  const t = base(); main(t);
  const a = creature(t, 1, 'A', 2, 2), b = creature(t, 1, 'B', 3, 3), c = creature(t, 1, 'C', 5, 5), x = creature(t, 0, 'X', 1, 9);
  t.game.combatState = { attackers: [{ instanceId: x.instanceId, defenderId: opp(t) }], blocks: { [x.instanceId]: { assignments: [{ blockerId: a.instanceId }, { blockerId: b.instanceId }] } } };
  cast(t, S, pickers(a.instanceId));
  check('the two blockers fight; the non-blocker is left alone', has(gy(t, 1), a) && b.damageMarked === 2 && !(c.damageMarked), `${b.damageMarked} ${c.damageMarked}`);
}

section('Redeem, Waylay, Growth Cycle');
{
  const S = sc('Redeem', '{1}{W}', 'Instant', 'Prevent all damage that would be dealt this turn to up to two target creatures.'); auto(S);
  const t = base(); main(t);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C');
  cast(t, S, pickers(a.instanceId, b.instanceId));
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 1 }], { x: a.instanceId });
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 1 }], { x: b.instanceId });
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 1 }], { x: c.instanceId });
  check('the two targets take no damage, the third does', !(a.damageMarked) && !(b.damageMarked) && c.damageMarked === 1, `${a.damageMarked} ${b.damageMarked} ${c.damageMarked}`);
}
{
  const S = sc('Waylay', '{2}{W}', 'Instant', 'Create three 2/2 white Knight creature tokens. Exile them at the beginning of the next cleanup step.'); auto(S);
  const t = base(); main(t); const old = creature(t, 0, 'Old');
  cast(t, S);
  check('three Knights', named(t, 0, 'Knight').length === 3, `${named(t, 0, 'Knight').length}`);
  t.game.phase = 'end-step'; settle(t); t.autoPass = true;
  for (let n = 0; n < 40 && named(t, 0, 'Knight').length; n++) { const d = t.decision(); if (d) { t.answer(d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.options?.[0]?.id ?? true); continue; } t.game.flow.priority ||= {}; if (!t.game.flow.priority.holderId) t.game.flow.priority = { holderId: t.game.activePlayerId, passed: [] }; t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' }); }
  check('exiled at the cleanup step; other creatures stay', !named(t, 0, 'Knight').length && has(bf(t, 0), old), `${named(t, 0, 'Knight').length} ${t.game.phase}`);
}
{
  const S = sc('Growth Cycle', '{1}{G}', 'Instant', 'Target creature gets +3/+3 until end of turn. It gets an additional +2/+2 until end of turn for each card named Growth Cycle in your graveyard.'); auto(S);
  const t = base(); main(t); const a = creature(t, 0, 'A');
  cast(t, S, pickId(a.instanceId));
  check('no copies in the graveyard: +3/+3', effectivePower(a, definitionFor(t.game, a), t.game) === 5, `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
  cast(t, S, pickId(a.instanceId));
  check('one copy in the graveyard: +5/+5 more', effectivePower(a, definitionFor(t.game, a), t.game) === 10, `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
}

section('Impelled Giant, Keldon Battlewagon');
{
  const S = sc('Impelled Giant', '{4}{R}{R}', 'Creature — Giant Warrior', 'Trample\nTap an untapped red creature you control other than this creature: This creature gets +X/+0 until end of turn, where X is the power of the creature tapped this way.', { p: '3', t: '3', colors: ['R'] }); auto(S);
  const t = base(); main(t); let g = mk(t, 0, 'battlefield', S);
  check('no other red creature: refused', !activate(t, g, /Tap an untapped/).ok);
  const green = creature(t, 0, 'G', 7, 7, 'Creature — Bear', { colors: ['G'] }), red = creature(t, 0, 'R', 4, 4, 'Creature — Bear', { colors: ['R'] });
  g = bf(t, 0).find(x => x.instanceId === g.instanceId);
  const r = activate(t, g, /Tap an untapped/);
  check(`taps the red creature, +4/+0`, r.ok && red.tapped && !green.tapped && !g.tapped && effectivePower(g, definitionFor(t.game, g), t.game) === 7, `${r.error} ${red.tapped} ${green.tapped} ${effectivePower(g, definitionFor(t.game, g), t.game)} ${JSON.stringify(abilityRows(t.game, t.P(0), g).map(x => [x.ability.cost, x.ability.effect]))} ${JSON.stringify(g.temporaryEffects)}`);
}
{
  const S = sc('Keldon Battlewagon', '{5}', 'Artifact Creature — Juggernaut', "Trample\nThis creature can't block.\nWhen this creature attacks, sacrifice it at end of combat.\nTap an untapped creature you control: This creature gets +X/+0 until end of turn, where X is the power of the creature tapped this way.", { p: '0', t: '3' }); auto(S);
  const t = base(); main(t); const w = mk(t, 0, 'battlefield', S), c = creature(t, 0, 'C', 6, 6);
  const r = activate(t, w, /Tap an untapped/, pickId(c.instanceId));
  check('+6/+0 and the creature is tapped', r.ok && c.tapped && effectivePower(w, definitionFor(t.game, w), t.game) === 6, `${r.error} ${effectivePower(w, definitionFor(t.game, w), t.game)}`);
}

section("Karona's Zealot, Pretender's Claim");
{
  const S = sc("Karona's Zealot", '{4}{W}', 'Creature — Human Cleric', 'Morph {3}{W}{W}\nWhen this creature is turned face up, all damage that would be dealt to it this turn is dealt to target creature instead.', { p: '2', t: '5' }); auto(S);
  const t = base(); main(t); const z = mk(t, 0, 'battlefield', S), v = creature(t, 1, 'V', 9, 9);
  const r = comp('all damage that would be dealt to it this turn is dealt to target creature instead.', "Karona's Zealot");
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: z.instanceId, targetDestB200C: v.instanceId });
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 3 }], { x: z.instanceId }); settle(t);
  check('the damage goes to the target instead', !(z.damageMarked) && v.damageMarked === 3, `${z.damageMarked} ${v.damageMarked}`);
}
{
  const S = sc("Pretender's Claim", '{1}{B}', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes blocked, tap all lands defending player controls.'); auto(S);
  const t = base(); main(t); const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'), aura = mk(t, 0, 'battlefield', S); aura.attachedTo = a.instanceId;
  const l = perm(t, 1, 'Isle', 'Land', ''), mine = perm(t, 0, 'Isle2', 'Land', '');
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: opp(t) }], blocks: { [a.instanceId]: { assignments: [{ blockerId: b.instanceId }] } } };
  fire(t, { type: 'blocks', blockerId: b.instanceId, attackerId: a.instanceId, sourceId: b.instanceId, controllerId: opp(t) });
  check("the defending player's lands are tapped, not mine", l.tapped && !mine.tapped, `${l.tapped} ${mine.tapped}`);
}

section('Rune of Protection: Lands, Charm Peddler, Circle of Solace');
{
  const S = sc('Rune of Protection: Lands', '{1}{W}', 'Enchantment', '{W}: The next time a land source of your choice would deal damage to you this turn, prevent that damage.\nCycling {2}'); auto(S);
  const t = base(); main(t); const rune = mk(t, 0, 'battlefield', S), land = perm(t, 1, 'Spikes', 'Land', ''), bear = creature(t, 1, 'B'); mana(t);
  const r = activate(t, rune, /next time/, pickId(land.instanceId));
  const L = life(t);
  check('only lands are offered', r.ok && asked.some(d => d.options?.some(o => o.id === land.instanceId) && !d.options.some(o => o.id === bear.instanceId)), r.error);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 3 }], { x: pid(t, 0), sourceId: land.instanceId });
  check("that land's damage is prevented once", life(t) === L, `${life(t)}`);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 3 }], { x: pid(t, 0), sourceId: land.instanceId });
  check('the next one is not', life(t) === L - 3, `${life(t)}`);
}
{
  const S = sc('Charm Peddler', '{W}', 'Creature — Human Spellshaper', '{W}, {T}, Discard a card: The next time a source of your choice would deal damage to target creature this turn, prevent that damage.', { p: '1', t: '1' }); auto(S);
  const t = base(); main(t); const p = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A', 2, 9), src = creature(t, 1, 'S'); const junk = mk(t, 0, 'hand', BEAR('Junk')); mana(t);
  const r = activate(t, p, /next time/, d => (/source/i.test(d.prompt) ? src.instanceId : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('activated, card discarded', r.ok && p.tapped && has(gy(t), junk), r.error);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: a.instanceId, sourceId: src.instanceId });
  check('damage from the chosen source to the target is prevented', !(a.damageMarked), `${a.damageMarked}`);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: a.instanceId, sourceId: src.instanceId });
  check('only once', a.damageMarked === 2, `${a.damageMarked} ${JSON.stringify(t.game.damagePrevention)}`);
}
{
  const S = sc('Circle of Solace', '{3}{W}', 'Enchantment', 'As this enchantment enters, choose a creature type.\n{1}{W}: The next time a creature of the chosen type would deal damage to you this turn, prevent that damage.'); auto(S);
  const t = base(); main(t); const circle = mk(t, 0, 'battlefield', S); circle.chosenCreatureType = 'Goblin';
  const elf = creature(t, 1, 'Elf', 1, 1, 'Creature — Elf'), gob = creature(t, 1, 'Gob', 1, 1, 'Creature — Goblin'); mana(t);
  const r = activate(t, circle, /next time/), L = life(t);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: pid(t, 0), sourceId: elf.instanceId });
  check('another type still hurts', r.ok && life(t) === L - 2, `${r.error} ${life(t)}`);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: pid(t, 0), sourceId: gob.instanceId });
  check('the chosen type is prevented', life(t) === L - 2, `${life(t)}`);
}

section('Lightning Surge');
{
  const S = sc('Lightning Surge', '{3}{R}{R}', 'Sorcery', "Lightning Surge deals 4 damage to any target.\nThreshold — If there are seven or more cards in your graveyard, instead Lightning Surge deals 6 damage to that permanent or player and the damage can't be prevented.\nFlashback {5}{R}{R}"); auto(S);
  for (const [n, want] of [[0, 4], [7, 6]]) {
    const t = base(); main(t); for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', BEAR(`g${i}`));
    t.game.damagePrevention = [{ targetId: opp(t), amount: 1, expires: 'cleanup' }];
    const L = life(t, 1); cast(t, S, pickId(opp(t)));
    check(`${n} cards in graveyard: ${n ? '6, unpreventable' : '4, shield applies'}`, life(t, 1) === L - (n ? want : want - 1) && t.game.unpreventableTurn !== t.game.turnNumber, `${L - life(t, 1)}`);
  }
}

section('card names: Petra Sphinx, Vexing Arcanix, Magus of the Scroll');
{
  const S = sc('Petra Sphinx', '{2}{W}{W}{W}', 'Creature — Sphinx', "{T}: Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, that player puts it into their hand. If it doesn't, the player puts it into their graveyard.", { p: '3', t: '4' }); auto(S);
  for (const [say, zone] of [['Top Card', 'hand'], ['Nope', 'graveyard']]) {
    const t = base(); main(t); const sp = mk(t, 0, 'battlefield', S); const [c] = top(t, 1, [BEAR('Top Card')]);
    const r = activate(t, sp, /chooses a card name/, d => (d.kind === 'text' ? say : pickId(opp(t))(d)));
    check(`named "${say}": to ${zone}`, r.ok && has(t.P(1).deck[zone], c) && asked.some(d => d.kind === 'text' && d.playerId === opp(t)), r.error);
  }
}
{
  const S = sc('Vexing Arcanix', '{4}', 'Artifact', '{3}, {T}: Target player chooses a card name, then reveals the top card of their library. If that card has the chosen name, that player puts it into their hand. Otherwise, they put it into their graveyard and this artifact deals 2 damage to them.'); auto(S);
  const t = base(); main(t); const v = mk(t, 0, 'battlefield', S); const [c] = top(t, 1, [BEAR('Top Card')]); mana(t); const L = life(t, 1);
  const r = activate(t, v, /chooses a card name/, d => (d.kind === 'text' ? 'Nope' : pickId(opp(t))(d)));
  check('wrong name: graveyard and 2 damage', r.ok && has(gy(t, 1), c) && life(t, 1) === L - 2, `${r.error} ${life(t, 1)}`);
}
{
  const S = sc('Magus of the Scroll', '{R}', 'Creature — Human Wizard', '{3}, {T}: Choose a card name, then reveal a card at random from your hand. If that card has the chosen name, this creature deals 2 damage to any target.', { p: '1', t: '1' }); auto(S);
  for (const [say, dmg] of [['Only Card', 2], ['Nope', 0]]) {
    const t = base(); main(t); const m = mk(t, 0, 'battlefield', S); mk(t, 0, 'hand', BEAR('Only Card')); mana(t); const L = life(t, 1);
    const r = activate(t, m, /Choose a card name/, d => (d.kind === 'text' ? say : pickId(opp(t))(d)));
    check(`named "${say}": ${dmg} damage`, r.ok && life(t, 1) === L - dmg, `${r.error} ${L - life(t, 1)}`);
  }
}

section('Desecrator Hag, Mind Warp, Sink into Takenuma');
{
  const S = sc('Desecrator Hag', '{2}{B}{B}', 'Creature — Hag', 'When this creature enters, return to your hand the creature card in your graveyard with the greatest power. If two or more cards are tied for greatest power, you choose one of them.', { p: '2', t: '2' }); auto(S);
  const t = base(); main(t); const small = mk(t, 0, 'graveyard', BEAR('s')), a = mk(t, 0, 'graveyard', BEAR('a', { p: '5' })), b = mk(t, 0, 'graveyard', BEAR('b', { p: '5' }));
  const h = mk(t, 0, 'battlefield', S); enter(t, h, pickId(b.instanceId));
  check('you pick among the tied biggest', has(t.P(0).deck.hand, b) && has(gy(t), a) && has(gy(t), small) && asked.some(d => d.options?.length === 2), `${asked.length}`);
}
{
  const S = sc('Mind Warp', '{X}{3}{B}', 'Sorcery', "Look at target player's hand and choose X cards from it. That player discards those cards."); auto(S);
  const t = base(); main(t); const cards = ['a', 'b', 'c'].map(n => mk(t, 1, 'hand', BEAR(n)));
  cast(t, S, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' && d.options.some(o => o.id === cards[0].instanceId) ? [cards[0].instanceId, cards[2].instanceId] : pickId(opp(t))(d)));
  check('the caster chooses X=2 cards to discard', has(gy(t, 1), cards[0]) && has(gy(t, 1), cards[2]) && has(t.P(1).deck.hand, cards[1]), `${gy(t, 1).length}`);
}
{
  const S = sc('Sink into Takenuma', '{3}{B}', 'Sorcery — Arcane', "Sweep — Return any number of Swamps you control to their owner's hand. Target player discards a card for each Swamp returned this way."); auto(S);
  const t = base(); main(t); const s1 = perm(t, 0, 'Swamp', 'Basic Land — Swamp', ''), s2 = perm(t, 0, 'Swamp', 'Basic Land — Swamp', ''); const cards = ['a', 'b', 'c'].map(n => mk(t, 1, 'hand', BEAR(n)));
  cast(t, S, d => (d.kind === 'choose-many' && d.options.some(o => o.id === s1.instanceId) ? [s1.instanceId] : d.kind === 'choose-many' && d.options.some(o => o.id === cards[1].instanceId) ? [cards[1].instanceId] : pickId(opp(t))(d)));
  check('one Swamp returned, that player discards one card of their choice', has(t.P(0).deck.hand, s1) && has(bf(t, 0), s2) && has(gy(t, 1), cards[1]) && t.P(1).deck.hand.length === 2 && asked.some(d => d.playerId === opp(t)), `${t.P(1).deck.hand.length}`);
}

section("Planeswalker's Favor, Induce Despair, Icy Prison, Serendib Djinn, Rogue Skycaptain, Illuminate");
{
  const S = sc("Planeswalker's Favor", '{2}{G}', 'Enchantment', "{3}{G}: Target opponent reveals a card at random from their hand. Target creature gets +X/+X until end of turn, where X is the revealed card's mana value."); auto(S);
  const t = base(); main(t); const f = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A'); mk(t, 1, 'hand', card('Big', 'Sorcery', '', { cmc: 5, cost: '{4}{R}' })); mana(t);
  const r = activate(t, f, /reveals/, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : pickId(opp(t))(d)));
  check('+5/+5', r.ok && effectivePower(a, definitionFor(t.game, a), t.game) === 7, `${r.error} ${effectivePower(a, definitionFor(t.game, a), t.game)}`);
}
{
  const S = sc('Induce Despair', '{2}{B}', 'Instant', "As an additional cost to cast this spell, reveal a creature card from your hand.\nTarget creature gets -X/-X until end of turn, where X is the revealed card's mana value."); auto(S);
  const t = base(); main(t); const a = creature(t, 1, 'A', 5, 5); mk(t, 0, 'hand', BEAR('Rev', { cmc: 3, cost: '{2}{G}' }));
  cast(t, S, pickId(a.instanceId));
  check('-3/-3', effectivePower(a, definitionFor(t.game, a), t.game) === 2 && effectiveToughness(a, definitionFor(t.game, a), t.game) === 2, `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
}
{
  const S = sc('Icy Prison', '{U}{U}', 'Enchantment', "When this enchantment enters, exile target creature.\nAt the beginning of your upkeep, sacrifice this enchantment unless any player pays {3}.\nWhen this enchantment leaves the battlefield, return the exiled card to the battlefield under its owner's control."); auto(S);
  for (const pay of [true, false]) {
    const t = base(); main(t); const p = mk(t, 0, 'battlefield', S); mana(t, 1);
    fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.options?.some(o => o.id === 'pay') ? (pay && d.playerId === opp(t) ? 'pay' : 'no') : undefined));
    check(pay ? 'an opponent pays: it stays' : 'nobody pays: sacrificed', has(bf(t, 0), p) === pay, `${has(bf(t, 0), p)}`);
  }
}
{
  const S = sc('Serendib Djinn', '{2}{U}{U}', 'Creature — Djinn', 'Flying\nAt the beginning of your upkeep, sacrifice a land. If you sacrifice an Island this way, this creature deals 3 damage to you.\nWhen you control no lands, sacrifice this creature.', { p: '5', t: '6' }); auto(S);
  for (const [sub, dmg] of [['Island', 3], ['Forest', 0]]) {
    const t = base(); main(t); mk(t, 0, 'battlefield', S); const l = perm(t, 0, sub, `Basic Land — ${sub}`, ''); perm(t, 0, 'Waste', 'Land', ''); const L = life(t);
    fire(t, { type: 'upkeep', playerId: pid(t, 0) }, pickers(l.instanceId));
    check(`${sub} sacrificed: ${dmg} damage`, has(gy(t), l) && life(t) === L - dmg, `${L - life(t)}`);
  }
}
{
  const S = sc('Rogue Skycaptain', '{2}{R}', 'Creature — Human Rogue Mercenary', "Flying\nAt the beginning of your upkeep, put a wage counter on this creature. You may pay {2} for each wage counter on it. If you don't, remove all wage counters from this creature and an opponent gains control of it.", { p: '3', t: '4' }); auto(S);
  for (const pay of [true, false]) {
    const t = base(); main(t); const c = mk(t, 0, 'battlefield', S); mana(t);
    fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.kind === 'confirm' ? pay : undefined));
    const ctl = has(bf(t, 1), c) || c.controllerId === opp(t) ? 1 : 0, now = [...bf(t, 0), ...bf(t, 1)].find(x => x.instanceId === c.instanceId);
    check(pay ? 'paid: kept, 1 wage counter' : 'not paid: an opponent takes it, counters removed', pay ? !ctl && now.counters.wage === 1 : (now.controllerId || pid(t, 0)) === opp(t) && !now.counters.wage, `${ctl} ${JSON.stringify(now.counters)} ${now.controllerId}`);
  }
}
{
  const S = sc('Illuminate', '{X}{R}', 'Sorcery', "Kicker {2}{R} and/or {3}{U}\nIlluminate deals X damage to target creature. If this spell was kicked with its {2}{R} kicker, it deals X damage to that creature's controller. If this spell was kicked with its {3}{U} kicker, you draw X cards."); auto(S);
  for (const yes of [true, false]) {
    const t = base(); main(t); const a = creature(t, 1, 'A', 9, 9), L = life(t, 1), h = hand(t);
    cast(t, S, d => (d.kind === 'number' ? 3 : d.kind === 'confirm' ? yes : d.kind === 'choose-many' ? (yes ? d.options.map(o => o.id) : []) : d.options?.some(o => o.id === 'kick') ? (yes ? 'kick' : 'no') : pickId(a.instanceId)(d)));
    check(yes ? 'both kickers: 3 to creature, 3 to controller, draw 3' : 'unkicked: only the creature', a.damageMarked === 3 && life(t, 1) === L - (yes ? 3 : 0) && hand(t) === h + (yes ? 3 : 0), `${a.damageMarked} ${L - life(t, 1)} ${hand(t) - h} ${asked.map(d => d.kind + ':' + d.prompt).join('|')}`);
  }
}
section('the other lines of these cards');
{
  const S = sc('Circle of Solace', '{3}{W}', 'Enchantment', 'As this enchantment enters, choose a creature type.\n{1}{W}: The next time a creature of the chosen type would deal damage to you this turn, prevent that damage.');
  const t = base(); main(t); const { c } = cast(t, S, d => (d.kind === 'text' ? 'Goblin' : undefined));
  check('the creature type is chosen as it enters', bf(t, 0).find(x => x.instanceId === c.instanceId)?.chosenCreatureType === 'Goblin', JSON.stringify(bf(t, 0).find(x => x.instanceId === c.instanceId)));
}
{
  const S = sc('Serendib Djinn', '{2}{U}{U}', 'Creature — Djinn', 'Flying\nAt the beginning of your upkeep, sacrifice a land. If you sacrifice an Island this way, this creature deals 3 damage to you.\nWhen you control no lands, sacrifice this creature.', { p: '5', t: '6', keywords: ['Flying'] });
  const t = base(); main(t); const d = mk(t, 0, 'battlefield', S); perm(t, 0, 'Waste', 'Land', '');
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('last land sacrificed: the Djinn goes too', has(gy(t), d), `${has(bf(t, 0), d)}`);
}
{
  const S = sc('Icy Prison', '{U}{U}', 'Enchantment', "When this enchantment enters, exile target creature.\nAt the beginning of your upkeep, sacrifice this enchantment unless any player pays {3}.\nWhen this enchantment leaves the battlefield, return the exiled card to the battlefield under its owner's control.");
  const t = base(); main(t); const v = creature(t, 1, 'V'); cast(t, S, pickId(v.instanceId));
  check('exiles the creature', has(t.P(1).deck.exile, v));
  fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.options?.some(o => o.id === 'pay') ? 'no' : undefined));
  check('and it returns when the Prison is sacrificed', has(bf(t, 1), v), `${has(t.P(1).deck.exile, v)}`);
}
done();
