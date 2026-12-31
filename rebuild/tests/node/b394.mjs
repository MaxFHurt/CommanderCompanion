// Phase 14 batch 97, agent A: single cards from the sixth pass (effects-b207A.js).   node tests/node/b394.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(207);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, preventDamage } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { castText } from '../../src/game/ops.js';
import { defOf } from '../../src/game/helpers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DRAIN = SC('Drain Life', 'Sorcery', "Spend only black mana on X.\nDrain Life deals X damage to any target. You gain life equal to the damage dealt, but not more life than the player's life total before the damage was dealt, the planeswalker's loyalty before the damage was dealt, or the creature's toughness.", { cost: '{X}{1}{B}', colors: ['B'] });
const TOGETHER = SC('Together as One', 'Sorcery', 'Converge — Target player draws X cards, Together as One deals X damage to any target, and you gain X life, where X is the number of colors of mana spent to cast this spell.', { cost: '{6}' });
const AWE = SC('Awe Strike', 'Instant', 'The next time target creature would deal damage this turn, prevent that damage. You gain life equal to the damage prevented this way.', { cost: '{W}' });
const THERAPY = SC('Cabal Therapy', 'Sorcery', 'Choose a nonland card name. Target player reveals their hand and discards all cards with that name.\nFlashback—Sacrifice a creature. (You may cast this card from your graveyard for its flashback cost. Then exile it.)', { cost: '{B}', colors: ['B'] });
const REGEN = SC('Time Lord Regeneration', 'Instant', 'Until end of turn, target Time Lord you control gains "When this creature dies, reveal cards from the top of your library until you reveal a Time Lord creature card. Put that card onto the battlefield and the rest on the bottom of your library in a random order."', { cost: '{U}', colors: ['U'] });
const ABUELO = SC("Abuelo's Awakening", 'Sorcery', "Return target artifact or non-Aura enchantment card from your graveyard to the battlefield with X additional +1/+1 counters on it. It's a 1/1 Spirit creature with flying in addition to its other types.", { cost: '{X}{3}{W}', colors: ['W'] });
const EGG = SC("Summoner's Egg", 'Artifact Creature — Egg', "Imprint — When this creature enters, you may exile a card from your hand face down.\nWhen this creature dies, turn the exiled card face up. If it's a creature card, put it onto the battlefield under your control.", { cost: '{4}', p: '0', t: '4' });
const SERVITUDE = SC('Diabolic Servitude', 'Enchantment', "When this enchantment enters, return target creature card from your graveyard to the battlefield.\nWhen the creature put onto the battlefield with this enchantment dies, exile it and return this enchantment to its owner's hand.\nWhen this enchantment leaves the battlefield, exile the creature put onto the battlefield with this enchantment.", { cost: '{3}{B}', colors: ['B'] });
const ZEALOT = SC('Sigardian Zealot', 'Creature — Human Cleric', "At the beginning of combat on your turn, choose any number of creatures with different powers. Each of them gets +X/+X and gains vigilance until end of turn, where X is this creature's power.", { cost: '{4}{G}', p: '3', t: '3' });
const KATHRIL = SC('Kathril, Aspect Warper', 'Legendary Creature — Nightmare Insect', 'When Kathril enters, put a flying counter on any creature you control if a creature card in your graveyard has flying. Repeat this process for first strike, double strike, deathtouch, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance. Then put a +1/+1 counter on Kathril for each counter put on a creature this way.', { cost: '{2}{W}{B}{G}', p: '3', t: '3' });
const GLIMPSE = SC('Glimpse the Cosmos', 'Sorcery', 'Look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.\nAs long as you control a Giant, you may cast this card from your graveyard by paying {U} rather than paying its mana cost. If you cast this card this way and it would be put into your graveyard, exile it instead.', { cost: '{1}{U}', colors: ['U'] });
const BEAR = (name = 'Bear', p = '2', t = '2', text = '', kw = []) => SC(name, 'Creature — Bear', text, { p, t, keywords: kw, cmc: 2 });

