// Phase 14 batch 94 A: popular by-hand cards, each played through the real game.   node tests/node/b386.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(386);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { damageStopped } from '../../src/engine/entry.js';
import { validateBlock } from '../../src/engine/rules.js';
import { resolveCombat } from '../../src/engine/combat.js';
import { combatPreventsB204A } from '../../src/engine/effects-b204A.js';
const canBlock = (b, a, game) => validateBlock({ blocker: b, definition: definitionFor(game, b), attackerDefinition: definitionFor(game, a), attacker: a, game }).legal;

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b386-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b386);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b386 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && v !== undefined && !Array.isArray(v)) v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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


const comp = (text, name) => compileEffectText(text, { sourceName: name });
const fx = (t, name, text, bindings = {}, i = 0) => { const r = comp(text, name); applyEffects(t.game, pid(t, i), r.effects, { sourceId: null, ...bindings }); settle(t); return r; };
const supported = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(card(name, type, text, x)));

section('Thancred Waters');
{
  const TXT = 'Flash\nRoyal Guard — When Thancred Waters enters, another target legendary permanent you control gains indestructible for as long as you control Thancred Waters.\nWhenever you cast a noncreature spell, Thancred Waters gains indestructible until end of turn.';
  const t = base(); main(t);
  const hero = creature(t, 0, 'Old Hero', 2, 2, 'Legendary Creature — Human'), plain = creature(t, 0, 'Plain', 2, 2), foe = creature(t, 1, 'Foe', 2, 2, 'Legendary Creature — Human');
  const th = perm(t, 0, 'Thancred Waters', 'Legendary Creature — Human Warrior', TXT, { p: '2', t: '5' });
  enter(t, th);
  const q = asked.find(d => d.options);
  check('only your other legendary permanent is offered', !q || (q.options.length === 1 && q.options[0].id === hero.instanceId), q?.options?.map(o => o.label).join());
  check('the legend is indestructible', cardHasKeyword(hero, definitionFor(t.game, hero), 'indestructible', t.game));
  moveCard(t.game, th.instanceId, 'graveyard');
  check('not once Thancred is gone', !cardHasKeyword(hero, definitionFor(t.game, hero), 'indestructible', t.game));
}

section('Torment of Scarabs');
{
  const TXT = "Enchant player\nAt the beginning of enchanted player's upkeep, that player loses 3 life unless they sacrifice a nonland permanent of their choice or discard a card.";
  const t = base(); main(t);
  const bear = creature(t, 1, 'Their Bear');
  const { c } = cast(t, card('Torment of Scarabs', 'Enchantment — Aura Curse', TXT), d => d.options?.find(o => o.id === pid(t, 1) || o.id === `player|${pid(t, 1)}`)?.id);
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('the Curse is on the battlefield', !!on, JSON.stringify(on?.attachedTo));
  t.game.activePlayerId = pid(t, 1);
  const l0 = life(t, 1);
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => d.options?.find(o => o.id === 'life')?.id);
  check('choosing life: 3 lost by the enchanted player', life(t, 1) === l0 - 3, `${l0} -> ${life(t, 1)}`);
  check('they are the one asked', asked.length && asked.every(d => d.playerId === pid(t, 1)));
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => d.options?.find(o => o.id === 'sacrifice' || o.id === bear.instanceId)?.id);
  check('choosing sacrifice: no life, the bear dies', life(t, 1) === l0 - 3 && !has(bf(t, 1), bear));
  const l1 = life(t, 0); t.game.activePlayerId = pid(t, 0);
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check("not at your own upkeep", life(t, 0) === l1 && life(t, 1) === l0 - 3);
}

