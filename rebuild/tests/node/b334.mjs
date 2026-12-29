// Card rules batch 76 (agent C): each new wording played through the real game (effects-b186C.js).
//   node tests/node/b334.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(334);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b186C-def-${++uid}`;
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
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
/** The audit's view: spells are read as cast (castText); the statics of instants, sorceries and level bands are not gaps. */
const supported = s => {
  const d = scryfallToDefinition(s), spell = /Instant|Sorcery/.test(d.typeLine);
  return analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d).unsupported.filter(x => !(x.startsWith('Static:') && (spell || /^Static: (?:LEVEL|Level up|\d)/.test(x))));
};
const opt = (d, id) => d.options?.find(o => o.id === id)?.id;

section('Blightning');
{
  const TEXT = "Blightning deals 3 damage to target player or planeswalker. That player or that planeswalker's controller discards two cards.";
  const S = card('Blightning', 'Sorcery', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  for (const n of ['A', 'B', 'C']) mk(t, 1, 'hand', BEAR(n));
  const l = life(t, 1), mine = hand(t);
  cast(t, S, d => opt(d, pid(t, 1)));
  const q = asked.find(d => d.kind === 'choose-many');
  check('the target takes 3 and picks the two cards', life(t, 1) === l - 3 && hand(t, 1) === 1 && gy(t, 1).length === 2 && q?.playerId === pid(t, 1) && hand(t) === mine, `${life(t, 1)} ${hand(t, 1)} ${q?.playerId}`);
  const t2 = base(); main(t2);
  mk(t2, 1, 'hand', BEAR('X')); mk(t2, 1, 'hand', BEAR('Y'));
  const w = perm(t2, 1, 'Walker', 'Legendary Planeswalker — Test', '', {}); w.counters = { loyalty: 5 };
  const l2 = life(t2, 1);
  cast(t2, S, d => opt(d, w.instanceId));
  check('a planeswalker target: its controller discards, loses no life', w.counters.loyalty === 2 && hand(t2, 1) === 0 && life(t2, 1) === l2, `${w.counters.loyalty} ${hand(t2, 1)}`);
}

section('Caught in the Crossfire');
{
  const t = base(); main(t);
  const rogue = creature(t, 1, 'Sneak', 2, 5, 'Creature — Human Rogue'), bear = creature(t, 1, 'Bear', 2, 5);
  const r = compileEffectText('Caught in the Crossfire deals 2 damage to each outlaw creature.', { sourceName: 'Caught in the Crossfire' });
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null });
  check('outlaw mode hits only outlaws', rogue.damageMarked === 2 && !bear.damageMarked, `${rogue.damageMarked} ${bear.damageMarked}`);
  const n = compileEffectText('Caught in the Crossfire deals 2 damage to each non-outlaw creature.', { sourceName: 'Caught in the Crossfire' });
  applyEffects(t.game, pid(t, 0), n.effects, { sourceId: null });
  check('non-outlaw mode hits only the others', rogue.damageMarked === 2 && bear.damageMarked === 2, `${rogue.damageMarked} ${bear.damageMarked}`);
}

section('Doom Foretold');
{
  const TEXT = "At the beginning of each player's upkeep, that player sacrifices a nonland, nontoken permanent of their choice. If that player can't, they discard a card, they lose 2 life, you draw a card, you gain 2 life, you create a 2/2 white Knight creature token with vigilance, then you sacrifice this enchantment.";
  const S = card('Doom Foretold', 'Enchantment', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const doom = mk(t, 0, 'battlefield', S);
  const a = creature(t, 1, 'First'), b = creature(t, 1, 'Second'), land = perm(t, 1, 'Test Isle', 'Land', '');
  fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) }, d => opt(d, b.instanceId));
  check('the upkeep player picks what to sacrifice (no lands offered)', has(gy(t, 1), b) && has(bf(t, 1), a) && has(bf(t, 1), land) && has(bf(t, 0), doom) && asked[0]?.playerId === pid(t, 1) && !opt(asked[0], land.instanceId), JSON.stringify([asked[0]?.playerId, gy(t, 1).length]));
  moveCard(t.game, a.instanceId, 'graveyard');
  mk(t, 1, 'hand', BEAR('Held'));
  const l = life(t, 1), mine = life(t, 0), h = hand(t);
  fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check("can't sacrifice: they discard and lose 2", hand(t, 1) === 0 && life(t, 1) === l - 2, `${hand(t, 1)} ${life(t, 1)}`);
  check('you draw, gain 2, get a Knight, and the enchantment goes', hand(t) === h + 1 && life(t, 0) === mine + 2 && named(t, 0, 'Knight').length === 1 && !has(bf(t, 0), doom), `${hand(t)} ${life(t, 0)} ${bf(t, 0).map(x => definitionFor(t.game, x)?.name)}`);
}

