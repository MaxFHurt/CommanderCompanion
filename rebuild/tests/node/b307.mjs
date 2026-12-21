// Phase 14 batch 68 (agent C): Singe-Mind Ogre, Valleymaker, Azra Bladeseeker, Barbarian Bully, Pyromancy, Auriok Siege Sled, Temporal Conqueror,
// Crag Saurian, Curse Artifact, Puppet Master. Each wording is played through the real game and checked, with a negative case.   node tests/node/b307.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(307);
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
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
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.kw || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
/** A card with its own definition (so tests never rewrite a definition other cards share), put into `zone` of player `i`. */
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b307-def-${++uid}`;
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
const where = (t, id) => { for (const p of t.game.players) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'remainingLibrary']) if ((p.deck[z] || []).some(c => c.instanceId === id)) return z; return null; };
const give = (t, i, scry, zone = 'hand') => mk(t, i, zone, scry);
/** Put a fresh card on TOP of the library. Call it after every mk() of the test (mk takes the first library card): the cards are taken from the library's end. */
function putTop(t, i, scry) {
  const l = lib(t, i), c = l[l.length - 1 - (t.__putTop = (t.__putTop || 0) + 1)];
  const d = scryfallToDefinition(scry), id = `b307-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id }; c.definitionId = id;
  l.splice(l.indexOf(c), 1); l.unshift(c);
  return c;
}

// ───────────────────────────────────────────── Singe-Mind Ogre
section('Singe-Mind Ogre: reveal a random card, lose life equal to its mana value');
const SMO = 'When this creature enters, target player reveals a card at random from their hand, then loses life equal to that card\'s mana value.';
{
  check('Singe-Mind Ogre is fully automatic', supported('Singe-Mind Ogre', 'Creature — Ogre', SMO));
  const t = setup();
  for (const c of hand(t, 1).splice(0)) { c.zone = 'library'; lib(t, 1).push(c); }
  give(t, 1, SC('Five Drop', 'Creature — Bear', '', { cmc: 5, p: 1, t: 1 }));
  const life = t.P(1).life, mine = t.P(0).life;
  const ogre = mk(t, 0, 'battlefield', SC('Singe-Mind Ogre', 'Creature — Ogre', SMO, { p: 3, t: 2 }));
  fire(t, { type: 'enters-battlefield', sourceId: ogre.instanceId, controllerId: t.P(0).playerId, cardId: ogre.instanceId });
  settle(t, [['player', t.P(1).playerId]]);
  check('the opponent with one 5-drop in hand loses 5', t.P(1).life === life - 5, `${life} -> ${t.P(1).life}`);
  check('I lose nothing', t.P(0).life === mine);
  check('the revealed card stays in hand', hand(t, 1).length === 1);
}
{ // empty hand: nothing happens; a land (mana value 0): nothing lost
  const t = setup();
  for (const c of hand(t, 1).splice(0)) { c.zone = 'library'; lib(t, 1).push(c); }
  const life = t.P(1).life;
  const r = comp('Target player reveals a card at random from their hand, then loses life equal to that card\'s mana value.');
  const ogre = mk(t, 0, 'battlefield', SC('Singe-Mind Ogre', 'Creature — Ogre', SMO, { p: 3, t: 2 }));
  fire(t, { type: 'enters-battlefield', sourceId: ogre.instanceId, controllerId: t.P(0).playerId, cardId: ogre.instanceId });
  settle(t, [['player', t.P(1).playerId]]);
  check('an empty hand: no life lost', t.P(1).life === life);
  give(t, 1, SC('Plain Land', 'Land', '', { cmc: 0 }));
  fire(t, { type: 'enters-battlefield', sourceId: ogre.instanceId, controllerId: t.P(0).playerId, cardId: ogre.instanceId });
  settle(t, [['player', t.P(1).playerId]]);
  check('a land (mana value 0): no life lost', t.P(1).life === life);
}