function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b394-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const list = () => t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || [];
  const c = t.give(i, 'Forest', 'exile'); c.definitionId = id;
  if (zone === 'library') { const p = t.P(i).deck; p.exile.splice(p.exile.findIndex(x => x.instanceId === c.instanceId), 1); c.zone = 'library'; p.remainingLibrary.push(c); }
  else if (zone !== 'exile') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const card = list().find(x => x.instanceId === c.instanceId) || c;
  card.enteredTurn = 0; card.controlSinceTurn = 0;
  return card;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.pendingTriggers = []; t.game.stack = [];
  return t;
}
function settle(t, pick = () => undefined) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log('Q', d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ':' + o.label).join(), '->', JSON.stringify(v)); t.answer(v !== undefined ? v : d.kind === 'arrange' ? { top: d.cards.map(c => c.id || c.instanceId), bottom: [] } : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
  return asked;
}
function mainPhase(t) { for (let n = 0; n < 8 && !/main/.test(String(t.game.phase)); n++) t.passAll(); }
const mana = (t, colors = ['W', 'U', 'B', 'R', 'G', 'C'], n = 20) => { for (const c of colors) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: n, amount: n }); };
const on = (t, i, s) => mk(t, i, 'battlefield', s);
const emit = t => e => queueTriggers(t.game, e);
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: emit(t) }); return settle(t, pick); };
const enter = (t, i, s, pick) => { const c = mk(t, i, 'hand', s); moveCard(t.game, c.instanceId, 'battlefield', { onEvent: emit(t) }); const asked = settle(t, pick); return { c: t.P(i).deck.battlefield.find(x => x.instanceId === c.instanceId) || c, asked }; };
const zoneOf = (t, c) => { for (const p of t.game.players) for (const [z, list] of Object.entries(p.deck)) if (Array.isArray(list) && list.some(x => x.instanceId === c.instanceId)) return z; return null; };
const cast = (t, s, pick, colors) => { const c = mk(t, 0, 'hand', s); mana(t, colors); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, pick); return c; };
const pickId = id => d => (d.options?.some(o => o.id === id) ? id : undefined);

section('the spell texts compile');
for (const s of [DRAIN, TOGETHER, AWE, THERAPY, REGEN, ABUELO, GLIMPSE]) {
  const r = compileEffectText(castText(s.oracle_text), { sourceName: s.name });
  check(`${s.name}: compiled`, r.supported && !r.unsupported.length && r.effects.length, JSON.stringify(r.unsupported));
}

section('Drain Life: the gain is capped');
{
  const run = (t, target, X) => { const r = compileEffectText(DRAIN.oracle_text, { sourceName: 'Drain Life' }); check('compiled', r.supported, JSON.stringify(r)); applyEffects(t.game, t.P(0).playerId, r.effects, { X, target0: target, sourceId: null }); };
  let t = base(); let l = t.P(0).life, o = t.P(1).life;
  run(t, t.P(1).playerId, 4);
  check('4 to a player: 4 lost, 4 gained', t.P(1).life === o - 4 && t.P(0).life === l + 4, `${t.P(1).life} ${t.P(0).life}`);
  t = base(); t.P(1).life = 3; l = t.P(0).life;
  run(t, t.P(1).playerId, 10);
  check('player on 3 life: only 3 gained', t.P(0).life === l + 3, `${t.P(0).life - l}`);
  t = base(); const b = on(t, 1, BEAR()); l = t.P(0).life;
  run(t, b.instanceId, 7);
  check('a 2/2 creature: only 2 gained', t.P(0).life === l + 2, `${t.P(0).life - l}`);
  t = base(); const w = on(t, 1, SC('Walker', 'Legendary Planeswalker — Test', '', {})); w.counters = { loyalty: 3 }; l = t.P(0).life;
  run(t, w.instanceId, 5);
  check('a planeswalker with 3 loyalty: only 3 gained', t.P(0).life === l + 3, `${t.P(0).life - l}`);
  t = base(); l = t.P(0).life; t.game.damagePrevention = [{ targetId: t.P(1).playerId, amount: 3 }];
  run(t, t.P(1).playerId, 4);
  check('3 of 4 prevented: 1 gained', t.P(0).life === l + 1, `${t.P(0).life - l}`);
}