section('Sontaran General');
{
  const r = compileEffectText("For each opponent, goad up to one target creature that player controls. Those creatures can't block this turn.", { sourceName: 'Sontaran General' });
  check('compiles', r.supported && r.effects[0].kind === 'b186C-goad-opp');
  const t = base(); main(t);
  const a = creature(t, 1, 'Foe');
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, perOppB186C: { [pid(t, 1)]: a.instanceId } });
  const fx = a.temporaryEffects || [];
  check("goaded and can't block", fx.some(e => e.kind === 'goad') && fx.some(e => e.restriction === 'cant-block'), JSON.stringify(fx));
}

section('Impetuous Devils');
{
  const TEXT = 'Trample, haste\nWhen this creature attacks, up to one target creature defending player controls blocks it this combat if able.\nAt the beginning of the end step, sacrifice this creature.';
  const S = card('Impetuous Devils', 'Creature — Devil', TEXT, { p: '6', t: '1' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const d = mk(t, 0, 'battlefield', S), foe = creature(t, 1, 'Foe');
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ instanceId: d.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  fire(t, { type: 'attacks', sourceId: d.instanceId, controllerId: pid(t, 0), defendingPlayer: pid(t, 1), typeLine: 'Creature', definitionId: d.definitionId }, q => opt(q, foe.instanceId));
  check('the chosen creature must block it', (foe.temporaryEffects || []).some(e => e.kind === 'forced-block' && e.attackerId === d.instanceId), JSON.stringify([foe.temporaryEffects, asked.map(q => q.kind)]));
}

section('Unyielding Gatekeeper');
{
  const r = compileEffectText('Exile another target nonland permanent. If you controlled it, return it to the battlefield tapped. Otherwise, its controller creates a 2/2 white and blue Detective creature token.', { sourceName: 'Unyielding Gatekeeper' });
  const t = base(); main(t);
  const mineC = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs');
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, target0: mineC.instanceId });
  const back = named(t, 0, 'Mine')[0];
  check('yours comes back tapped, no token', back?.tapped && !named(t, 0, 'Detective').length, JSON.stringify([!!back, back?.tapped]));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, target0: theirs.instanceId });
  check('theirs stays exiled and they get a Detective', has(t.P(1).deck.exile, theirs) && named(t, 1, 'Detective').length === 1);
}

section('Profane Procession');
{
  const TEXT = '{3}{W}{B}: Exile target creature. Then if there are three or more cards exiled with Profane Procession, transform it.';
  const BACK = '(Transforms from Profane Procession.)\n{T}: Add one mana of any color.\n{2}{W}{B}, {T}: Put a creature card exiled with this permanent onto the battlefield under your control.';
  const S = DFC('Profane Procession', 'Legendary Enchantment', TEXT, 'Tomb of the Dusk Rose', 'Legendary Land', BACK);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const p = mk(t, 0, 'battlefield', S);
  const foes = ['F1', 'F2', 'F3'].map(n => creature(t, 1, n));
  for (let i = 0; i < 3; i++) {
    mana(t);
    activate(t, p, /Exile target creature/, d => opt(d, foes[i].instanceId));
    if (i < 2) check(`after ${i + 1}: still the enchantment`, definitionFor(t.game, p).name === 'Profane Procession', definitionFor(t.game, p).name);
  }
  check('third exile transforms it', /Tomb/.test(definitionFor(t.game, p).name) && foes.every(f => has(t.P(1).deck.exile, f)), definitionFor(t.game, p).name);
  mana(t); p.tapped = false;
  const r = activate(t, p, /Put a creature card exiled/);
  check('the Tomb gets back a creature it exiled', r.ok && bf(t, 0).some(c => /^F\d$/.test(definitionFor(t.game, c)?.name)), JSON.stringify([r.error, bf(t, 0).map(x => definitionFor(t.game, x)?.name)]));
}

