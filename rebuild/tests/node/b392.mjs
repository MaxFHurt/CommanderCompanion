// Phase 14 batch 96 (agent B): Intimidation Bolt, Dazzling Reflection, Waxing Moon, Renegade Bull, Mister Fantastic, Silumgar's Scorn,
// Piercing Exhale, Price of Loyalty, Marut, Mythos of Illuna, Tunnel Vision, Bebop & Rocksteady, Tempt with Immortality, Mirkwood Trapper,
// Curse of Chaos, Detective's Satchel.   node tests/node/b392.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, preventDamage } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { validateAttack } from '../../src/engine/rules.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost ?? '{0}', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b392-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const pool = t.P(i).deck.remainingLibrary;
  const c = pool.find(x => !x.used392);
  c.used392 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  if (zone !== 'library') { pool.splice(pool.indexOf(c), 1); c.zone = zone; t.P(i).deck[zone].push(c); }
  c.ownerId = t.P(i).playerId; c.controllerId = t.P(i).playerId;
  return c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const P0 = t => t.P(0).playerId, P1 = t => t.P(1).playerId;
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const here = (t, i, c, zone) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => def(t, c)?.name === n);
const mainPhase = t => { t.game.activePlayerId = P0(t); t.game.phase = 'precombat-main'; t.game.flow.priority = { holderId: P0(t), passed: [] }; };
/** Pass priority and answer each decision with pick(decision) until the stack is empty. */
function settle(t, pick = () => undefined) {
  const asked = [];
  for (let n = 0; n < 60; n++) {
    const d = t.game.flow.op?.decision;
    if (d) {
      asked.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'yes-no' || d.kind === 'confirm' ? true : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      t.do(who, { type: 'answer', key: d.key, value: v });
      continue;
    }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    const holder = t.game.flow.priority?.holderId;
    if (!holder) break;
    const r = t.ctl.dispatch({ type: 'pass' }, { playerId: holder, isHost: false });
    if (!r.ok) throw new Error(r.error);
  }
  return asked;
}
const opt = (d, re) => d.options?.find(o => re.test(o.label))?.id;
const cast = (t, card, pick) => { mainPhase(t); t.do(0, { type: 'play', instanceId: card.instanceId }); return settle(t, pick); };

section('compile: exact wordings read, near misses stay by hand');
{
  for (const [name, text] of [
    ['Intimidation Bolt', 'Intimidation Bolt deals 3 damage to target creature. Other creatures can\'t attack this turn.'],
    ['Dazzling Reflection', 'You gain life equal to target creature\'s power. The next time that creature would deal damage this turn, prevent that damage.'],
    ['Waxing Moon', 'Transform up to one target Werewolf you control. Creatures you control gain trample until end of turn.'],
    ['Renegade Bull', 'exile up to one target instant or sorcery card from your graveyard and copy it. You may cast the copy without paying its mana cost.'],
    ['Mister Fantastic', 'Copy target triggered ability you control twice. You may choose new targets for the copies.'],
    ['Silumgar\'s Scorn', 'Counter target spell unless its controller pays {1}. If you revealed a Dragon card or controlled a Dragon as you cast this spell, counter that spell instead.'],
    ['Piercing Exhale', 'Target creature you control deals damage equal to its power to target creature or planeswalker. If a Dragon was beheld, surveil 2.'],
    ['Price of Loyalty', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. If mana from a Treasure was spent to cast this spell, that creature gets +2/+0 until end of turn.'],
  ]) { const r = comp(text, name); check(`${name} reads`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported)); }
  check('a different prevention wording stays by hand', !comp('You gain life equal to target creature\'s power. Prevent all damage that creature would deal this turn.', 'X').supported);
  const mf = comp('Copy target triggered ability you control twice. You may choose new targets for the copies.', 'Mister Fantastic');
  check('Mister Fantastic: a triggered ability only, two copies', mf.requirements[0].abilityKind === 'trigger' && mf.effects[0].times === 2);
}

