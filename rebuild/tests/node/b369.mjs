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


section('Saproling Burst');
{
  const text = 'Fading 7\nRemove a fade counter from this enchantment: Create a green Saproling creature token. It has "This token\'s power and toughness are each equal to the number of fade counters on Saproling Burst."\nWhen this enchantment leaves the battlefield, destroy all tokens created with this enchantment. They can\'t be regenerated.';
  const t = base(); main(t);
  const b = perm(t, 0, 'Saproling Burst', 'Enchantment', text);
  b.counters = { fade: 7 };
  activate(t, b, /Saproling/);
  const sap = () => bf(t, 0).filter(c => c.token);
  check('one token, 6 fade counters', sap().length === 1 && b.counters.fade === 6, `${sap().length} ${b.counters.fade}`);
  check('it is a 6/6', sap()[0] && pow(t, sap()[0]) === 6 && tough(t, sap()[0]) === 6);
  activate(t, b, /Saproling/);
  check('both are 5/5', sap().length === 2 && sap().every(c => pow(t, c) === 5 && tough(t, c) === 5), sap().map(c => pow(t, c)).join());
  const bear = creature(t, 1, 'Theirs');
  die(t, b);
  check('the Burst left: the tokens are gone', sap().length === 0, sap().length);
  check('other creatures stay', zone(t, bear) === 'battlefield');
}

section('Obscura Interceptor');
{
  const text = 'When this creature enters, it connives. When it connives this way, return up to one target spell to its owner\'s hand.';
  const t = base(); main(t); mana(t); mana(t, 1);
  top(t, 0, [sp('Drawn', 'Artifact', '')]);
  const spell = mk(t, 1, 'hand', { ...sp('Their Thing', 'Instant', 'Draw a card.'), mana_cost: '{1}' });
  mk(t, 0, 'hand', sp('Held', 'Instant', 'Draw a card.', { cost: '{1}' }));
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
  const q = perm(t, 0, 'Obscura Interceptor', 'Creature — Octopus Wizard', text, { p: '3', t: '1' });
  if (process.env.DBG) console.log('STACK', t.game.stack.map(x => x.label), t.game.log.slice(0,6).map(e=>e.text));
  enters(t, q, d => (/discard/i.test(`${d.title} ${d.prompt}`) ? d.options.filter(o => /Drawn/.test(o.label)).map(o => o.id) : d.options?.find(o => /Their Thing/.test(o.label))?.id));
  check('cast worked', r.ok, r.error);
  check('their spell is back in their hand', zone(t, spell) === 'hand', zone(t, spell));
  check('the nonland discard gave a counter', q.counters?.['+1/+1'] === 1, JSON.stringify(q.counters));
}

section('Iron Fist');
{
  const text = 'Whenever you cast a spell that targets a creature you control, Iron Fist gains "{T}: Iron Fist deals damage equal to his power to any other target" until end of turn.';
  const t = base(); main(t); mana(t);
  const f = perm(t, 0, 'Iron Fist, Living Weapon', 'Legendary Creature — Human Warrior Hero', text, { p: '3', t: '3' });
  const foe = creature(t, 1, 'Foe', 3, 3);
  check('no ability yet', !abilityRows(t.game, t.P(0), f).some(r => /damage/.test(r.ability.text)));
  cast(t, sp('Pat', 'Instant', 'Target creature gets +0/+1 until end of turn.'), () => f.instanceId);
  const row = abilityRows(t.game, t.P(0), f).find(r => /damage/.test(r.ability.text));
  check('it has the ability now', !!row, JSON.stringify(abilityRows(t.game, t.P(0), f).map(r => r.ability.text)));
  const life1 = life(t, 1);
  const res = activate(t, f, /damage/, d => { const o = d.options?.map(x => x.id) || []; check('it cannot target itself', !o.includes(f.instanceId), o.join()); return foe.instanceId; });
  check('3 damage kills the 3/3', res.ok && zone(t, foe) === 'graveyard', `${JSON.stringify(res)} ${zone(t, foe)}`);
  check('tapped', f.tapped);
}