section('Assimilate Essence');
{
  const S = card('Assimilate Essence', 'Instant', 'Counter target creature or battle spell unless its controller pays {4}. If they do, you incubate 2.');
  check('supported', !supported(S).length, supported(S).join());
  const r = compileEffectText(S.oracle_text, { sourceName: S.name });
  const t = base(); main(t);
  const before = bf(t, 0).length;
  applyEffects(t.game, pid(t, 0), [r.effects[2]], { sourceId: null, unlessPaid: false });
  check('not paid: no Incubator', bf(t, 0).length === before);
  applyEffects(t.game, pid(t, 0), [r.effects[2]], { sourceId: null, unlessPaid: true });
  check('paid: an Incubator with two +1/+1 counters', bf(t, 0).length === before + 1 && bf(t, 0).at(-1).counters?.['+1/+1'] === 2);
}

section('Demonfire');
{
  const TEXT = "Demonfire deals X damage to any target. If a creature dealt damage this way would die this turn, exile it instead.\nHellbent — If you have no cards in hand, this spell can't be countered and the damage can't be prevented.";
  const S = card('Demonfire', 'Sorcery', TEXT, { cost: '{X}{R}' });
  check('supported', !supported(S).length, supported(S).join());
  for (const [held, expect] of [[false, 3], [true, 0]]) {
    const t = base(); main(t);
    const foe = creature(t, 1, 'Wall', 1, 3); foe.counters = { shield: 1 };
    if (held) mk(t, 0, 'hand', BEAR('Held'));
    cast(t, S, d => (d.kind === 'number' ? 3 : opt(d, foe.instanceId)));
    check(held ? 'with a card in hand the shield prevents it' : 'hellbent: the damage goes through a shield and it is exiled', held ? has(bf(t, 1), foe) && !foe.damageMarked : has(t.P(1).deck.exile, foe), JSON.stringify([foe.damageMarked, foe.zone, asked.map(d => d.kind)]));
  }
}

section('Sadistic Sacrament');
{
  const TEXT = "Kicker {7}\nSearch target player's library for up to three cards, exile them, then that player shuffles. If this spell was kicked, instead search that player's library for up to fifteen cards, exile them, then that player shuffles.";
  const S = card('Sadistic Sacrament', 'Sorcery', TEXT, { cost: '{B}{B}{B}' });
  for (const [kick, n] of [['no', 3], ['kick', 15]]) {
    const t = base(); main(t);
    const before = lib(t, 1).length;
    cast(t, S, d => (d.kind === 'choose-one' && d.options.some(o => o.id === 'kick') ? kick : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : opt(d, pid(t, 1))));
    check(`${kick}: ${n} cards exiled from their library`, t.P(1).deck.exile.length === n && lib(t, 1).length === before - n, `${t.P(1).deck.exile.length} ${asked.map(d => d.kind + ':' + (d.options || []).slice(0, 3).map(o => o.id))}`);
  }
}

section('Surge Engine');
{
  const TEXT = "Defender\n{U}: This creature loses defender and gains \"This creature can't be blocked.\"\n{2}{U}: This creature becomes blue and has base power and toughness 5/4. Activate only if this creature doesn't have defender.\n{4}{U}{U}: Draw three cards. Activate only if this creature is blue and only once.";
  const S = card('Surge Engine', 'Artifact Creature — Construct', TEXT, { p: '3', t: '2', keywords: ['Defender'] });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const e = mk(t, 0, 'battlefield', S); mana(t);
  check('the second ability waits for defender to go', !activate(t, e, /becomes blue/).ok);
  check('the third waits for blue', !activate(t, e, /Draw three/).ok);
  t.game.phase = 'precombat-main';
  mana(t); activate(t, e, /loses defender/);
  const now = () => bf(t, 0).find(x => x.instanceId === e.instanceId);   // a refused activation restores a copy of the game
  check('defender lost and unblockable', !cardHasKeyword(now(), definitionFor(t.game, now()), 'defender') && (now().temporaryEffects || []).some(x => x.restriction === 'cant-be-blocked'));
  mana(t); const b = activate(t, e, /becomes blue/);
  check('blue 5/4', b.ok && definitionFor(t.game, now()).colors.includes('U') && effectivePower(now(), definitionFor(t.game, now()), t.game) === 5 && effectiveToughness(now(), definitionFor(t.game, now()), t.game) === 4, b.error);
  const h = hand(t); mana(t);
  check('draws three', activate(t, e, /Draw three/).ok && hand(t) === h + 3, `${h} ${hand(t)}`);
  mana(t);
  check('only once', !activate(t, e, /Draw three/).ok);
}