section('Together as One');
{
  const t = base(); const h = t.P(0).deck.hand.length, l = t.P(0).life, o = t.P(1).life;
  const c = mk(t, 0, 'hand', TOGETHER); mainPhase(t); mana(t, ['W', 'U', 'B'], 2);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); check('cast', r.ok, r.error);
  const asked = settle(t, d => (/Target player/i.test(d.prompt) ? t.P(0).playerId : d.options?.some(x => x.id === t.P(1).playerId) ? t.P(1).playerId : undefined));
  check('X is never asked', !asked.some(d => d.kind === 'number'), asked.map(d => d.prompt).join(' / '));
  check('three colors: draws 3, 3 damage, 3 life', t.P(0).deck.hand.length === h + 3 && t.P(1).life === o - 3 && t.P(0).life === l + 3, `${t.P(0).deck.hand.length - h} ${o - t.P(1).life} ${t.P(0).life - l}`);
}

section('Awe Strike');
{
  const t = base(); const b = on(t, 1, BEAR('Ogre', '5', '5')); const l = t.P(0).life;
  cast(t, AWE, pickId(b.instanceId));
  check('the damage it would deal is prevented', preventDamage(t.game, t.P(0).playerId, 5, b.instanceId) === 0);
  check('and you gain that much', t.P(0).life === l + 5, `${t.P(0).life - l}`);
  check('only the next time', preventDamage(t.game, t.P(0).playerId, 5, b.instanceId) === 5 && t.P(0).life === l + 5);
  const t2 = base(); const b2 = on(t2, 1, BEAR('Ogre', '5', '5')), other = on(t2, 1, BEAR()); cast(t2, AWE, pickId(b2.instanceId));
  check('another creature is not stopped', preventDamage(t2.game, t2.P(0).playerId, 2, other.instanceId) === 2);
}

section('Cabal Therapy');
{
  const t = base(); const a = mk(t, 1, 'hand', BEAR('Grizzly')), a2 = mk(t, 1, 'hand', BEAR('Grizzly')), b = mk(t, 1, 'hand', BEAR('Other'));
  cast(t, THERAPY, d => (d.kind === 'text' ? 'grizzly' : pickId(t.P(1).playerId)(d)));
  check('both named cards are discarded, the other stays', zoneOf(t, a) === 'graveyard' && zoneOf(t, a2) === 'graveyard' && zoneOf(t, b) === 'hand', [a, a2, b].map(c => zoneOf(t, c)).join());
  const gy = t.P(0).deck.graveyard.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Cabal Therapy');
  const modes = () => castModes(t.game, t.P(0), gy, t.game.cardDefinitions[gy.definitionId]).filter(m => m.id === 'flashback');
  check('no creature: no flashback', !!gy && modes().length === 0);
  const fodder = on(t, 0, BEAR('Fodder'));
  check('with a creature: flashback offered', modes().length === 1, JSON.stringify([castModes(t.game, t.P(0), gy, t.game.cardDefinitions[gy.definitionId]), zoneOf(t, fodder), t.game.cardDefinitions[fodder.definitionId]?.typeLine, t.game.cardDefinitions[gy.definitionId]?.oracleText]));
  const b2 = mk(t, 1, 'hand', BEAR('Grizzly'));
  const r = t.ctl.dispatch({ type: 'play', instanceId: gy.instanceId, mode: 'flashback' }, t.as(0)); check('flashback cast', r.ok, r.error);
  settle(t, d => (d.kind === 'text' ? 'Grizzly' : /Sacrifice/i.test(d.prompt) ? fodder.instanceId : pickId(t.P(1).playerId)(d)));
  check('the creature was sacrificed', zoneOf(t, fodder) === 'graveyard', zoneOf(t, fodder));
  check('it discards again and is exiled', zoneOf(t, b2) === 'graveyard' && zoneOf(t, gy) === 'exile', `${zoneOf(t, b2)} ${zoneOf(t, gy)}`);
}

