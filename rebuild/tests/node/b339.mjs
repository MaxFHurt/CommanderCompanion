// Card rules batch 78 (agent B): each new wording played through the real game (effects-b188B.js).
//   node tests/node/b339.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(339);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { untapStep } from '../../src/game/flow.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b188B-def-${++uid}`;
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

const G = (name, type, text, x = {}) => SC(name, type, text, x);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const isOk = (name, s) => { const gaps = supported(s).filter(x => !/^Static: (?:Morph|Saddle|−\d|You may cast this card from exile)/.test(x)); check(`${name}: automatic`, !gaps.length, gaps.join(' | ')); };
const ids = l => l.map(c => c.instanceId);
const pickIds = want => d => d.kind === 'choose-many' ? ids(want).filter(id => d.options.some(o => o.id === id)) : d.options?.find(o => ids(want).includes(o.id))?.id;
const find = (t, i, c) => locateCardInGame(t.game, c.instanceId);
const zone = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone || (t.game.players.some(p => has(p.deck.phasedOut || [], c)) ? 'phased' : null);

section('Lantern Flare');
{
  const S = G('Lantern Flare', 'Instant', 'Cleave {X}{R}{W} (You may cast this spell for its cleave cost. If you do, remove the words in square brackets.)\nLantern Flare deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]', { cost: '{1}{R}{W}' });
  isOk('Lantern Flare', S);
  const t = base(); main(t);
  creature(t, 0, 'A'); creature(t, 0, 'B'); const foe = creature(t, 1, 'Foe', 5, 5);
  const l0 = life(t);
  cast(t, S, d => d.options?.find(o => o.id === foe.instanceId)?.id ?? (/cleave/i.test(JSON.stringify(d.options || [])) ? d.options.find(o => !/cleave/i.test(o.label)).id : undefined));
  check('normal cast: X = my creatures (2) damage and life', foe.damageMarked === 2 && life(t) === l0 + 2, `${foe.damageMarked} ${life(t) - l0}`);
}

section("Laquatus's Creativity");
{
  const S = G("Laquatus's Creativity", 'Sorcery', 'Target player draws cards equal to the number of cards in their hand, then discards that many cards.', { cost: '{4}{U}' });
  isOk("Laquatus's Creativity", S);
  const t = base(); main(t);
  const a = mk(t, 1, 'hand', BEAR('H1')), b = mk(t, 1, 'hand', BEAR('H2'));
  const drawn = lib(t, 1).slice(0, 2);
  cast(t, S, d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.options?.find(o => o.id === pid(t, 1))?.id);
  check('target draws 2 and discards the 2 chosen', hand(t, 1) === 2 && has(gy(t, 1), a) && has(gy(t, 1), b) && drawn.every(c => zone(t, c) === 'hand'), `${hand(t, 1)} ${gy(t, 1).length}`);
}

section('Extinction');
{
  const S = G('Extinction', 'Sorcery', 'Destroy all creatures of the creature type of your choice.', { cost: '{4}{B}' });
  isOk('Extinction', S);
  const t = base(); main(t);
  const g1 = creature(t, 0, 'G1', 2, 2, 'Creature — Goblin'), g2 = creature(t, 1, 'G2', 2, 2, 'Creature — Goblin Warrior'), e = creature(t, 1, 'E', 2, 2, 'Creature — Elf'), ch = creature(t, 1, 'Ch', 2, 2, 'Creature — Shapeshifter', { text: 'Changeling' });
  cast(t, S, d => d.options?.some(o => /goblin/i.test(o.id)) ? d.options.find(o => /^goblin$/i.test(o.id)).id : (d.kind === 'text' || d.kind === 'creature-type' ? 'Goblin' : undefined));
  check('Goblins (and the changeling) die, the Elf lives', zone(t, g1) === 'graveyard' && zone(t, g2) === 'graveyard' && zone(t, ch) === 'graveyard' && zone(t, e) === 'battlefield', `${zone(t, g1)} ${zone(t, g2)} ${zone(t, ch)} ${zone(t, e)} ${JSON.stringify(asked.map(d => [d.kind, d.prompt, (d.options || []).slice(0, 3)]))}`);
}

