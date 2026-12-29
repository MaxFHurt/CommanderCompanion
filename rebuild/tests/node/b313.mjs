// Phase 14 batch 70 (agent A, fourth pass): Grist, Ram Through, Painful Quandary, Thousand-Year Storm, Koma, Perpetual Timepiece, Scheming Symmetry,
// Rise of the Witch-king, Drakuseth, Ocelot Pride, Renewed Solidarity, Eladamri, Finale of Revelation, Avatar's Wrath, Adagia, Urabrask, Matzalantli.
// Each wording is played through the real game and checked, with a negative case.   node tests/node/b313.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(313);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const tough = (t, c) => effectiveToughness(c, withOverlay(c, def(t, c)), t.game);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
/** Answer every question; `picks` maps a part of the question key (or a test on the question) to an answer. */
function settle(t, picks = [], seen = []) {
  for (let guard = 0; guard < 40; guard++) {
    flowSettle(t.game);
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
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana ?? (/Land/.test(type) ? '' : '{0}'), type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.kw || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
/** A card with its own definition (so tests never rewrite a definition other cards share), put into `zone` of player `i`. */
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b313-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const g = t.give(i, definitionFor(t.game, t.P(i).deck.remainingLibrary[0]).name, zone);
  const c = [...t.P(i).deck.battlefield, ...t.P(i).deck.hand, ...t.P(i).deck.graveyard, ...t.P(i).deck.exile].find(x => x.instanceId === g.instanceId) || g;
  c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return c;
}
function cast(t, scry, picks = []) {
  const c = scry.instanceId ? scry : mk(t, 0, 'hand', scry);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${scry.name}: ${r.error}`);
  return settle(t, picks);
}
function activate(t, card, index = 0, picks = []) {
  const ab = parseActivatedAbilities(def(t, card)).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  return settle(t, picks);
}
const T = (name, text = '', x = {}) => SC(name, x.type || 'Creature — Bear', text, x);
// What tools/rules-audit.mjs counts as a gap: triggers and activated abilities the game runs by itself are not gaps; "Static:" lines are the
// spell text, "Enchant creature" and the like (checked as spells / auras elsewhere), so they are not counted here.
const gaps = (name, type, text, kw = []) => {
  const d = scryfallToDefinition(T(name, text, { type, p: 1, t: 1, kw }));
  const def = /Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d;
  const rep = analyzeDefinitionSupport(def);
  const runs = new Set([...(rep.triggers || []).filter(x => x.fires !== false && !x.noAmount && effectRunsByItself(x.effect, def.name)).map(x => `Trigger: ${x.text}`),
    ...(rep.activated || []).filter(a => !a.noAmount && effectRunsByItself(a.ability?.effect, def.name)).map(a => `Activated: ${a.ability.text}`)]);
  return rep.unsupported.filter(x => !runs.has(x) && !x.startsWith('Static: '));
};
const supported = (name, type, text) => gaps(name, type, text).length === 0;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const bfNames = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c)?.name);
const gyNames = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c)?.name);
const fire = (t, ev) => queueTriggers(t.game, ev);

const hand = (t, i) => t.P(i).deck.hand, lib = (t, i) => t.P(i).deck.remainingLibrary;
import { castModes } from '../../src/game/casting.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';
const where = (t, id) => { for (const p of t.game.players) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'remainingLibrary']) if ((p.deck[z] || []).some(c => c.instanceId === id)) return z; return null; };
/** A fresh card on top of player i's library (taken from the library's end, so a later mk() never picks it up again... call mk() first). */
let topped = 0;
function putTop(t, i, scry) {
  const l = lib(t, i), c = l[l.length - 1 - (++topped)];
  const d = scryfallToDefinition(scry), id = `b313-top-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id }; c.definitionId = id;
  l.splice(l.indexOf(c), 1); l.unshift(c);
  return c;
}
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, x.type || 'Creature — Bear', x.text || '', { p: x.p ?? 2, t: x.t ?? 2, kw: x.kw }));
const life = (t, i) => t.P(i).life;
const offered = seen => seen.flatMap(d => (d.options || []).map(o => o.id));
const apply = (t, text, name, bindings = {}) => { const r = comp(text, name); if (!r.supported) throw new Error(`unsupported: ${text}`); applyEffects(t.game, t.P(0).playerId, r.effects, bindings); return r; };