section('Time Lord Regeneration');
{
  const t = base(); const doctor = on(t, 0, SC('Doctor', 'Legendary Creature — Time Lord Doctor', '', { p: '2', t: '2' })); on(t, 0, BEAR());
  const lib = t.P(0).deck.remainingLibrary;
  const next = mk(t, 0, 'library', SC('Other Doctor', 'Creature — Time Lord Doctor', '', { p: '1', t: '1' }));
  lib.splice(lib.indexOf(next), 1); lib.splice(3, 0, next);
  const c = cast(t, REGEN);
  const offered = c.asked.find(d => d.options)?.options || [];
  check('only the Time Lord is offered', offered.length === 0 || (offered.length === 1 && offered[0].id === doctor.instanceId), offered.map(o => o.label).join());
  die(t, doctor);
  check('it dies and the next Time Lord enters', zoneOf(t, next) === 'battlefield', zoneOf(t, next));
}

section("Abuelo's Awakening");
{
  const t = base(); const rel = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')); const aura = mk(t, 0, 'graveyard', SC('Halo', 'Enchantment — Aura', 'Enchant creature'));
  const c = cast(t, ABUELO, d => (d.kind === 'number' ? 2 : pickId(rel.instanceId)(d)));
  check('the Aura is not offered', !c.asked.some(d => d.options?.some(o => o.id === aura.instanceId)));
  const back = t.P(0).deck.battlefield.find(x => x.instanceId === rel.instanceId), def = back && defOf(t.game, back);
  check('back as a 3/3 (1/1 with two counters) flier', back && effectivePower(back, def, t.game) === 3 && effectiveToughness(back, def, t.game) === 3 && cardHasKeyword(back, def, 'flying', t.game), back && `${effectivePower(back, def, t.game)}/${effectiveToughness(back, def, t.game)}`);
}

section("Summoner's Egg");
{
  const t = base(); const big = mk(t, 0, 'hand', BEAR('Giant Bear', '6', '6'));
  const { c: egg } = enter(t, 0, EGG, pickId(big.instanceId));
  check('the card is exiled face down', zoneOf(t, big) === 'exile' && t.P(0).deck.exile.find(x => x.instanceId === big.instanceId).faceDownExile === true, zoneOf(t, big));
  die(t, egg);
  check('it dies: the creature card enters under your control', zoneOf(t, big) === 'battlefield', zoneOf(t, big));
  const t2 = base(); const rock = mk(t2, 0, 'hand', SC('Rock', 'Artifact'));
  const { c: egg2 } = enter(t2, 0, EGG, pickId(rock.instanceId)); die(t2, egg2);
  check('a noncreature card stays in exile, face up', zoneOf(t2, rock) === 'exile' && !t2.P(0).deck.exile.find(x => x.instanceId === rock.instanceId).faceDownExile);
  const t3 = base(); const pup = mk(t3, 0, 'hand', BEAR('Pup'));
  const first = enter(t3, 0, EGG, pickId(pup.instanceId)).c;
  moveCard(t3.game, first.instanceId, 'hand', { onEvent: emit(t3) }); settle(t3);
  moveCard(t3.game, first.instanceId, 'battlefield', { onEvent: emit(t3) }); settle(t3, d => (d.kind === 'confirm' ? false : d.allowNone ? null : undefined));
  die(t3, t3.P(0).deck.battlefield.find(x => x.instanceId === first.instanceId));
  check('a new Egg object does not return the old card', zoneOf(t3, pup) === 'exile', zoneOf(t3, pup));
}