section('Mister Fantastic: the triggered ability is copied twice');
{
  const t = base();
  t.game.stack.push({ id: 'trg1', kind: 'trigger', controllerId: P0(t), label: 'A trigger', effects: [], effectBindings: {} }, { id: 'act1', kind: 'ability', controllerId: P0(t), label: 'An ability', effects: [], effectBindings: {} });
  const r = comp('Copy target triggered ability you control twice. You may choose new targets for the copies.', 'Mister Fantastic');
  const rows = candidatesFor(t.game, r.requirements[0], t.P(0)).map(x => x.id);
  check('the activated ability is not offered', rows.join() === 'trg1', rows.join());
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, stack0: 'trg1' });
  check('two copies on the stack', t.game.stack.length === 4, String(t.game.stack.length));
}

section('Intimidation Bolt: other creatures cannot attack, the target still can');
{
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 5, t: 5 })), b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const bolt = mk(t, 0, 'hand', SC('Intimidation Bolt', 'Instant', 'Intimidation Bolt deals 3 damage to target creature. Other creatures can\'t attack this turn.'));
  cast(t, bolt, d => (d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('3 damage on the target', Number(a.damageMarked || 0) === 3, String(a.damageMarked));
  const legal = c => { const was = t.game.phase; t.game.phase = 'declare-attackers'; const r = validateAttack({ game: t.game, attackerId: P0(t), defenderId: P1(t), instance: c, definition: def(t, c) }); t.game.phase = was; return r; };
  check('the other creature cannot attack', !legal(b).legal, JSON.stringify(legal(b)));
  check('the target still can', legal(a).legal, JSON.stringify(legal(a)));
  const late = mk(t, 0, 'battlefield', SC('Late', 'Creature — Cat', '', { p: 1, t: 1 }));
  check('a creature that arrives later cannot either', !legal(late).legal);
  t.game.turnNumber += 1;
  check('next turn it can', legal(b).legal, JSON.stringify(legal(b)));
}

section('Dazzling Reflection');
{
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 5, t: 5 }));
  const sp = mk(t, 0, 'hand', SC('Dazzling Reflection', 'Instant', 'You gain life equal to target creature\'s power. The next time that creature would deal damage this turn, prevent that damage.'));
  const l0 = t.P(0).life; cast(t, sp);
  check('gains 5', t.P(0).life === l0 + 5, `${l0} ${t.P(0).life}`);
  check('its next damage is prevented', preventDamage(t.game, P0(t), 5, a.instanceId) === 0);
  check('only the next time', preventDamage(t.game, P0(t), 5, a.instanceId) === 5);
}

