// Card rules batch 89 (agent A): each new wording played through the real game.   node tests/node/b371.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(89);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { compileEffectText, moveCard, definitionFor, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { goadersOf } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { effectRunsByItself, castText } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { untapStep } from '../../src/game/flow.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b371-def-${++uid}`;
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


const pow = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const zone = (t, c) => t.game.players.flatMap(p => [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary], ['phasedOut', p.deck.phasedOut]]).find(([, a]) => (a || []).some(x => x.instanceId === c.instanceId))?.[0];
const sp = (name, type, text, x = {}) => SC(name, type, text, x);
const GY = (t, i, s) => mk(t, i, 'graveyard', s);
const cre = (name, type = 'Creature — Bear', x = {}) => SC(name, type, x.text || '', { p: '2', t: '2', ...x });
const say = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const endTurnOf = (t, i) => { if (t.game.activePlayerId !== pid(t, i)) { advanceTurn(t.game); } advanceTurn(t.game); };
const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
const isAuto = (label, name, type, text, x = {}) => {
  const printed = scryfallToDefinition(SC(name, type, text, x)), d = /Instant|Sorcery/.test(type) ? { ...printed, oracleText: castText(printed.oracleText) } : printed;
  const r = analyzeDefinitionSupport(d);
  const bad = [...(r.triggers || []).filter(y => !y.fires || y.noAmount || !effectRunsByItself(y.effect, name)).map(y => y.text), ...(r.activated || []).filter(y => y.noAmount || !effectRunsByItself(y.ability.effect, name)).map(y => y.ability.text), ...(/Instant|Sorcery/.test(type) && !r.spell.supported ? [d.oracleText] : [])];
  check(`${label}: reads by itself`, !bad.length, JSON.stringify(bad).slice(0, 300));
};
const attacks = (t, c, pick) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: pid(t, 1) }], blocks: {} }; fire(t, ev(t, 'attacks', c, 0, { defenderId: pid(t, 1) }), pick); };
const t2 = () => { const t = base(); main(t); return t; };
const dmg = (t, targetId, amount, from = 1) => applyEffects(t.game, pid(t, from), [{ kind: 'damage', amount, targetId, sourceName: 'Zap' }], {});
const ev = (t, type, c, i = 0, extra = {}) => ({ type, sourceId: c.instanceId, controllerId: pid(t, i), ownerId: pid(t, i), playerId: pid(t, i), definitionId: c.definitionId, typeLine: definitionFor(t.game, c)?.typeLine || '', ...extra });

