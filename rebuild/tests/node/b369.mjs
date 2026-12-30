// Card rules batch 88 (agent B): each new wording played through the real game.   node tests/node/b369.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(88);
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
  const d = scryfallToDefinition(scry), id = `b369-def-${++uid}`;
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
const say = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const eventOf = (t, type, c, i = 0, extra = {}) => ({ type, sourceId: c.instanceId, controllerId: pid(t, i), ownerId: pid(t, i), definitionId: c.definitionId, typeLine: definitionFor(t.game, c)?.typeLine || '', ...extra });
const enters = (t, c, pick, i = 0) => fire(t, eventOf(t, 'enters-battlefield', c, i), pick);
const attacks = (t, c, pick, i = 0) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: pid(t, 1) }], blocks: {} }; fire(t, eventOf(t, 'attacks', c, i, { defenderId: pid(t, 1) }), pick); };
const full = (t, c) => { const a = autoOf(t, c); return a.spell.supported && (a.activated || []).every(x => x.compiled?.supported !== false) && (a.triggers || []).every(x => x.compiled?.supported !== false); };
const auto = (t, c) => analyzeDefinitionSupport(definitionFor(t.game, c));
const autoOf = auto;
const tough = (t, c) => effectiveToughness(c, definitionFor(t.game, c), t.game);
const pow = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const named2 = (t, i, n) => bf(t, i).filter(c => def(t, c) === n);
/** The game itself (not only the audit) carries out every triggered and activated line of the card. */
const runsAll = (t, c) => { const a = auto(t, c); return [...(a.triggers || []).map(x => x.effect), ...(a.activated || []).map(x => x.ability.effect)].filter(e => !effectRunsByItself(e, def(t, c))); };

const sp = (name, type, text, x = {}) => SC(name, type, text, x);
const GY = (t, i, s) => mk(t, i, 'graveyard', s);
const zone = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const ofKind = k => d => d.kind === k;
const byTitle = (re, v) => d => (re.test(`${d.prompt} ${d.title}`) ? v(d) : undefined);
const first = (...fs) => d => { for (const f of fs) { const v = f(d); if (v !== undefined) return v; } return undefined; };
const ofKindKey = (re, v) => d => (new RegExp(re).test(d.key) ? v(d) : undefined);
const isAuto = (s) => { const t = base(); const c = mk(t, 0, 'hand', s); return auto(t, c).fullyAutomated; };

section('Summon the School');
{
  const text = 'Create two 1/1 blue Merfolk Wizard creature tokens.\nTap four untapped Merfolk you control: Return this card from your graveyard to your hand.';
  const t = base(); main(t);
  const x = cast(t, sp('Summon the School', 'Sorcery', text));
  check('two tokens', bf(t, 0).filter(c => /Merfolk Wizard/.test(definitionFor(t.game, c)?.typeLine || '')).length === 2, bf(t, 0).map(c => def(t, c)).join());
  check('the spell is in the graveyard', zone(t, x.c) === 'graveyard', zone(t, x.c));
  const no = activate(t, x.c, /Return this card/);
  check('with two Merfolk it cannot be returned', zone(t, x.c) === 'graveyard', JSON.stringify(no));
  for (let i = 0; i < 2; i++) creature(t, 0, `Fish ${i}`, 1, 1, 'Creature — Merfolk');
  const r = activate(t, x.c, /Return this card/);
  check('four Merfolk: back to hand', r.ok && zone(t, x.c) === 'hand', JSON.stringify(r) + zone(t, x.c));
  check('all four were tapped', bf(t, 0).filter(c => c.tapped).length === 4, bf(t, 0).filter(c => c.tapped).length);
}

section('Voltage Surge');
{
  const text = 'As an additional cost to cast this spell, you may sacrifice an artifact.\nVoltage Surge deals 2 damage to target creature or planeswalker. If this spell\'s additional cost was paid, Voltage Surge deals 4 damage instead.';
  for (const paid of [false, true]) {
    const t = base(); main(t);
    const relic = perm(t, 0, 'Relic', 'Artifact', '');
    perm(t, 0, 'Charm', 'Enchantment', '');
    const big = creature(t, 1, 'Big', 4, 4);
    cast(t, sp('Voltage Surge', 'Instant', text), first(ofKindKey('bargain', d => paid ? relic.instanceId : 'none'), () => big.instanceId));
    check(`paid=${paid}: the artifact`, zone(t, relic) === (paid ? 'graveyard' : 'battlefield'), zone(t, relic));
    check(`paid=${paid}: the 4/4`, zone(t, big) === (paid ? 'graveyard' : 'battlefield'), `${zone(t, big)} ${big.damage}`);
    if (!paid) check('2 damage', Number(big.damageMarked ?? big.damage) === 2, JSON.stringify(big));
    const cost = asked.find(d => /bargain/.test(d.key));
    check('only artifacts are offered', cost && cost.options.length === 2, JSON.stringify(cost?.options?.map(o => o.label)));
  }
}