section('Waxing Moon');
{
  const t = base();
  const w = mk(t, 0, 'battlefield', SC('Wolf', 'Creature — Human Werewolf', '', { p: 2, t: 2 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp('Transform up to one target Werewolf you control. Creatures you control gain trample until end of turn.', 'Waxing Moon');
  const rows = candidatesFor(t.game, r.requirements[0], t.P(0)).map(x => x.id);
  check('only the Werewolf is offered', rows.length === 1 && rows[0] === w.instanceId, JSON.stringify(rows));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: null });
  check('with no target, creatures still gain trample', hasKeyword(bear, def(t, bear), 'trample', t.game));
}

section('Renegade Bull');
{
  const t = base();
  const bull = mk(t, 0, 'battlefield', SC('Renegade Bull', 'Creature — Ox', 'Whenever this creature attacks, exile up to one target instant or sorcery card from your graveyard and copy it. You may cast the copy without paying its mana cost.', { p: 4, t: 4 }));
  const g = mk(t, 0, 'graveyard', SC('Gift', 'Sorcery', 'You gain 4 life.'));
  const l0 = t.P(0).life;
  queueTriggers(t.game, { type: 'attacks', sourceId: bull.instanceId, attackerId: bull.instanceId, playerId: P0(t), controllerId: P0(t), defenderId: P1(t) });
  mainPhase(t);
  settle(t, d => (d.options?.some(o => o.id === g.instanceId) ? g.instanceId : undefined));
  check('the card is exiled and its copy cast', here(t, 0, g, 'exile') && t.P(0).life === l0 + 4, `${l0} ${t.P(0).life}`);
}

section("Silumgar's Scorn");
for (const dragon of [false, true]) {
  const t = base();
  if (dragon) mk(t, 0, 'battlefield', SC('Drake', 'Creature — Dragon', '', { p: 4, t: 4 }));
  const scorn = mk(t, 0, 'hand', SC("Silumgar's Scorn", 'Instant', "As an additional cost to cast this spell, you may reveal a Dragon card from your hand.\nCounter target spell unless its controller pays {1}. If you revealed a Dragon card or controlled a Dragon as you cast this spell, counter that spell instead."));
  const theirs = mk(t, 1, 'hand', SC('Gift', 'Instant', 'You gain 4 life.'));
  t.game.activePlayerId = P1(t); t.game.phase = 'precombat-main'; t.game.flow.priority = { holderId: P1(t), passed: [] };
  t.do(1, { type: 'play', instanceId: theirs.instanceId });
  t.give(1, 'Forest', 'battlefield').enteredTurn = 0;
  t.do(0, { type: 'play', instanceId: scorn.instanceId });
  const l0 = t.P(1).life;
  const asked = settle(t, d => opt(d, /^Pay /));
  const payAsked = asked.some(d => /pay \{1\}/i.test(d.title || ''));
  check(dragon ? 'Dragon controlled: countered, no payment offered' : 'no Dragon: they may pay {1} and keep the spell', dragon ? !payAsked && t.P(1).life === l0 : payAsked && t.P(1).life === l0 + 4, `${payAsked} ${l0} ${t.P(1).life}`);
}

section('Piercing Exhale');
for (const dragon of [false, true]) {
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC(dragon ? 'Drake' : 'Bear', `Creature — ${dragon ? 'Dragon' : 'Bear'}`, '', { p: 3, t: 3 }));
  const theirs = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 6 }));
  const sp = mk(t, 0, 'hand', SC('Piercing Exhale', 'Instant', 'As an additional cost to cast this spell, you may behold a Dragon.\nTarget creature you control deals damage equal to its power to target creature or planeswalker. If a Dragon was beheld, surveil 2.'));
  const asked = cast(t, sp, d => (d.options?.some(o => o.id === theirs.instanceId) && !d.options.some(o => o.id === mine.instanceId) ? theirs.instanceId : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : undefined));
  const surveyed = asked.some(d => /surveil/i.test(`${d.kind} ${d.title} ${d.prompt}`));
  check(`${dragon ? 'beheld: surveil' : 'not beheld: no surveil'}, 3 damage dealt`, Number(theirs.damageMarked || 0) === 3 && surveyed === dragon, `${theirs.damageMarked} ${surveyed}`);
}

section('Price of Loyalty');
for (const treasure of [false, true]) {
  const t = base();
  const v = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 2 }));
  const r = comp('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. If mana from a Treasure was spent to cast this spell, that creature gets +2/+0 until end of turn.', 'Price of Loyalty');
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId, treasureManaB206B: treasure ? 1 : 0 });
  const card = t.P(0).deck.battlefield.find(c => c.instanceId === v.instanceId);
  check(treasure ? 'Treasure spent: +2/+0' : 'no Treasure: no bonus', !!card && effectivePower(card, def(t, card), t.game) === (treasure ? 4 : 2), card ? String(effectivePower(card, def(t, card), t.game)) : 'not taken');
}

