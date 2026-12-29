// Card rules batch 76 (agent B): each new wording played through the real game (effects-b186B.js).
//   node tests/node/b333.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(333);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b186B-def-${++uid}`;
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
const spell = (t, name, type, text, pick, cost = '{0}') => {
  const c = mk(t, 0, 'hand', SC(name, type, text, { cost }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  return { c, r };
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };

const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);


const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const exileAdd = (t, i, name, type = 'Instant') => mk(t, i, 'exile', SC(name, type));
const zoneNames = (t, i, z) => (z === 'library' ? lib(t, i) : t.P(i).deck[z]).map(c => def(t, c));
const answer = map => d => { for (const [re, v] of map) if (re.test(d.prompt || '')) return typeof v === 'function' ? v(d) : v; return undefined; };
const byLabel = (d, ...n) => d.options.filter(o => n.includes(o.label || o.name)).map(o => o.id);

section('processors');
for (const [name, text] of [['Blight Herder', 'When this creature enters, you may put two cards your opponents own from exile into their owners\' graveyards. If you do, create three 1/1 colorless Eldrazi Scion creature tokens. They have "Sacrifice this token: Add {C}."']]) {
  for (const take of [true, false]) {
    const t = base(); main(t); const a = exileAdd(t, 1, 'Ex A'), b = exileAdd(t, 1, 'Ex B'), mineEx = exileAdd(t, 0, 'Mine');
    const h = perm(t, 0, name, 'Creature — Eldrazi Processor', text, { p: '4', t: '5' });
    let offered = 0;
    enter(t, h, d => { if (d.kind === 'choose-many') { offered = d.options.length; return take ? d.options.slice(0, 2).map(o => o.id) : []; } });
    check(`${name}: only the opponents' exiled cards are offered`, offered === 2, `${offered}`);
    check(take ? `${name}: two cards moved, three tokens` : `${name}: declined, nothing`, take ? gy(t, 1).length === 2 && named(t, 0, 'Scion').length === 3 && has(t.P(0).deck.exile, mineEx) : gy(t, 1).length === 0 && !named(t, 0, 'Scion').length);
  }
}
{
  const r = comp("You may put two cards your opponents own from exile into their owners' graveyards. If you do, counter target spell.", "Ulamog's Nullifier");
  check("Ulamog's Nullifier: compiles with a spell target and the exile pick", r.supported && r.requirements.map(q => q.kind).join() === 'stack-target,b186B-ask', JSON.stringify(r.requirements));
}

section('Serpent of the Pass');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'hand', SC('Serpent of the Pass', 'Creature — Serpent', 'If there are three or more Lesson cards in your graveyard, you may cast this spell as though it had flash.', { p: '6', t: '5', cost: '{0}' }));
  t.game.activePlayerId = pid(t, 1); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const can = () => t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0)).ok;
  mk(t, 0, 'graveyard', SC('L1', 'Sorcery — Lesson')); mk(t, 0, 'graveyard', SC('L2', 'Instant — Lesson'));
  check('two Lessons: not at instant speed', !can());
  mk(t, 0, 'graveyard', SC('L3', 'Instant — Lesson'));
  check('three Lessons: flash', can());
}

section('Brass Herald');
{
  const t = base(); main(t);
  const h = perm(t, 0, 'Brass Herald', 'Artifact Creature — Golem', 'As this creature enters, choose a creature type.\nWhen this creature enters, reveal the top four cards of your library. Put all creature cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order.', { p: '2', t: '2' });
  h.chosenCreatureType = 'Goblin';
  top(t, 0, [SC('G1', 'Creature — Goblin'), SC('E1', 'Creature — Elf'), SC('G2', 'Creature — Goblin Wizard'), SC('I1', 'Instant'), SC('G3', 'Creature — Goblin')]);
  enter(t, h);
  check('the two Goblins among four go to hand', hand(t) === 2 && zoneNames(t, 0, 'hand').sort().join() === 'G1,G2', zoneNames(t, 0, 'hand').join());
  check('the rest are on the bottom, the fifth card on top', def(t, lib(t)[0]) === 'G3' && zoneNames(t, 0, 'library').slice(-2).sort().join() === 'E1,I1');
}