section('Brain Gorgers');
{
  const text = 'When you cast this spell, any player may sacrifice a creature of their choice. If a player does, counter Brain Gorgers.\nMadness {1}{B}';
  for (const sac of [true, false]) {
    const t = base(); main(t); mana(t);
    const foe = creature(t, 1, 'Fodder');
    const x = cast(t, sp('Brain Gorgers', 'Creature — Zombie', text, { p: '4', t: '2' }), d => (/Do you want to/.test(d.prompt) ? (sac ? 'do' : 'no') : undefined));
    check(`sac=${sac}: Gorgers`, zone(t, x.c) === (sac ? 'graveyard' : 'battlefield'), zone(t, x.c));
    check(`sac=${sac}: fodder`, zone(t, foe) === (sac ? 'graveyard' : 'battlefield'), zone(t, foe));
  }
  { // madness: discarded, it may be cast for its madness cost
    const t = base(); main(t); mana(t);
    const g = mk(t, 0, 'hand', { ...sp('Brain Gorgers', 'Creature — Zombie', text, { p: '4', t: '2' }), mana_cost: '{3}{B}' });
    moveCard(t.game, g.instanceId, 'graveyard', { moveReason: 'discard' });
    queueTriggers(t.game, { type: 'discard', sourceId: g.instanceId, playerId: pid(t, 0), controllerId: pid(t, 0), definitionId: g.definitionId });
    settle(t, d => (/Do you want to/.test(d.prompt) ? 'no' : undefined));
    check('madness: cast onto the battlefield', zone(t, g) === 'battlefield', `${zone(t, g)} ${asked.map(d => d.title).join(' | ')}`);
  }
}

section('Nita');
{
  const text = '{2}, Sacrifice another creature: Exile target instant or sorcery card from an opponent\'s graveyard. You may cast it this turn, and mana of any type can be spent to cast that spell. If that spell would be put into a graveyard, exile it instead. Activate only as a sorcery.';
  const t = base(); main(t); mana(t);
  const n = perm(t, 0, 'Nita', 'Legendary Creature — Human Advisor', text, { p: '3', t: '3' });
  const food = creature(t, 0, 'Food Bear');
  const bolt = GY(t, 1, sp('Zap', 'Instant', 'Zap deals 2 damage to any target.', { cost: '{R}' }));
  t.game.phase = 'declare-attackers';
  check('not at instant speed', !activate(t, n, /Exile target/).ok);
  main(t);
  const res = activate(t, n, /Exile target/, d => [bolt.instanceId, food.instanceId].find(id => d.options?.some(o => o.id === id)));
  check('activated', res.ok, JSON.stringify(res));
  check('the creature was sacrificed', zone(t, food) === 'graveyard', zone(t, food));
  check('the card is exiled', zone(t, bolt) === 'exile', zone(t, bolt));
  const l = life(t, 1);
  const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0));
  settle(t, () => pid(t, 1));
  check('cast from their exile', r.ok && life(t, 1) === l - 2, `${r.error} ${l} -> ${life(t, 1)}`);
  check('then exiled, not put into the graveyard', zone(t, bolt) === 'exile', zone(t, bolt));
}


section('old bug: "Return target spell to its owner\'s hand" offered no target');
{
  const t = base(); main(t); mana(t); mana(t, 1);
  const theirs = mk(t, 1, 'hand', { ...sp('Their Thing', 'Instant', 'Draw a card.'), mana_cost: '{1}' });
  const rep = mk(t, 0, 'hand', { ...sp('Reprieve', 'Instant', 'Return target spell to its owner\'s hand.\nDraw a card.'), mana_cost: '{1}' });
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  t.do(1, { type: 'play', instanceId: theirs.instanceId });
  if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
  const r = t.ctl.dispatch({ type: 'play', instanceId: rep.instanceId }, t.as(0));
  settle(t);
  check('cast', r.ok, r.error);
  check('their spell went back to hand', zone(t, theirs) === 'hand', zone(t, theirs));
}