section('Deep-Cavern Bat');
{
  const TXT = "Flying, lifelink\nWhen this creature enters, look at target opponent's hand. You may exile a nonland card from it until this creature leaves the battlefield.";
  const t = base(); main(t);
  const spell = mk(t, 1, 'hand', card('Their Bolt', 'Instant', 'Draw a card.')), land = mk(t, 1, 'hand', LAND());
  const bat = perm(t, 0, 'Deep-Cavern Bat', 'Creature — Bat', TXT, { p: '1', t: '1' });
  let offered = [];
  enter(t, bat, d => { if (d.options?.some(o => o.id === spell.instanceId)) { offered = d.options.filter(o => !o.disabled).map(o => o.id); return d.kind === 'choose-many' ? [spell.instanceId] : spell.instanceId; } return undefined; });
  check('lands are not offered', offered.includes(spell.instanceId) && !offered.includes(land.instanceId), offered.join());
  check('the card is exiled', has(t.P(1).deck.exile, spell));
  moveCard(t.game, bat.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t);
  check('it returns to hand when the Bat leaves', has(t.P(1).deck.hand, spell));
  const t2 = base(); main(t2);
  const s2 = mk(t2, 1, 'hand', card('Their Bolt', 'Instant', 'Draw a card.'));
  const bat2 = mk(t2, 0, 'graveyard', card('Deep-Cavern Bat', 'Creature — Bat', TXT, { p: '1', t: '1' }));
  enter(t2, bat2, d => d.options?.some(o => o.id === s2.instanceId) ? (d.kind === 'choose-many' ? [s2.instanceId] : s2.instanceId) : undefined);
  check('the Bat already gone: nothing is exiled', has(t2.P(1).deck.hand, s2));
}

section('Twisted Fealty');
{
  const TXT = 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.\nCreate a Wicked Role token attached to up to one target creature. (If you control another Role on it, put that one into the graveyard.)';
  const t = base(); main(t);
  const theirs = creature(t, 1, 'Stolen', 2, 2), mine = creature(t, 0, 'Mine', 2, 2);
  let n = 0;
  cast(t, card('Twisted Fealty', 'Sorcery', TXT), d => d.options ? [theirs.instanceId, mine.instanceId][n++] : undefined);
  check('you control the first target', has(bf(t, 0), theirs));
  check('the Role is on the second target', effectivePower(mine, definitionFor(t.game, mine), t.game) === 3, String(effectivePower(mine, definitionFor(t.game, mine), t.game)));
  const t2 = base(); main(t2);
  const th2 = creature(t2, 1, 'Stolen', 2, 2); let m = 0;
  cast(t2, card('Twisted Fealty', 'Sorcery', TXT), d => d.options ? (m++ === 0 ? th2.instanceId : null) : undefined);
  check('no second target: the control still changes, no Role', has(bf(t2, 0), th2) && named(t2, 0, 'Wicked').length === 0);
}

section('Faerie Fencing');
{
  const TXT = 'Target creature gets -X/-X until end of turn. That creature gets an additional -3/-3 until end of turn if you controlled a Faerie as you cast this spell.';
  for (const faerie of [false, true]) {
    const t = base(); main(t);
    const foe = creature(t, 1, 'Big', 9, 9);
    if (faerie) creature(t, 0, 'Pixie', 1, 1, 'Creature — Faerie');
    cast(t, card('Faerie Fencing', 'Instant', TXT, { mana_cost: '{X}{B}', cost: '{X}{B}' }), d => d.kind === 'number' ? 2 : d.options ? foe.instanceId : undefined);
    const p = effectivePower(foe, definitionFor(t.game, foe), t.game);
    check(faerie ? 'with a Faerie: -5' : 'without: -2', p === (faerie ? 4 : 7), String(p));
  }
}

section('Revivify');
{
  const TXT = 'Roll a d20 and add the number of creature cards in your graveyard that were put there from the battlefield this turn.\n1—14 | Return all creature cards in your graveyard that were put there from the battlefield this turn to your hand.\n15+ | Return those cards from your graveyard to the battlefield.';
  for (const [roll, where] of [[0.0, 'hand'], [0.99, 'battlefield'], [0.62, 'battlefield'], [0.55, 'hand']]) {
    const t = base(); main(t);
    const a = creature(t, 0, 'Fallen'), b = creature(t, 0, 'Fallen Two'), old = mk(t, 0, 'graveyard', BEAR('Old'));
    for (const c of [a, b]) moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    const random = Math.random; Math.random = () => roll;
    fx(t, 'Revivify', TXT);
    Math.random = random;
    const list = where === 'hand' ? t.P(0).deck.hand : bf(t, 0);
    check(`die ${Math.floor(roll * 20) + 1} + 2: to ${where}`, has(list, a) && has(list, b) && has(gy(t), old));
  }
  check('supported', supported('Revivify', 'Instant', TXT).fullyAutomated === true || supported('Revivify', 'Instant', TXT).spell.supported);
}