{
  const t = base(); main(t);
  const h = perm(t, 0, 'Brass Herald', 'Artifact Creature — Golem', 'Creatures of the chosen type get +1/+1.', { p: '2', t: '2' }); h.chosenCreatureType = 'Goblin';
  const gob = creature(t, 0, 'Gob', 1, 1, 'Creature — Goblin'), elf = creature(t, 0, 'Elf', 1, 1, 'Creature — Elf');
  check('its static line: Goblins get +1/+1', effectivePower(gob, definitionFor(t.game, gob), t.game) === 2 && effectivePower(elf, definitionFor(t.game, elf), t.game) === 1);
}
{
  const t = base(); main(t);
  const s = mk(t, 0, 'hand', SC('Serpent of the Pass', 'Creature — Serpent', 'This spell costs {1} less to cast for each noncreature, nonland card in your graveyard.', { p: '6', t: '5', cost: '{2}' }));
  const can = () => t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0)).ok;
  check('not affordable with no mana', !can());
  mk(t, 0, 'graveyard', SC('a', 'Instant')); mk(t, 0, 'graveyard', SC('b', 'Sorcery'));
  check('its cost line: two noncreature cards make {2} free', can());
}

section('Essence Reliquary');
{
  const t = base(); main(t);
  const r = perm(t, 0, 'Essence Reliquary', 'Artifact', "{T}: Return another target permanent you control and all Auras you control attached to it to their owner's hand. Activate only during your turn.");
  const bear = creature(t, 0, 'Bear'), aura = perm(t, 0, 'Charm', 'Enchantment — Aura', 'Enchant creature'), theirs = perm(t, 1, 'Curse', 'Enchantment — Aura', 'Enchant creature');
  aura.attachedTo = bear.instanceId; theirs.attachedTo = bear.instanceId;
  const res = activate(t, r, /Auras/, d => d.options?.find(o => o.id === bear.instanceId)?.id);
  check('activates', res.ok, res.error);
  check('the creature and my Aura return', has(t.P(0).deck.hand, bear) && has(t.P(0).deck.hand, aura), zoneNames(t, 0, 'hand').join());
  check("an opponent's Aura does not return to my hand", !has(t.P(1).deck.hand, theirs) && !has(t.P(0).deck.hand, theirs));
  check('it was tapped as a cost', r.tapped);
}

section('Cathartic Parting');
{
  const t = base(); main(t);
  const rock = perm(t, 1, 'Rock', 'Artifact', ''), dead = mk(t, 0, 'graveyard', SC('Dead', 'Instant'));
  const { r } = spell(t, 'Cathartic Parting', 'Sorcery', "The owner of target artifact or enchantment an opponent controls shuffles it into their library. You may shuffle up to four target cards from your graveyard into your library.", d => d.options?.find(o => o.id === rock.instanceId) ? (d.kind === 'choose-many' ? [rock.instanceId] : rock.instanceId) : d.kind === 'choose-many' ? [dead.instanceId] : undefined);
  check('cast', r.ok, r.error);
  check("the artifact is in its owner's library", inLib(t, 1, rock) && !has(bf(t, 1), rock));
  check('my graveyard card is shuffled in', inLib(t, 0, dead));
}

section("Thranduil's Decree");
{
  for (const type of ['Creature — Elf', 'Instant']) {
    const t = base(); main(t);
    const a = compileEffectText("Counter target spell. If a permanent spell is countered this way, exile it instead of putting it into its owner's graveyard. You may cast that card without paying its mana cost for as long as it remains exiled.", { sourceName: "Thranduil's Decree" });
    const victim = mk(t, 1, 'exile', SC('Victim', type, '', { p: '1', t: '1' }));
    t.P(1).deck.exile.splice(t.P(1).deck.exile.indexOf(victim), 1); victim.zone = 'stack';
    t.game.stack.push({ id: 's1', kind: 'spell', card: victim, controllerId: pid(t, 1), label: 'Victim' });
    applyEffects(t.game, pid(t, 0), a.effects, { sourceId: null, [a.requirements[0].bind]: 's1' });
    const permanent = /Creature/.test(type);
    if (permanent) check('a permanent spell is exiled and I may cast it free', has(t.P(0).deck.exile, victim) && victim.playPermission?.playerId === pid(t, 0) && victim.playPermission.free && victim.playPermission.until === 'forever', JSON.stringify(victim.playPermission));
    else check("a nonpermanent spell goes to its owner's graveyard, no permission", has(gy(t, 1), victim) && !victim.playPermission);
  }
}

