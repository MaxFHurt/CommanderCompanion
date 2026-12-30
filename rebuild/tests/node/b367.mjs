// Card rules batch 87 (agent C): each new wording played through the real game.   node tests/node/b367.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(87);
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
  const d = scryfallToDefinition(scry), id = `b367-def-${++uid}`;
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

for (const [name, last, make] of [
  ['Pulsemage Advocate', 'Return target creature card from your graveyard to the battlefield.', 'gy'],
  ['Spurnmage Advocate', 'Destroy target attacking creature.', 'attacker'],
  ['Nullmage Advocate', 'Destroy target artifact or enchantment.', 'relic']]) {
  section(name);
  const n = name === 'Pulsemage Advocate' ? 'three' : 'two', need = n === 'three' ? 3 : 2;
  const text = `{T}: Return ${n} target cards from an opponent's graveyard to their hand. ${last}`;
  const setup = count => {
    const t = base(); main(t); mana(t);
    const adv = perm(t, 0, name, 'Creature — Human', text, { p: '1', t: '1' });
    const theirs = Array.from({ length: count }, (_, i) => GY(t, 1, BEAR(`Theirs ${i}`)));
    let other = null;
    if (make === 'gy') other = GY(t, 0, BEAR('Mine'));
    else if (make === 'relic') other = perm(t, 1, 'Relic', 'Artifact', '');
    else { other = creature(t, 1, 'Raider'); t.game.combatState = { attackers: [{ instanceId: other.instanceId, defenderId: pid(t, 0) }], blocks: {} }; t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-attackers'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] }; }
    return { t, adv, theirs, other };
  };
  const few = setup(need - 1);
  const r0 = activate(few.t, few.adv, /Return/);
  check('too few cards in the graveyard: cannot activate', !r0.ok && !few.adv.tapped, r0.error);
  const s = setup(need);
  const r = activate(s.t, s.adv, /Return/);
  check('activates and taps', r.ok && s.adv.tapped, r.error);
  check('all the cards go back to their owner', s.theirs.every(c => zone(s.t, c) === 'hand' && has(s.t.P(1).deck.hand, c)));
  check('the second instruction happens', zone(s.t, s.other) === (make === 'gy' ? 'battlefield' : 'graveyard'), zone(s.t, s.other));
  check('full card automatic', runsAll(s.t, s.adv).length === 0 && full(s.t, s.adv));
  if (make === 'relic') {   // no artifact or enchantment at all: the ability is refused
    const none = setup(need);
    moveCard(none.t.game, none.other.instanceId, 'graveyard');
    const r2 = activate(none.t, none.adv, /Return/);
    check('no legal second target: refused, nothing returned', !r2.ok && !none.adv.tapped && none.theirs.every(c => zone(none.t, c) === 'graveyard'), `${r2.ok} ${none.adv.tapped} ${r2.error}`);
  }
}

section('Cloudkill');
{
  const t = base(); main(t);
  const cmd = perm(t, 0, 'Boss', 'Legendary Creature — Bear', '', { p: '9', t: '9', cmc: 3 });
  t.P(0).commanders = [{ cardId: cmd.definitionId }];
  t.game.cardDefinitions[cmd.definitionId].manaValue = 3;
  const big = creature(t, 1, 'Big', 5, 5), small = creature(t, 1, 'Small', 2, 3);
  cast(t, sp('Cloudkill', 'Sorcery', 'All creatures get -X/-X until end of turn, where X is the greatest mana value of a commander you own on the battlefield or in the command zone.'));
  check('X = the commander\'s mana value (3)', tough(t, big) === 2 && pow(t, big) === 2 && tough(t, cmd) === 6, `${tough(t, big)} ${tough(t, cmd)}`);
  check('the 2/3 dies', zone(t, small) === 'graveyard');
}

section('Pull from the Deep');
{
  const t = base(); main(t);
  const i = GY(t, 0, sp('Zap', 'Instant', '')), s = GY(t, 0, sp('Plan', 'Sorcery', '')), x = GY(t, 0, BEAR());
  const { c } = cast(t, sp('Pull from the Deep', 'Sorcery', 'Return up to one target instant card and up to one target sorcery card from your graveyard to your hand. Exile Pull from the Deep.'));
  check('instant and sorcery return, the creature stays', zone(t, i) === 'hand' && zone(t, s) === 'hand' && zone(t, x) === 'graveyard');
  check('the spell is exiled', zone(t, c) === 'exile', zone(t, c));
}

section('Decoy Ploy');
{
  const t = base(); main(t);
  const h = GY(t, 0, sp('Good Guy', 'Creature — Human Hero', '', { p: '1', t: '1' })), v = GY(t, 0, sp('Bad Guy', 'Creature — Human Villain', '', { p: '1', t: '1' }));
  const txt = 'Choose one or both —\n• Return target Villain card from your graveyard to your hand.\n• Return target Hero card from your graveyard to your hand.';
  cast(t, sp('Decoy Ploy', 'Instant', txt), d => (/mode/i.test(`${d.prompt} ${d.title}`) ? d.options.map(o => o.id) : undefined));
  check('both modes: Hero and Villain return', zone(t, h) === 'hand' && zone(t, v) === 'hand', `${zone(t, h)} ${zone(t, v)}`);
}

section('Torch the Tower');
{
  const txt = 'Bargain (You may sacrifice an artifact, enchantment, or token as you cast this spell.)\nTorch the Tower deals 2 damage to target creature or planeswalker. If this spell was bargained, instead it deals 3 damage to that permanent and you scry 1.\nIf a permanent dealt damage by Torch the Tower would die this turn, exile it instead.';
  for (const bargained of [false, true]) {
    const t = base(); main(t);
    const foe = creature(t, 1, 'Foe', 3, 3), dier = creature(t, 1, 'Weak', 2, 2);
    const relic = perm(t, 0, 'Trinket', 'Artifact', '');
    let scried = false;
    cast(t, sp('Torch the Tower', 'Instant', txt), d => {
      if (/scry/i.test(`${d.prompt} ${d.title} ${d.kind}`)) scried = true;
      if (d.kind === 'arrange') return { top: d.cards.map(c => c.id || c.instanceId), bottom: [] };
      if (/bargain/i.test(`${d.title}`)) return bargained ? relic.instanceId : (d.options?.find(o => !o.instanceId) || {}).id;
      if (d.kind === 'choose-one' && d.options?.some(o => o.id === foe.instanceId)) return bargained ? foe.instanceId : dier.instanceId;
      return undefined;
    });
    if (bargained) check('bargained: 3 damage exiles the 3/3, scry 1, the artifact was sacrificed', zone(t, foe) === 'exile' && scried && zone(t, relic) === 'graveyard', `${zone(t, foe)} ${scried} ${zone(t, relic)}`);
    else check('not bargained: 2 damage exiles the 2/2, no scry', zone(t, dier) === 'exile' && !scried && zone(t, relic) === 'battlefield', `${zone(t, dier)} ${scried}`);
  }
}

section('Uchbenbak, the Great Mistake');
{
  const text = 'Vigilance, menace\nDescend 8 — {4}{U}{B}: Return this card from your graveyard to the battlefield with a finality counter on it. Activate only if there are eight or more permanent cards in your graveyard and only as a sorcery. (If a creature with a finality counter on it would die, exile it instead.)';
  const t = base(); main(t); mana(t);
  const u = GY(t, 0, sp('Uchbenbak, the Great Mistake', 'Legendary Creature — Skeleton Horror', text, { p: '6', t: '4' }));
  for (let i = 0; i < 6; i++) GY(t, 0, BEAR(`Dead ${i}`));
  const r0 = activate(t, u, /Return/);
  check('seven permanent cards: not allowed', !r0.ok && zone(t, u) === 'graveyard', r0.error);
  GY(t, 0, BEAR('Dead 7'));
  const r = activate(t, u, /Return/);
  check('eight: returns with a finality counter', r.ok && zone(t, u) === 'battlefield' && bf(t, 0).find(c => c.instanceId === u.instanceId)?.counters?.finality === 1, r.error);
  check('full card automatic', full(t, u));
}

section('Keldon Firebombers');
{
  const t = base(); main(t);
  const mine = Array.from({ length: 5 }, (_, i) => perm(t, 0, `M${i}`, 'Land', '')), theirs = Array.from({ length: 2 }, (_, i) => perm(t, 1, `T${i}`, 'Land', ''));
  const k = perm(t, 0, 'Keldon Firebombers', 'Creature — Human Soldier', 'When this creature enters, each player sacrifices all lands they control except for three.', { p: '3', t: '3' });
  enters(t, k, d => (d.kind === 'choose-many' ? d.options.slice(-d.max).map(o => o.id) : undefined));
  check('I keep the three I did not pick', mine.filter(c => zone(t, c) === 'battlefield').length === 3 && zone(t, mine[0]) === 'battlefield' && zone(t, mine[4]) === 'graveyard');
  check('a player with two lands keeps both', theirs.every(c => zone(t, c) === 'battlefield'));
  check('runs by itself', runsAll(t, k).length === 0, String(runsAll(t, k)));
}

section('Thoughtpicker Witch');
{
  const t = base(); main(t); mana(t);
  const w = perm(t, 0, 'Thoughtpicker Witch', 'Creature — Human Wizard', '{1}, Sacrifice a creature: Look at the top two cards of target opponent\'s library, then exile one of them.', { p: '1', t: '1' });
  const fodder = creature(t, 0, 'Fodder');
  const [a, b] = top(t, 1, [BEAR('Top'), BEAR('Second')]);
  const r = activate(t, w, /Look at/, d => (d.options?.some(o => o.id === b.instanceId) ? b.instanceId : d.options?.some(o => o.id === fodder.instanceId) ? fodder.instanceId : undefined));
  check('the chosen second card is exiled, the other stays on top', r.ok && zone(t, b) === 'exile' && lib(t, 1)[0].instanceId === a.instanceId, `${r.error} ${zone(t, b)}`);
  check('the creature was sacrificed', zone(t, fodder) === 'graveyard' || zone(t, w) === 'graveyard');
  check('automatic', runsAll(t, w).length === 0 && full(t, w));
}

section('Blast of Genius');
{
  const t = base(); main(t);
  const pricey = mk(t, 0, 'hand', sp('Pricey', 'Creature — Bear', '', { p: '1', t: '1', cmc: 5, cost: '{5}' }));
  const before = life(t, 1);
  cast(t, sp('Blast of Genius', 'Sorcery', 'Choose any target. Draw three cards, then discard a card. Blast of Genius deals damage equal to the discarded card\'s mana value to that permanent or player.'), d => {
    if (d.options?.some(o => o.id === pricey.instanceId)) return d.kind === 'choose-many' ? [pricey.instanceId] : pricey.instanceId;
    if (d.options?.some(o => o.id === pid(t, 1))) return pid(t, 1);
    return undefined;
  });
  check('discarded the 5-drop, 5 damage to the chosen player', zone(t, pricey) === 'graveyard' && life(t, 1) === before - 5, `${before} -> ${life(t, 1)}`);
}

section('Disaster Radius');
{
  const t = base(); main(t);
  const shown = mk(t, 0, 'hand', sp('Shown', 'Creature — Bear', '', { p: '1', t: '1', cmc: 3, cost: '{3}' }));
  const mine = creature(t, 0, 'Mine'), a = creature(t, 1, 'A', 2, 3), b = creature(t, 1, 'B', 2, 5);
  cast(t, sp('Disaster Radius', 'Sorcery', 'As an additional cost to cast this spell, reveal a creature card from your hand.\nDisaster Radius deals X damage to each creature your opponents control, where X is the revealed card\'s mana value.'), d => (d.options?.some(o => o.id === shown.instanceId) ? shown.instanceId : undefined));
  check('3 damage to theirs only, the card stays in hand', zone(t, a) === 'graveyard' && zone(t, b) === 'battlefield' && b.damageMarked === 3 && zone(t, mine) === 'battlefield' && !mine.damageMarked && zone(t, shown) === 'hand', `${zone(t, a)} ${b.damageMarked}`);
}

section('Dose of Dawnglow');
{
  const txt = 'Return target creature card from your graveyard to the battlefield. Then if it isn\'t your main phase, blight 2.';
  for (const mainPhase of [true, false]) {
    const t = base(); main(t);
    const dead = GY(t, 0, sp('Big Dead', 'Creature — Bear', '', { p: '4', t: '4' }));
    if (!mainPhase) { t.game.activePlayerId = pid(t, 1); t.game.flow.priority = { holderId: pid(t, 0), passed: [] }; }
    cast(t, sp('Dose of Dawnglow', 'Instant', txt), d => (/Blight/.test(d.prompt) ? dead.instanceId : undefined));
    const c = bf(t, 0).find(x => x.instanceId === dead.instanceId);
    if (mainPhase) check('main phase: no blight', c && !c.counters?.['-1/-1']);
    else check('outside your main phase: blight 2 (the returned creature may take it)', c && c.counters?.['-1/-1'] === 2, JSON.stringify(c?.counters));
  }
}

section('Blossoming Calm');
{
  const t = base(); main(t);
  const before = life(t);
  cast(t, sp('Blossoming Calm', 'Instant', 'You gain hexproof until your next turn. You gain 2 life.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)'));
  const q = { kind: 'player', scope: 'player' };
  const targetable = () => candidatesFor(t.game, q, t.P(1), null).some(o => o.id === pid(t, 0));
  check('2 life, and the opponent cannot target you', life(t) === before + 2 && !targetable());
  t.autoPass = true; t.end(0);
  check('still hexproof in the opponent\'s turn', t.game.activePlayerId === pid(t, 1) && !targetable(), String(t.game.turnNumber));
  t.end(1);
  check('gone on your next turn', t.game.activePlayerId === pid(t, 0) && targetable());
}

section('Wakanda Forever!');
{
  const t = base(); main(t);
  const [bear, land, zap, x1, x2, x3] = top(t, 0, [BEAR('One'), LAND(), sp('Zap', 'Instant', ''), sp('Z2', 'Instant', ''), sp('Z3', 'Sorcery', ''), BEAR('Three')]);
  cast(t, sp('Wakanda Forever!', 'Sorcery', 'Reveal the top six cards of your library. You may put a permanent card from among them onto the battlefield with an indestructible counter on it. You may put a permanent card from among them into your hand. Put the rest into your graveyard.'),
    d => (/onto the battlefield/.test(d.prompt) ? bear.instanceId : /into your hand/.test(d.prompt) ? land.instanceId : undefined));
  const on = bf(t, 0).find(c => c.instanceId === bear.instanceId);
  check('one onto the battlefield with an indestructible counter', on?.counters?.indestructible === 1 && cardHasKeyword(on, definitionFor(t.game, on), 'Indestructible', t.game), JSON.stringify(on?.counters));
  check('one to hand, the other four to the graveyard', zone(t, land) === 'hand' && [zap, x1, x2, x3].every(c => zone(t, c) === 'graveyard'));
}

section('Wakanda Forever!: an Aura and a planeswalker');
{
  const txt = 'Reveal the top six cards of your library. You may put a permanent card from among them onto the battlefield with an indestructible counter on it. You may put a permanent card from among them into your hand. Put the rest into your graveyard.';
  const t = base(); main(t);
  const host = creature(t, 0, 'Host');
  const [aura, walker] = top(t, 0, [sp('Cling', 'Enchantment — Aura', 'Enchant creature'), sp('Walker', 'Legendary Planeswalker — Jace', '', { loyalty: '4' })]);
  cast(t, sp('Wakanda Forever!', 'Sorcery', txt), d => (/onto the battlefield/.test(d.prompt) ? aura.instanceId : /into your hand/.test(d.prompt) ? null : undefined));
  const a = bf(t, 0).find(c => c.instanceId === aura.instanceId);
  check('the Aura enters attached', a?.attachedTo === host.instanceId, JSON.stringify(a?.attachedTo));
  const t2 = base(); main(t2);
  const [w] = top(t2, 0, [sp('Walker', 'Legendary Planeswalker — Jace', '', { loyalty: '4' })]);
  cast(t2, sp('Wakanda Forever!', 'Sorcery', txt), d => (/onto the battlefield/.test(d.prompt) ? w.instanceId : /into your hand/.test(d.prompt) ? null : undefined));
  const on = bf(t2, 0).find(c => c.instanceId === w.instanceId);
  check('the planeswalker has its loyalty', Number(on?.counters?.loyalty) === 4, JSON.stringify(on?.counters));
}

section('Thrive');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C');
  let q = null;
  cast(t, sp('Thrive', 'Sorcery', 'Put a +1/+1 counter on each of X target creatures.', { cost: '{X}{G}' }), d => { if (d.kind === 'number' || /X/.test(d.title) && d.kind !== 'choose-many') return 2; if (d.kind === 'choose-many') { q = d; return [a.instanceId, b.instanceId]; } return undefined; });
  check('exactly X targets asked', q && q.min === 2 && q.max === 2, JSON.stringify([q?.min, q?.max]));
  check('each of the two gets a counter', a.counters?.['+1/+1'] === 1 && b.counters?.['+1/+1'] === 1 && !c.counters?.['+1/+1']);
}