section('Marut');
for (const n of [0, 2]) {
  const t = base();
  const m = mk(t, 0, 'battlefield', SC('Marut', 'Artifact Creature — Construct', 'When this creature enters, if mana from a Treasure was spent to cast it, create a Treasure token for each mana from a Treasure spent to cast it.', { p: 7, t: 7 }));
  if (n) m.treasureManaB206B = n;
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: m.instanceId, definitionId: m.definitionId, controllerId: P0(t), typeLine: def(t, m).typeLine });
  mainPhase(t); settle(t);
  check(`${n} Treasure mana: ${n} Treasures`, named(t, 0, 'Treasure').length === n, String(named(t, 0, 'Treasure').length));
}
{ // the count comes from the mana actually paid with
  const t = base();
  const m = mk(t, 0, 'hand', SC('Marut', 'Artifact Creature — Construct', 'When this creature enters, if mana from a Treasure was spent to cast it, create a Treasure token for each mana from a Treasure spent to cast it.', { p: 7, t: 7, cost: '{2}' }));
  const mana = t.P(0).mana;
  mana.floating = { W: 0, U: 0, B: 0, R: 2, G: 0, C: 0 }; mana.available = { ...mana.floating }; mana.tags = [{ color: 'R', tag: 'Treasure' }, { color: 'R', tag: 'Treasure' }];
  cast(t, m, d => opt(d, /Pay/i));
  check('cast with two Treasure mana: two new Treasures', named(t, 0, 'Treasure').length === 2, `${named(t, 0, 'Treasure').length}`);
}

section('Mythos of Illuna');
for (const rg of [false, true]) {
  const t = base();
  const victim = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 2 }));
  const mine = mk(t, 0, 'battlefield', SC('Giant', 'Creature — Giant', '', { p: 5, t: 5 }));
  const r = comp('Create a token that\'s a copy of target permanent. If {R}{G} was spent to cast this spell, instead create a token that\'s a copy of that permanent, except the token has "When this token enters, if it\'s a creature, it fights up to one target creature you don\'t control."', 'Mythos of Illuna');
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: mine.instanceId, colorsSpentB190C: rg ? ['U', 'R', 'G'] : ['U', 'R'], onEvent: e => queueTriggers(t.game, e) });
  mainPhase(t); settle(t, d => (d.options?.some(o => o.id === victim.instanceId) ? victim.instanceId : undefined));
  check('one token copy', named(t, 0, 'Giant').length === 2);
  check(rg ? 'R and G spent: the token fights and kills' : 'not spent: no fight', here(t, 1, victim, 'graveyard') === rg);
}

section('Tunnel Vision');
{
  const t = base();
  const lib = t.P(1).deck.remainingLibrary;
  const want = mk(t, 1, 'library', SC('Needle', 'Artifact'));
  lib.splice(lib.indexOf(want), 1); lib.splice(3, 0, want);
  const sp = mk(t, 0, 'hand', SC('Tunnel Vision', 'Sorcery', 'Choose a card name. Target player reveals cards from the top of their library until a card with that name is revealed. If it is, that player puts the rest of the revealed cards into their graveyard and puts the card with the chosen name on top of their library. Otherwise, the player shuffles.'));
  const size = lib.length;
  cast(t, sp, d => (d.kind === 'text' ? 'needle' : d.options?.find(o => o.id === P1(t))?.id));
  const lib2 = t.P(1).deck.remainingLibrary;
  check('three revealed cards go to the graveyard, the named card stays on top', t.P(1).deck.graveyard.length === 3 && lib2[0].instanceId === want.instanceId && lib2.length === size - 3, `${t.P(1).deck.graveyard.length}`);
}

section('Bebop & Rocksteady');
for (const mode of ['Discard', 'Sacrifice']) {
  const t = base();
  const b = mk(t, 0, 'battlefield', SC('Bebop & Rocksteady', 'Legendary Creature — Boar Rhino Mutant', 'Whenever Bebop & Rocksteady attack or block, sacrifice a permanent unless you discard a card.', { p: 7, t: 7 }));
  const x = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), h = mk(t, 0, 'hand', SC('Spare', 'Instant'));
  queueTriggers(t.game, { type: 'attacks', sourceId: b.instanceId, attackerId: b.instanceId, playerId: P0(t), controllerId: P0(t), defenderId: P1(t) });
  mainPhase(t); settle(t, d => opt(d, mode === 'Discard' ? /^Discard Spare/ : /^Sacrifice Rock/));
  check(`${mode}`, mode === 'Discard' ? here(t, 0, h, 'graveyard') && here(t, 0, x, 'battlefield') : here(t, 0, x, 'graveyard') && here(t, 0, h, 'hand'));
}