section('Nyxathid');
{
  const t = base(); const n = perm(t, 0, 'Nyxathid', 'Creature — Elemental', "As this creature enters, choose an opponent.\nThis creature gets -1/-1 for each card in the chosen player's hand.", { p: '7', t: '7' });
  n.chosenPlayerId = pid(t, 1);
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC('H', 'Instant'));
  mk(t, 0, 'hand', SC('Own', 'Instant'));
  const d = definitionFor(t.game, n);
  check("-1/-1 per card in the chosen player's hand", effectivePower(n, d, t.game) === 4 && effectiveToughness(n, d, t.game) === 4, `${effectivePower(n, d, t.game)}`);
}
{
  const t = base(); main(t);
  const c = mk(t, 0, 'hand', SC('Nyxathid', 'Creature — Elemental', "As this creature enters, choose an opponent.\nThis creature gets -1/-1 for each card in the chosen player's hand.", { p: '7', t: '7', cost: '{0}' }));
  mk(t, 1, 'hand', SC('H', 'Instant'));
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t);
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('cast: the opponent is chosen as it enters', r.ok && on?.chosenPlayerId === pid(t, 1) && effectivePower(on, definitionFor(t.game, on), t.game) === 6, `${r.error} ${on?.chosenPlayerId}`);
}

section('Nissa, Genesis Mage');
{
  const t = base(); main(t);
  const n = perm(t, 0, 'Nissa, Genesis Mage', 'Legendary Planeswalker — Nissa', '−10: Look at the top ten cards of your library. You may put any number of creature and/or land cards from among them onto the battlefield. Put the rest on the bottom of your library in a random order.', { loyalty: '12' });
  n.counters = { loyalty: 12 };
  top(t, 0, [SC('C1', 'Creature — Bear', '', { p: '1', t: '1' }), SC('L1', 'Land'), SC('I1', 'Instant'), SC('C2', 'Creature — Bear', '', { p: '1', t: '1' }), SC('A1', 'Artifact')]);
  let offered = 0;
  const res = activate(t, n, /top ten/, d => { if (d.kind === 'choose-many') { const can = d.options.filter(o => !o.disabled); offered = can.filter(o => !/\b(?:Creature|Land)\b/.test(t.game.cardDefinitions[lib(t).find(c => c.instanceId === o.id)?.definitionId]?.typeLine || '')).length; return can.map(o => o.id); } });
  check('only creature and land cards are offered', offered === 0, `${offered}`);
  check('activates', res.ok, res.error);
  check('loyalty 12 − 10 = 2', Number(n.counters.loyalty) === 2, `${n.counters.loyalty}`);
  check('creature and land cards enter, others do not', ['C1', 'L1', 'C2'].every(x => named(t, 0, x).length === 1) && !named(t, 0, 'I1').length && !named(t, 0, 'A1').length, bf(t, 0).map(c => def(t, c)).join() + ` offered ${offered} ${JSON.stringify(asked.map(d => [d.kind, d.prompt]))}`);
}

section('Splendid Agony');
for (const two of [false, true]) {
  const t = base(); main(t); const a = creature(t, 1, 'A', 3, 3), b = creature(t, 1, 'B', 3, 3);
  const { r } = spell(t, 'Splendid Agony', 'Instant', 'Distribute two -1/-1 counters among one or two target creatures.', d => (d.kind === 'choose-many' ? (two ? [a.instanceId, b.instanceId] : [a.instanceId]) : undefined));
  check(two ? 'two targets: one each' : 'one target: both', r.ok && Number(a.counters?.['-1/-1']) === (two ? 1 : 2) && Number(b.counters?.['-1/-1'] || 0) === (two ? 1 : 0), `${r.error} ${JSON.stringify(a.counters)}`);
}

section('Wicked Slumber');
for (const same of [false, true]) {
  const t = base(); main(t); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B');
  let n = 0;
  const { r } = spell(t, 'Wicked Slumber', 'Instant', 'Tap up to two target creatures. Put a stun counter on either of them. Then put a stun counter on either of them.', d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : /Stun counter/.test(d.prompt || '') ? (same ? a.instanceId : [a, b][n++].instanceId) : undefined));
  check(same ? 'both stun counters on one of them' : 'one stun counter each', r.ok && a.tapped && b.tapped && Number(a.counters?.stun) === (same ? 2 : 1) && Number(b.counters?.stun || 0) === (same ? 0 : 1), `${r.error} ${JSON.stringify([a.counters, b.counters])}`);
}