section('The Biblioplex');
{
  const TEXT = "{T}: Add {C}.\n{2}, {T}: Look at the top card of your library. If it's an instant or sorcery card, you may reveal it and put it into your hand. If you don't put the card into your hand, you may put it into your graveyard. Activate only if you have exactly zero or seven cards in hand.";
  const S = card('The Biblioplex', 'Land', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const b = mk(t, 0, 'battlefield', S); mk(t, 0, 'hand', BEAR('One')); mana(t);
  check('one card in hand: not offered', !activate(t, b, /Look at the top/).ok);
  moveCard(t.game, t.P(0).deck.hand[0].instanceId, 'graveyard');
  const [z] = top(t, 0, [card('Zap', 'Instant')]);
  mana(t);
  const r = activate(t, b, /Look at the top/, d => (d.kind === 'choose-many' && opt(d, z.instanceId) ? [z.instanceId] : undefined));
  check('empty hand: the instant goes to hand', r.ok && has(t.P(0).deck.hand, z), JSON.stringify([r.error, asked.map(d => d.kind)]));
}

section('Dragonrage');
{
  const TEXT = 'Add {R} for each attacking creature you control. Until end of turn, attacking creatures you control gain "{R}: This creature gets +1/+0 until end of turn."';
  const r = compileEffectText(TEXT, { sourceName: 'Dragonrage' });
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); main(t);
  const a = creature(t, 0, 'Attacker'), b = creature(t, 0, 'Sitter');
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null });
  check('one R; only the attacker gains the ability', t.P(0).mana.available.R === 1 && abilityRows(t.game, t.P(0), a).some(x => /gets \+1\/\+0/.test(x.ability.text)) && !abilityRows(t.game, t.P(0), b).some(x => /gets \+1\/\+0/.test(x.ability.text)), JSON.stringify(t.P(0).mana.available));
}