{ // the cleave cast: X is chosen
  const S = G('Lantern Flare', 'Instant', 'Cleave {X}{R}{W} (You may cast this spell for its cleave cost. If you do, remove the words in square brackets.)\nLantern Flare deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]', { cost: '{1}{R}{W}' });
  const t = base(); main(t); const foe = creature(t, 1, 'Foe', 5, 9); const l0 = life(t);
  cast(t, S, d => d.kind === 'number' ? 4 : /cleave/i.test(JSON.stringify(d.options || [])) ? d.options.find(o => /cleave/i.test(o.label)).id : d.options?.find(o => o.id === foe.instanceId)?.id);
  check('cleave cast: X = 4 chosen', foe.damageMarked === 4 && life(t) === l0 + 4, `${foe.damageMarked} ${life(t) - l0} ${JSON.stringify(asked.map(d => d.kind))}`);
}

section('Elvish Soultiller and Riptide Shapeshifter');
{
  const S = G('Elvish Soultiller', 'Creature — Elf Mutant', 'When this creature dies, choose a creature type. Shuffle all creature cards of that type from your graveyard into your library.', { p: '5', t: '4' });
  isOk('Elvish Soultiller', S);
  const t = base(); const g1 = mk(t, 0, 'graveyard', card('Gob', 'Creature — Goblin', '', { p: '1', t: '1' })), e = mk(t, 0, 'graveyard', card('Elfy', 'Creature — Elf', '', { p: '1', t: '1' })), inst = mk(t, 0, 'graveyard', card('Zap', 'Instant'));
  const c = mk(t, 0, 'battlefield', S);
  die(t, c, d => d.kind === 'confirm' ? true : 'Goblin');
  check('only the Goblin card goes to the library', zone(t, g1) === 'remainingLibrary' && zone(t, e) === 'graveyard' && zone(t, inst) === 'graveyard', `${zone(t, g1)} ${zone(t, e)}`);
}
{
  const S = G('Riptide Shapeshifter', 'Creature — Shapeshifter', '{2}{U}{U}, Sacrifice this creature: Choose a creature type. Reveal cards from the top of your library until you reveal a creature card of that type. Put that card onto the battlefield and shuffle the rest into your library.', { p: '3', t: '3' });
  isOk('Riptide Shapeshifter', S);
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'battlefield', S);
  const [x, gob] = top(t, 0, [card('Elfy', 'Creature — Elf', '', { p: '1', t: '1' }), card('Gob', 'Creature — Goblin', '', { p: '1', t: '1' })]);
  const n = lib(t).length;
  const r = activate(t, c, /Choose a creature type/, () => 'Goblin');
  check('activated: itself sacrificed', r.ok && zone(t, c) === 'graveyard', r.error);
  check('the Goblin enters, the Elf stays in the library', zone(t, gob) === 'battlefield' && zone(t, x) === 'remainingLibrary' && lib(t).length === n - 1, `${zone(t, gob)} ${zone(t, x)}`);
}

section('Tribal Forcemage');
{
  const S = G('Tribal Forcemage', 'Creature — Elf Wizard', 'Morph {1}{G}\nWhen this creature is turned face up, creatures of the creature type of your choice get +2/+2 and gain trample until end of turn.', { p: '1', t: '1' });
  isOk('Tribal Forcemage', S);
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', S);
  const e = creature(t, 1, 'E', 2, 2, 'Creature — Elf'), g = creature(t, 0, 'G', 2, 2, 'Creature — Goblin');
  fire(t, { type: 'turned-face-up', sourceId: c.instanceId, controllerId: pid(t, 0), definitionId: c.definitionId }, () => 'Elf');
  check('every Elf (either player) gets +2/+2 and trample', effectivePower(e, definitionFor(t.game, e), t.game) === 4 && cardHasKeyword(e, definitionFor(t.game, e), 'trample', t.game) && effectivePower(c, definitionFor(t.game, c), t.game) === 3, `${effectivePower(e, definitionFor(t.game, e), t.game)}`);
  check('a Goblin gets nothing', effectivePower(g, definitionFor(t.game, g), t.game) === 2);
}