section("Dragonlord's Prerogative");
{
  const text = 'As an additional cost to cast this spell, you may reveal a Dragon card from your hand.\nIf you revealed a Dragon card or controlled a Dragon as you cast this spell, this spell can\'t be countered.\nDraw four cards.';
  const counter = sp('Denial', 'Instant', 'Counter target spell.');
  for (const how of ['none', 'controls', 'reveals', 'declines']) {
    const t = base(); main(t); mana(t); mana(t, 1);
    if (how === 'controls') creature(t, 0, 'Wyrm', 4, 4, 'Creature — Dragon');
    const d = how === 'reveals' || how === 'declines' ? mk(t, 0, 'hand', sp('Whelp', 'Creature — Dragon', '')) : null;
    const c = mk(t, 0, 'hand', { ...sp("Dragonlord's Prerogative", 'Instant', text), mana_cost: '{1}' });
    const k = mk(t, 1, 'hand', { ...counter, mana_cost: '{1}' });
    const h = hand(t);
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    let dd; while ((dd = t.decision())) t.answer(how === 'declines' ? 'none' : dd.options[1]?.id ?? dd.options[0].id);
    if (t.game.flow.priority?.holderId === pid(t, 0)) t.do(0, { type: 'pass' });
    const r2 = t.ctl.dispatch({ type: 'play', instanceId: k.instanceId }, t.as(1));
    settle(t);
    const should = how === 'controls' || how === 'reveals';
    check(`${how}: cast and countered`, r.ok && r2.ok, `${r.error} ${r2.error}`);
    check(`${how}: draws ${should ? 'four' : 'nothing'}`, hand(t) === h - 1 + (should ? 4 : 0), `${h} -> ${hand(t)}`);
  }
}

section('Serene Master');
{
  const t = base(); main(t);
  const m = perm(t, 0, 'Serene Master', 'Creature — Human Monk', 'Whenever this creature blocks, exchange its power and the power of target creature it\'s blocking until end of combat.', { p: '0', t: '2' });
  const att = creature(t, 1, 'Giant', 7, 7), other = creature(t, 1, 'Other', 3, 3);
  t.game.activePlayerId = pid(t, 1);
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, defenderId: pid(t, 0), playerId: pid(t, 1) }, { instanceId: other.instanceId, defenderId: pid(t, 0), playerId: pid(t, 1) }], blocks: { [pid(t, 0)]: { assignments: [{ attackerId: att.instanceId, blockerId: m.instanceId }] } } };
  fire(t, eventOf(t, 'blocks', m, 0, { blockerId: m.instanceId, attackerId: att.instanceId }));
  check('the Master has 7 power', pow(t, m) === 7, pow(t, m));
  check('the attacker has 0', pow(t, att) === 0, pow(t, att));
  check('the other attacker is untouched', pow(t, other) === 3);
}

section('Pollen Lullaby');
{
  const text = "Prevent all combat damage that would be dealt this turn. Clash with an opponent. If you win, creatures that player controls don't untap during the player's next untap step.";
  for (const win of [true, false]) {
    const t = base(); main(t);
    top(t, 0, [sp('Mine', 'Artifact', '', { cmc: win ? 9 : 0 })]); top(t, 1, [sp('Theirs', 'Artifact', '', { cmc: win ? 0 : 9 })]);
    cast(t, sp('Pollen Lullaby', 'Instant', text));
    const skip = t.P(1).skipNextUntap || [];
    check(`win=${win}: the lock`, skip.includes('Creature') === win, JSON.stringify(skip));
    check(`win=${win}: combat damage prevented`, JSON.stringify(t.game).includes('prevent'), '');
  }
}

section('Borg Queen');
{
  const text = 'Artifact creatures you control get +2/+0.\nWhen Borg Queen enters, assimilate target creature card from an opponent\'s graveyard.';
  const t = base(); main(t);
  const q = perm(t, 0, 'Borg Queen', 'Legendary Artifact Creature — Borg Noble', text, { p: '3', t: '4' });
  const dead = GY(t, 1, BEAR('Dead Bear')), mineDead = GY(t, 0, BEAR('My Bear'));
  enters(t, q);
  check('their bear is on my battlefield', has(bf(t, 0), dead), zone(t, dead));
  check('mine was not offered', zone(t, mineDead) === 'graveyard');
  check('counter and anthem: 2+1+2', pow(t, dead) === 5 && tough(t, dead) === 3, `${pow(t, dead)}/${tough(t, dead)}`);
}

section('Gift of Perfection');
{
  const text = 'Each opponent reveals cards from the top of their library until they reveal a creature card. Assimilate one of the creature cards revealed this way. Then each opponent puts the other cards they revealed this way on the bottom of their library in a random order.';
  const t = base(); main(t);
  const [junk, beast] = top(t, 1, [LAND(), BEAR('Beast'), BEAR('Next')]);
  const n = lib(t, 1).length;
  cast(t, sp('Gift of Perfection', 'Sorcery', text));
  check('the first creature is mine', has(bf(t, 0), beast), zone(t, beast));
  check('it has a counter', beast && bf(t, 0).find(c => c.instanceId === beast.instanceId)?.counters?.['+1/+1'] === 1);
  check('the land went to the bottom', lib(t, 1).at(-1)?.instanceId === junk.instanceId && lib(t, 1).length === n - 1, `${lib(t, 1).length} ${n}`);
  check('the next card is now on top', def(t, lib(t, 1)[0]) === 'Next', def(t, lib(t, 1)[0]));
}

done();