section('Echo Mage');
{
  const TEXT = 'Level up {1}{U} ({1}{U}: Put a level counter on this. Level up only as a sorcery.)\nLEVEL 2-3\n2/4\n{U}{U}, {T}: Copy target instant or sorcery spell. You may choose new targets for the copy.\nLEVEL 4+\n2/5\n{U}{U}, {T}: Copy target instant or sorcery spell twice. You may choose new targets for the copies.';
  const S = card('Echo Mage', 'Creature — Human Wizard', TEXT, { p: '2', t: '3' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const m = mk(t, 0, 'battlefield', S);
  check('level 0: no copy ability', !abilityRows(t.game, t.P(0), m).some(x => /Copy target/.test(x.ability.text)));
  m.counters = { level: 4 };
  const l = life(t, 1);
  const z = mk(t, 0, 'hand', card('Ping', 'Instant', 'Ping deals 1 damage to target player.', { cost: '{1}' })); mana(t);
  mk(t, 1, 'hand', card('Response', 'Instant', 'Draw a card.', { cost: '{1}' })); mana(t, 1);   // so the Ping waits on the stack
  t.ctl.dispatch({ type: 'play', instanceId: z.instanceId }, t.as(0));
  while (t.decision()) t.answer(opt(t.decision(), pid(t, 1)) ?? t.decision().options[0].id);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, m, /twice/, d => (d.kind === 'confirm' ? false : d.options?.[0]?.id));
  check('level 4: two copies and the spell', r.ok && life(t, 1) === l - 3, `${r.error} ${l} ${life(t, 1)}`);
}

section('Tazri');
{
  const TEXT = 'Look at the top six cards of your library. You may reveal up to two Cleric, Rogue, Warrior, Wizard, and/or Ally cards from among them and put them into your hand. Put the rest on the bottom of your library in a random order.';
  const t = base(); main(t);
  const six = top(t, 0, [SC('Priest', 'Creature — Human Cleric'), BEAR('B1'), SC('Thief', 'Creature — Human Rogue'), SC('Mage', 'Creature — Human Wizard'), LAND(), BEAR('B2')]);
  const S = card('Tazri Test', 'Artifact', `{1}: ${TEXT}`);
  const c = mk(t, 0, 'battlefield', S); mana(t);
  const r = activate(t, c, /Look at the top six/, d => (d.kind === 'choose-many' ? [six[0].instanceId, six[2].instanceId] : undefined));
  const q = asked.find(d => d.kind === 'choose-many');
  check('only the three party cards are offered', q?.options.filter(o => !o.disabled).length === 3, q?.options.map(o => o.label).join());
  check('the two picked go to hand, four to the bottom', r.ok && hand(t) === 2 && lib(t).slice(-4).every(x => six.some(s => s.instanceId === x.instanceId)), `${r.error} ${hand(t)}`);
}

section('Mordor on the March');
{
  const TEXT = "Exile a creature card from your graveyard. Create a token that's a copy of it. It gains haste until end of turn. Exile it at the beginning of the next end step.\nStorm (When you cast this spell, copy it for each spell cast before it this turn.)";
  const S = card('Mordor on the March', 'Sorcery', TEXT, { keywords: ['Storm'] });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const dead = mk(t, 0, 'graveyard', BEAR('Fallen'));
  cast(t, S);
  const tok = bf(t, 0).find(x => x.token);
  check('the card is exiled and a hasty copy made', has(t.P(0).deck.exile, dead) && tok && definitionFor(t.game, tok).name === 'Fallen' && cardHasKeyword(tok, definitionFor(t.game, tok), 'haste'), JSON.stringify([bf(t, 0).map(x => definitionFor(t.game, x)?.name), t.P(0).deck.exile.length]));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('the token is exiled at the end step', !bf(t, 0).some(x => x.token), bf(t, 0).map(x => definitionFor(t.game, x)?.name).join());
}

section('Demonfire cannot be countered while hellbent; Assimilate Essence against a real spell; Gatekeeper targets');
{
  const TEXT = "Demonfire deals X damage to any target. If a creature dealt damage this way would die this turn, exile it instead.\nHellbent — If you have no cards in hand, this spell can't be countered and the damage can't be prevented.";
  for (const held of [false, true]) {
    const t = base(); main(t);
    const c = mk(t, 0, 'hand', card('Demonfire', 'Sorcery', TEXT, { cost: '{X}{R}' }));
    const at = t.P(0).deck.hand.findIndex(x => x.instanceId === c.instanceId); t.P(0).deck.hand.splice(at, 1); c.zone = 'stack';
    if (held) mk(t, 0, 'hand', BEAR('Held'));
    t.game.stack.push({ id: 'st1', kind: 'spell', controllerId: pid(t, 0), ownerId: pid(t, 0), card: c, to: 'graveyard' });
    applyEffects(t.game, pid(t, 1), [{ kind: 'counter-spell', bind: 'stack0' }], { sourceId: null, stack0: 'st1' });
    check(held ? 'with a card in hand it is countered' : 'hellbent: it stays on the stack', held ? !t.game.stack.length : t.game.stack.length === 1, String(t.game.stack.length));
  }
  for (const pay of [false, true]) {
    const t = base(); main(t); mana(t); mana(t, 1);
    const bear = mk(t, 0, 'hand', card('Big Cub', 'Creature — Bear', '', { p: '2', t: '2', cost: '{1}' }));
    const ess = mk(t, 1, 'hand', card('Assimilate Essence', 'Instant', 'Counter target creature or battle spell unless its controller pays {4}. If they do, you incubate 2.', { cost: '{1}' }));
    mk(t, 1, 'hand', card('Response', 'Instant', 'Draw a card.', { cost: '{1}' }));   // so the creature spell waits on the stack
    t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(0));
    const r = t.ctl.dispatch({ type: 'play', instanceId: ess.instanceId }, t.as(1));
    let payer = null;
    settle(t, d => { if (d.options?.some(o => o.id === 'pay')) { payer = d.playerId; return pay ? 'pay' : d.options.find(o => o.id !== 'pay').id; } return undefined; });
    const inc = bf(t, 1).filter(x => x.token).length;
    check(pay ? 'paid: the creature resolves and you incubate' : 'not paid: countered, no Incubator', r.ok && payer === pid(t, 0) && (pay ? has(bf(t, 0), bear) && inc === 1 : has(gy(t), bear) && inc === 0), JSON.stringify([r.error, payer === pid(t, 0), bear.zone, inc]));
  }
  const t = base(); main(t);
  const me = mk(t, 0, 'battlefield', SC('Unyielding Gatekeeper', 'Creature — Elephant Cleric', 'When this creature is turned face up, exile another target nonland permanent. If you controlled it, return it to the battlefield tapped. Otherwise, its controller creates a 2/2 white and blue Detective creature token.', { p: '3', t: '2' }));
  const theirs = creature(t, 1, 'Theirs'), land = perm(t, 1, 'Test Isle', 'Land', '');
  fire(t, { type: 'turned-face-up', sourceId: me.instanceId, controllerId: pid(t, 0), typeLine: 'Creature', definitionId: me.definitionId }, d => opt(d, theirs.instanceId));
  const q = asked[0];
  check('turned face up: not itself or a land; their creature is exiled for a Detective', q && !opt(q, me.instanceId) && !opt(q, land.instanceId) && has(t.P(1).deck.exile, theirs) && named(t, 1, 'Detective').length === 1, JSON.stringify([q?.options.map(o => o.label), named(t, 1, 'Detective').length]));
}

done();