// ───────────────────────────────────────────── Azra Bladeseeker
section('Azra Bladeseeker: you may discard a card; if you did, draw a card');
const AZRA = 'When this creature enters, each player on your team may discard a card, then each player who discarded a card this way draws a card.';
{
  check('Azra Bladeseeker is fully automatic', supported('Azra Bladeseeker', 'Creature — Human', AZRA));
  const t = setup();
  const keep = give(t, 0, SC('Spare', 'Creature — Bear', '', { cmc: 2, p: 1, t: 1 }));
  const az = mk(t, 0, 'battlefield', SC('Azra Bladeseeker', 'Creature — Human', AZRA, { p: 2, t: 2 }));
  const top = putTop(t, 0, SC('Top Card', 'Instant'));
  fire(t, { type: 'enters-battlefield', sourceId: az.instanceId, controllerId: t.P(0).playerId, cardId: az.instanceId });
  settle(t, [[d => d.kind === 'confirm', true], ['discard', d => [keep.instanceId]]]);
  check('discarded the chosen card', where(t, keep.instanceId) === 'graveyard', where(t, keep.instanceId));
  check('and drew the top card', where(t, top.instanceId) === 'hand', where(t, top.instanceId));
}
{ // declining: nothing discarded, nothing drawn
  const t = setup();
  const keep = give(t, 0, SC('Spare', 'Creature — Bear', '', { cmc: 2, p: 1, t: 1 }));
  const az = mk(t, 0, 'battlefield', SC('Azra Bladeseeker', 'Creature — Human', AZRA, { p: 2, t: 2 }));
  const top = putTop(t, 0, SC('Top Card', 'Instant'));
  fire(t, { type: 'enters-battlefield', sourceId: az.instanceId, controllerId: t.P(0).playerId, cardId: az.instanceId });
  settle(t, [[d => d.kind === 'confirm', false]]);
  check('declined: no discard', where(t, keep.instanceId) === 'hand');
  check('declined: no draw', where(t, top.instanceId) === 'remainingLibrary');
}

// ───────────────────────────────────────────── Valleymaker
section('Valleymaker: {T}, sacrifice a Forest: choose a player, that player adds {G}{G}{G}');
const VM = '{T}, Sacrifice a Forest: Choose a player. That player adds {G}{G}{G}.';
{
  check('Valleymaker is fully automatic', supported('Valleymaker', 'Artifact', VM));
  const r = comp('Choose a player. That player adds {G}{G}{G}.');
  check('compiles to a player choice and the mana for that player', r.supported && r.requirements[0].kind === 'player' && r.effects[0].kind === 'add-mana' && r.effects[0].forPlayerBind === r.requirements[0].bind, JSON.stringify(r));
  const t = setup();
  const vm = mk(t, 0, 'battlefield', SC('Valleymaker', 'Artifact', VM, { cmc: 3 }));
  const forest = mk(t, 0, 'battlefield', SC('Extra Forest', 'Basic Land — Forest'));
  const fl = i => Number(t.P(i).mana.floating?.G || 0), forests = () => t.P(0).deck.battlefield.filter(c => /Forest/.test(def(t, c).typeLine || '')).length;
  const before = { me: fl(0), foe: fl(1), f: forests() };
  activate(t, vm, 0, [['player', t.P(1).playerId]]);
  check('the opponent chosen adds GGG', fl(1) === before.foe + 3, `${before.foe} -> ${fl(1)}`);
  check('I get none', fl(0) === before.me, `${before.me} -> ${fl(0)}`);
  check('a Forest was sacrificed and Valleymaker tapped', forests() === before.f - 1 && !!vm.tapped, `${before.f} -> ${forests()}`);
}
{ // choosing myself
  const t = setup();
  const vm = mk(t, 0, 'battlefield', SC('Valleymaker', 'Artifact', VM, { cmc: 3 }));
  mk(t, 0, 'battlefield', SC('Extra Forest', 'Basic Land — Forest'));
  const g0 = Number(t.P(0).mana.floating?.G || 0);
  activate(t, vm, 0, [['player', t.P(0).playerId]]);
  check('choosing myself: I add GGG', Number(t.P(0).mana.floating?.G || 0) === g0 + 3, `${g0} -> ${t.P(0).mana.floating?.G}`);
}