section('Spirit en-Kor: the next 1 damage goes to another creature');
{
  const text = 'Flying\n{0}: The next 1 damage that would be dealt to this creature this turn is dealt to target creature you control instead.';
  isAuto('Spirit en-Kor', 'Spirit en-Kor', 'Creature — Kor Spirit', text, { p: '2', t: '2', keywords: ['Flying'] });
  const t = t2();
  const kor = perm(t, 0, 'Spirit en-Kor', 'Creature — Kor Spirit', text, { p: '2', t: '2' }), big = creature(t, 0, 'Wall', 0, 8);
  const r = activate(t, kor, /dealt to target/, say({ target: big.instanceId }));
  check('activated', r.ok, r.error);
  dmg(t, kor.instanceId, 2);
  check('1 goes to the Wall', Number(big.damageMarked) === 1, `${big.damageMarked} / ${kor.damageMarked}`);
  check('the other 1 stays', Number(kor.damageMarked) === 1, kor.damageMarked);
}
section('Razia: the next 3 to one creature are dealt to another');
{
  const text = 'Flying, vigilance, haste\n{T}: The next 3 damage that would be dealt to target creature you control this turn is dealt to another target creature instead.';
  isAuto('Razia', 'Razia, Boros Archangel', 'Legendary Creature — Angel', text, { p: '6', t: '3' });
  const t = t2();
  const razia = perm(t, 0, 'Razia, Boros Archangel', 'Legendary Creature — Angel', text, { p: '6', t: '3' });
  const mine = creature(t, 0, 'Mine', 2, 9), theirs = creature(t, 1, 'Theirs', 2, 9);
  let second = null;
  activate(t, razia, /next 3 damage/, d => { if (d.options?.some(o => o.id === theirs.instanceId)) { if (d.options.some(o => o.id === mine.instanceId)) return mine.instanceId; second = d; return theirs.instanceId; } return mine.instanceId; });
  check('the second target may not be the first', !!second && !second.options.some(o => o.id === mine.instanceId), second?.options?.length);
  dmg(t, mine.instanceId, 5);
  check('3 redirected, 2 stay', Number(theirs.damageMarked) === 3 && Number(mine.damageMarked) === 2, `${theirs.damageMarked} ${mine.damageMarked}`);
}
section("Sivvi's Valor: all damage to the creature is dealt to you");
{
  const t = t2(), bear = creature(t, 0, 'Cub');
  cast(t, sp("Sivvi's Valor", 'Instant', 'All damage that would be dealt to target creature this turn is dealt to you instead.'), say({ target: bear.instanceId }));
  const before = life(t);
  dmg(t, bear.instanceId, 7); dmg(t, bear.instanceId, 2);
  check('the creature takes nothing', !bear.damageMarked && zone(t, bear) === 'battlefield', bear.damageMarked);
  check('you take it all', before - life(t) === 9, before - life(t));
}
section('Divert: the caster of the spell may pay 2');
{
  const text = "Change the target of target spell with a single target unless that spell's controller pays {2}.";
  isAuto('Divert', 'Divert', 'Instant', text);
  const c = compileEffectText(text, { sourceName: 'Divert' });
  check('payer is the spell, not the caster', c.effects[0].kind === 'b199A-spell-controller' && c.effects[1].payerBind === 'b199Apayer', JSON.stringify(c.effects));
  for (const pays of [true, false]) {
    const t = t2(), a = creature(t, 0, 'A', 2, 9), b = creature(t, 0, 'B', 2, 9);
    const divert = mk(t, 0, 'hand', sp('Divert', 'Instant', text, { cost: '{1}' }));
    const bolt = mk(t, 1, 'hand', sp('Zap', 'Instant', 'Zap deals 3 damage to target creature.', { cost: '{1}' }));
    mana(t); mana(t, 1); step(t, 1);
    t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
    const r1 = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1)); if (process.env.DBG) console.log(r1, t.game.stack.length, t.game.flow.op?.decision);
    let d; while ((d = t.decision())) t.answer(a.instanceId);
    check('the bolt is on the stack', r1.ok && t.game.stack.length === 1, r1.error);
    t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    const r2 = t.ctl.dispatch({ type: 'play', instanceId: divert.instanceId }, t.as(0));
    check('Divert cast', r2.ok, r2.error);
    let asked2 = false;
    settle(t, q => { if (/pay/i.test(`${q.title} ${q.prompt}`) && q.playerId === pid(t, 1)) { asked2 = true; return q.kind === 'confirm' ? pays : (q.options.find(o => (pays ? /^pay|yes/i : /no|don|counter|decline/i).test(o.label)) || q.options[0]).id; } return q.options?.some(o => o.id === b.instanceId) ? b.instanceId : undefined; });
    check(`asked the other player (${pays})`, asked2, JSON.stringify(asked.map(x => [x.title, x.prompt, x.options?.map(o => o.label)])));
    check(pays ? 'paid: the bolt keeps its target' : 'not paid: the bolt hits the other creature', pays ? a.damageMarked === 3 && !b.damageMarked : b.damageMarked === 3 && !a.damageMarked, `${a.damageMarked} ${b.damageMarked}`);
  }
}
section('Nectar Faerie: a Faerie or an Elf');
{
  const text = 'Flying\n{B}, {T}: Target Faerie or Elf gains lifelink until end of turn.';
  isAuto('Nectar Faerie', 'Nectar Faerie', 'Creature — Faerie Wizard', text, { p: '1', t: '1' });
  const t = t2(); mana(t);
  const n = perm(t, 0, 'Nectar Faerie', 'Creature — Faerie Wizard', text, { p: '1', t: '1' });
  const elf = creature(t, 0, 'Elf', 2, 2, 'Creature — Elf'), bear = creature(t, 0, 'Cub');
  let offered = null;
  const r = activate(t, n, /lifelink/, d => { if (d.options?.some(o => o.id === elf.instanceId)) { offered = d.options.map(o => o.id); return elf.instanceId; } return undefined; });
  check('offers Faeries and Elves only', r.ok && offered?.includes(n.instanceId) && !offered.includes(bear.instanceId), JSON.stringify([r.error, offered?.length]));
  check('the Elf has lifelink', cardHasKeyword(elf, definitionFor(t.game, elf), 'lifelink', t.game));
}
section('Wondrous Revival: up to three Heroes');
{
  const text = 'Return up to three target Hero creature cards from your graveyard to the battlefield.';
  isAuto('Wondrous Revival', 'Wondrous Revival', 'Sorcery', text);
  const t = t2();
  const h = GY(t, 0, cre('Hero1', 'Creature — Human Hero')), b = GY(t, 0, cre('NotHero'));
  let rows = null;
  cast(t, sp('Wondrous Revival', 'Sorcery', text), d => { if (d.kind === 'choose-many') { rows = d.options.map(o => o.id); return [h.instanceId]; } });
  check('only the Hero is offered and returns', rows?.length === 1 && zone(t, h) === 'battlefield' && zone(t, b) === 'graveyard', `${rows?.length} ${zone(t, h)}`);
}
section('Iname, Life Aspect: exile it, return Spirits');
{
  const text = 'When Iname dies, you may exile it. If you do, return any number of target Spirit cards from your graveyard to your hand.';
  isAuto('Iname', 'Iname, Life Aspect', 'Legendary Creature — Spirit', text, { p: '4', t: '4' });
  for (const yes of [true, false]) {
    const t = t2();
    const iname = perm(t, 0, 'Iname, Life Aspect', 'Legendary Creature — Spirit', text, { p: '4', t: '4' });
    const s1 = GY(t, 0, cre('S1', 'Creature — Spirit')), s2 = GY(t, 0, cre('S2', 'Creature — Spirit')), other = GY(t, 0, cre('NotSpirit'));
    die(t, iname, d => (d.kind === 'choose-many' ? [s1.instanceId, s2.instanceId] : d.kind === 'confirm' ? yes : d.kind === 'choose-one' ? (d.options.find(o => (yes ? /yes/i : /no/i).test(`${o.id} ${o.label}`)) || d.options[0]).id : undefined));
    check(`may (${yes}): Iname and the Spirits`, yes ? zone(t, iname) === 'exile' && zone(t, s1) === 'hand' && zone(t, s2) === 'hand' && zone(t, other) === 'graveyard' : zone(t, iname) === 'graveyard' && zone(t, s1) === 'graveyard', `${zone(t, iname)} ${zone(t, s1)}`);
  }
}
section('Split the Party: the caster picks half, rounded up');
{
  const text = "Choose target player. Return half the creatures they control to their owner's hand, rounded up.";
  isAuto('Split the Party', 'Split the Party', 'Sorcery', text);
  const t = t2();
  const cs = [0, 1, 2].map(i => creature(t, 1, `C${i}`)), mine = creature(t, 0, 'Mine');
  let who = null, n = null;
  cast(t, sp('Split the Party', 'Sorcery', text), d => { if (d.kind === 'choose-many') { who = d.playerId; n = [d.min, d.max]; return [cs[0].instanceId, cs[2].instanceId]; } return d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined; });
  check('you choose exactly 2 of 3', who === pid(t, 0) && n?.[0] === 2 && n[1] === 2, JSON.stringify(n));
  check('those two return', cs.map(c => zone(t, c)).join() === 'hand,battlefield,hand' && zone(t, mine) === 'battlefield', cs.map(c => zone(t, c)).join());
}
section('Cabal Conditioning: chosen players discard the greatest mana value');
{
  const text = 'Any number of target players each discard a number of cards equal to the greatest mana value among permanents you control.';
  isAuto('Cabal Conditioning', 'Cabal Conditioning', 'Sorcery', text);
  const t = t2();
  perm(t, 0, 'Big', 'Artifact', '', { cmc: 2 });
  const theirs = [0, 1, 2].map(i => mk(t, 1, 'hand', cre(`H${i}`))), mineH = mk(t, 0, 'hand', cre('Keep'));
  let by = null;
  cast(t, sp('Cabal Conditioning', 'Sorcery', text), d => { if (/discard/i.test(d.prompt)) { by = d.playerId; return [theirs[0].instanceId, theirs[1].instanceId]; } if (d.options?.some(o => o.id === pid(t, 1))) return [pid(t, 1)]; });
  check('the opponent chooses their two', by === pid(t, 1) && zone(t, theirs[0]) === 'graveyard' && zone(t, theirs[1]) === 'graveyard' && zone(t, theirs[2]) === 'hand', theirs.map(c => zone(t, c)).join());
  check('a player not chosen keeps cards', zone(t, mineH) === 'hand');
}
section('Revival Experiment: one card of each permanent type, 3 life each');
{
  const text = 'For each permanent type, return up to one card of that type from your graveyard to the battlefield. You lose 3 life for each card returned this way. Exile Revival Experiment.';
  isAuto('Revival Experiment', 'Revival Experiment', 'Sorcery', text);
  const t = t2();
  const c1 = GY(t, 0, cre('C1')), c2 = GY(t, 0, cre('C2')), art = GY(t, 0, sp('Rock', 'Artifact', '')), walker = GY(t, 0, sp('Walker', 'Legendary Planeswalker — Test', '', { loyalty: '4' })), aura = GY(t, 0, sp('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.')), inst = GY(t, 0, sp('Zap', 'Instant', ''));
  const host = creature(t, 0, 'Host');
  const before = life(t);
  const x = cast(t, sp('Revival Experiment', 'Sorcery', text), say({ 'revival:Artifact': art.instanceId, 'revival:Creature': c2.instanceId, 'revival-host': host.instanceId, 'revival:Enchantment': aura.instanceId, 'revival:Planeswalker': walker.instanceId }));
  check('one creature only', zone(t, c2) === 'battlefield' && zone(t, c1) === 'graveyard', `${zone(t, c1)} ${zone(t, c2)}`);
  check('artifact and planeswalker (with loyalty) return', zone(t, art) === 'battlefield' && zone(t, walker) === 'battlefield' && walker.counters?.loyalty === 4, `${zone(t, walker)} ${walker.counters?.loyalty}`);
  check('the Aura returns attached', zone(t, aura) === 'battlefield' && aura.attachedTo === host.instanceId, `${zone(t, aura)} ${aura.attachedTo}`);
  check('12 life, spell exiled, instant stays', before - life(t) === 12 && zone(t, x.c) === 'exile' && zone(t, inst) === 'graveyard', `${before - life(t)} ${zone(t, x.c)}`);
}
section("Evil's Thrall: kept longer with a bigger Villain");
{
  const text = 'Gain control of target creature until end of turn. If you control a Villain with greater mana value than that creature, gain control of that creature until the end of your next turn instead. Untap that creature. It gains haste until end of turn.';
  isAuto("Evil's Thrall", "Evil's Thrall", 'Sorcery', text);
  for (const [villain, mvV] of [[true, 5], [true, 2], [false, 9]]) {
    const t = t2();
    const foe = creature(t, 1, 'Foe', 2, 2, 'Creature — Bear', { cmc: 3 });
    perm(t, 0, 'Boss', villain ? 'Creature — Human Villain' : 'Creature — Human', '', { p: '1', t: '1', cmc: mvV });
    cast(t, sp("Evil's Thrall", 'Sorcery', text), say({ target: foe.instanceId }));
    const mineNow = () => bf(t, 0).some(c => c.instanceId === foe.instanceId);
    check(`you have it now (${villain} ${mvV})`, mineNow());
    const long = villain && mvV > 3;
    t.game.activePlayerId = pid(t, 0);
    const ctl = () => mineNow();
    endTurnOf(t, 0);
    check(long ? 'still yours after this turn' : 'returned at end of turn', ctl() === long, `${ctl()}`);
    if (long) { endTurnOf(t, 1); check('still yours during the other turn', ctl()); endTurnOf(t, 0); check('returns after your next turn', !ctl()); }
  }
}
section('Inspire Awe: only enchanted and enchantment creatures deal combat damage');
{
  const text = 'Prevent all combat damage that would be dealt this turn except combat damage that would be dealt by enchanted creatures and enchantment creatures. Scry 2.';
  isAuto('Inspire Awe', 'Inspire Awe', 'Instant', text);
  const t = t2();
  const plain = creature(t, 0, 'Plain', 2, 2), ench = creature(t, 0, 'Nymph', 3, 3, 'Enchantment Creature — Nymph'), worn = creature(t, 0, 'Worn', 4, 4);
  const aura = perm(t, 0, 'Wings', 'Enchantment — Aura', 'Enchant creature'); aura.attachedTo = worn.instanceId;
  cast(t, sp('Inspire Awe', 'Instant', text), d => (d.options ? undefined : { top: (d.cards || []).map(c => c.instanceId || c.id), bottom: [] }));
  const before = life(t, 1);
  t.game.phase = 'combat'; t.game.flow.priority = null; t.game.flow.queue = [];
  const r = t.try(0, { type: 'attack', attacks: [plain, ench, worn].map(c => ({ instanceId: c.instanceId, defenderId: pid(t, 1) })) });
  check('attacks', r.ok, r.error);
  for (let n = 0; n < 40 && life(t, 1) === before; n++) { const d = t.decision(); if (d) { t.answer(d.options?.[0]?.id ?? []); continue; } const h = t.game.flow.priority?.holderId; if (!h) break; t.ctl.dispatch({ type: 'pass' }, { playerId: h }); }
  check('7 damage: not the plain creature', before - life(t, 1) === 7, before - life(t, 1));
}
section('Serene Sunset and Prismatic Boon: X creatures');
{
  const sunset = 'Prevent all combat damage X target creatures would deal this turn.';
  isAuto('Serene Sunset', 'Serene Sunset', 'Instant', sunset);
  const t = t2(), a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
  cast(t, sp('Serene Sunset', 'Instant', sunset, { cost: '{X}{G}' }), d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  const fog = (t.game.combatPrevention || []).map(x => x.cardId);
  check('the two chosen only', fog.length === 2 && fog.includes(a.instanceId) && fog.includes(b.instanceId) && !fog.includes(c.instanceId), JSON.stringify(fog));
  const boon = 'Choose a color. X target creatures gain protection from the chosen color until end of turn.';
  isAuto('Prismatic Boon', 'Prismatic Boon', 'Instant', boon);
  const u = t2(), x = creature(u, 0, 'X'), y = creature(u, 0, 'Y'), z = creature(u, 0, 'Z');
  cast(u, sp('Prismatic Boon', 'Instant', boon, { cost: '{X}{W}' }), d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [x.instanceId, y.instanceId] : d.options?.some(o => o.id === 'red') ? 'red' : undefined));
  const prot = card2 => /protection from red/.test(JSON.stringify(card2.temporaryEffects || []));
  check('two get protection from red', prot(x) && prot(y) && !prot(z), JSON.stringify(x.temporaryEffects));
}
section('Vitality Hunter: lifelink counters on up to X creatures');
{
  const text = 'Lifelink\nWhen this creature becomes monstrous, put a lifelink counter on each of up to X target creatures.';
  isAuto('Vitality Hunter', 'Vitality Hunter', 'Creature — Nightmare', 'Lifelink\n{X}{W}{W}: Monstrosity X.\nWhen this creature becomes monstrous, put a lifelink counter on each of up to X target creatures.', { p: '3', t: '4' });
  const t = t2(); mana(t);
  const v = perm(t, 0, 'Vitality Hunter', 'Creature — Nightmare', 'Lifelink\n{X}{W}{W}: Monstrosity X.\nWhen this creature becomes monstrous, put a lifelink counter on each of up to X target creatures.', { p: '3', t: '4' });
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  let max = null;
  const r = activate(t, v, /Monstrosity/, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? ((max = d.max), [a.instanceId, b.instanceId]) : undefined));
  check('up to X=2 and both get a counter', r.ok && max === 2 && a.counters?.lifelink === 1 && b.counters?.lifelink === 1, `${r.error} ${max} ${JSON.stringify(a.counters)}`);
  check('the counter gives lifelink', cardHasKeyword(a, definitionFor(t.game, a), 'lifelink', t.game));
}
section('Kaboom!: a reveal per chosen player or planeswalker');
{
  const text = "Choose any number of target players or planeswalkers. For each of them, reveal cards from the top of your library until you reveal a nonland card, Kaboom! deals damage equal to that card's mana value to that player or planeswalker, then you put the revealed cards on the bottom of your library in any order.";
  isAuto('Kaboom!', 'Kaboom!', 'Sorcery', text);
  const t = t2();
  const pw = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '9' }); pw.counters = { loyalty: 9 };
  const l = lib(t);
  const cards = [sp('L1', 'Land', ''), sp('Three', 'Sorcery', '', { cmc: 3 }), sp('Five', 'Sorcery', '', { cmc: 5 })].reverse().map(s => { const c = mk(t, 0, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse();
  const before = life(t, 1);
  cast(t, sp('Kaboom!', 'Sorcery', text), d => (d.kind === 'choose-many' ? [pid(t, 1), pw.instanceId] : undefined));
  check('3 to the player, 5 to the planeswalker', before - life(t, 1) === 3 && pw.counters.loyalty === 4, `${before - life(t, 1)} ${pw.counters.loyalty}`);
  check('the revealed cards are on the bottom', lib(t).slice(-3).every(c => cards.some(x => x.instanceId === c.instanceId)));
}
section('Render Inert and Mabel: remove up to N counters');
{
  const text = 'Remove up to five counters from target permanent.\nDraw a card.';
  isAuto('Render Inert', 'Render Inert', 'Sorcery', text);
  const t = t2(), c = creature(t, 1, 'C'); c.counters = { '+1/+1': 4, charge: 4 };
  const n0 = hand(t);
  const maxes = [];
  cast(t, sp('Render Inert', 'Sorcery', text), d => (d.kind === 'number' ? (maxes.push(d.max), d.max === 4 && maxes.length === 1 ? 3 : d.max) : d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('five at most across kinds', c.counters['+1/+1'] === 1 && c.counters.charge === 2 && maxes.join() === '4,2', `${JSON.stringify(c.counters)} ${maxes}`);
  check('draws', hand(t) === n0 + 1);
  const mabel = 'Deathtouch\nWhen Mabel enters, remove up to three counters from another target creature or planeswalker.';
  isAuto('Mabel', 'Mabel, Bitter Recluse', 'Legendary Creature — Mouse Warlock', mabel, { p: '1', t: '1' });
  const u = t2(), foe = creature(u, 1, 'Foe'); foe.counters = { '+1/+1': 2 };
  const m = perm(u, 0, 'Mabel, Bitter Recluse', 'Legendary Creature — Mouse Warlock', mabel, { p: '1', t: '1' });
  let offered = null;
  enter(u, m, d => (d.kind === 'number' ? d.max : ((offered = d.options.map(o => o.id)), foe.instanceId)));
  check('not itself; counters removed', !offered?.includes(m.instanceId) && foe.counters['+1/+1'] === 0, JSON.stringify(foe.counters));
}
section("Dramatist's Puppet, Bribe Taker, Dathon: counter choices");
{
  const puppet = "When this creature enters, for each kind of counter on target permanent, put another counter of that kind on it or remove one from it.";
  isAuto("Dramatist's Puppet", "Dramatist's Puppet", 'Artifact Creature — Construct', puppet, { p: '2', t: '4' });
  const t = t2(), c = creature(t, 1, 'C'); c.counters = { '+1/+1': 2, stun: 1 };
  const p = perm(t, 0, "Dramatist's Puppet", 'Artifact Creature — Construct', puppet, { p: '2', t: '4' });
  enter(t, p, d => (/counters on/.test(d.prompt) ? (/^\+1/.test(d.prompt) ? 'add' : 'remove') : d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('one more +1/+1, one fewer stun', c.counters['+1/+1'] === 3 && c.counters.stun === 0, JSON.stringify(c.counters));
  const bribe = 'Trample\nWhen this creature enters, for each kind of counter on permanents you control, you may put your choice of a +1/+1 counter or a counter of that kind on this creature.';
  isAuto('Bribe Taker', 'Bribe Taker', 'Creature — Rhino Warrior', bribe, { p: '6', t: '6' });
  const u = t2(), a = creature(u, 0, 'A'); a.counters = { flying: 1 };
  const z = perm(u, 0, 'Z', 'Artifact', ''); z.counters = { charge: 2 };
  const bt = perm(u, 0, 'Bribe Taker', 'Creature — Rhino Warrior', bribe, { p: '6', t: '6' });
  enter(u, bt, d => (/flying/.test(d.prompt) ? 'flying' : /charge/.test(d.prompt) ? '+1/+1' : undefined));
  check('a flying counter and a +1/+1 counter', bt.counters?.flying === 1 && bt.counters?.['+1/+1'] === 1 && !bt.counters?.charge, JSON.stringify(bt.counters));
  const dathon = 'Whenever you cast an enchantment spell, draw a card.\n{2}: Choose a counter on target enchantment you control. Put another counter of that kind on it. Activate only as a sorcery.';
  isAuto('Dathon', 'Dathon, His Heart Open', 'Legendary Creature — Officer', dathon, { p: '3', t: '3' });
  const v = t2(); mana(v);
  const saga = perm(v, 0, 'Tale', 'Enchantment — Saga', ''); saga.counters = { lore: 1, quest: 2 };
  const d0 = perm(v, 0, 'Dathon, His Heart Open', 'Legendary Creature — Officer', dathon, { p: '3', t: '3' });
  const r = activate(v, d0, /Choose a counter/, d => (/kind on it/.test(d.prompt) ? 'quest' : d.options?.[0]?.id));
  check('the chosen kind gets one more', r.ok && saga.counters.quest === 3 && saga.counters.lore === 1, `${r.error} ${JSON.stringify(saga.counters)}`);
}
section('Julian Bashir: return a creature card with mana value up to his power');
{
  const text = "Whenever Julian Bashir attacks, return target creature card with mana value X or less from your graveyard to the battlefield, where X is Julian Bashir's power.";
  isAuto('Julian', 'Julian Bashir, Frontier Doctor', 'Legendary Creature — Human Doctor', text, { p: '1', t: '1' });
  const t = t2();
  const j = perm(t, 0, 'Julian Bashir, Frontier Doctor', 'Legendary Creature — Human Doctor', text, { p: '1', t: '1' }); j.counters = { '+1/+1': 1 };
  const two = GY(t, 0, cre('Two', 'Creature — Bear', { cmc: 2 })), three = GY(t, 0, cre('Three', 'Creature — Bear', { cmc: 3 }));
  let offered = null;
  attacks(t, j, d => ((offered = d.options.map(o => o.id)), two.instanceId));
  check('power 2: only the 2-drop', offered?.length === 1 && zone(t, two) === 'battlefield' && zone(t, three) === 'graveyard', `${offered?.length} ${zone(t, two)}`);
}
section('Phyrexian Purge: 3 life for each target');
{
  const text = 'This spell costs 3 life more to cast for each target.\nDestroy any number of target creatures.';
  isAuto('Phyrexian Purge', 'Phyrexian Purge', 'Sorcery', text);
  const t = t2(), a = creature(t, 1, 'A'), b = creature(t, 1, 'B');
  const before = life(t);
  cast(t, sp('Phyrexian Purge', 'Sorcery', text), d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('both destroyed, 6 life paid', zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && before - life(t) === 6, `${before - life(t)}`);
  const u = t2(), c = creature(u, 1, 'C'); u.P(0).life = 2;
  const card = mk(u, 0, 'hand', sp('Phyrexian Purge', 'Sorcery', text, { cost: '{1}' })); mana(u);
  u.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, u.as(0));
  const q = u.decision();
  const r = q ? u.ctl.dispatch({ type: 'answer', key: q.key, value: [c.instanceId] }, u.as(0)) : { ok: true };
  check('not enough life: not cast', !r.ok && zone(u, c) === 'battlefield' && u.P(0).life === 2, r.error);
}
section("Kaervek's Torch: targeting it costs 2 more");
{
  const text = "As long as Kaervek's Torch is on the stack, spells that target it cost {2} more to cast.\nKaervek's Torch deals X damage to any target.";
  isAuto("Kaervek's Torch", "Kaervek's Torch", 'Sorcery', text);
  for (const n of [1, 3]) {
    const t = t2();
    const counter = mk(t, 1, 'hand', sp('No', 'Instant', 'Counter target spell.', { cost: '{U}' }));
    t.edit({ kind: 'mana', playerId: pid(t, 1), color: 'U', delta: n, amount: n });
    const torch = mk(t, 0, 'hand', sp("Kaervek's Torch", 'Sorcery', text, { cost: '{X}{R}' })); mana(t);
    const r = t.ctl.dispatch({ type: 'play', instanceId: torch.instanceId }, t.as(0));
    let d; while ((d = t.decision())) t.answer(d.kind === 'number' ? 2 : pid(t, 1));
    t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
    const r2 = t.ctl.dispatch({ type: 'play', instanceId: counter.instanceId }, t.as(1));
    let err = r2.error; let k = 0; while ((d = t.decision()) && k++ < 5) { const res = t.ctl.dispatch({ type: 'answer', key: d.key, value: d.options[0].id }, t.as(1)); if (!res.ok) err = res.error; if (!res.ok) break; }
    const cast2 = zone(t, counter) !== 'hand';
    check(`with ${n} mana the counter ${n === 3 ? 'is cast' : 'is not'}`, r.ok && cast2 === (n === 3), `${cast2} ${err}`);
  }
}
section('Nimble Hobbit: pay, then tap');
{
  const text = 'Whenever this creature attacks, you may sacrifice a Food or pay {2}{W}. When you do, tap target creature an opponent controls.';
  isAuto('Nimble Hobbit', 'Nimble Hobbit', 'Creature — Halfling Peasant', text, { p: '1', t: '3' });
  for (const how of ['food', 'mana', 'none']) {
    const t = t2(); mana(t);
    const h = perm(t, 0, 'Nimble Hobbit', 'Creature — Halfling Peasant', text, { p: '1', t: '3' }), food = perm(t, 0, 'Bun', 'Artifact — Food', ''), foe = creature(t, 1, 'Foe');
    const w = () => t.P(0).mana.available.W; const before = w();
    attacks(t, h, d => (/Sacrifice a Food or pay/.test(d.prompt) ? (how === 'none' ? null : how) : /Tap which/.test(d.prompt) ? foe.instanceId : undefined));
    check(`${how}: tapped only when paid`, !!foe.tapped === (how !== 'none'), `${foe.tapped}`);
    check(`${how}: the right cost`, (zone(t, food) === 'graveyard') === (how === 'food') && (w() < before) === (how === 'mana'), `${zone(t, food)} ${before - w()}`);
  }
}
section("Aethermage's Touch");
{
  const text = 'Reveal the top four cards of your library. You may put a creature card from among them onto the battlefield. It gains "At the beginning of your end step, return this creature to its owner\'s hand." Then put the rest of the cards revealed this way on the bottom of your library in any order.';
  isAuto("Aethermage's Touch", "Aethermage's Touch", 'Instant', text);
  const t = t2(); const l = lib(t);
  const cards = [sp('L1', 'Land', ''), cre('Chosen'), sp('L2', 'Land', ''), sp('L3', 'Land', '')].reverse().map(s => { const c = mk(t, 0, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse();
  cast(t, sp("Aethermage's Touch", 'Instant', text), d => (d.options?.some(o => o.id === cards[1].instanceId) ? cards[1].instanceId : undefined));
  check('the creature enters, three go to the bottom', zone(t, cards[1]) === 'battlefield' && lib(t).slice(-3).every(c => cards.some(x => x.instanceId === c.instanceId)), zone(t, cards[1]));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  if (process.env.DBG) console.log(definitionFor(t.game, cards[1]).oracleText, cards[1].grantedText, t.game.log.slice(0, 8).map(e => e.text));
  check('it returns to hand at your end step', zone(t, cards[1]) === 'hand', zone(t, cards[1]));
}
section('Elemental Resonance: mana equal to the enchanted permanent\u2019s cost');
{
  const text = "Enchant permanent\nAt the beginning of your first main phase, add mana equal to enchanted permanent's mana cost.";
  isAuto('Elemental Resonance', 'Elemental Resonance', 'Enchantment — Aura', text);
  const t = t2();
  const host = perm(t, 1, 'Big', 'Artifact', '', { cost: '{2}{G}{G/U}' });
  const a = perm(t, 0, 'Elemental Resonance', 'Enchantment — Aura', text); a.attachedTo = host.instanceId;
  const m = () => ({ ...t.P(0).mana.available }); const before = m();
  fire(t, { type: 'precombat-main-start', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (/which mana/.test(d.prompt) ? 'U' : undefined));
  const after = m();
  check('2 colorless, 1 green, 1 blue', after.C - before.C === 2 && after.G - before.G === 1 && after.U - before.U === 1, JSON.stringify([before, after]));
}
section('Sarpadian Empires: the kind chosen as it enters');
{
  const text = 'As this artifact enters, choose white Citizen, blue Camarid, black Thrull, red Goblin, or green Saproling.\n{3}, {T}: Create a 1/1 creature token of the chosen color and type.';
  isAuto('Sarpadian Empires', 'Sarpadian Empires, Vol. VII', 'Artifact — Book', text);
  const t = t2(); mana(t);
  const x = cast(t, sp('Sarpadian Empires, Vol. VII', 'Artifact — Book', text), d => (d.options?.some(o => o.id === 'black Thrull') ? 'black Thrull' : undefined));
  const s = bf(t, 0).find(c => c.instanceId === x.c.instanceId); if (s) { s.enteredTurn = 0; s.tapped = false; }
  const r = activate(t, s, /Create a 1\/1/);
  const tok = bf(t, 0).find(c => c.token);
  check('a black Thrull', r.ok && /Thrull/.test(definitionFor(t.game, tok)?.typeLine || '') && (definitionFor(t.game, tok)?.colors || []).join() === 'B', `${r.error} ${def(t, tok)}`);
}
section("Beckoning Will-o'-Wisp");
{
  const text = 'Flying\nLure the Unwary — At the beginning of combat on your turn, choose an opponent.\nCreatures attacking the last chosen player get +1/+0.';
  isAuto('Wisp', "Beckoning Will-o'-Wisp", 'Creature — Spirit', text, { p: '1', t: '3' });
  const t = t2();
  perm(t, 0, "Beckoning Will-o'-Wisp", 'Creature — Spirit', text, { p: '1', t: '3' });
  const bear = creature(t, 0, 'Cub');
  t.game.phase = 'begin-combat';
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('not attacking: no bonus', pow(t, bear) === 2, pow(t, bear));
  t.game.combatState = { attackers: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  check('attacking the chosen player: +1/+0', pow(t, bear) === 3, pow(t, bear));
}
section('Thunderkin Awakener');
{
  const text = "Haste\nWhenever this creature attacks, choose target Elemental creature card in your graveyard with toughness less than this creature's toughness. Return that card to the battlefield tapped and attacking. Sacrifice it at the beginning of the next end step.";
  isAuto('Thunderkin', 'Thunderkin Awakener', 'Creature — Elemental Shaman', text, { p: '1', t: '2' });
  const t = t2();
  const k = perm(t, 0, 'Thunderkin Awakener', 'Creature — Elemental Shaman', text, { p: '1', t: '2' });
  const small = GY(t, 0, cre('Small', 'Creature — Elemental', { p: '3', t: '1' })), big = GY(t, 0, cre('Big', 'Creature — Elemental', { t: '2' })), bear = GY(t, 0, cre('Bear', 'Creature — Bear', { t: '1' }));
  let offered = null;
  attacks(t, k, d => ((offered = d.options.map(o => o.id)), small.instanceId));
  check('only the smaller Elemental', offered?.length === 1 && offered[0] === small.instanceId, JSON.stringify(offered));
  check('tapped and attacking', zone(t, small) === 'battlefield' && small.tapped && t.game.combatState.attackers.some(a => a.instanceId === small.instanceId));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('sacrificed at end step', zone(t, small) === 'graveyard', zone(t, small));
}
section('Livio: exile with an aegis counter, then return');
{
  const text = "{1}{W}: Choose another target creature. Its controller may exile it with an aegis counter on it.\n{2}{W}, {T}: Return all exiled cards with aegis counters on them to the battlefield under their owners' control.";
  isAuto('Livio', 'Livio, Oathsworn Sentinel', 'Legendary Creature — Human Knight', text, { p: '2', t: '2' });
  const t = t2(); mana(t);
  const l = perm(t, 0, 'Livio, Oathsworn Sentinel', 'Legendary Creature — Human Knight', text, { p: '2', t: '2' }), foe = creature(t, 1, 'Foe'), foe2 = creature(t, 1, 'Foe2');
  let by = null;
  activate(t, l, /Choose another/, d => (/aegis/.test(d.prompt) ? ((by = d.playerId), 'yes') : d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined));
  check('its controller decides; exiled', by === pid(t, 1) && zone(t, foe) === 'exile', `${zone(t, foe)}`);
  activate(t, l, /Choose another/, d => (/aegis/.test(d.prompt) ? 'no' : foe2.instanceId));
  check('declined: stays', zone(t, foe2) === 'battlefield');
  const r = activate(t, l, /Return all exiled/);
  check('returns to its owner', r.ok && bf(t, 1).some(c => c.instanceId === foe.instanceId), `${r.error} ${zone(t, foe)}`);
}
section('Oath of Lim-Dûl');
{
  const text = 'Whenever you lose life, for each 1 life you lost, sacrifice a permanent other than this enchantment unless you discard a card.\n{B}{B}: Draw a card.';
  isAuto('Oath', 'Oath of Lim-Dûl', 'Enchantment', text);
  const t = t2();
  const oath = perm(t, 0, 'Oath of Lim-Dûl', 'Enchantment', text), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), h = mk(t, 0, 'hand', cre('H'));
  applyEffects(t.game, pid(t, 0), [{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1 }], {});
  queueTriggers(t.game, { type: 'life-lost', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 2 });
  let n = 0;
  settle(t, d => (/Life lost/.test(d.prompt) ? (n++ === 0 ? h.instanceId : a.instanceId) : undefined));
  check('one discard, one sacrifice', zone(t, h) === 'graveyard' && zone(t, a) === 'graveyard' && zone(t, b) === 'battlefield' && zone(t, oath) === 'battlefield', `${zone(t, h)} ${zone(t, a)} ${n}`);
}
section("Razia's Purification");
{
  const text = 'Each player chooses three permanents they control, then sacrifices the rest.';
  isAuto("Razia's Purification", "Razia's Purification", 'Sorcery', text);
  const t = t2();
  const mine = [0, 1, 2, 3].map(i => creature(t, 0, `M${i}`)), theirs = [0, 1].map(i => creature(t, 1, `T${i}`));
  const who = [];
  cast(t, sp("Razia's Purification", 'Sorcery', text), d => (d.kind === 'choose-many' ? (who.push(d.playerId), mine.slice(1).map(c => c.instanceId)) : undefined));
  check('you keep three; they keep both', mine.map(c => zone(t, c)).join() === 'graveyard,battlefield,battlefield,battlefield' && theirs.every(c => zone(t, c) === 'battlefield') && who.length === 1, mine.map(c => zone(t, c)).join());
}
section('Disciple of Caelus Nin');
{
  const text = "When this creature enters, starting with you, each player chooses up to five permanents they control. All permanents other than this creature that weren't chosen this way phase out.\nPermanents can't phase in.";
  isAuto('Disciple', 'Disciple of Caelus Nin', 'Creature — Human Wizard', text, { p: '3', t: '4' });
  const t = t2();
  const kept = creature(t, 0, 'K'), gone = creature(t, 0, 'G'), theirs = creature(t, 1, 'T');
  const d0 = perm(t, 0, 'Disciple of Caelus Nin', 'Creature — Human Wizard', text, { p: '3', t: '4' });
  enter(t, d0, d => (d.playerId === pid(t, 0) ? [kept.instanceId] : []));
  check('unchosen phase out, the Disciple stays', zone(t, kept) === 'battlefield' && zone(t, gone) === 'phasedOut' && zone(t, theirs) === 'phasedOut' && zone(t, d0) === 'battlefield', `${zone(t, gone)} ${zone(t, theirs)}`);
  t.game.activePlayerId = pid(t, 1); untapStep(t.game);
  check('they cannot phase in', zone(t, theirs) === 'phasedOut', zone(t, theirs));
  moveCard(t.game, d0.instanceId, 'graveyard'); untapStep(t.game);
  check('once the Disciple is gone they do', zone(t, theirs) === 'battlefield', zone(t, theirs));
}
section('Tectonic Hellion');
{
  const text = 'Haste\nWhenever this creature attacks, each player who controls the most lands sacrifices two lands of their choice.';
  isAuto('Tectonic Hellion', 'Tectonic Hellion', 'Creature — Hellion', text, { p: '8', t: '5' });
  const t = t2();
  const h = perm(t, 0, 'Tectonic Hellion', 'Creature — Hellion', text, { p: '8', t: '5' });
  const mine = [0, 1].map(i => perm(t, 0, `ML${i}`, 'Land', '')), theirs = [0, 1, 2].map(i => perm(t, 1, `TL${i}`, 'Land', ''));
  attacks(t, h, d => (d.kind === 'choose-many' ? theirs.slice(1).map(c => c.instanceId) : undefined));
  check('only the player with the most lands', mine.every(c => zone(t, c) === 'battlefield') && theirs.map(c => zone(t, c)).join() === 'battlefield,graveyard,graveyard', theirs.map(c => zone(t, c)).join());
}
section('Liege of the Hollows');
{
  const text = 'When this creature dies, each player may pay any amount of mana. Then each player creates a number of 1/1 green Squirrel creature tokens equal to the amount of mana they paid this way.';
  isAuto('Liege', 'Liege of the Hollows', 'Creature — Spirit', text, { p: '3', t: '4' });
  const t = t2(); mana(t, 0);
  t.edit({ kind: 'mana', playerId: pid(t, 1), color: 'G', delta: 2, amount: 2 });
  const l = perm(t, 0, 'Liege of the Hollows', 'Creature — Spirit', text, { p: '3', t: '4' });
  die(t, l, d => (d.kind === 'number' ? (d.playerId === pid(t, 0) ? 3 : d.max) : undefined));
  const sq = i => bf(t, i).filter(c => c.token).length;
  check('3 for you, 2 for them', sq(0) === 3 && sq(1) === 2, `${sq(0)} ${sq(1)}`);
}
section('Extirpate');
{
  const text = "Split second\nChoose target card in a graveyard other than a basic land card. Search its owner's graveyard, hand, and library for all cards with the same name as that card and exile them. Then that player shuffles.";
  isAuto('Extirpate', 'Extirpate', 'Instant', text);
  const t = t2();
  const g = GY(t, 1, cre('Twin')), h = mk(t, 1, 'hand', cre('Twin')), l = mk(t, 1, 'library', cre('Twin')), o = GY(t, 1, cre('Other')), land = GY(t, 1, sp('Forest', 'Basic Land — Forest', '')), mine = GY(t, 0, cre('Twin'));
  let offered = [];
  cast(t, sp('Extirpate', 'Instant', text), d => ((offered = d.options.map(o2 => o2.id)), g.instanceId));
  check('a basic land is not offered', !offered.includes(land.instanceId) && offered.includes(o.instanceId), offered.length);
  check('all copies of that owner are exiled', [g, h, l].every(c => zone(t, c) === 'exile') && zone(t, o) === 'graveyard' && zone(t, mine) === 'graveyard', [g, h, l].map(c => zone(t, c)).join());
}
section('Serene Sleuth');
{
  const text = 'At the beginning of combat on your turn, investigate for each goaded creature you control. Then each creature you control is no longer goaded.';
  isAuto('Serene Sleuth', 'Serene Sleuth', 'Creature — Human Detective', text, { p: '2', t: '2' });
  const t = t2();
  perm(t, 0, 'Serene Sleuth', 'Creature — Human Detective', text, { p: '2', t: '2' });
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  for (const c of [a, b]) c.temporaryEffects = [{ kind: 'goad', by: pid(t, 1), expires: `turn-start:${pid(t, 1)}` }];
  t.game.phase = 'begin-combat';
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  if (process.env.DBG) console.log(bf(t, 0).map(c => [def(t, c), c.token, definitionFor(t.game, c)?.typeLine]), t.game.log.slice(0, 8).map(e => e.text));
  check('two Clues', bf(t, 0).filter(c => c.token && /Clue/.test(definitionFor(t.game, c)?.typeLine || '')).length === 2);
  check('no longer goaded', !goadersOf(t.game, a, pid(t, 0)).size && !goadersOf(t.game, b, pid(t, 0)).size);
}
section('Story Circle');
{
  const text = 'As this enchantment enters, choose a color.\n{W}: The next time a source of your choice of the chosen color would deal damage to you this turn, prevent that damage.';
  isAuto('Story Circle', 'Story Circle', 'Enchantment', text);
  const t = t2(); mana(t);
  const x = cast(t, sp('Story Circle', 'Enchantment', text), d => (d.options?.some(o => o.id === 'R') ? 'R' : undefined));
  const red = creature(t, 1, 'RedOne', 2, 2, 'Creature — Goblin', { colors: ['R'] }), green = creature(t, 1, 'GreenOne', 2, 2, 'Creature — Elf', { colors: ['G'] });
  const s = bf(t, 0).find(c => c.instanceId === x.c.instanceId);
  let offered = [];
  const r = activate(t, s, /next time/, d => ((offered = d.options.map(o => o.id)), red.instanceId));
  check('only red sources are offered', r.ok && offered.includes(red.instanceId) && !offered.includes(green.instanceId), `${r.error} ${offered.length}`);
  const before = life(t);
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', amount: 4, targetId: pid(t, 0), sourceName: 'RedOne' }], { sourceId: red.instanceId });
  check('that damage is prevented', life(t) === before, before - life(t));
}
section('Creeping Chill');
{
  const text = 'Creeping Chill deals 3 damage to each opponent and you gain 3 life.\nWhen Creeping Chill is put into your graveyard from your library, you may exile it. If you do, Creeping Chill deals 3 damage to each opponent and you gain 3 life.';
  isAuto('Creeping Chill', 'Creeping Chill', 'Sorcery', text);
  const t = t2(); const a = life(t, 0), b = life(t, 1);
  cast(t, sp('Creeping Chill', 'Sorcery', text));
  check('cast: once only', life(t, 1) === b - 3 && life(t, 0) === a + 3, `${life(t, 0) - a} ${b - life(t, 1)}`);
  const c = mk(t, 0, 'library', sp('Creeping Chill', 'Sorcery', text)); const l = lib(t); l.splice(l.indexOf(c), 1); l.unshift(c);
  cast(t, sp('Sift', 'Sorcery', 'Mill a card.'), d => (d.kind === 'confirm' ? true : d.options?.find(o => /yes|exile/i.test(`${o.id}`))?.id));
  check('milled: it drains from the graveyard and is exiled', life(t, 1) === b - 6 && life(t, 0) === a + 6 && zone(t, c) === 'exile', `${life(t, 0) - a} ${b - life(t, 1)} ${zone(t, c)}`);
}
section('Foster');
{
  const text = 'Whenever a creature you control dies, you may pay {1}. If you do, reveal cards from the top of your library until you reveal a creature card. Put that card into your hand and the rest into your graveyard.';
  isAuto('Foster', 'Foster', 'Enchantment', text);
  for (const pays of [true, false]) {
    const t = t2(); mana(t);
    perm(t, 0, 'Foster', 'Enchantment', text);
    const c = creature(t, 0, 'A'); const l = lib(t);
    const cards = [sp('L1', 'Land', ''), cre('Found')].reverse().map(s => { const x = mk(t, 0, 'library', s); l.splice(l.indexOf(x), 1); l.unshift(x); return x; }).reverse();
    die(t, c, d => (d.kind === 'confirm' ? pays : d.options?.find(o => (pays ? /yes|pay/i : /no|don|declin/i).test(`${o.id} ${o.label}`) && !(pays && /don|no/i.test(o.id)))?.id));
    check(`pay ${pays}`, pays ? zone(t, cards[1]) === 'hand' && zone(t, cards[0]) === 'graveyard' : zone(t, cards[1]) === 'library', `${zone(t, cards[1])} ${zone(t, cards[0])}`);
  }
}
done();