section('Balancing Act');
{
  const S = G('Balancing Act', 'Sorcery', 'Each player chooses a number of permanents they control equal to the number of permanents controlled by the player who controls the fewest, then sacrifices the rest. Each player discards cards the same way.', { cost: '{2}{W}{W}' });
  isOk('Balancing Act', S);
  const t = base(); main(t);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C'), foe = creature(t, 1, 'F');
  const h1 = mk(t, 1, 'hand', BEAR('H1')), h2 = mk(t, 1, 'hand', BEAR('H2'));
  cast(t, S, pickIds([a, b, h1]));
  const left = i => bf(t, i).length;
  check('both players end with the same number of permanents', left(0) === left(1), `${left(0)} ${left(1)}`);
  check('P0 sacrificed the chosen ones', zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && zone(t, c) === 'battlefield', `${zone(t, a)} ${zone(t, b)} ${zone(t, c)}`);
  check('hands evened out (P0 had none: P1 discards all)', hand(t, 1) === 0 && hand(t, 0) === 0, `${hand(t, 0)} ${hand(t, 1)}`);
}

section('Acquisitions Expert and Thieving Sprite');
{
  const S = G('Acquisitions Expert', 'Creature — Human Rogue', 'When this creature enters, target opponent reveals a number of cards from their hand equal to the number of creatures in your party. You choose one of those cards. That player discards that card. (Your party consists of up to one each of Cleric, Rogue, Warrior, and Wizard.)', { p: '1', t: '2' });
  isOk('Acquisitions Expert', S);
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', S); creature(t, 0, 'W', 2, 2, 'Creature — Human Wizard');
  const h = [mk(t, 1, 'hand', BEAR('H1')), mk(t, 1, 'hand', BEAR('H2')), mk(t, 1, 'hand', BEAR('H3'))];
  enter(t, c, d => d.kind === 'choose-many' ? [h[0].instanceId, h[1].instanceId] : d.options?.find(o => o.id === h[1].instanceId)?.id ?? d.options?.find(o => o.id === pid(t, 1))?.id);
  const rev = asked.find(d => d.kind === 'choose-many');
  check('party of 2: the opponent reveals 2 of their choice', rev?.max === 2 && rev?.playerId === pid(t, 1), JSON.stringify([rev?.max, rev?.playerId]));
  check('the controller picks one revealed card, which is discarded', zone(t, h[1]) === 'graveyard' && hand(t, 1) === 2, `${zone(t, h[1])} ${hand(t, 1)}`);
}
{
  const S = G('Thieving Sprite', 'Creature — Faerie Rogue', 'Flying\nWhen this creature enters, target player reveals X cards from their hand, where X is the number of Faeries you control. You choose one of those cards. That player discards that card.', { p: '1', t: '1' });
  isOk('Thieving Sprite', S);
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', S);
  const h = [mk(t, 1, 'hand', BEAR('H1')), mk(t, 1, 'hand', BEAR('H2'))];
  enter(t, c, d => d.kind === 'choose-many' ? [h[1].instanceId] : d.options?.find(o => o.id === h[1].instanceId)?.id ?? d.options?.find(o => o.id === pid(t, 1))?.id);
  check('one Faerie: one card revealed and discarded', zone(t, h[1]) === 'graveyard' && zone(t, h[0]) === 'hand', `${zone(t, h[0])} ${zone(t, h[1])}`);
}

section('Innocent Traveler');
{
  const S = DFC('Innocent Traveler', 'Creature — Human', 'At the beginning of your upkeep, any opponent may sacrifice a creature of their choice. If no one does, transform this creature.', 'Malicious Invader', 'Creature — Vampire', 'Flying\nThis creature gets +2/+0 as long as an opponent controls a Human.', { p: '1', t: '3', bp: '3', bt: '3' });
  isOk('Innocent Traveler', S);
  const up = (t, c, pick) => fire(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }, pick);
  let t = base(); main(t); let c = mk(t, 0, 'battlefield', S); let f = creature(t, 1, 'F');
  up(t, c, d => d.options?.find(o => o.id === f.instanceId)?.id);
  check('opponent sacrifices: no transform', zone(t, f) === 'graveyard' && definitionFor(t.game, c)?.name?.startsWith('Innocent'), `${zone(t, f)} ${definitionFor(t.game, live(t, c))?.name}`);
  t = base(); main(t); c = mk(t, 0, 'battlefield', S); f = creature(t, 1, 'F');
  up(t, c, d => (d.allowNone ? null : undefined));
  check('nobody sacrifices: transforms', zone(t, f) === 'battlefield' && /Malicious/.test(definitionFor(t.game, live(t, c))?.name || ''), definitionFor(t.game, live(t, c))?.name);
}