// ───────────────────────────────────────────── Barbarian Bully
section('Barbarian Bully: discard a card at random: +2/+2 unless a player has it deal 4 damage to them');
const BB = 'Discard a card at random: This creature gets +2/+2 until end of turn unless a player has this creature deal 4 damage to them. Activate only once each turn.';
{
  check('Barbarian Bully is fully automatic', supported('Barbarian Bully', 'Creature — Ogre', BB));
  const t = setup();
  const bb = mk(t, 0, 'battlefield', SC('Barbarian Bully', 'Creature — Ogre', BB, { p: 3, t: 3 }));
  const a = give(t, 0, SC('Card A', 'Creature — Bear', '', { cmc: 1 })), b = give(t, 0, SC('Card B', 'Creature — Bear', '', { cmc: 1 }));
  const before = hand(t, 0).length, p0 = power(t, bb);
  // the discard is random: the game picks, never the player (no question about the card is asked)
  const seen = activate(t, bb, 0, [['b160C-any-player-takes', 'no']]);
  check('one card was discarded from the hand', hand(t, 0).length === before - 1, `${before} -> ${hand(t, 0).length}`);
  check('no "choose a card to discard" question was asked', !seen.some(d => /Choose a card to discard/i.test(d.prompt || '')), JSON.stringify(seen.map(d => d.prompt)));
  check('nobody took the damage: +2/+2', power(t, bb) === p0 + 2, `${p0} -> ${power(t, bb)}`);
}
{ // an opponent takes the 4 damage: no pump, and the damage is dealt to them by the Bully
  const t = setup();
  const bb = mk(t, 0, 'battlefield', SC('Barbarian Bully', 'Creature — Ogre', BB, { p: 3, t: 3 }));
  give(t, 0, SC('Card A', 'Creature — Bear', '', { cmc: 1 }));
  const p0 = power(t, bb), life = t.P(1).life;
  const seen = activate(t, bb, 0, [['b160C-any-player-takes', d => d.playerId === t.P(1).playerId ? 'do' : 'no']]);
  check('I was asked first, then the opponent', seen.filter(d => /any-player-takes/.test(d.key)).length === 2, JSON.stringify(seen.map(d => d.key)));
  check('the opponent took 4 damage from the Bully', t.P(1).life === life - 4, `${life} -> ${t.P(1).life}`);
  check('so no pump', power(t, bb) === p0, `${p0} -> ${power(t, bb)}`);
}
{ // once each turn
  const t = setup();
  const bb = mk(t, 0, 'battlefield', SC('Barbarian Bully', 'Creature — Ogre', BB, { p: 3, t: 3 }));
  give(t, 0, SC('Card A', 'Creature — Bear', '', { cmc: 1 })); give(t, 0, SC('Card B', 'Creature — Bear', '', { cmc: 1 }));
  activate(t, bb, 0, [['b160C-any-player-takes', 'no']]);
  let threw = false; try { activate(t, bb, 0, [['b160C-any-player-takes', 'no']]); } catch (e) { threw = true; }
  check('a second activation the same turn is refused', threw);
}

// ───────────────────────────────────────────── Pyromancy
section('Pyromancy: {3}, discard a card at random: damage equal to the discarded card\'s mana value');
const PY = '{3}, Discard a card at random: This enchantment deals damage to any target equal to the mana value of the discarded card.';
{
  check('Pyromancy is fully automatic', supported('Pyromancy', 'Enchantment', PY));
  const t = setup();
  const py = mk(t, 0, 'battlefield', SC('Pyromancy', 'Enchantment', PY, { cmc: 2 }));
  for (const c of hand(t, 0).splice(0)) { c.zone = 'library'; lib(t, 0).push(c); }
  give(t, 0, SC('Six Drop', 'Creature — Bear', '', { cmc: 6 }));
  const life = t.P(1).life;
  activate(t, py, 0, [['target', t.P(1).playerId], ['player', t.P(1).playerId]]);
  check('the only card (mana value 6) was discarded and dealt 6', t.P(1).life === life - 6, `${life} -> ${t.P(1).life}`);
  check('hand is empty', hand(t, 0).length === 0);
}
{ // no card to discard: cannot activate
  const t = setup();
  const py = mk(t, 0, 'battlefield', SC('Pyromancy', 'Enchantment', PY, { cmc: 2 }));
  for (const c of hand(t, 0).splice(0)) { c.zone = 'library'; lib(t, 0).push(c); }
  let threw = false; try { activate(t, py, 0, [['target', t.P(1).playerId]]); } catch (e) { threw = true; }
  check('an empty hand: the ability can\'t be activated', threw);
}