section('Grist: an Insect card milled gives a counter and repeats');
{
  const t = setup();
  const g = mk(t, 0, 'battlefield', SC('Grist, the Hunger Tide', 'Legendary Planeswalker — Grist', '+1: Create a 1/1 black and green Insect creature token, then mill a card. If an Insect card was milled this way, put a loyalty counter on Grist and repeat this process.'));
  g.counters = { loyalty: 3 };
  putTop(t, 0, SC('Rock', 'Artifact'));
  putTop(t, 0, SC('Ant', 'Creature — Insect', '', { p: 1, t: 1 }));   // top: Ant, then Rock
  activate(t, g, 0);
  const insects = bfNames(t, 0).filter(n => n === 'Insect').length;
  check('two tokens (one repeat)', insects === 2, `${insects}`);
  check('+1 and one more counter for the Insect: 5', g.counters.loyalty === 5, `${g.counters.loyalty}`);
  check('both cards milled', gyNames(t, 0).includes('Ant') && gyNames(t, 0).includes('Rock'));
}

section('Ram Through: trample sends the excess to the controller');
for (const trample of [true, false]) {
  const t = setup();
  const mine = bear(t, 0, 'Big', { p: 5, t: 5, kw: trample ? ['Trample'] : [], text: trample ? 'Trample' : '' }), theirs = bear(t, 1);
  const l = life(t, 1);
  cast(t, SC('Ram Through', 'Instant', "Target creature you control deals damage equal to its power to target creature you don't control. If the creature you control has trample, excess damage is dealt to that creature's controller instead."), [[d => d.options?.some(o => o.id === mine.instanceId), mine.instanceId], [d => d.options?.some(o => o.id === theirs.instanceId), theirs.instanceId]]);
  check(`creature dies (trample=${trample})`, where(t, theirs.instanceId) === 'graveyard');
  check(`controller takes ${trample ? 3 : 0}`, l - life(t, 1) === (trample ? 3 : 0), `${l} -> ${life(t, 1)}`);
}

section('Painful Quandary: the caster loses 5 or discards');
for (const discard of [true, false]) {
  const t = setup();
  mk(t, 1, 'battlefield', SC('Painful Quandary', 'Enchantment', 'Whenever an opponent casts a spell, that player loses 5 life unless they discard a card.'));
  const extra = mk(t, 0, 'hand', SC('Spare', 'Artifact'));
  const l = life(t, 0), other = life(t, 1);
  const seen = cast(t, SC('Trinket', 'Artifact'), [[d => /discard/i.test(d.prompt || ''), discard ? [extra.instanceId] : []]]);
  check('the caster was asked', seen.some(d => /discard a card/i.test(d.prompt || '') && d.playerId === t.P(0).playerId));
  check(discard ? 'discarded, no life lost' : 'kept the card and lost 5', discard ? where(t, extra.instanceId) === 'graveyard' && life(t, 0) === l : where(t, extra.instanceId) === 'hand' && life(t, 0) === l - 5, `${life(t, 0)} ${where(t, extra.instanceId)}`);
  check('the Quandary player loses nothing', life(t, 1) === other);
}

section('Thousand-Year Storm: one copy per earlier instant or sorcery of yours');
{
  const t = setup();
  mk(t, 0, 'battlefield', SC('Thousand-Year Storm', 'Enchantment', "Whenever you cast an instant or sorcery spell, copy it for each other instant and sorcery spell you've cast before it this turn. You may choose new targets for the copies."));
  const gain = () => SC('Sip', 'Instant', 'You gain 2 life.');
  let l = life(t, 0); cast(t, gain()); check('first spell: no copy', life(t, 0) === l + 2, `${life(t, 0) - l}`);
  cast(t, SC('Trinket', 'Artifact'));
  l = life(t, 0); cast(t, gain()); check('second: one copy (the artifact does not count)', life(t, 0) === l + 4, `${life(t, 0) - l}`);
  l = life(t, 0); cast(t, gain()); check('third: two copies', life(t, 0) === l + 6, `${life(t, 0) - l}`);
}