section('Cybernetica Datasmith');
{
  const t = base(); main(t); mana(t);
  const text = 'Protection from Robots\nField Reprogramming — {U}, {T}: Target player draws a card. Another target player creates a 4/4 colorless Robot artifact creature token with "This token can\'t block."';
  const s = perm(t, 0, 'Cybernetica Datasmith', 'Artifact Creature — Human Artificer', text, { p: '2', t: '2' });
  const h0 = hand(t), h1 = hand(t, 1);
  let second = null;
  const r = activate(t, s, /draws a card/, d => { if (/draws a card\)/.test(d.prompt)) return pid(t, 0); if (/Robot/.test(d.prompt)) { second = d.options.map(o => o.id); return pid(t, 1); } return undefined; });
  check('the first draws, the second cannot be the same player', r.ok && hand(t) === h0 + 1 && hand(t, 1) === h1 && !(second || []).includes(pid(t, 0)), r.error);
  const bot = bf(t, 1).find(c => def(t, c) === 'Robot');
  check('the other player gets the Robot', !!bot && !named2(t, 0, 'Robot').length);
  check('protection from Robots: the Robot cannot target or damage it', protectedFrom(t.game, s, definitionFor(t.game, bot)) && damageStopped(t.game, s.instanceId, bot.instanceId));
  const human = creature(t, 1, 'Man', 1, 1, 'Creature — Human');
  check('a Human is not stopped', !protectedFrom(t.game, s, definitionFor(t.game, human)));
}