section('Diabolic Servitude');
{
  const t = base(); const dead = mk(t, 0, 'graveyard', BEAR('Revenant')); const other = on(t, 0, BEAR('Bystander'));
  const { c: serv } = enter(t, 0, SERVITUDE, pickId(dead.instanceId));
  check('the creature returns', zoneOf(t, dead) === 'battlefield', zoneOf(t, dead));
  die(t, other);
  check('another creature dying does nothing', zoneOf(t, serv) === 'battlefield' && zoneOf(t, other) === 'graveyard');
  die(t, t.P(0).deck.battlefield.find(x => x.instanceId === dead.instanceId));
  check('it dies: exiled, the enchantment returns to hand', zoneOf(t, dead) === 'exile' && zoneOf(t, serv) === 'hand', `${zoneOf(t, dead)} ${zoneOf(t, serv)}`);
  const t2 = base(); const dead2 = mk(t2, 0, 'graveyard', BEAR('Revenant'));
  const { c: serv2 } = enter(t2, 0, SERVITUDE, pickId(dead2.instanceId));
  moveCard(t2.game, serv2.instanceId, 'graveyard', { onEvent: emit(t2) }); settle(t2);
  check('the enchantment leaves: the creature is exiled', zoneOf(t2, dead2) === 'exile', zoneOf(t2, dead2));
}

section('Sigardian Zealot');
{
  const t = base(); const z = on(t, 0, ZEALOT), a = on(t, 0, BEAR('A', '2', '2')), a2 = on(t, 0, BEAR('A2', '2', '2')), b = on(t, 1, BEAR('B', '5', '5'));
  queueTriggers(t.game, { type: 'begin-combat', playerId: t.P(0).playerId });
  const asked = settle(t, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : d.options?.some(o => o.id === z.instanceId) ? null : undefined));
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('one question per power', asked.filter(d => d.kind === 'choose-one').length === 3, asked.map(d => d.prompt).join(' / '));
  check('chosen ones get +3/+3 and vigilance, others nothing', pw(a) === 5 && pw(b) === 8 && pw(a2) === 2 && pw(z) === 3 && cardHasKeyword(a, t.game.cardDefinitions[a.definitionId], 'vigilance', t.game), `${pw(a)} ${pw(b)} ${pw(a2)} ${pw(z)}`);
}

section('Kathril');
{
  const t = base(); mk(t, 0, 'graveyard', BEAR('Bird', '1', '1', 'Flying', ['Flying'])); mk(t, 0, 'graveyard', BEAR('Snake', '1', '1', 'Deathtouch', ['Deathtouch']));
  const mate = on(t, 0, BEAR('Mate'));
  const { c: k } = enter(t, 0, KATHRIL, pickId(mate.instanceId));
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('flying and deathtouch counters, no others', Number(mate.counters?.flying || 0) === 1 && Number(mate.counters?.deathtouch || 0) === 1 && !mate.counters?.trample && cardHasKeyword(mate, d(mate), 'flying', t.game), JSON.stringify(mate.counters));
  check('two +1/+1 counters on Kathril', Number(k.counters?.['+1/+1'] || 0) === 2, JSON.stringify(k.counters));
}

section('Glimpse the Cosmos');
{
  const t = base(); const g = mk(t, 0, 'graveyard', GLIMPSE); mainPhase(t);
  const modes = () => castModes(t.game, t.P(0), g, t.game.cardDefinitions[g.definitionId]).filter(m => m.cost === '{U}');
  check('no Giant: no cast', modes().length === 0);
  on(t, 0, SC('Hill', 'Creature — Giant', '', { p: '3', t: '3' }));
  check('with a Giant: castable for {U}', modes().length === 1);
  mana(t, ['U'], 1); const h = t.P(0).deck.hand.length;
  const r = t.ctl.dispatch({ type: 'play', instanceId: g.instanceId, mode: 'flashback' }, t.as(0)); check('cast from graveyard', r.ok, r.error);
  settle(t);
  check('one card drawn to hand, then exiled', t.P(0).deck.hand.length === h + 1 && zoneOf(t, g) === 'exile', `${t.P(0).deck.hand.length - h} ${zoneOf(t, g)}`);
}

done();