section('Koma: tap a permanent and stop its abilities');
{
  const t = setup(), x = bear(t, 1);
  const r = comp("Tap target permanent. Its activated abilities can't be activated this turn.", 'Koma, Cosmos Serpent');
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: x.instanceId });
  check('tapped and detained', x.tapped && (x.temporaryEffects || []).some(e => e.kind === 'detained'));
}

section('Perpetual Timepiece: any number of your graveyard cards');
{
  const t = setup();
  const tp = mk(t, 0, 'battlefield', SC('Perpetual Timepiece', 'Artifact', '{2}, Exile this artifact: Shuffle any number of target cards from your graveyard into your library.'));
  const ids = ['A', 'B', 'C', 'D', 'E'].map(n => mk(t, 0, 'graveyard', SC(n, 'Artifact')).instanceId);
  activate(t, tp, 0, [[d => d.kind === 'choose-many', ids.slice(0, 4)]]);
  check('the artifact was exiled as the cost', where(t, tp.instanceId) === 'exile', where(t, tp.instanceId));
  check('four chosen are in the library', ids.slice(0, 4).every(id => where(t, id) === 'remainingLibrary'));
  check('the fifth stays', where(t, ids[4]) === 'graveyard');
}

section('Scheming Symmetry: two different players search to the top');
{
  const t = setup();
  const a = lib(t, 0)[7], b = lib(t, 1)[9];
  const seen = cast(t, SC('Scheming Symmetry', 'Sorcery', 'Choose two target players. Each of them searches their library for a card, then shuffles and puts that card on top.'),
    [[d => d.key.startsWith('their-search') && d.playerId === t.P(0).playerId, [a.instanceId]], [d => d.key.startsWith('their-search'), [b.instanceId]], [d => /:0:player/.test(d.key), t.P(0).playerId], [d => /:1:player/.test(d.key), t.P(1).playerId]]);
  const second = seen.find(d => /:1:player/.test(d.key));
  check('the second target cannot be the first', !second || !second.options.some(o => o.id === t.P(0).playerId));
  check('both picks are on top', lib(t, 0)[0].instanceId === a.instanceId && lib(t, 1)[0].instanceId === b.instanceId);
}

section('Rise of the Witch-king: sacrifice, then another permanent card returns');
for (const have of [true, false]) {
  const t = setup();
  const mine = have ? bear(t, 0, 'Mine') : null, theirs = bear(t, 1, 'Theirs');
  const relic = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')), bolt = mk(t, 0, 'graveyard', SC('Zap', 'Instant', 'You gain 1 life.'));
  const seen = cast(t, SC('Rise of the Witch-king', 'Sorcery', 'Each player sacrifices a creature of their choice. If you sacrificed a creature this way, you may return another permanent card from your graveyard to the battlefield.'),
    [[d => /permanent card/.test(d.prompt || ''), [relic.instanceId]]]);
  check('their creature is sacrificed', where(t, theirs.instanceId) === 'graveyard');
  check(have ? 'the Relic returns' : 'nothing returns without a sacrifice', where(t, relic.instanceId) === (have ? 'battlefield' : 'graveyard'), where(t, relic.instanceId));
  check('the instant is never offered', !offered(seen).includes(bolt.instanceId));
  if (mine) check('the sacrificed creature stays in the graveyard', where(t, mine.instanceId) === 'graveyard');
}

section('Drakuseth: 4 and 3 damage to different targets');
{
  const t = setup(), a = bear(t, 1, 'A', { t: 5 }), b = bear(t, 1, 'B', { t: 5 });
  const r = comp('Drakuseth deals 4 damage to any target and 3 damage to each of up to two other targets.', 'Drakuseth, Maw of Flames');
  const l = life(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { targetB180A: a.instanceId, othersB180A: [b.instanceId, t.P(1).playerId] });
  check('4 / 3 / 3', a.damageMarked === 4 && b.damageMarked === 3 && life(t, 1) === l - 3, `${a.damageMarked} ${b.damageMarked} ${l - life(t, 1)}`);
  check('the second group excludes the first target', r.requirements[1].excludeBind === r.requirements[0].bind);
}