section('Once and Future');
for (const green of [0, 3]) {
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', SC('One', 'Instant')), b = mk(t, 0, 'graveyard', SC('Two', 'Instant'));
  const r0 = comp('Return target card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile Once and Future. Adamant — If at least three green mana was spent to cast this spell, instead return those cards to your hand and exile Once and Future.', 'Once and Future');
  check('compiles', r0.supported);
  const s = mk(t, 0, 'graveyard', SC('Once and Future', 'Instant')); s.colorCounts = { G: green };
  let second = [];
  const bind = {};
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Once and Future', cancellable: false }, r0.requirements, Object.assign(bind, { sourceId: s.instanceId }), (k, m) => { const d = m(); if (/top of your library/.test(d.prompt)) { second = d.options.map(o => o.id); return [b.instanceId]; } return [a.instanceId]; });
  check('the second pick cannot be the first card', !second.includes(a.instanceId) && second.includes(b.instanceId));
  applyEffects(t.game, pid(t, 0), r0.effects.filter(e => e.kind !== 'exile-self'), bind);
  check(green ? 'adamant: both to hand' : 'first to hand, second on top of the library', has(t.P(0).deck.hand, a) && (green ? has(t.P(0).deck.hand, b) : lib(t)[0].instanceId === b.instanceId));
}

{
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', SC('One', 'Instant')), b = mk(t, 0, 'graveyard', SC('Two', 'Instant'));
  const { c, r } = spell(t, 'Once and Future', 'Instant', 'Return target card from your graveyard to your hand. Put up to one other target card from your graveyard on top of your library. Exile Once and Future.\nAdamant — If at least three green mana was spent to cast this spell, instead return those cards to your hand and exile Once and Future.', d => (/top of your library/.test(d.prompt || '') ? [b.instanceId] : d.kind === 'choose-many' ? [a.instanceId] : undefined));
  check('real cast: targets chosen, spell exiled', r.ok && has(t.P(0).deck.hand, a) && lib(t)[0].instanceId === b.instanceId && has(t.P(0).deck.exile, c), r.error);
}

section('Lochmere Serpent');
{
  const T = "{U}{B}: Exile five target cards from an opponent's graveyard. Return this card from your graveyard to your hand. Activate only as a sorcery.";
  const t = base(); main(t);
  const s = mk(t, 0, 'graveyard', SC('Lochmere Serpent', 'Creature — Serpent', T.replace('{U}{B}', '{0}'), { p: '7', t: '7' }));
  for (let i = 0; i < 4; i++) mk(t, 1, 'graveyard', SC(`G${i}`, 'Instant'));
  for (let i = 0; i < 6; i++) mk(t, 0, 'graveyard', SC(`M${i}`, 'Instant'));
  const res1 = activate(t, s, /five target/);
  check('an opponent with only four cards (my own do not count): refused', !res1.ok && has(gy(t), s), res1.error);
  mk(t, 1, 'graveyard', SC('G4', 'Instant')); mk(t, 1, 'graveyard', SC('G5', 'Instant'));
  const res = activate(t, s, /five target/);
  check('activates with six cards there', res.ok, res.error);
  check('five of their cards are exiled and the Serpent returns', t.P(1).deck.exile.length === 5 && gy(t, 1).length === 1 && has(t.P(0).deck.hand, s), `${t.P(1).deck.exile.length} ${gy(t, 1).length}`);
}

section("Zndrsplt's Judgment");
{
  const t = base(); main(t); const mine = creature(t, 0, 'Mine', 3, 3), theirs = creature(t, 1, 'Theirs', 4, 4);
  const { r } = spell(t, "Zndrsplt's Judgment", 'Sorcery', "For each player, choose friend or foe. Each friend creates a token that's a copy of a creature they control. Each foe returns a creature they control to its owner's hand.", d => (/Friend or foe: you/.test(d.prompt) ? 'friend' : /Friend or foe/.test(d.prompt) ? 'foe' : undefined));
  check('cast', r.ok, r.error);
  check('I get a copy of my creature', named(t, 0, 'Mine').length === 2);
  check("the foe's creature returns to hand", has(t.P(1).deck.hand, theirs) && !named(t, 1, 'Theirs').length);
}

section("Regna's Sanction");
{
  const t = base(); main(t); const mine = creature(t, 0, 'Mine'), a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
  const { r } = spell(t, "Regna's Sanction", 'Sorcery', 'For each player, choose friend or foe. Each friend puts a +1/+1 counter on each creature they control. Each foe chooses one untapped creature they control, then taps the rest.', d => (/Friend or foe: you/.test(d.prompt) ? 'friend' : /Friend or foe/.test(d.prompt) ? 'foe' : /untapped creature/.test(d.prompt) ? b.instanceId : undefined));
  check('cast', r.ok, r.error);
  check('the friend gets a counter', Number(mine.counters?.['+1/+1']) === 1 && !a.counters?.['+1/+1']);
  check('the foe keeps the chosen one untapped, the rest are tapped', !b.tapped && a.tapped && c.tapped && !mine.tapped);
}