section('Protection from a creature type (plurals)');
{
  const t = base();
  const a = perm(t, 0, 'Slayer', 'Creature — Angel', 'Flying, protection from Demons and from Dragons', { p: '5', t: '5' });
  const w = perm(t, 0, 'Warden', 'Creature — Human', 'Protection from Werewolves', { p: '1', t: '1' });
  const src = type => ({ typeLine: `Creature — ${type}`, colors: [] });
  check('Demons and Dragons, not Angels', protectedFrom(t.game, a, src('Demon')) && protectedFrom(t.game, a, src('Elder Dragon')) && !protectedFrom(t.game, a, src('Angel')));
  check('Werewolves', protectedFrom(t.game, w, src('Human Werewolf')) && !protectedFrom(t.game, w, src('Wolf')));
}

section('Toluz, Clever Conductor');
{
  const t = base(); main(t);
  const z = perm(t, 0, 'Toluz, Clever Conductor', 'Legendary Creature — Human Rogue', 'When Toluz enters, it connives.\nWhenever you discard one or more cards, exile them from your graveyard.\nWhen Toluz dies, put the cards exiled with it into their owner\'s hand.', { p: '2', t: '2' });
  const card1 = mk(t, 0, 'hand', BEAR('Tossed'));
  enters(t, z, d => (d.options?.some(o => o.id === card1.instanceId) ? [card1.instanceId] : undefined));
  check('connive discards, then the card is exiled with Toluz', zone(t, card1) === 'exile', zone(t, card1));
  check('a nonland discard: +1/+1 counter', z.counters?.['+1/+1'] === 1);
  die(t, z);
  check('when Toluz dies the card goes to hand', zone(t, card1) === 'hand', zone(t, card1));
  check('runs by itself', runsAll(t, z).length === 0, String(runsAll(t, z)));
}