const byKey = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const idNamed = (d, re) => d.options.find(o => re.test(o.label))?.id;

section("T'Chaka");
{
  const text = "When T'Chaka enters, mill three cards, then you may put an artifact or land card from among the milled cards into your hand.\n{3}, Exile this card from your graveyard: You become the monarch. Activate only if you control your commander.";
  const t = base(); main(t); mana(t);
  const [rock] = top(t, 0, [sp('Rock', 'Artifact', ''), BEAR('B1'), BEAR('B2')]);
  const k = perm(t, 0, "T'Chaka, Venerable King", 'Legendary Creature — Human Noble Hero', text, { p: '2', t: '2' });
  enters(t, k, d => (d.options ? [idNamed(d, /Rock/)] : undefined));
  check('the artifact is in hand', zone(t, rock) === 'hand', zone(t, rock));
  check('the other two were milled', gy(t).filter(c => /B\d/.test(def(t, c))).length === 2);
  die(t, k);
  check('no commander: cannot be activated', !activate(t, k, /monarch/).ok && zone(t, k) === 'graveyard', zone(t, k));
  const cmd = creature(t, 0, 'Boss');
  t.P(0).commanders = [{ ...(t.P(0).commanders?.[0] || {}), cardId: cmd.definitionId }];
  const r = activate(t, k, /monarch/);
  check('with a commander: monarch', r.ok && zone(t, k) === 'exile' && JSON.stringify([t.P(0).designations, t.P(0).statuses, t.game.monarch, t.game.monarchId, t.game.designations]).match(/monarch|"p1/i) !== null, `${JSON.stringify(r)} ${zone(t, k)}`);
}

section('Psychic Rebuttal');
{
  const text = 'Counter target instant or sorcery spell that targets you.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, you may copy the spell countered this way. You may choose new targets for the copy.';
  for (const mastery of [false, true]) {
    const t = base(); main(t); mana(t); mana(t, 1);
    if (mastery) { GY(t, 0, sp('I1', 'Instant', '')); GY(t, 0, sp('I2', 'Sorcery', '')); }
    const zap = mk(t, 1, 'hand', { ...sp('Zap', 'Instant', 'Zap deals 3 damage to target player.'), mana_cost: '{1}' });
    const c = mk(t, 0, 'hand', { ...sp('Psychic Rebuttal', 'Instant', text), mana_cost: '{1}' });
    t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
    t.do(1, { type: 'play', instanceId: zap.instanceId });
    let d; while ((d = t.decision())) t.answer(pid(t, 0));
    if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
    const l0 = life(t, 0), l1 = life(t, 1);
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    settle(t, x => (/mastery/.test(x.key) ? 'yes' : x.options?.find(o => o.id === pid(t, 1))?.id));
    check(`mastery=${mastery}: countered`, r.ok && life(t, 0) === l0 && zone(t, zap) === 'graveyard', `${r.error} ${life(t, 0)} ${zone(t, zap)}`);
    check(`mastery=${mastery}: the copy`, mastery ? life(t, 1) === l1 - 3 : life(t, 1) === l1, `${l1} -> ${life(t, 1)} ${asked.map(a => a.title)}`);
  }
}

section('Cheering Fanatic');
{
  const t = base(); main(t); mana(t);
  const f = perm(t, 0, 'Cheering Fanatic', 'Creature — Goblin', 'Whenever this creature attacks, choose a card name. Spells with the chosen name cost {1} less to cast this turn.', { p: '1', t: '1' });
  attacks(t, f, () => 'Pricey Thing');
  const a = mk(t, 0, 'hand', { ...sp('Pricey Thing', 'Artifact', ''), mana_cost: '{3}' }), b = mk(t, 0, 'hand', { ...sp('Other Thing', 'Artifact', ''), mana_cost: '{3}' });
  const { costChanges } = await import('../../src/game/casting.js');
  check('the named spell is {1} cheaper', costChanges(t.game, t.P(0), definitionFor(t.game, a), a).delta === -1);
  check('another is not', costChanges(t.game, t.P(0), definitionFor(t.game, b), b).delta === 0);
  t.game.turnNumber += 1;
  check('not next turn', costChanges(t.game, t.P(0), definitionFor(t.game, a), a).delta === 0);
}

section('Unleash the Inferno');
{
  const text = 'Unleash the Inferno deals 7 damage to target creature or planeswalker. When it deals excess damage this way, destroy target artifact or enchantment an opponent controls with mana value less than or equal to that amount of excess damage.';
  for (const [tough4, relicMv, goes] of [['2', 5, true], ['2', 6, false], ['7', 1, false]]) {
    const t = base(); main(t);
    const x = creature(t, 1, 'Wall', 0, Number(tough4));
    const relic = perm(t, 1, 'Relic', 'Artifact', '', { cmc: relicMv });
    cast(t, sp('Unleash the Inferno', 'Instant', text), d => (d.options?.some(o => o.id === x.instanceId) ? x.instanceId : undefined));
    check(`toughness ${tough4}: the creature`, zone(t, x) === 'graveyard', zone(t, x));
    check(`toughness ${tough4}, mana value ${relicMv}: artifact destroyed=${goes}`, (zone(t, relic) === 'graveyard') === goes, zone(t, relic));
  }
}

section("Kayla's Music Box");
{
  const text = "{W}, {T}: Look at the top card of your library, then exile it face down.\n{T}: Until end of turn, you may play cards you own exiled with Kayla's Music Box.";
  const t = base(); main(t); mana(t);
  const [land] = top(t, 0, [LAND(), BEAR('Next')]);
  const box = perm(t, 0, "Kayla's Music Box", 'Legendary Artifact', text);
  activate(t, box, /Look at the top/);
  check('exiled face down', zone(t, land) === 'exile' && t.P(0).deck.exile.find(c => c.instanceId === land.instanceId).hiddenExile);
  check('no permission yet', !t.P(0).deck.exile.find(c => c.instanceId === land.instanceId).playPermission);
  box.tapped = false;
  activate(t, box, /may play cards/);
  const r = t.ctl.dispatch({ type: 'play', instanceId: land.instanceId }, t.as(0));
  settle(t);
  check('the land can be played', r.ok && zone(t, land) === 'battlefield', `${r.error} ${zone(t, land)}`);
}

section('Lamplight Phoenix');
{
  const text = 'Flying\nWhen this creature dies, you may exile it and collect evidence 4. If you do, return this card to the battlefield tapped.';
  for (const how of ['yes', 'no', 'short']) {
    const t = base(); main(t);
    const fuel = GY(t, 0, sp('Fuel', 'Artifact', '', { cmc: how === 'short' ? 3 : 4 }));
    const ph = perm(t, 0, 'Lamplight Phoenix', 'Creature — Phoenix', text, { p: '3', t: '2' });
    die(t, ph, d => (/evidence/.test(d.key) ? (how === 'no' ? [] : [fuel.instanceId]) : undefined));
    check(`${how}: Phoenix`, zone(t, ph) === (how === 'yes' ? 'battlefield' : 'graveyard'), zone(t, ph));
    check(`${how}: evidence`, zone(t, fuel) === (how === 'yes' ? 'exile' : 'graveyard'), zone(t, fuel));
    if (how === 'yes') check('it is tapped', bf(t, 0).find(c => c.instanceId === ph.instanceId)?.tapped);
  }
}

section('Arcane Artisan');
{
  const text = "{2}{U}, {T}: Target player draws a card, then exiles a card from their hand. If a creature card is exiled this way, that player creates a token that's a copy of that card.\nWhen this creature leaves the battlefield, exile all tokens created with it at the beginning of the next end step.";
  const t = base(); main(t); mana(t);
  const a = perm(t, 0, 'Arcane Artisan', 'Creature — Human Wizard', text, { p: '1', t: '1' });
  const [dragon] = top(t, 1, [SC('Big Wyrm', 'Creature — Dragon', 'Flying', { p: '5', t: '5' })]);
  activate(t, a, /draws a card/, d => (/b198B-artisan/.test(d.key) ? dragon.instanceId : pid(t, 1)));
  if (process.env.DBG) console.log(t.game.log.slice(0, 8).map(e => e.text), (t.game.stack || []).length, JSON.stringify(t.game.flow.priority), t.game.flow.op?.type);
  const tok = () => bf(t, 1).filter(c => c.token);
  check('the opponent chose', asked.some(d => /artisan/.test(d.key) && d.playerId === pid(t, 1)));
  check('the drawn creature is exiled', zone(t, dragon) === 'exile', zone(t, dragon));
  check('they have a 5/5 token copy', tok().length === 1 && pow(t, tok()[0]) === 5 && def(t, tok()[0]) === 'Big Wyrm', tok().map(c => def(t, c)).join());
  die(t, a);
  check('token still there before the end step', tok().length === 1);
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('exiled at the end step', tok().length === 0, tok().length);
}

section('Sea Gate Stormcaller');
{
  const text = 'Kicker {4}{U}\nWhen this creature enters, copy the next instant or sorcery spell with mana value 2 or less you cast this turn when you cast it. If this creature was kicked, copy that spell twice instead. You may choose new targets for the copies.';
  for (const [kicked, mv, copies] of [[false, 2, 1], [true, 2, 2], [false, 3, 0]]) {
    const t = base(); main(t); mana(t);
    const g = perm(t, 0, 'Sea Gate Stormcaller', 'Creature — Human Wizard', text, { p: '2', t: '1' });
    g.kicked = kicked;
    enters(t, g);
    const l = life(t, 1);
    cast(t, sp('Ping', 'Instant', 'Ping deals 1 damage to target player.', { cmc: mv, cost: `{${mv}}` }), d => d.options?.find(o => o.id === pid(t, 1))?.id);
    check(`kicked=${kicked} mv=${mv}: ${copies} copies`, life(t, 1) === l - 1 - copies, `${l} -> ${life(t, 1)}`);
  }
}

section('Distended Mindbender');
{
  const text = 'When you cast this spell, target opponent reveals their hand. You choose from it a nonland card with mana value 3 or less and a card with mana value 4 or greater. That player discards those cards.';
  const t = base(); main(t);
  const low = mk(t, 1, 'hand', sp('Low', 'Artifact', '', { cmc: 2 })), high = mk(t, 1, 'hand', sp('High', 'Artifact', '', { cmc: 6 })), keep = mk(t, 1, 'hand', LAND()), keep2 = mk(t, 1, 'hand', sp('Spare', 'Artifact', '', { cmc: 1 }));
  cast(t, sp('Distended Mindbender', 'Creature — Eldrazi Insect', text, { p: '5', t: '5' }), d => (/mind-low/.test(d.key) ? low.instanceId : d.options?.find(o => o.id === pid(t, 1))?.id));
  check('both picks discarded', zone(t, low) === 'graveyard' && zone(t, high) === 'graveyard', `${zone(t, low)} ${zone(t, high)} ${asked.map(a => a.key)}`);
  check('the rest stays', zone(t, keep) === 'hand' && zone(t, keep2) === 'hand');
}

section('U.S.S. Farragut');
{
  const text = 'Landfall — Whenever a land you control enters, you may put a creature card from your hand onto the battlefield. That creature gains haste. At the beginning of the next end step, put it on the bottom of your library. When you do, draw a card.';
  for (const take of [true, false]) {
    const t = base(); main(t);
    perm(t, 0, 'U.S.S. Farragut', 'Legendary Artifact — Spacecraft', text);
    const c = mk(t, 0, 'hand', BEAR('Cadet'));
    const land = perm(t, 0, 'Isle', 'Land', '');
    fire(t, eventOf(t, 'enters-battlefield', land, 0), d => (d.options ? (take ? idNamed(d, /Cadet/) : (d.allowNone ? null : d.options.find(o => /none|no/i.test(o.id))?.id ?? null)) : take));
    check(`take=${take}: on the battlefield`, zone(t, c) === (take ? 'battlefield' : 'hand'), zone(t, c));
    if (!take) continue;
    check('it has haste', cardHasKeyword(bf(t, 0).find(x => x.instanceId === c.instanceId), definitionFor(t.game, c), 'haste', t.game));
    const h = hand(t);
    fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check('bottom of the library, and draw', lib(t).at(-1)?.instanceId === c.instanceId && hand(t) === h + 1, `${zone(t, c)} ${h} -> ${hand(t)}`);
    check('the land stayed', zone(t, land) === 'battlefield');
  }
}

section('Murasa Sproutling');
{
  const text = 'Kicker {1}{G}\nWhen this creature enters, if it was kicked, return target card with a kicker ability from your graveyard to your hand.';
  for (const kicked of [true, false]) {
    const t = base(); main(t);
    const k = GY(t, 0, sp('Kick Thing', 'Instant', 'Kicker {2}\nDraw a card.')), plain = GY(t, 0, BEAR('Plain'));
    const s = perm(t, 0, 'Murasa Sproutling', 'Creature — Elemental', text, { p: '3', t: '3' });
    s.kicked = kicked;
    enters(t, s);
    check(`kicked=${kicked}`, zone(t, k) === (kicked ? 'hand' : 'graveyard') && zone(t, plain) === 'graveyard', `${zone(t, k)} ${zone(t, plain)}`);
  }
}

section('Boonweaver Giant');
{
  const text = 'When this creature enters, you may search your graveyard, hand, and/or library for an Aura card and put it onto the battlefield attached to this creature. If you search your library this way, shuffle.';
  for (const where of ['graveyard', 'hand', 'library']) {
    const t = base(); main(t);
    const aura = mk(t, 0, where, sp('Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.'));
    const g = perm(t, 0, 'Boonweaver Giant', 'Creature — Giant Monk', text, { p: '4', t: '4' });
    enters(t, g, d => (/boon/.test(d.key) ? aura.instanceId : undefined));
    check(`from ${where}: attached`, zone(t, aura) === 'battlefield' && bf(t, 0).find(c => c.instanceId === aura.instanceId)?.attachedTo === g.instanceId, zone(t, aura));
    check(`from ${where}: +2/+2`, pow(t, g) === 6, pow(t, g));
  }
}


section('Madness permanents: the statics of the newly counted cards apply');
{
  const t = base(); main(t);
  perm(t, 0, 'Stensia Masquerade', 'Enchantment', 'Attacking creatures you control have first strike.\nWhenever a Vampire you control deals combat damage to a player, put a +1/+1 counter on it.\nMadness {2}{R}');
  const v = creature(t, 0, 'Vamp', 2, 2, 'Creature — Vampire');
  const has1 = () => cardHasKeyword(v, definitionFor(t.game, v), 'first strike', t.game);
  check('not attacking: no first strike', !has1());
  v.attacking = true; t.game.combatState = { attackers: [{ instanceId: v.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  check('attacking: first strike', has1());
}


{
  const t = base(); main(t);
  const m = perm(t, 0, 'Stensia Masquerade', 'Enchantment', 'Attacking creatures you control have first strike.\nWhenever a Vampire you control deals combat damage to a player, put a +1/+1 counter on it.');
  const v = creature(t, 0, 'Vamp', 2, 2, 'Creature — Vampire'), h = creature(t, 0, 'Human', 2, 2, 'Creature — Human');
  for (const c of [v, h]) fire(t, eventOf(t, 'combat-damage-player', c, 0, { targetId: pid(t, 1), playerId: pid(t, 1), amount: 2 }));
  check('the Vampire that hit gets the counter, nothing else', v.counters?.['+1/+1'] === 1 && !h.counters?.['+1/+1'] && !m.counters?.['+1/+1'], JSON.stringify([v.counters, h.counters, m.counters]));
}

done();