section('Sandman, Shifting Scoundrel');
{
  const TXT = "Sandman's power and toughness are each equal to the number of lands you control.\nSandman can't be blocked by creatures with power 2 or less.\n{3}{G}{G}: Return this card and target land card from your graveyard to the battlefield tapped.";
  const t = base(); main(t); mana(t);
  const s = mk(t, 0, 'graveyard', card('Sandman, Shifting Scoundrel', 'Legendary Creature — Sand Elemental Villain', TXT, { p: '*', t: '*' }));
  const land = mk(t, 0, 'graveyard', LAND()), bear = mk(t, 0, 'graveyard', BEAR());
  let offered = [];
  const r = activate(t, s, /Return this card/, d => { if (d.options) { offered = d.options.map(o => o.id); return land.instanceId; } return undefined; });
  check('activates from the graveyard', r.ok, r.error);
  check('only land cards are offered', !offered.includes(bear.instanceId), offered.join());
  const on = id => bf(t, 0).find(x => x.instanceId === id);
  check('both return tapped', on(s.instanceId)?.tapped && on(land.instanceId)?.tapped);
  const so = on(s.instanceId), d = definitionFor(t.game, so);
  const lands = bf(t, 0).filter(x => /\bLand\b/.test(definitionFor(t.game, x).typeLine)).length;
  check('its power and toughness count your lands', lands >= 1 && effectivePower(so, d, t.game) === lands && effectiveToughness(so, d, t.game) === lands, `${effectivePower(so, d, t.game)}/${effectiveToughness(so, d, t.game)} lands ${lands}`);
  const small = creature(t, 1, 'Small', 2, 2), big = creature(t, 1, 'Big', 3, 3);
  check("small creatures can't block it", !canBlock(small, so, t.game) && canBlock(big, so, t.game));
}

section('Mordenkainen');
{
  const DOG = 'Create a blue Dog Illusion creature token with "This token\'s power and toughness are each equal to twice the number of cards in your hand."';
  const EX = 'Exchange your hand and library, then shuffle. You get an emblem with "You have no maximum hand size."';
  const t = base(); main(t);
  mk(t, 0, 'hand', BEAR('a')); mk(t, 0, 'hand', BEAR('b'));
  fx(t, 'Mordenkainen', DOG);
  const dog = named(t, 0, 'Dog Illusion')[0], pow = () => effectivePower(dog, definitionFor(t.game, dog), t.game);
  check('the Dog is twice the hand size', pow() === 2 * hand(t) && effectiveToughness(dog, definitionFor(t.game, dog), t.game) === 2 * hand(t), `${pow()} hand ${hand(t)}`);
  const h0 = hand(t), l0 = lib(t).length;
  fx(t, 'Mordenkainen', EX);
  check('hand and library are exchanged', hand(t) === l0 && lib(t).length === h0 && t.P(0).deck.hand.every(c => c.zone === 'hand') && lib(t).every(c => c.zone === 'library'));
  check('no maximum hand size', t.P(0).noMaxHandSize === true && pow() === 2 * l0);
}

section('Synthetic Destiny');
{
  const TXT = 'Exile all creatures you control. At the beginning of the next end step, reveal cards from the top of your library until you reveal that many creature cards, put all creature cards revealed this way onto the battlefield, then shuffle the rest of the revealed cards into your library.';
  const t = base(); main(t);
  const a = creature(t, 0, 'One'), b = creature(t, 0, 'Two'), foe = creature(t, 1, 'Foe');
  const [x, y, z] = top(t, 0, [BEAR('Top One'), LAND(), BEAR('Top Two')]);
  const w = mk(t, 0, 'library', BEAR('Deep'));
  fx(t, 'Synthetic Destiny', TXT);
  check('your creatures are exiled, theirs stay', has(t.P(0).deck.exile, a) && has(t.P(0).deck.exile, b) && has(bf(t, 1), foe));
  check('nothing yet', !has(bf(t, 0), x));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('two creature cards enter', has(bf(t, 0), x) && has(bf(t, 0), z) && inLib(t, 0, y) && inLib(t, 0, w) && bf(t, 0).filter(c => /Creature/.test(definitionFor(t.game, c).typeLine)).length === 2);
}