section('Halimar Tidecaller');
{
  const t = base(); main(t);
  const aw = GY(t, 0, sp('Waves', 'Sorcery', 'Draw a card.\nAwaken 4—{5}{U}{U} (If you cast this spell for {5}{U}{U}, also put four +1/+1 counters on target land you control and it becomes a 0/0 Elemental creature with haste. It\'s still a land.)'));
  const plain = GY(t, 0, sp('Plain', 'Sorcery', 'Draw a card.'));
  const h = perm(t, 0, 'Halimar Tidecaller', 'Creature — Human Wizard Ally', 'When this creature enters, you may return target card with awaken from your graveyard to your hand.\nLand creatures you control have flying.', { p: '2', t: '3' });
  let ids = null;
  enters(t, h, d => (d.options?.some(o => o.id === aw.instanceId) ? (ids = d.options.map(o => o.id), [aw.instanceId]) : undefined));
  check('only the awaken card is offered, and returns', zone(t, aw) === 'hand' && zone(t, plain) === 'graveyard' && ids?.length === 1, `${zone(t, aw)} ${ids}`);
  const landMan = perm(t, 0, 'Walking Isle', 'Land Creature — Elemental', '', { p: '1', t: '1' });
  check('land creatures you control have flying', cardHasKeyword(landMan, definitionFor(t.game, landMan), 'Flying', t.game));
}

section('Aetherborn Marauder');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), theirs = creature(t, 1, 'T');
  a.counters = { '+1/+1': 3 }; b.counters = { '+1/+1': 2 }; theirs.counters = { '+1/+1': 4 };
  const m = perm(t, 0, 'Aetherborn Marauder', 'Creature — Aetherborn Rogue', 'Flying, lifelink\nWhen this creature enters, move any number of +1/+1 counters from other permanents you control onto this creature.', { p: '2', t: '2' });
  enters(t, m, d => (/A: how many/.test(d.prompt) ? 'n2' : /B: how many/.test(d.prompt) ? 'n0' : undefined));
  check('two move from A, none from B, the opponent keeps theirs', a.counters['+1/+1'] === 1 && b.counters['+1/+1'] === 2 && theirs.counters['+1/+1'] === 4 && m.counters?.['+1/+1'] === 2, JSON.stringify([a.counters, b.counters, m.counters]));
}

done();