section('Sculpted Sunburst');
{
  const t = base(); main(t); const mine = creature(t, 0, 'Mine', 3, 3), other = creature(t, 0, 'Other', 1, 1), big = creature(t, 1, 'Big', 6, 6), small = creature(t, 1, 'Small', 2, 2), tiny = creature(t, 1, 'Tiny', 1, 1);
  let offered = [];
  const { r } = spell(t, 'Sculpted Sunburst', 'Sorcery', 'Choose a creature you control, then each opponent chooses a creature they control with equal or lesser power. If you chose a creature this way, exile each creature not chosen by any player this way.', d => { if (/to keep/.test(d.prompt)) { if (/power 3 or less/.test(d.prompt)) { offered = d.options.map(o => o.id); return small.instanceId; } return mine.instanceId; } });
  check('cast', r.ok, r.error);
  check('the opponent is only offered power 3 or less', offered.length === 2 && !offered.includes(big.instanceId));
  check('only the two chosen creatures remain', has(bf(t, 0), mine) && has(bf(t, 1), small) && [other, big, tiny].every(c => !has(bf(t, 0), c) && !has(bf(t, 1), c)));
}

section('Wild Shape');
for (const [form, p, tg, kw] of [['Turtle', 1, 3, 'hexproof'], ['Elephant', 3, 3, 'trample']]) {
  const t = base(); main(t); const a = creature(t, 0, 'A', 5, 5);
  const { r } = spell(t, 'Wild Shape', 'Instant', 'Choose one. Until end of turn, target creature you control has that base power and toughness, becomes that creature type, and gains that ability.\n• 1/3 Turtle with hexproof.\n• 1/5 Spider with reach.\n• 3/3 Elephant with trample.', d => (d.options?.some(o => o.id === form) ? form : undefined));
  const d = definitionFor(t.game, a);
  check(`${form}: ${p}/${tg} ${kw}, type replaced`, r.ok && effectivePower(a, d, t.game) === p && effectiveToughness(a, d, t.game) === tg && cardHasKeyword(a, d, kw, t.game) && new RegExp(`— ${form}$`).test(d.typeLine), `${r.error} ${d.typeLine} ${effectivePower(a, d, t.game)}`);
}

section('Auditore Ambush (search mode)');
{
  const M = 'Target player searches their library and/or graveyard for a card named Ezio, Blade of Vengeance, reveals it, and puts it into their hand. If they search their library this way, they shuffle.';
  const r0 = comp(M, 'Auditore Ambush'); check('compiles', r0.supported && r0.requirements[0].kind === 'player');
  const t = base(); const e = mk(t, 1, 'graveyard', SC('Ezio, Blade of Vengeance', 'Legendary Creature — Human Assassin', '', { p: '5', t: '5' }));
  const b = {}; let who = null;
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Auditore Ambush', cancellable: false }, r0.requirements, b, (k, m) => { const d = m(); if (/named Ezio/.test(d.prompt)) { who = d.playerId; return e.instanceId; } return pid(t, 1); });
  applyEffects(t.game, pid(t, 0), r0.effects, b);
  check('the target player chooses, and gets the card', who === pid(t, 1) && has(t.P(1).deck.hand, e), `${who}`);
}

section('Follow the Lumarets');
for (const gained of [false, true]) {
  const t = base(); main(t);
  top(t, 0, [SC('C1', 'Creature — Bear'), SC('L1', 'Land'), SC('I1', 'Instant'), SC('C2', 'Creature — Bear'), SC('Next', 'Instant')]);
  if (gained) queueTriggers(t.game, { type: 'life-gained', playerId: pid(t, 0), amount: 1 });
  let max = 0;
  const { r } = spell(t, 'Follow the Lumarets', 'Sorcery', 'Infusion — Look at the top four cards of your library. You may reveal a creature or land card from among them and put it into your hand. If you gained life this turn, you may instead reveal two creature and/or land cards from among them and put them into your hand. Put the rest on the bottom of your library in a random order.', d => { if (d.kind === 'choose-many') { max = d.max; return d.options.slice(0, d.max).map(o => o.id); } });
  check(gained ? 'gained life: two cards' : 'no life gained: one card', r.ok && max === (gained ? 2 : 1) && hand(t) === (gained ? 2 : 1) && def(t, lib(t)[0]) === 'Next', `${r.error} max ${max} hand ${hand(t)}`);
}

done();