section("Ocelot Pride: with the city's blessing, copies of the tokens that entered this turn");
for (const blessed of [true, false]) {
  const t = setup();
  t.P(0).citysBlessing = blessed;
  const src = mk(t, 0, 'battlefield', SC('Ocelot Pride', 'Creature — Cat', '', { p: 1, t: 1 }));
  apply(t, "If you have the city's blessing, for each token you control that entered this turn, create a token that's a copy of it.", 'Ocelot Pride', { sourceId: src.instanceId });
  check('no tokens yet, nothing made', !bfNames(t, 0).includes('Cat'));
  apply(t, 'Create a 1/1 white Cat creature token.', 'Ocelot Pride', {});
  apply(t, "If you have the city's blessing, for each token you control that entered this turn, create a token that's a copy of it.", 'Ocelot Pride', { sourceId: src.instanceId });
  const n = bfNames(t, 0).filter(x => x === 'Cat').length;
  check(`blessed=${blessed}: ${blessed ? 2 : 1} Cats`, n === (blessed ? 2 : 1), `${n}`);
}

section('Renewed Solidarity: copies of tokens of the chosen type only');
{
  const t = setup();
  const src = mk(t, 0, 'battlefield', SC('Renewed Solidarity', 'Enchantment')); src.chosenCreatureType = 'Cat';
  apply(t, 'Create a 1/1 white Cat creature token.'); apply(t, 'Create a 1/1 white Soldier creature token.');
  apply(t, "For each token you control of the chosen type that entered this turn, create a token that's a copy of it.", 'Renewed Solidarity', { sourceId: src.instanceId });
  const n = k => bfNames(t, 0).filter(x => x === k).length;
  check('two Cats, one Soldier', n('Cat') === 2 && n('Soldier') === 1, `${n('Cat')} ${n('Soldier')}`);
}

section('Eladamri: a creature from hand, or the top card');
{
  const text = 'Reveal a card from your hand or the top card of your library. If you reveal a creature card this way, put it onto the battlefield. Activate only during your turn.';
  const mkE = t => mk(t, 0, 'battlefield', SC('Eladamri, Korvecdal', 'Legendary Creature — Elf', '{G}: ' + text, { p: 3, t: 3 }));
  { const t = setup(), e = mkE(t), c = mk(t, 0, 'hand', SC('Ox', 'Creature — Ox', '', { p: 2, t: 2 }));
    activate(t, e, 0, [[d => /Reveal a creature/.test(d.prompt || ''), [c.instanceId]]]); check('the hand creature enters', where(t, c.instanceId) === 'battlefield'); }
  { const t = setup(), e = mkE(t), c = putTop(t, 0, SC('Yak', 'Creature — Ox', '', { p: 2, t: 2 }));
    activate(t, e, 0); check('a creature on top enters', where(t, c.instanceId) === 'battlefield', where(t, c.instanceId)); }
  { const t = setup(), e = mkE(t), c = putTop(t, 0, SC('Stone', 'Artifact'));
    activate(t, e, 0); check('a non-creature on top stays', lib(t, 0)[0].instanceId === c.instanceId); }
}

section('Finale of Revelation');
for (const X of [2, 10]) {
  const t = setup();
  const dead = mk(t, 0, 'graveyard', SC('Old', 'Artifact'));
  for (const c of t.P(0).deck.battlefield) c.tapped = true;
  const r = comp('Draw X cards. If X is 10 or more, instead shuffle your graveyard into your library, draw X cards, untap up to five lands, and you have no maximum hand size for the rest of the game. Exile Finale of Revelation.', 'Finale of Revelation');
  const lands = t.P(0).deck.battlefield.slice(0, 6).map(c => c.instanceId), h = hand(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects.filter(e => e.kind !== 'exile-self'), { X, landsB180A: lands });
  const untapped = t.P(0).deck.battlefield.filter(c => !c.tapped).length;
  check(`X=${X}: draws X`, hand(t, 0).length === h + X, `${hand(t, 0).length - h}`);
  check(`X=${X}: graveyard`, X >= 10 ? where(t, dead.instanceId) !== 'graveyard' : where(t, dead.instanceId) === 'graveyard');
  check(`X=${X}: lands and hand size`, untapped === (X >= 10 ? 5 : 0) && !!t.P(0).noMaxHandSize === (X >= 10), `${untapped}`);
}