section('Dromar, the Banisher');
{
  const S = G('Dromar, the Banisher', 'Legendary Creature — Dragon', "Flying\nWhenever Dromar deals combat damage to a player, you may pay {2}{U}. If you do, choose a color, then return all creatures of that color to their owners' hands.", { p: '6', t: '6', colors: ['W', 'U', 'B'] });
  isOk('Dromar', S);
  const hit = (t, c, yes) => fire(t, { type: 'combat-damage-player', sourceId: c.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), targetId: pid(t, 1), amount: 6, definitionId: c.definitionId }, d => d.options?.some(o => o.id === 'pay') ? (yes ? 'pay' : 'no') : d.options?.find(o => /green/i.test(o.label || o.id))?.id);
  let t = base(); main(t); mana(t); let c = mk(t, 0, 'battlefield', S);
  let g = creature(t, 1, 'Gr', 2, 2, 'Creature — Bear', { colors: ['G'] }), r = creature(t, 1, 'Re', 2, 2, 'Creature — Bear', { colors: ['R'] });
  hit(t, c, true);
  check('paid: the green creature returns, the red one stays', zone(t, g) === 'hand' && zone(t, r) === 'battlefield' && zone(t, c) === 'battlefield', `${zone(t, g)} ${zone(t, r)} ${JSON.stringify(asked.map(d => [d.kind, d.prompt]))}`);
  t = base(); main(t); mana(t); c = mk(t, 0, 'battlefield', S); g = creature(t, 1, 'Gr', 2, 2, 'Creature — Bear', { colors: ['G'] });
  hit(t, c, false);
  check('declined: nothing returns', zone(t, g) === 'battlefield');
}

section('Teferi, Timeless Voyager');
{
  const S = G('Teferi, Timeless Voyager', 'Legendary Planeswalker — Teferi', "+1: Draw a card.\n−3: Put target creature on top of its owner's library.\n−8: Each creature target opponent controls phases out. Until the end of your next turn, they can't phase in. (Treat them and anything attached to them as though they don't exist.)");
  isOk('Teferi', S);
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', S); c.counters = { loyalty: 9 };
  const f = creature(t, 1, 'F'), mineC = creature(t, 0, 'M');
  const r = activate(t, c, /phases out/, d => d.options?.find(o => o.id === pid(t, 1))?.id);
  check('−8 pays loyalty and phases out only their creatures', r.ok && c.counters.loyalty === 1 && zone(t, f) === 'phased' && zone(t, mineC) === 'battlefield', `${r.error} ${c.counters.loyalty} ${zone(t, f)}`);
  const untap = who => { t.game.turnNumber++; t.game.activePlayerId = pid(t, who); untapStep(t.game); };
  untap(1); check("their next untap step: still phased out", zone(t, f) === 'phased', zone(t, f));
  untap(0); check('my next turn: still phased out', zone(t, f) === 'phased', zone(t, f));
  untap(1); check('after my next turn ended: phases in', zone(t, f) === 'battlefield', zone(t, f));
}

section('Corpse Appraiser');
{
  const S = G('Corpse Appraiser', 'Creature — Vampire Rogue', 'When this creature enters, exile up to one target creature card from a graveyard. If a card is put into exile this way, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard.', { p: '3', t: '3' });
  isOk('Corpse Appraiser', S);
  let t = base(); main(t); let c = mk(t, 0, 'battlefield', S); const g = mk(t, 1, 'graveyard', BEAR('Dead'));
  let [a, b, d3] = top(t, 0, [BEAR('a'), BEAR('b'), BEAR('c')]);
  enter(t, c, d => d.kind === 'choose-many' ? [b.instanceId] : d.options?.find(o => o.id === g.instanceId)?.id);
  check('exiled, one of three to hand, the rest to graveyard', zone(t, g) === 'exile' && zone(t, b) === 'hand' && zone(t, a) === 'graveyard' && zone(t, d3) === 'graveyard', `${zone(t, g)} ${zone(t, a)} ${zone(t, b)} ${zone(t, d3)}`);
  t = base(); main(t); c = mk(t, 0, 'battlefield', S); const n = lib(t).length, h = hand(t);
  enter(t, c);
  check('no creature card to exile: nothing is looked at', lib(t).length === n && hand(t) === h && !gy(t).length);
}