section('Asinine Antics');
{
  const TXT = 'You may cast this spell as though it had flash if you pay {2} more to cast it.\nFor each creature your opponents control, create a Cursed Role token attached to that creature.';
  const t = base(); main(t);
  const a = creature(t, 1, 'Big', 5, 5), b = creature(t, 1, 'Bigger', 7, 7), mine = creature(t, 0, 'Mine', 4, 4);
  cast(t, card('Asinine Antics', 'Sorcery', TXT));
  const p = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('each opposing creature is 1/1, yours is not', p(a) === 1 && p(b) === 1 && p(mine) === 4, `${p(a)} ${p(b)} ${p(mine)}`);
}

section('Chance for Glory');
{
  const TXT = "Creatures you control gain indestructible. Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.";
  const t = base(); main(t);
  const a = creature(t, 0, 'Mine'), foe = creature(t, 1, 'Foe');
  fx(t, 'Chance for Glory', TXT);
  const ind = c => cardHasKeyword(c, definitionFor(t.game, c), 'indestructible', t.game);
  check('your creatures only', ind(a) && !ind(foe));
  check('an extra turn is queued', (t.game.extraTurnQueue || []).includes(pid(t, 0)));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('not this turn', !t.P(0).lost && !t.P(0).eliminated && !t.game.result && !t.game.winnerId);
  t.game.turnNumber += 1;
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('you lose at the next one', !!(t.P(0).lost || t.P(0).eliminated || t.game.result || t.game.winnerId), JSON.stringify([t.P(0).lost, t.P(0).eliminated, t.game.result]));
}

section('Nettling Nuisance');
{
  const TXT = 'Flying\nWhenever one or more Faeries you control deal combat damage to a player, that player creates a 4/2 red Pirate creature token with "This token can\'t block." The token is goaded for the rest of the game. (It attacks each combat if able and attacks a player other than you if able.)';
  const t = base(); main(t);
  const n = perm(t, 0, 'Nettling Nuisance', 'Creature — Faerie Rogue', TXT, { p: '2', t: '2' });
  fire(t, { type: 'combat-damage-player', sourceId: n.instanceId, definitionId: n.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 });
  const pirate = named(t, 1, 'Pirate')[0];
  check('the damaged player gets the Pirate', !!pirate && named(t, 0, 'Pirate').length === 0);
  check('it is goaded by you with no end', !!pirate?.temporaryEffects?.some(e => e.kind === 'goad' && e.by === pid(t, 0) && !e.expires));
}

section('Puppet Master, String Puller');
{
  const TXT = "Whenever you attack, goad target creature an opponent controls. It can't block this turn.\nWhenever one or more goaded creatures deal combat damage to one of your opponents, create a Treasure token.";
  const t = base(); main(t);
  const pm = perm(t, 0, 'Puppet Master, String Puller', 'Legendary Creature — Human Artificer Villain', TXT, { p: '2', t: '4' });
  const foe = creature(t, 1, 'Foe'), calm = creature(t, 1, 'Calm');
  const hit = c => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 });
  fire(t, hit(calm));
  check('a creature that is not goaded: nothing', named(t, 0, 'Treasure').length === 0);
  fx(t, 'Puppet Master, String Puller', "Goad target creature an opponent controls. It can't block this turn.", { target0: foe.instanceId });
  check('goaded and cannot block', foe.temporaryEffects.some(e => e.kind === 'goad') && foe.temporaryEffects.some(e => e.restriction === 'cant-block'));
  t.game.combatState = { attackers: [], blocks: {}, damageSteps: 1 };
  queueTriggers(t.game, hit(foe)); queueTriggers(t.game, { ...hit(foe) }); settle(t);
  check('one Treasure for that opponent in that damage step', named(t, 0, 'Treasure').length === 1, String(named(t, 0, 'Treasure').length));
}