section('Tempt with Immortality');
for (const take of [false, true]) {
  const t = base();
  const c = n => SC(n, 'Creature — Bear', '', { p: 2, t: 2 });
  const a = mk(t, 0, 'graveyard', c('A')), b = mk(t, 0, 'graveyard', c('B')), o = mk(t, 1, 'graveyard', c('O'));
  const sp = mk(t, 0, 'hand', SC('Tempt with Immortality', 'Sorcery', "Tempting offer — Return a creature card from your graveyard to the battlefield. Each opponent may return a creature card from their graveyard to the battlefield. For each opponent who does, return a creature card from your graveyard to the battlefield."));
  cast(t, sp, d => (d.playerId === P1(t) ? (take ? o.instanceId : 'none') : a.instanceId && d.options.some(x => x.id === a.instanceId) ? a.instanceId : undefined));
  const mine = [a, b].filter(x => here(t, 0, x, 'battlefield')).length;
  check(take ? 'the opponent takes it: I get two, they get one' : 'declined: I get one, they get none', mine === (take ? 2 : 1) && here(t, 1, o, 'battlefield') === take, `${mine}`);
}

section('Mirkwood Trapper / Curse of Chaos');
{
  const text = 'Whenever a player attacks, if they aren\'t attacking you, that player chooses an attacking creature. It gets +2/+0 until end of turn.';
  for (const atMe of [false, true]) {
    const t = base();
    mk(t, 0, 'battlefield', SC('Mirkwood Trapper', 'Creature — Elf Scout', text, { p: 2, t: 2 }));
    const a = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 2 }));
    const defender = atMe ? P0(t) : P1(t);
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: P1(t), defenderId: defender }], blocks: {} };
    queueTriggers(t.game, { type: 'attackers-declared', controllerId: P1(t), playerId: P1(t), attackers: [a.instanceId], defenderIds: [defender], defenderId: defender });
    mainPhase(t); const asked = settle(t);
    const p = effectivePower(a, def(t, a), t.game);
    check(atMe ? 'attacking me: nothing' : 'attacking another player: the attacker picks, +2/+0', p === (atMe ? 2 : 4), `${p} ${asked.map(d => d.playerId)}`);
  }
}
{
  const t = base();
  const curse = mk(t, 0, 'battlefield', SC('Curse of Chaos', 'Enchantment — Aura Curse', 'Enchant player\nWhenever a player attacks enchanted player with one or more creatures, that attacking player may discard a card. If the player does, they draw a card.'));
  curse.attachedTo = P1(t);
  const a = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 2 }));
  const spare = mk(t, 0, 'hand', SC('Spare', 'Instant'));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: P0(t), defenderId: P1(t) }], blocks: {} };
  queueTriggers(t.game, { type: 'attacked-player', controllerId: P0(t), defenderId: P1(t), attackers: [a.instanceId], directAttackers: [a.instanceId] });
  mainPhase(t); settle(t, d => (d.options?.some(o => o.id === spare.instanceId) ? spare.instanceId : undefined));
  check('the attacking player discards and draws', here(t, 0, spare, 'graveyard') && t.P(0).deck.hand.length === 1, `${t.P(0).deck.hand.length}`);
}

section("Detective's Satchel");
{
  const t = base();
  const s = mk(t, 0, 'battlefield', SC("Detective's Satchel", 'Artifact', "{T}: Create a 1/1 colorless Thopter artifact creature token with flying. Activate only if you've sacrificed an artifact this turn."));
  const ability = { id: 'a', text: def(t, s).oracleText };
  const why = () => activationOnlyReasonB64R(t.game, t.P(0), s, ability, def(t, s));
  check('nothing sacrificed: not allowed', !!why());
  queueTriggers(t.game, { type: 'sacrificed', sourceId: 'x1', controllerId: P0(t), typeLine: 'Artifact — Clue' });
  check('an artifact sacrificed: allowed', why() === null, String(why()));
  t.game.turnNumber += 1;
  check('next turn: not allowed again', !!why());
}

done();