section('Mutual Destruction');
{
  const S = G('Mutual Destruction', 'Sorcery', 'This spell has flash as long as you control a permanent with flash.\nAs an additional cost to cast this spell, sacrifice a creature.\nDestroy target creature.', { cost: '{B}' });
  isOk('Mutual Destruction', S);
  const t = base(); mana(t); t.game.activePlayerId = pid(t, 1); t.game.phase = 'upkeep'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const c = mk(t, 0, 'hand', S); creature(t, 0, 'Fod'); creature(t, 1, 'F');
  const no = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check("not castable at instant speed without a flash permanent", !no.ok, no.error);
  creature(t, 0, 'Flashy', 2, 2, 'Creature — Bear', { text: 'Flash' }); mana(t);
  const yes = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('castable once you control one', yes.ok, yes.error);
}

section('Khan, Vengeful Heart');
{
  const S = G('Khan, Vengeful Heart', 'Legendary Creature — Human Warrior', 'When Khan enters, you may sacrifice another creature or artifact. If you do, draw two cards.\nYou may cast this card from exile.', { p: '4', t: '2', cost: '{2}{B}' });
  isOk('Khan', S);
  const t = base(); main(t); mana(t);
  const fod = creature(t, 0, 'Fod'); const c = mk(t, 0, 'exile', S); const h = hand(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('cast from exile', r.ok, r.error);
  settle(t, d => d.kind === 'confirm' ? true : d.options?.find(o => o.id === fod.instanceId)?.id);
  check('resolves and the trigger sacrifices and draws two', zone(t, c) === 'battlefield' && zone(t, fod) === 'graveyard' && hand(t) === h + 2, `${zone(t, c)} ${zone(t, fod)} ${hand(t) - h}`);
}

section('Winterthorn Blessing');
{
  const S = G('Winterthorn Blessing', 'Sorcery', "Put a +1/+1 counter on up to one target creature you control. Tap up to one target creature you don't control, and that creature doesn't untap during its controller's next untap step.\nFlashback {1}{G}{U}", { cost: '{G}{U}' });
  isOk('Winterthorn Blessing', S);
  const t = base(); main(t); const a = creature(t, 0, 'A'), f = creature(t, 1, 'F');
  cast(t, S, d => d.options?.find(o => o.id === a.instanceId)?.id ?? d.options?.find(o => o.id === f.instanceId)?.id);
  check('mine gets the counter and stays untapped; theirs is tapped', a.counters?.['+1/+1'] === 1 && !a.tapped && f.tapped && !f.counters?.['+1/+1'], `${a.counters?.['+1/+1']} ${a.tapped} ${f.tapped}`);
  t.game.turnNumber++; t.game.activePlayerId = pid(t, 1); untapStep(t.game);
  check("it doesn't untap in its controller's next untap step", f.tapped);
}

section('Markov Retribution');
{
  const S = G('Markov Retribution', 'Sorcery', 'Choose one or both —\n• Creatures you control get +1/+0 until end of turn.\n• Target Vampire you control deals damage equal to its power to another target creature.', { cost: '{2}{R}' });
  isOk('Markov Retribution', S);
  const t = base(); main(t); const v = creature(t, 0, 'V', 3, 3, 'Creature — Vampire'), h = creature(t, 0, 'H', 5, 5, 'Creature — Human'), f = creature(t, 1, 'F', 2, 9);
  cast(t, S, d => d.options?.find(o => /damage equal/i.test(o.label || ''))?.id && d.kind !== 'choose-many' ? d.options.find(o => /damage equal/i.test(o.label)).id : d.kind === 'choose-many' && d.options.some(o => /damage equal/i.test(o.label || '')) ? d.options.filter(o => /damage equal/i.test(o.label)).map(o => o.id) : d.options?.find(o => o.id === v.instanceId)?.id ?? d.options?.find(o => o.id === f.instanceId)?.id);
  const src = asked.find(d => d.options?.some(o => o.id === v.instanceId));
  check('only the Vampire is offered as the source', src && !src.options.some(o => o.id === h.instanceId), JSON.stringify(asked.map(d => [d.kind, d.prompt, d.options?.map(o => o.label)])));
  check('the Vampire deals its power to the other creature', f.damageMarked === 3, String(f.damageMarked));
}

section('World Queller');
{
  const S = G('World Queller', 'Creature — Avatar', 'At the beginning of your upkeep, you may choose a card type. If you do, each player sacrifices a permanent of their choice of that type.', { p: '4', t: '4' });
  isOk('World Queller', S);
  const up = (t, pick) => fire(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }, pick);
  let t = base(); main(t); let c = mk(t, 0, 'battlefield', S); let a = creature(t, 0, 'A'), f = creature(t, 1, 'F'), art = perm(t, 1, 'Rock', 'Artifact', '');
  up(t, d => d.kind === 'choose-many' ? [a.instanceId] : d.options?.find(o => o.id === 'Creature')?.id ?? d.options?.find(o => o.id === f.instanceId)?.id);
  check('each player sacrifices one creature of their choice; the artifact stays', zone(t, a) === 'graveyard' && zone(t, f) === 'graveyard' && zone(t, art) === 'battlefield' && zone(t, c) === 'battlefield', `${zone(t, a)} ${zone(t, f)} ${zone(t, c)}`);
  t = base(); main(t); mk(t, 0, 'battlefield', S); f = creature(t, 1, 'F');
  up(t, d => (d.allowNone ? null : undefined));
  check('declined: nothing happens', zone(t, f) === 'battlefield');
}