section('Iron Man, Bleeding Edge');
{
  const TXT = "Flying\nWhenever you cast an artifact spell, you may copy it, except the copy isn't legendary. Do this only once each turn. (The copy becomes a token.)";
  const t = base(); main(t);
  perm(t, 0, 'Iron Man, Bleeding Edge', 'Legendary Artifact Creature — Human Hero', TXT, { p: '4', t: '4' });
  let n = 0;
  const RELIC = card('Old Relic', 'Legendary Artifact', '');
  cast(t, RELIC, d => d.kind === 'confirm' ? n++ > 0 : undefined);
  check('declined: just the one', named(t, 0, 'Old Relic').length === 1 && n === 1, `${named(t, 0, 'Old Relic').length} ${n}`);
  cast(t, card('Next Relic', 'Legendary Artifact', ''), d => d.kind === 'confirm' ? true : undefined);
  const two = named(t, 0, 'Next Relic');
  check('a copy as a token, not legendary', two.length === 2 && two.filter(c => c.token).length === 1 && !/Legendary/.test(definitionFor(t.game, two.find(c => c.token)).typeLine) && /Legendary/.test(definitionFor(t.game, two.find(c => !c.token)).typeLine), two.map(c => definitionFor(t.game, c).typeLine).join(' / '));
  cast(t, card('Third Relic', 'Artifact', ''), d => d.kind === 'confirm' ? true : undefined);
  check('only once each turn', named(t, 0, 'Third Relic').length === 1 && !asked.some(d => d.kind === 'confirm'));
}

section('Runadi, Behemoth Caller');
{
  const TXT = 'Whenever you cast a creature spell with mana value 5 or greater, that creature enters with X additional +1/+1 counters on it, where X is its mana value minus 4.\nCreatures you control with three or more +1/+1 counters on them have haste.\n{T}: Add {G}.';
  const t = base(); main(t);
  perm(t, 0, 'Runadi, Behemoth Caller', 'Legendary Creature — Cat Shaman', TXT, { p: '1', t: '3' });
  const { c } = cast(t, card('Huge', 'Creature — Beast', '', { p: '6', t: '6', mana_cost: '{7}', cost: '{7}', cmc: 7 }));
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('three additional counters', on?.counters?.['+1/+1'] === 3, JSON.stringify(on?.counters));
  check('three or more counters: haste', on && cardHasKeyword(on, definitionFor(t.game, on), 'haste', t.game));
  const { c: c2 } = cast(t, card('Middle', 'Creature — Beast', '', { p: '4', t: '4', mana_cost: '{4}', cost: '{4}', cmc: 4 }));
  const m = bf(t, 0).find(x => x.instanceId === c2.instanceId);
  check('mana value 4: nothing, no haste', m && !m.counters?.['+1/+1'] && !cardHasKeyword(m, definitionFor(t.game, m), 'haste', t.game));
}

section('You Look Upon the Tarrasque');
{
  const d = supported('You Look Upon the Tarrasque', 'Instant', 'Choose one —\n• Run and Hide — Prevent all combat damage that would be dealt to you and creatures you control this turn.\n• Gather Your Courage — Target creature gets +5/+5 and gains indestructible until end of turn. All creatures your opponents control able to block that creature this turn do so.');
  check('both modes read', d.spell.supported, JSON.stringify(d.spell.reasons));
  const t = base(); main(t);
  const mine = creature(t, 0, 'Mine'), foe = creature(t, 1, 'Foe', 3, 3);
  fx(t, 'You Look Upon the Tarrasque', 'Prevent all combat damage that would be dealt to you and creatures you control this turn.');
  const x = t.game.combatPrevention.at(-1);
  check('covers you and your creatures only', combatPreventsB204A(t.game, x, { kind: 'player', targetPlayer: t.P(0) }) && combatPreventsB204A(t.game, x, { kind: 'creature', target: mine }) && !combatPreventsB204A(t.game, x, { kind: 'creature', target: foe }) && !combatPreventsB204A(t.game, x, { kind: 'player', targetPlayer: t.P(1) }));
  const atk = creature(t, 1, 'Attacker', 4, 4);
  const l0 = life(t, 0);
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId, defenderId: pid(t, 0) }], blocks: {} };
  resolveCombat(t.game, { attackerPlayerId: pid(t, 1) });
  check('the attack deals no damage to you', life(t, 0) === l0);
  fx(t, 'You Look Upon the Tarrasque', 'Target creature gets +5/+5 and gains indestructible until end of turn. All creatures your opponents control able to block that creature this turn do so.', { target0: mine.instanceId });
  check('+5/+5, lure', effectivePower(mine, definitionFor(t.game, mine), t.game) === 7 && mine.temporaryEffects.some(e => e.kind === 'lure-turn'));
}

done();