// ───────────────────────────────────────────── Auriok Siege Sled
section('Auriok Siege Sled: target ARTIFACT creature blocks it this turn if able');
const SLED = '{1}: Target artifact creature blocks this creature this turn if able.';
{
  check('Auriok Siege Sled is fully automatic', supported('Auriok Siege Sled', 'Artifact Creature — Construct', SLED));
  const r = comp('Target artifact creature blocks this creature this turn if able.', 'Auriok Siege Sled');
  check('compiles a forced block with an artifact-creature target', r.supported && r.effects[0].kind === 'force-block' && r.requirements[0].scope === 'target artifact creature', JSON.stringify(r));
  const t = setup();
  const sled = mk(t, 0, 'battlefield', SC('Auriok Siege Sled', 'Artifact Creature — Construct', SLED, { p: 3, t: 3, cmc: 4 }));
  const golem = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const seen = activate(t, sled, 0, [['target', golem.instanceId]]);
  const d = seen.find(x => /target/i.test(x.key));
  check('artifact creatures are offered, the plain Bear is not', !!d && (d.options || []).some(o => o.id === golem.instanceId) && !(d.options || []).some(o => o.id === bear.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('the Golem must block the Sled', (golem.temporaryEffects || []).some(e => e.kind === 'forced-block' && e.attackerId === sled.instanceId), JSON.stringify(golem.temporaryEffects));
  check('the plain Bear has no forced block', !(bear.temporaryEffects || []).some(e => e.kind === 'forced-block'));
}

// ───────────────────────────────────────────── Temporal Conqueror
section('Temporal Conqueror: mill three, return a land card from the graveyard to hand; if you can\'t, a Treasure');
const TCQ = 'When this creature enters, mill three cards. Then return a land card from your graveyard to your hand. If you can\'t, create a Treasure token.';
/** A library of exactly the given cards (top first). */
function stackLib(t, i, list) {
  const l = lib(t, i); l.splice(0, l.length - list.length);
  list.forEach((scry, k) => { const c = l[k], d = scryfallToDefinition(scry), id = `b307-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id }; c.definitionId = id; });
  return l.slice();
}
{
  check('Temporal Conqueror is fully automatic', supported('Temporal Conqueror', 'Creature — Human', TCQ));
  // a land among the milled cards is returned; no Treasure
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Temporal Conqueror', 'Creature — Human', TCQ, { p: 3, t: 4 }));
  const [c1, c2, c3] = stackLib(t, 0, [SC('Spell A', 'Instant'), SC('Milled Land', 'Land'), SC('Spell C', 'Instant'), SC('Spell D', 'Instant')]);
  const bf0 = t.P(0).deck.battlefield.length, g0 = t.P(0).deck.graveyard.length;
  fire(t, { type: 'enters-battlefield', sourceId: tc.instanceId, controllerId: t.P(0).playerId, cardId: tc.instanceId });
  settle(t, [['graveMulti', d => [c2.instanceId]], ['resolve', d => d.kind === 'choose-many' ? [c2.instanceId] : undefined]]);
  check('the milled land came back to hand', where(t, c2.instanceId) === 'hand', where(t, c2.instanceId));
  check('the other two milled cards stay in the graveyard', t.P(0).deck.graveyard.length === g0 + 2 && where(t, c1.instanceId) === 'graveyard' && where(t, c3.instanceId) === 'graveyard', String(t.P(0).deck.graveyard.length - g0));
  check('no Treasure was made', t.P(0).deck.battlefield.length === bf0);
}
{ // no land anywhere: a Treasure
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Temporal Conqueror', 'Creature — Human', TCQ, { p: 3, t: 4 }));
  stackLib(t, 0, [SC('Spell A', 'Instant'), SC('Spell B', 'Instant'), SC('Spell C', 'Instant'), SC('Spell D', 'Instant')]);
  fire(t, { type: 'enters-battlefield', sourceId: tc.instanceId, controllerId: t.P(0).playerId, cardId: tc.instanceId });
  settle(t);
  check('no land to return: a Treasure token', bfNames(t, 0).includes('Treasure'), JSON.stringify(bfNames(t, 0)));
}
{ // a land already in the graveyard counts; a land on the 4th card (not milled) does not
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Temporal Conqueror', 'Creature — Human', TCQ, { p: 3, t: 4 }));
  const old = give(t, 0, SC('Old Land', 'Land'), 'graveyard');
  const [x1, x2, x3, x4] = stackLib(t, 0, [SC('Spell A', 'Instant'), SC('Spell B', 'Instant'), SC('Spell C', 'Instant'), SC('Deep Land', 'Land')]);
  fire(t, { type: 'enters-battlefield', sourceId: tc.instanceId, controllerId: t.P(0).playerId, cardId: tc.instanceId });
  const seen = settle(t);
  const d = seen.find(x => /graveMulti|graveyard/i.test(x.key + (x.title || '')) || x.kind === 'choose-many');
  check('only the old land is offered (the 4th library card is not milled)', !!d && (d.options || []).length === 1 && d.options[0].id === old.instanceId, JSON.stringify(d?.options?.map(o => o.label)));
  check('the old land is returned and no Treasure', where(t, old.instanceId) === 'hand' && !bfNames(t, 0).includes('Treasure'));
  check('the 4th card stays in the library', where(t, x4.instanceId) === 'remainingLibrary');
}

// ───────────────────────────────────────────── Crag Saurian
section('Crag Saurian: whenever a source deals damage to it, that source\'s controller gains control of it');
const CS = 'Whenever a source deals damage to this creature, that source\'s controller gains control of this creature.';
{
  check('Crag Saurian is fully automatic', supported('Crag Saurian', 'Creature — Dinosaur', CS));
  const t = setup(['simic', 'simic', 'simic']);
  const cs = mk(t, 0, 'battlefield', SC('Crag Saurian', 'Creature — Dinosaur', CS, { p: 4, t: 4 }));
  const att = mk(t, 2, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 }));
  fire(t, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(2).playerId, targetId: cs.instanceId, amount: 2 });
  settle(t);
  check('the damage source\'s controller (player 3) now controls it', where(t, cs.instanceId) === 'battlefield' && t.P(2).deck.battlefield.some(c => c.instanceId === cs.instanceId), JSON.stringify(t.P(2).deck.battlefield.map(c => c.name)));
  check('and it left the first player', !t.P(0).deck.battlefield.some(c => c.instanceId === cs.instanceId));
}
{ // damage to another creature does not trigger
  const t = setup();
  const cs = mk(t, 0, 'battlefield', SC('Crag Saurian', 'Creature — Dinosaur', CS, { p: 4, t: 4 }));
  const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  const att = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 }));
  fire(t, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: other.instanceId, amount: 2 });
  settle(t);
  check('damage to another creature: no change of control', t.P(0).deck.battlefield.some(c => c.instanceId === cs.instanceId));
}
{ // my own source damaging it (I already control it): nothing changes
  const t = setup();
  const cs = mk(t, 0, 'battlefield', SC('Crag Saurian', 'Creature — Dinosaur', CS, { p: 4, t: 4 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  fire(t, { type: 'combat-damage-creature', sourceId: mine.instanceId, controllerId: t.P(0).playerId, targetId: cs.instanceId, amount: 2 });
  settle(t);
  check('my own damage: I keep it', t.P(0).deck.battlefield.some(c => c.instanceId === cs.instanceId));
}

// ───────────────────────────────────────────── Curse Artifact
section('Curse Artifact: at the upkeep of the enchanted artifact\'s controller, 2 damage unless they sacrifice it');
const CA = 'Enchant artifact\nAt the beginning of the upkeep of enchanted artifact\'s controller, this Aura deals 2 damage to that player unless they sacrifice that artifact.';
{
  check('Curse Artifact is fully automatic', supported('Curse Artifact', 'Enchantment — Aura', CA));
  const mkT = () => { const t = setup(); const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')); const au = mk(t, 0, 'battlefield', SC('Curse Artifact', 'Enchantment — Aura', CA, { cmc: 3 })); au.attachedTo = art.instanceId; return { t, art, au }; };
  { const { t, art } = mkT(); const life = t.P(1).life; t.game.activePlayerId = t.P(1).playerId;
    fire(t, { type: 'upkeep', playerId: t.P(1).playerId }); settle(t, [['b178C', 'damage']]);
    check('their upkeep, they take the damage: 2 damage', t.P(1).life === life - 2, `${life} -> ${t.P(1).life}`);
    check('and keep the artifact', where(t, art.instanceId) === 'battlefield'); }
  { const { t, art } = mkT(); const life = t.P(1).life; t.game.activePlayerId = t.P(1).playerId;
    const seen = []; fire(t, { type: 'upkeep', playerId: t.P(1).playerId }); settle(t, [['b178C', 'sacrifice']], seen);
    check('they may sacrifice the artifact instead: no damage', t.P(1).life === life && where(t, art.instanceId) === 'graveyard', `${t.P(1).life} ${where(t, art.instanceId)}`);
    check('the question was asked of the artifact\'s controller', seen.some(d => d.playerId === t.P(1).playerId), JSON.stringify(seen.map(d => d.playerId))); }
  { const { t, art } = mkT(); const life = t.P(1).life, mine = t.P(0).life; t.game.activePlayerId = t.P(0).playerId;
    fire(t, { type: 'upkeep', playerId: t.P(0).playerId }); settle(t);
    check('MY upkeep (the Aura\'s controller): nothing happens', t.P(1).life === life && t.P(0).life === mine && where(t, art.instanceId) === 'battlefield'); }
}

// ───────────────────────────────────────────── Puppet Master
section('Puppet Master: when the enchanted creature dies, return it to hand; if you did, you may pay {U}{U}{U} to return this card too');
const PM = 'Enchant creature\nWhen enchanted creature dies, return that card to its owner\'s hand. If that card is returned to its owner\'s hand this way, you may pay {U}{U}{U}. If you do, return this card to its owner\'s hand.';
{
  check('Puppet Master is fully automatic', supported('Puppet Master', 'Enchantment — Aura', PM));
  const r = comp('Return that card to its owner\'s hand. If that card is returned to its owner\'s hand this way, you may pay {U}{U}{U}. If you do, return this card to its owner\'s hand.');
  check('compiles with a condition between the two steps', r.supported && r.effects.some(e => e.test === 'b178C-in-hand'), JSON.stringify(r.effects));
  const mkT = () => { const t = setup(); const cr = mk(t, 0, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 })); const au = mk(t, 0, 'battlefield', SC('Puppet Master', 'Enchantment — Aura', PM, { cmc: 3 })); au.attachedTo = cr.instanceId; return { t, cr, au }; };
  const dies = (t, cr, au) => { moveCard(t.game, cr.instanceId, 'graveyard', { moveReason: 'dies' }); fire(t, { type: 'dies', sourceId: cr.instanceId, cardId: cr.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId }); moveCard(t.game, au.instanceId, 'graveyard', {}); };   // the Aura goes to the graveyard (state-based) after the trigger is put on the stack
  const island = t => t.P(0).deck.battlefield.filter(c => /Island/.test(def(t, c).typeLine || '') && !c.tapped).length;
  { const { t, cr, au } = mkT(); const i0 = island(t);
    dies(t, cr, au);
    const seen = settle(t, [['may-pay', 'pay']]);
    check('the creature card is back in hand', where(t, cr.instanceId) === 'hand', where(t, cr.instanceId));
    check('I was offered the {U}{U}{U} payment', seen.length >= 1, JSON.stringify(seen.map(d => d.key)));
    check('paying UUU: the Aura is back in hand too', where(t, au.instanceId) === 'hand', where(t, au.instanceId) + ' ' + JSON.stringify(seen.map(d => d.key)));
    check('three Islands were tapped for it', i0 - island(t) === 3, `${i0} -> ${island(t)}`); }
  { const { t, cr, au } = mkT();
    dies(t, cr, au);
    settle(t, [['may-pay', 'no']]);
    check('declining the payment: the creature returns, the Aura stays in the graveyard', where(t, cr.instanceId) === 'hand' && where(t, au.instanceId) === 'graveyard', `${where(t, cr.instanceId)} ${where(t, au.instanceId)}`); }
  { // the creature card is no longer in the graveyard (exiled in response): it is not returned, so the Aura stays
    const { t, cr, au } = mkT();
    dies(t, cr, au);
    moveCard(t.game, cr.instanceId, 'exile', {});
    settle(t, [['may-pay', 'pay']]);   // (the payment is offered up front by ops.js; even if paid, the condition keeps the Aura where it is)
    check('the creature card was exiled first: nothing returns to hand, the Aura stays in the graveyard', where(t, cr.instanceId) === 'exile' && where(t, au.instanceId) === 'graveyard', `${where(t, cr.instanceId)} ${where(t, au.instanceId)}`); }
}
// ───────────────────────────────────────────── "Remove X counters" costs (Skullmane Baku, Quillmane Baku, Blademane Baku, Mercadian Lift)
section('Remove X counters: X is at most the counters on it, exactly X are removed (older cards never removed them)');
const SKB = '{1}, {T}, Remove X ki counters from this creature: Target creature gets -X/-X until end of turn.';
const QB = '{1}, {T}, Remove X ki counters from this creature: Return target creature with mana value X or less to its owner\'s hand.';
const BB2 = '{1}, Remove X ki counters from this creature: For each counter removed, this creature gets +2/+0 until end of turn.';
const ML = '{T}, Remove X winch counters from this artifact: You may put a creature card with mana value X from your hand onto the battlefield.';
{
  check('Quillmane Baku is fully automatic', supported('Quillmane Baku', 'Creature — Spirit', QB));
  check('Blademane Baku is fully automatic', supported('Blademane Baku', 'Creature — Spirit', BB2));
  check('Mercadian Lift is fully automatic', supported('Mercadian Lift', 'Artifact', ML));
  const t = setup();
  const sk = mk(t, 0, 'battlefield', SC('Skullmane Baku', 'Creature — Spirit', SKB, { p: 1, t: 1 })); sk.counters = { ki: 3 };
  const foe = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 5, t: 5 }));
  const seen = activate(t, sk, 0, [['x', 2], ['target', foe.instanceId]]);
  const xq = seen.find(d => d.key === 'x');
  check('X may be at most the 3 ki counters', xq && xq.max === 3, JSON.stringify(xq && [xq.min, xq.max]));
  check('X = 2: the target gets -2/-2', power(t, foe) === 3, String(power(t, foe)));
  check('and exactly two ki counters were removed', sk.counters.ki === 1, JSON.stringify(sk.counters));
}
{ // Quillmane: only creatures with mana value X or less; X counters removed
  const t = setup();
  const qb = mk(t, 0, 'battlefield', SC('Quillmane Baku', 'Creature — Spirit', QB, { p: 1, t: 1 })); qb.counters = { ki: 3 };
  const small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 1, t: 1, cmc: 1 }));
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 5, t: 5, cmc: 5 }));
  const seen = activate(t, qb, 0, [['x', 2], ['target', small.instanceId]]);
  const d = seen.find(x => /target/.test(x.key));
  check('with X = 2 the 1-drop is offered and the 5-drop is not', !!d && d.options.some(o => o.id === small.instanceId) && !d.options.some(o => o.id === big.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('the small creature went back to hand, the big one stayed', where(t, small.instanceId) === 'hand' && where(t, big.instanceId) === 'battlefield');
  check('two ki counters were removed', qb.counters.ki === 1, JSON.stringify(qb.counters));
}
{ // Blademane: +2/+0 per counter removed
  const t = setup();
  const bm = mk(t, 0, 'battlefield', SC('Blademane Baku', 'Creature — Spirit', BB2, { p: 1, t: 1 })); bm.counters = { ki: 3 };
  activate(t, bm, 0, [['x', 3]]);
  check('three counters removed: +6/+0', power(t, bm) === 7 && !(bm.counters.ki > 0), `${power(t, bm)} ${JSON.stringify(bm.counters)}`);
}
{ // Mercadian Lift: a creature card with mana value X from hand
  const t = setup();
  const lift = mk(t, 0, 'battlefield', SC('Mercadian Lift', 'Artifact', ML, { cmc: 2 })); lift.counters = { winch: 4 };
  const three = give(t, 0, SC('Three Drop', 'Creature — Bear', '', { cmc: 3, p: 3, t: 3 })), five = give(t, 0, SC('Five Drop', 'Creature — Bear', '', { cmc: 5, p: 5, t: 5 }));
  const seen = activate(t, lift, 0, [['x', 3], ['hand', three.instanceId]]);
  const d = seen.find(x => /hand|card/i.test(x.key) && x.options);
  check('only the creature card with mana value 3 is offered', !!d && d.options.some(o => o.id === three.instanceId) && !d.options.some(o => o.id === five.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('it entered the battlefield; the 5-drop stays in hand', where(t, three.instanceId) === 'battlefield' && where(t, five.instanceId) === 'hand');
  check('three winch counters removed', lift.counters.winch === 1, JSON.stringify(lift.counters));
}
{ // older cards that read the same cost: Cruel Sadist (+1/+1 counters, X damage) and Talon of Pain ({X} too)
  const CSD = '{2}{U}, {T}, Remove X +1/+1 counters from this creature: It deals X damage to target creature.';
  const t = setup();
  const cs = mk(t, 0, 'battlefield', SC('Cruel Sadist', 'Creature — Human', CSD, { p: 1, t: 1 })); cs.counters = { '+1/+1': 3 };
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 3 }));
  const seen = activate(t, cs, 0, [['x', 2], ['target', foe.instanceId]]);
  check('Cruel Sadist: X is limited to the counters', seen.find(d => d.key === 'x')?.max === 3);
  check('2 damage dealt and 2 +1/+1 counters removed', Number(foe.damageMarked || 0) === 2 && cs.counters['+1/+1'] === 1, `${foe.damageMarked} ${JSON.stringify(cs.counters)}`);
  const TOP = '{X}, {T}, Remove X charge counters from this artifact: It deals X damage to any target.';
  const t2 = setup();
  const tp = mk(t2, 0, 'battlefield', SC('Talon of Pain', 'Artifact', TOP, { cmc: 4 })); tp.counters = { charge: 2 };
  const life = t2.P(1).life;
  activate(t2, tp, 0, [['x', 2], ['target', t2.P(1).playerId]]);
  check('Talon of Pain: 2 damage to the player and both charge counters gone', t2.P(1).life === life - 2 && !(tp.counters.charge > 0), `${life} -> ${t2.P(1).life} ${JSON.stringify(tp.counters)}`);
}
// ───────────────────────────────────────────── Funeral March
section('Funeral March: when the enchanted creature leaves, ITS controller sacrifices a creature of their choice');
const FM = 'Enchant creature\nWhen enchanted creature leaves the battlefield, its controller sacrifices a creature of their choice.';
{
  check('Funeral March is fully automatic', supported('Funeral March', 'Enchantment — Aura', FM));
  const mkT = () => { const t = setup(['simic', 'simic', 'simic']); const cr = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 })); const keepA = mk(t, 1, 'battlefield', SC('Keep A', 'Creature — Bear', '', { p: 2, t: 2 })); const keepB = mk(t, 1, 'battlefield', SC('Keep B', 'Creature — Bear', '', { p: 2, t: 2 }));
    const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 })); const au = mk(t, 0, 'battlefield', SC('Funeral March', 'Enchantment — Aura', FM, { cmc: 3 })); au.attachedTo = cr.instanceId; return { t, cr, keepA, keepB, mine, au }; };
  { const { t, cr, keepA, keepB, mine } = mkT();
    moveCard(t.game, cr.instanceId, 'graveyard', { moveReason: 'destroy', onEvent: e => queueTriggers(t.game, e) });
    const seen = settle(t, [['', d => d.playerId === t.P(1).playerId ? [keepB.instanceId] : undefined]]);
    check('the creature\'s controller (not the Aura\'s) was asked', seen.length === 1 && seen[0].playerId === t.P(1).playerId, JSON.stringify(seen.map(d => d.playerId)));
    check('they sacrificed the creature they chose; my creature is safe', where(t, keepB.instanceId) === 'graveyard' && where(t, keepA.instanceId) === 'battlefield' && where(t, mine.instanceId) === 'battlefield', `${where(t, keepB.instanceId)} ${where(t, keepA.instanceId)} ${where(t, mine.instanceId)}`); }
  { // its controller has no other creature: nothing happens to anyone
    const { t, cr, keepA, keepB, mine } = mkT();
    moveCard(t.game, keepA.instanceId, 'graveyard', {}); moveCard(t.game, keepB.instanceId, 'graveyard', {});
    moveCard(t.game, cr.instanceId, 'graveyard', { moveReason: 'destroy', onEvent: e => queueTriggers(t.game, e) });
    settle(t);
    check('no creature left to sacrifice: my creature is untouched', where(t, mine.instanceId) === 'battlefield'); }
}

// ───────────────────────────────────────────── Telim'Tor
section("Telim'Tor: whenever it attacks, all attacking creatures with flanking get +1/+1");
const TT = "Flanking (Whenever a creature without flanking blocks this creature, the blocking creature gets -1/-1 until end of turn.)\nWhenever Telim'Tor attacks, all attacking creatures with flanking get +1/+1 until end of turn.";
{
  check("Telim'Tor is fully automatic", supported("Telim'Tor", 'Legendary Creature — Human Knight', TT));
  const t = setup();
  const tt = mk(t, 0, 'battlefield', SC("Telim'Tor", 'Legendary Creature — Human Knight', TT, { p: 2, t: 2, kw: ['Flanking'] }));
  const fl = mk(t, 0, 'battlefield', SC('Flanker', 'Creature — Knight', 'Flanking', { p: 1, t: 1, kw: ['Flanking'] }));
  const plain = mk(t, 0, 'battlefield', SC('Plain Attacker', 'Creature — Bear', '', { p: 1, t: 1 }));
  const idle = mk(t, 0, 'battlefield', SC('Idle Flanker', 'Creature — Knight', 'Flanking', { p: 1, t: 1, kw: ['Flanking'] }));
  t.game.combatState = { attackers: [tt, fl, plain].map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })), blocks: {} };
  const r = comp('All attacking creatures with flanking get +1/+1 until end of turn.', "Telim'Tor");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: tt.instanceId });
  check('attacking Telim\'Tor (flanking) gets +1/+1', power(t, tt) === 3, String(power(t, tt)));
  check('another attacking flanker gets +1/+1', power(t, fl) === 2, String(power(t, fl)));
  check('an attacker without flanking does not', power(t, plain) === 1, String(power(t, plain)));
  check('a flanker that is not attacking does not', power(t, idle) === 1, String(power(t, idle)));
}

done();