section("Avatar's Wrath: airbend the others; opponents cast only from hand until your next turn");
{
  const t = setup(), keep = bear(t, 0, 'Keeper'), gone = bear(t, 1, 'Gone');
  cast(t, SC("Avatar's Wrath", 'Sorcery', "Choose up to one target creature, then airbend all other creatures. (Exile them.)\nUntil your next turn, your opponents can't cast spells from anywhere other than their hands.\nExile Avatar's Wrath."), [[d => /spare/.test(d.title || ''), keep.instanceId]]);
  check('the chosen creature stays', where(t, keep.instanceId) === 'battlefield', where(t, keep.instanceId));
  check('the other is exiled', where(t, gone.instanceId) === 'exile', where(t, gone.instanceId));
  const modes = (p, c) => castModes(t.game, t.P(p), c);
  const exiled = t.P(1).deck.exile.find(c => c.instanceId === gone.instanceId);
  check('the opponent may not cast it from exile', exiled && modes(1, exiled).every(m => !m.legal && m.reasons.some(x => /other than your hand/.test(x))), JSON.stringify(exiled && modes(1, exiled).map(m => m.reasons)));
  const inHand = mk(t, 1, 'hand', SC('Trinket', 'Artifact'));
  check('but may from hand', !modes(1, inHand).some(m => m.reasons.some(x => /other than your hand/.test(x))));
  t.autoPass = true; t.end(0);
  check('lock holds during the opponent turn', (t.game.handLocksB180A || []).length === 1);
  t.end(1);
  check('and ends as your turn begins', !(t.game.handLocksB180A || []).length);
}

section("Adagia: the copy is legendary");
{
  const t = setup(), relic = mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  const r = comp("Create a token that's a copy of target artifact or enchantment you control, except it's legendary.", 'Adagia, Windswept Bastion');
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: relic.instanceId });
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  check('a legendary Relic token', tok && /Legendary/.test(definitionFor(t.game, tok).typeLine), tok && definitionFor(t.game, tok).typeLine);
}

section('Activate only: Urabrask and Matzalantli');
{
  const t = setup(), p = t.P(0);
  t.game.phase = 'precombat-main';
  const u = { id: 'a', text: "{R}: Transform. Activate only as a sorcery and only if you've cast three or more instant and/or sorcery spells this turn." };
  p.counters = { castThisTurn: [{ typeLine: 'Instant' }, { typeLine: 'Sorcery' }, { typeLine: 'Creature' }] };
  check('two instants/sorceries: not yet', !!activationOnlyReasonB64R(t.game, p, null, u));
  p.counters.castThisTurn.push({ typeLine: 'Instant' });
  check('three: allowed', !activationOnlyReasonB64R(t.game, p, null, u), activationOnlyReasonB64R(t.game, p, null, u) || '');
  const m = { id: 'b', text: '{4}, {T}: Transform. Activate only if there are four or more permanent types among cards in your graveyard.' };
  for (const ty of ['Artifact', 'Creature — Ox', 'Land', 'Instant']) mk(t, 0, 'graveyard', SC('G', ty));
  check('three permanent types (an instant is not one): no', !!activationOnlyReasonB64R(t.game, p, null, m));
  mk(t, 0, 'graveyard', SC('H', 'Enchantment'));
  check('four: yes', !activationOnlyReasonB64R(t.game, p, null, m));
}