section('Rambling Possum');
{
  const S = G('Rambling Possum', 'Creature — Possum Mount', "Whenever this creature attacks while saddled, it gets +1/+2 until end of turn. Then you may return any number of creatures that saddled it this turn to their owner's hand.\nSaddle 1", { p: '3', t: '3' });
  isOk('Rambling Possum', S);
  const t = base(); main(t); const c = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  c.saddledTurn = t.game.turnNumber; c.saddledBy = [a.instanceId];
  fire(t, { type: 'attacks', sourceId: c.instanceId, controllerId: pid(t, 0), defendingPlayerId: pid(t, 1), definitionId: c.definitionId }, pickIds([a, b]));
  check('pumped, and only the creature that saddled it can return', effectivePower(c, definitionFor(t.game, c), t.game) === 4 && zone(t, a) === 'hand' && zone(t, b) === 'battlefield', `${effectivePower(c, definitionFor(t.game, c), t.game)} ${zone(t, a)} ${zone(t, b)}`);
}

section('Forgestoker Dragon');
{
  const S = G('Forgestoker Dragon', 'Creature — Dragon', "Flying\n{1}{R}: This creature deals 1 damage to target creature. That creature can't block this combat. Activate only if this creature is attacking.", { p: '5', t: '4' });
  isOk('Forgestoker Dragon', S);
  const t = base(); main(t); mana(t); const c = mk(t, 0, 'battlefield', S), f = creature(t, 1, 'F', 2, 4);
  check('refused while not attacking', !activate(t, c, /1 damage/).ok);
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: c.instanceId, defenderId: pid(t, 1) }], blocks: {}, defenders: [pid(t, 1)] }; mana(t);
  const r = activate(t, c, /1 damage/, d => d.options?.find(o => o.id === f.instanceId)?.id);
  check('attacking: 1 damage and cannot block this combat', r.ok && live(t, f).damageMarked === 1 && (live(t, f).temporaryEffects || []).some(e => e.restriction === 'cant-block' && e.expires === 'end-combat'), `${r.error} ${live(t, f).damageMarked} ${JSON.stringify(live(t, f).temporaryEffects)}`);
}

section('Meletis Charlatan');
{
  const S = G('Meletis Charlatan', 'Creature — Human Wizard', '{2}{U}, {T}: The controller of target instant or sorcery spell copies it. That player may choose new targets for the copy.', { p: '2', t: '3' });
  isOk('Meletis Charlatan', S);
  const t = base(); main(t); mana(t); mana(t, 1);
  const c = mk(t, 0, 'battlefield', S);
  const spell = mk(t, 1, 'hand', card('Gain', 'Instant', 'You gain 3 life.', { cost: '{W}' }));
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const l1 = life(t, 1);
  creature(t, 0, 'Spare'); mk(t, 0, 'hand', card('Poke', 'Instant', 'Draw a card.', { cost: '{U}' }));
  const s = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, c, /copies it/, d => d.options?.[0]?.id);
  check("the spell's controller gets the copy (gains 3 twice)", s.ok && r.ok && life(t, 1) === l1 + 6, `${s.error} ${r.error} ${life(t, 1) - l1}`);
}

done();