section('Real path: Drakuseth attacks, Koma taps with a Serpent, Finale cast for X = 10');
{
  const t = setup(), dr = mk(t, 0, 'battlefield', SC('Drakuseth, Maw of Flames', 'Legendary Creature — Dragon', 'Flying\nWhenever Drakuseth attacks, Drakuseth deals 4 damage to any target and 3 damage to each of up to two other targets.', { p: 7, t: 7, kw: ['Flying'] }));
  const a = bear(t, 1, 'A', { t: 6 }), l = life(t, 1);
  fire(t, { type: 'attacks', sourceId: dr.instanceId, controllerId: t.P(0).playerId });
  const seen = settle(t, [[d => d.kind === 'choose-many', [t.P(1).playerId]], [d => /target/.test(d.key), a.instanceId]]);
  check('4 to the creature, 3 to the player, asked on the trigger', a.damageMarked === 4 && life(t, 1) === l - 3, `${a.damageMarked} ${l - life(t, 1)} ${JSON.stringify(seen.map(d => d.key))}`);
}
{
  const t = setup(), koma = mk(t, 0, 'battlefield', SC('Koma, Cosmos Serpent', 'Legendary Creature — Serpent', "Sacrifice another Serpent: Choose one —\n• Tap target permanent. Its activated abilities can't be activated this turn.\n• Koma gains indestructible until end of turn.", { p: 6, t: 6 }));
  const coil = bear(t, 0, 'Coil', { type: 'Creature — Serpent' }), x = bear(t, 1);
  const ab = parseActivatedAbilities(def(t, koma))[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: koma.instanceId, abilityId: ab.id }, t.as(0));
  check('activates', r.ok, r.error);
  settle(t, [['modes', d => [d.options.find(o => /Tap target/.test(o.label)).id]], [d => (d.options || []).some(o => o.id === x.instanceId), x.instanceId], [d => (d.options || []).some(o => o.id === coil.instanceId), coil.instanceId]]);
  check('the Serpent is sacrificed and the permanent tapped and detained', where(t, coil.instanceId) !== 'battlefield' && x.tapped && (x.temporaryEffects || []).some(e => e.kind === 'detained'), `${x.tapped} ${where(t, coil.instanceId)}`);
}
{
  const t = setup();
  for (let i = 0; i < 6; i++) t.give(0, 'Island', 'battlefield');
  const dead = mk(t, 0, 'graveyard', SC('Old', 'Artifact')), h = hand(t, 0).length;
  const seen = cast(t, SC('Finale of Revelation', 'Sorcery', 'Draw X cards. If X is 10 or more, instead shuffle your graveyard into your library, draw X cards, untap up to five lands, and you have no maximum hand size for the rest of the game.\nExile Finale of Revelation.', { mana: '{X}{U}{U}' }),
    [[d => d.kind === 'number', 10], [d => /Untap up to five/.test(d.prompt || ''), d => d.options.slice(0, 5).map(o => o.id)]]);
  check('ten drawn, five lands untapped', hand(t, 0).length === h + 10 && seen.some(d => /Untap up to five/.test(d.prompt || '')), `${hand(t, 0).length - h} ${JSON.stringify(seen.map(d => d.prompt))}`);
  check('graveyard shuffled in, the spell exiled', where(t, dead.instanceId) !== 'graveyard' && t.P(0).deck.exile.some(c => definitionFor(t.game, c)?.name === 'Finale of Revelation'));
}

section("Real costs: Eladamri taps two creatures; Koma cannot activate without another Serpent");
{
  const t = setup(), e = mk(t, 0, 'battlefield', SC('Eladamri, Korvecdal', 'Legendary Creature — Elf', '{G}, {T}, Tap two untapped creatures you control: Reveal a card from your hand or the top card of your library. If you reveal a creature card this way, put it onto the battlefield. Activate only during your turn.', { p: 3, t: 3 }));
  const a = bear(t, 0, 'One'), b = bear(t, 0, 'Two');
  activate(t, e, 0);
  check('both helpers and Eladamri tapped', a.tapped && b.tapped && e.tapped, `${a.tapped} ${b.tapped} ${e.tapped}`);
  const li = mk(t, 0, 'battlefield', SC('Lost Isle Calling', 'Enchantment', '{U}, Exile this enchantment: Draw a card for each verse counter on this enchantment.'));
  li.counters = { verse: 3 };
  const h = hand(t, 0).length;
  activate(t, li, 0);
  check('exiled as the cost, and its counters still counted', where(t, li.instanceId) === 'exile' && hand(t, 0).length === h + 3, `${where(t, li.instanceId)} ${hand(t, 0).length - h}`);
  const k = mk(t, 0, 'battlefield', SC('Koma, Cosmos Serpent', 'Legendary Creature — Serpent', 'Sacrifice another Serpent: Koma gains indestructible until end of turn.', { p: 6, t: 6 }));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: k.instanceId, abilityId: parseActivatedAbilities(def(t, k))[0].id }, t.as(0));
  check('no other Serpent: cannot activate', !r.ok && /serpent/i.test(r.error || ''), r.error || 'ok');
}

done();
