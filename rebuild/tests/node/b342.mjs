// Card rules batch 79 (agent B): each new wording played through the real game (effects-b189B.js).
//   node tests/node/b342.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(342);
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
  const d = scryfallToDefinition(scry), id = `b189B-def-${++uid}`;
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
const isOk = (name, s) => { const gaps = supported(s).filter(x => !/^Static: (?:Unleash|Enchant |Enchanted creature gets |As long as enchanted permanent is a creature|Ferocious — If you control)/.test(x)); check(`${name}: automatic`, !gaps.length, gaps.join(' | ')); };
const ids = l => l.map(c => c.instanceId);
const pickIds = want => d => d.kind === 'choose-many' ? ids(want).filter(id => d.options.some(o => o.id === id)) : d.options?.find(o => ids(want).includes(o.id))?.id;
const find = (t, i, c) => locateCardInGame(t.game, c.instanceId);
const zone = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone || (t.game.players.some(p => has(p.deck.phasedOut || [], c)) ? 'phased' : null);
const note = () => JSON.stringify(asked.map(d => [d.kind, d.prompt, (d.options || []).map(o => o.label)]));
const oppTurn = t => { t.game.activePlayerId = t.P(1).playerId; };
const C = (name, p = 2, tough = 2, x = {}) => card(name, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), ...x });
const exileCard = (t, i, s) => { const c = mk(t, i, 'exile', s); c.ownerId = pid(t, i); return c; };
const pick = ids0 => d => d.kind === 'choose-many' ? ids0.map(c => c.instanceId).filter(id => d.options.some(o => o.id === id)) : d.options?.find(o => ids0.some(c => c.instanceId === o.id))?.id;
const byPlayer = (t, i, chosen) => d => (d.options || []).some(o => o.id === pid(t, i)) ? pid(t, i) : chosen?.(d);

section('processors: Wasteland Strangler, Ulamog\u2019s Reclaimer, Mind Raker');
{
  const WS = card('Wasteland Strangler', 'Creature — Eldrazi Processor', "Devoid (This card has no color.)\nWhen this creature enters, you may put a card an opponent owns from exile into that player's graveyard. If you do, target creature gets -3/-3 until end of turn.", { p: '3', t: '2' });
  isOk('Wasteland Strangler', WS);
  for (const take of [true, false]) {
    const t = base(); main(t); const ex = exileCard(t, 1, BEAR('Gone')); const foe = creature(t, 1, 'Foe', 5, 5);
    const c = mk(t, 0, 'battlefield', WS);
    enter(t, c, d => d.options?.some(o => o.id === ex.instanceId) ? (take ? ex.instanceId : null) : d.options?.find(o => o.id === foe.instanceId)?.id);
    check(`Strangler ${take ? 'takes the exiled card: -3/-3' : 'declined: nothing'}`, take ? (zone(t, ex) === 'graveyard' && effectivePower(foe, definitionFor(t.game, foe), t.game) === 2) : (zone(t, ex) === 'exile' && effectivePower(foe, definitionFor(t.game, foe), t.game) === 5), `${zone(t, ex)} ${effectivePower(foe, definitionFor(t.game, foe), t.game)} ${note()}`);
  }
  const UR = card("Ulamog's Reclaimer", 'Creature — Eldrazi Processor', "Devoid (This card has no color.)\nWhen this creature enters, you may put a card an opponent owns from exile into that player's graveyard. If you do, return target instant or sorcery card from your graveyard to your hand.", { p: '2', t: '5' });
  isOk("Ulamog's Reclaimer", UR);
  {
    const t = base(); main(t); const ex = exileCard(t, 1, BEAR('Gone')); const zap = mk(t, 0, 'graveyard', card('Zap', 'Instant'));
    const c = mk(t, 0, 'battlefield', UR); enter(t, c, pick([ex, zap]));
    check('Reclaimer returns the instant', zone(t, zap) === 'hand' && zone(t, ex) === 'graveyard', `${zone(t, zap)} ${zone(t, ex)} ${note()}`);
    const t2 = base(); main(t2); const zap2 = mk(t2, 0, 'graveyard', card('Zap', 'Instant'));
    enter(t2, mk(t2, 0, 'battlefield', UR), pick([zap2]));
    check('Reclaimer with nothing in exile returns nothing', zone(t2, zap2) === 'graveyard', note());
  }
  const MR = card('Mind Raker', 'Creature — Eldrazi Processor', "Devoid (This card has no color.)\nWhen this creature enters, you may put a card an opponent owns from exile into that player's graveyard. If you do, each opponent discards a card.", { p: '3', t: '3' });
  isOk('Mind Raker', MR);
  {
    const t = base(); main(t); const ex = exileCard(t, 1, BEAR('Gone')); const a = mk(t, 1, 'hand', BEAR('A')), b = mk(t, 1, 'hand', BEAR('B'));
    enter(t, mk(t, 0, 'battlefield', MR), pick([ex, b]));
    check('Mind Raker: the opponent chooses and discards', zone(t, b) === 'graveyard' && zone(t, a) === 'hand' && zone(t, ex) === 'graveyard', `${zone(t, a)} ${zone(t, b)} ${note()}`);
    const t2 = base(); main(t2); const h = mk(t2, 1, 'hand', BEAR('A'));
    enter(t2, mk(t2, 0, 'battlefield', MR));
    check('Mind Raker with nothing to process: no discard', zone(t2, h) === 'hand', note());
  }
}

section('name searches: Eradicate, Lost Legacy, Ancient Vendetta, Invasive Surgery');
{
  const E = card('Eradicate', 'Sorcery', "Exile target nonblack creature. Search its controller's graveyard, hand, and library for all cards with the same name as that creature and exile them. Then that player shuffles.", { cost: '{2}{B}{B}' });
  isOk('Eradicate', E);
  const t = base(); main(t); const a = creature(t, 1, 'Twin'), b = mk(t, 1, 'hand', BEAR('Twin')), c = mk(t, 1, 'graveyard', BEAR('Twin')), d0 = mk(t, 1, 'library', BEAR('Twin')), other = mk(t, 1, 'hand', BEAR('Else')), mine = mk(t, 0, 'hand', BEAR('Twin'));
  cast(t, E, d => d.options?.find(o => o.id === a.instanceId)?.id);
  check('Eradicate exiles every Twin of its controller, nothing else', [a, b, c, d0].every(x => zone(t, x) === 'exile') && zone(t, other) === 'hand' && zone(t, mine) === 'hand', [a, b, c, d0, other].map(x => zone(t, x)).join() + note());
  const LL = card('Lost Legacy', 'Sorcery', "Choose a nonartifact, nonland card name. Search target player's graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then draws a card for each card exiled from their hand this way.", { cost: '{1}{B}{B}' });
  isOk('Lost Legacy', LL);
  {
    const t = base(); main(t); const h = mk(t, 1, 'hand', BEAR('Twin')), g = mk(t, 1, 'graveyard', BEAR('Twin')), l = mk(t, 1, 'library', BEAR('Twin')), o = mk(t, 1, 'hand', BEAR('Else'));
    cast(t, LL, d => d.kind === 'text' ? 'Twin' : d.kind === 'choose-many' ? d.options.map(x => x.id) : d.options?.find(x => x.id === pid(t, 1))?.id);
    check('Lost Legacy exiles all three and the player draws one for the hand card', [h, g, l].every(x => zone(t, x) === 'exile') && hand(t, 1) === 2 && zone(t, o) === 'hand', `${[h, g, l].map(x => zone(t, x))} ${hand(t, 1)} ${note()}`);
    const t2 = base(); main(t2); const land = mk(t2, 1, 'hand', card('Test Isle', 'Land'));
    cast(t2, LL, d => d.kind === 'text' ? 'Test Isle' : d.kind === 'choose-many' ? d.options.map(x => x.id) : d.options?.find(x => x.id === pid(t2, 1))?.id);
    check('a land name cannot be exiled', zone(t2, land) === 'hand', note());
  }
  const AV = card('Ancient Vendetta', 'Sorcery', "Choose a card name. Search target opponent's graveyard, hand, and library for up to four cards with that name and exile them. Then that player shuffles.", { cost: '{3}{B}' });
  isOk('Ancient Vendetta', AV);
  {
    const t = base(); main(t); const five = [0, 1, 2, 3, 4].map(() => mk(t, 1, 'graveyard', BEAR('Twin')));
    cast(t, AV, d => d.kind === 'text' ? 'twin' : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(x => x.id) : d.options?.find(x => x.id === pid(t, 1))?.id);
    check('Ancient Vendetta takes at most four', five.filter(x => zone(t, x) === 'exile').length === 4, `${five.map(x => zone(t, x))} ${note()}`);
  }
  const IS = card('Invasive Surgery', 'Instant', "Counter target sorcery spell.\nDelirium — If there are four or more card types among cards in your graveyard, search the graveyard, hand, and library of that spell's controller for any number of cards with the same name as that spell, exile those cards, then that player shuffles.", { cost: '{U}' });
  isOk('Invasive Surgery', IS);
  for (const delirium of [true, false]) {
    const t = base(); main(t);
    for (const s of delirium ? [BEAR('g'), card('i', 'Instant'), card('l', 'Land'), card('a', 'Artifact')] : [BEAR('g')]) mk(t, 0, 'graveyard', s);
    oppTurn(t);
    const spell = mk(t, 1, 'hand', card('Big Draw', 'Sorcery', 'Draw two cards.', { cost: '{U}' })), copy = mk(t, 1, 'graveyard', card('Big Draw', 'Sorcery', 'Draw two cards.'));
    mana(t, 1); mana(t, 0);
    const sur = mk(t, 0, 'hand', IS);
    const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
    if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
    const r2 = t.ctl.dispatch({ type: 'play', instanceId: sur.instanceId }, t.as(0));
    settle(t, d => d.kind === 'choose-many' ? d.options.map(x => x.id) : undefined);
    check(`Invasive Surgery ${delirium ? 'with' : 'without'} delirium`, r.ok && r2.ok && zone(t, spell) === (delirium ? 'exile' : 'graveyard') && zone(t, copy) === (delirium ? 'exile' : 'graveyard'), `${r.ok} ${r2.ok || r2.error} ${zone(t, spell)} ${zone(t, copy)} ${note()}`);
  }
}

section('Grave Consequences, Noxious Vapors, Stronghold Gambit');
{
  const GC = card('Grave Consequences', 'Instant', 'Each player may exile any number of cards from their graveyard. Then each player loses 1 life for each card in their graveyard.\nDraw a card.', { cost: '{1}{B}' });
  isOk('Grave Consequences', GC);
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', BEAR('a')), b = mk(t, 1, 'graveyard', BEAR('b')), c = mk(t, 1, 'graveyard', BEAR('c'));
  const l0 = life(t), l1 = life(t, 1);
  cast(t, GC, d => d.kind === 'choose-many' ? (d.playerId === pid(t, 1) ? [b.instanceId] : []) : undefined);
  // the spell itself is still resolving, so it is not yet in the graveyard
  check('each player exiles what they choose, then loses life per card left, then you draw', zone(t, b) === 'exile' && zone(t, c) === 'graveyard' && life(t) === l0 - 1 && life(t, 1) === l1 - 1 && hand(t) === 1, `${life(t) - l0} ${life(t, 1) - l1} ${hand(t)} ${note()}`);
  const NV = card('Noxious Vapors', 'Sorcery', 'Each player reveals their hand, chooses one card of each color from it, then discards all other nonland cards.', { cost: '{1}{B}{B}' });
  isOk('Noxious Vapors', NV);
  {
    const t = base(); main(t);
    const r1 = mk(t, 1, 'hand', C('R1', 1, 1, { colors: ['R'] })), r2 = mk(t, 1, 'hand', C('R2', 1, 1, { colors: ['R'] })), art = mk(t, 1, 'hand', card('Rock', 'Artifact')), land = mk(t, 1, 'hand', card('Isle', 'Land')), g = mk(t, 1, 'hand', C('G1', 1, 1, { colors: ['G'] })), mineW = mk(t, 0, 'hand', C('W1', 1, 1, { colors: ['W'] }));
    cast(t, NV, d => d.kind === 'choose-many' ? [r2.instanceId] : d.options?.find(o => o.id === r2.instanceId)?.id);
    check('one of each colour is kept, other nonlands are discarded, lands stay', zone(t, r2) === 'hand' && zone(t, g) === 'hand' && zone(t, land) === 'hand' && zone(t, r1) === 'graveyard' && zone(t, art) === 'graveyard' && zone(t, mineW) === 'hand', [r1, r2, art, land, g, mineW].map(x => zone(t, x)).join() + note());
  }
  const SG = card('Stronghold Gambit', 'Sorcery', 'Each player chooses a card in their hand. Then each player reveals their chosen card. The owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield.', { cost: '{1}{R}' });
  isOk('Stronghold Gambit', SG);
  {
    const t = base(); main(t); const cheap = mk(t, 0, 'hand', C('Cheap', 1, 1, { cmc: 1 })), big = mk(t, 1, 'hand', C('Big', 5, 5, { cmc: 5 }));
    cast(t, SG);
    check('only the creature with the lowest mana value enters', zone(t, cheap) === 'battlefield' && zone(t, big) === 'hand', `${zone(t, cheap)} ${zone(t, big)} ${note()}`);
    const t2 = base(); main(t2); const x = mk(t2, 0, 'hand', C('X', 1, 1, { cmc: 2 })), y = mk(t2, 1, 'hand', C('Y', 1, 1, { cmc: 2 }));
    cast(t2, SG);
    check('a tie: both enter', zone(t2, x) === 'battlefield' && zone(t2, y) === 'battlefield', `${zone(t2, x)} ${zone(t2, y)}`);
  }
}

section('Animal Magnetism, Bamboozle, Sanity Grinding');
{
  const AM = card('Animal Magnetism', 'Sorcery', 'Reveal the top five cards of your library. An opponent chooses a creature card from among them. Put that card onto the battlefield and the rest into your graveyard.', { cost: '{4}{G}' });
  isOk('Animal Magnetism', AM);
  const t = base(); main(t); const cards = top(t, 0, [BEAR('one'), card('s', 'Sorcery'), BEAR('two'), card('l', 'Land'), card('i', 'Instant'), BEAR('six')]);
  cast(t, AM, d => d.playerId === pid(t, 1) ? (d.kind === 'choose-many' ? [cards[2].instanceId] : cards[2].instanceId) : undefined);
  check('the opponent\u2019s creature enters, the other four go to the graveyard, the sixth stays', zone(t, cards[2]) === 'battlefield' && [0, 1, 3, 4].every(i => zone(t, cards[i]) === 'graveyard') && inLib(t, 0, cards[5]), cards.map(x => zone(t, x)).join() + note());
  const BZ = card('Bamboozle', 'Sorcery', "Target player reveals the top four cards of their library. You choose two of those cards and put them into that player's graveyard. Put the rest on top of their library in any order.", { cost: '{2}{U}' });
  isOk('Bamboozle', BZ);
  {
    const t = base(); main(t); const c4 = top(t, 1, [BEAR('a'), BEAR('b'), BEAR('c'), BEAR('d')]);
    cast(t, BZ, d => d.kind === 'choose-many' ? [c4[0].instanceId, c4[2].instanceId] : d.options?.find(o => o.id === c4[3].instanceId)?.id ?? d.options?.find(o => o.id === pid(t, 1))?.id);
    check('two chosen go to their graveyard; the card picked is on top', zone(t, c4[0]) === 'graveyard' && zone(t, c4[2]) === 'graveyard' && lib(t, 1)[0].instanceId === c4[3].instanceId && lib(t, 1)[1].instanceId === c4[1].instanceId, c4.map(x => zone(t, x)).join() + note());
  }
  const SGr = card('Sanity Grinding', 'Sorcery', 'Chroma — Reveal the top ten cards of your library. For each blue mana symbol in the mana costs of the revealed cards, target opponent mills a card. Then put the cards you revealed this way on the bottom of your library in any order.', { cost: '{U}{U}{U}' });
  isOk('Sanity Grinding', SGr);
  {
    const t = base(); main(t); const ten = top(t, 0, [card('a', 'Sorcery', '', { cost: '{U}{U}' }), card('b', 'Instant', '', { cost: '{2}{W/U}' }), card('c', 'Sorcery', '', { cost: '{B}' }), ...Array.from({ length: 7 }, (_, i) => card(`l${i}`, 'Land'))]);
    const before = gy(t, 1).length;
    cast(t, SGr, d => d.options?.find(o => o.id === pid(t, 1))?.id);
    check('three blue symbols: the opponent mills 3; the revealed cards go to the bottom', gy(t, 1).length === before + 3 && lib(t).slice(-10).every(x => ten.some(y => y.instanceId === x.instanceId)), `${gy(t, 1).length - before}`);
  }
}

section('Descent into Madness, Juxtapose');
{
  const DM = card('Descent into Madness', 'Enchantment', 'At the beginning of your upkeep, put a despair counter on this enchantment, then each player exiles X permanents they control and/or cards from their hand, where X is the number of despair counters on this enchantment.');
  isOk('Descent into Madness', DM);
  const t = base(); main(t); const e = mk(t, 0, 'battlefield', DM); const mine = creature(t, 0, 'M'); const a = mk(t, 1, 'hand', BEAR('A')), b = creature(t, 1, 'B');
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, pick([mine, a]));
  check('one counter: each player exiles exactly one (their choice)', e.counters?.despair === 1 && zone(t, mine) === 'exile' && zone(t, a) === 'exile' && zone(t, b) === 'battlefield' && zone(t, e) === 'battlefield', `${e.counters?.despair} ${[mine, a, b].map(x => zone(t, x))} ${note()}`);
  const J = card('Juxtapose', 'Sorcery', 'You and target player exchange control of the creature you each control with the greatest mana value. Then exchange control of artifacts the same way. If two or more permanents a player controls are tied for greatest, their controller chooses one of them.', { cost: '{3}{U}' });
  isOk('Juxtapose', J);
  {
    const t = base(); main(t); const small = creature(t, 0, 'S', 1, 1, 'Creature — Bear', { cmc: 1 }), mid = creature(t, 0, 'M', 2, 2, 'Creature — Bear', { cmc: 3 }), theirs = creature(t, 1, 'T', 5, 5, 'Creature — Bear', { cmc: 5 }), rock = perm(t, 1, 'Rock', 'Artifact', '', { cmc: 2 });
    cast(t, J, d => d.options?.find(o => o.id === pid(t, 1))?.id);
    check('the biggest creatures swap; no artifact swap when only one side has one', has(bf(t, 1), mid) && has(bf(t, 0), theirs) && has(bf(t, 0), small) && has(bf(t, 1), rock), note());
  }
}

section('Powder Keg, Hellhole Flailer, Mannichi, Amplifire');
{
  const PK = card('Powder Keg', 'Artifact', 'At the beginning of your upkeep, you may put a fuse counter on this artifact.\n{T}, Sacrifice this artifact: Destroy each artifact and creature with mana value equal to the number of fuse counters on this artifact.');
  isOk('Powder Keg', PK);
  const t = base(); main(t); const keg = mk(t, 0, 'battlefield', PK); keg.counters = { fuse: 2 };
  const two = creature(t, 1, 'Two', 2, 2, 'Creature — Bear', { cmc: 2 }), three = creature(t, 1, 'Three', 2, 2, 'Creature — Bear', { cmc: 3 }), rock = perm(t, 0, 'Rock', 'Artifact', '', { cmc: 2 }), ench = perm(t, 0, 'Ench', 'Enchantment', '', { cmc: 2 });
  const r = activate(t, keg, /Destroy each artifact/);
  check('mana value 2 artifacts and creatures die, others live', r.ok && zone(t, two) === 'graveyard' && zone(t, rock) === 'graveyard' && zone(t, three) === 'battlefield' && zone(t, ench) === 'battlefield', `${r.error} ${[two, rock, three, ench].map(x => zone(t, x))}`);
  const HF = card('Hellhole Flailer', 'Creature — Ogre Warrior', 'Unleash (You may have this creature enter with a +1/+1 counter on it. It can\u2019t block as long as it has a +1/+1 counter on it.)\n{2}{B}{R}, Sacrifice this creature: It deals damage equal to its power to target player or planeswalker.', { p: '3', t: '2' });
  isOk('Hellhole Flailer', HF);
  {
    const t = base(); main(t); const f = mk(t, 0, 'battlefield', HF); f.counters = { '+1/+1': 1 }; mana(t); const l1 = life(t, 1);
    const r = activate(t, f, /deals damage equal/, d => d.options?.find(o => o.id === pid(t, 1))?.id);
    check('Flailer deals its last power (4)', r.ok && life(t, 1) === l1 - 4 && zone(t, f) === 'graveyard', `${r.error} ${life(t, 1) - l1}`);
  }
  const MA = card('Mannichi, the Fevered Dream', 'Legendary Creature — Spirit', "{1}{R}: Switch each creature's power and toughness until end of turn.", { p: '1', t: '3' });
  isOk('Mannichi', MA);
  {
    const t = base(); main(t); const m = mk(t, 0, 'battlefield', MA), f = creature(t, 1, 'F', 4, 1); mana(t);
    activate(t, m, /Switch/);
    check('every creature is switched', effectivePower(f, definitionFor(t.game, f), t.game) === 1 && effectiveToughness(m, definitionFor(t.game, m), t.game) === 1, `${effectivePower(f, definitionFor(t.game, f), t.game)}`);
  }
  const AF = card('Amplifire', 'Creature — Elemental', "At the beginning of your upkeep, reveal cards from the top of your library until you reveal a creature card. Until your next turn, this creature's base power becomes twice that card's power and its base toughness becomes twice that card's toughness. Put the revealed cards on the bottom of your library in a random order.", { p: '1', t: '1' });
  isOk('Amplifire', AF);
  {
    const t = base(); main(t); const a = mk(t, 0, 'battlefield', AF); const two = top(t, 0, [card('x', 'Instant'), C('Big', 3, 4)]);
    fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check('base 6/8; both revealed cards on the bottom', effectivePower(a, definitionFor(t.game, a), t.game) === 6 && effectiveToughness(a, definitionFor(t.game, a), t.game) === 8 && lib(t).slice(-2).every(x => two.some(y => y.instanceId === x.instanceId)), `${effectivePower(a, definitionFor(t.game, a), t.game)}/${effectiveToughness(a, definitionFor(t.game, a), t.game)}`);
  }
}

section('Moonring Mirror, Crypt Lurker, The Promise of Kahless');
{
  const MM = card('Moonring Mirror', 'Artifact', 'Whenever you draw a card, exile the top card of your library face down.\nAt the beginning of your upkeep, you may exile all cards from your hand face down. If you do, put all other cards you own exiled with this artifact into your hand.');
  isOk('Moonring Mirror', MM);
  const t = base(); main(t); const m = mk(t, 0, 'battlefield', MM); const [next] = top(t, 0, [BEAR('Saved')]); const h = mk(t, 0, 'hand', BEAR('InHand'));
  fire(t, { type: 'draw', playerId: pid(t, 0), controllerId: pid(t, 0), sourceId: h.instanceId });
  check('the draw trigger exiles the top card with the Mirror', zone(t, next) === 'exile', zone(t, next));
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => d.options?.find(o => o.id === 'yes')?.id);
  check('yes: hand exiled, the earlier card comes back', zone(t, h) === 'exile' && zone(t, next) === 'hand', `${zone(t, h)} ${zone(t, next)} ${note()}`);
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => d.options?.find(o => o.id === 'yes')?.id);
  check('next time the card exiled last time returns', zone(t, h) === 'hand' && zone(t, next) === 'exile', `${zone(t, h)} ${zone(t, next)}`);
  const CL = card('Crypt Lurker', 'Creature — Horror', 'When this creature enters, you may sacrifice a creature or discard a creature card. If you do, draw a card.', { p: '3', t: '4' });
  isOk('Crypt Lurker', CL);
  {
    const t = base(); main(t); const g = mk(t, 0, 'hand', BEAR('G'));
    enter(t, mk(t, 0, 'battlefield', CL), pick([g]));
    check('discard a creature card, draw one', zone(t, g) === 'graveyard' && hand(t) === 1, `${zone(t, g)} ${hand(t)}`);
    const t2 = base(); main(t2); const g2 = mk(t2, 0, 'hand', BEAR('G'));
    enter(t2, mk(t2, 0, 'battlefield', CL), d => d.options?.some(o => o.id === g2.instanceId) ? null : undefined);
    check('declined: no draw', zone(t2, g2) === 'hand' && hand(t2) === 1, `${hand(t2)}`);
  }
  const PK = card('The Promise of Kahless', 'Sorcery', 'You may sacrifice a Klingon or Warrior. If you do, return all other Klingon and Warrior creature cards from your graveyard to the battlefield.', { cost: '{4}{B}' });
  isOk('The Promise of Kahless', PK);
  {
    const t = base(); main(t); const s = creature(t, 0, 'Sac', 2, 2, 'Creature — Human Warrior'); const k = mk(t, 0, 'graveyard', card('Kl', 'Creature — Klingon', '', { p: '1', t: '1' })), e = mk(t, 0, 'graveyard', card('El', 'Creature — Elf', '', { p: '1', t: '1' }));
    cast(t, PK, pick([s]));
    check('the others return, not the one sacrificed, not the Elf', zone(t, s) === 'graveyard' && zone(t, k) === 'battlefield' && zone(t, e) === 'graveyard', [s, k, e].map(x => zone(t, x)).join() + note());
  }
}

section('Wolf of Devil\u2019s Breach, Seizures, Nature\u2019s Wrath');
{
  const WD = card('Wolf of Devil\u2019s Breach', 'Creature — Elemental Wolf', 'Whenever this creature attacks, you may pay {1}{R} and discard a card. If you do, this creature deals damage to target creature or planeswalker equal to the discarded card\u2019s mana value.', { p: '5', t: '5' });
  isOk('Wolf of Devil\u2019s Breach', WD);
  for (const pay of [true, false]) {
    const t = base(); main(t); const w = mk(t, 0, 'battlefield', WD), foe = creature(t, 1, 'F', 9, 9); const h = mk(t, 0, 'hand', card('Four', 'Sorcery', '', { cmc: 4 })); mana(t);
    fire(t, { type: 'attacks', sourceId: w.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1), attackers: [w.instanceId] }, d => d.options?.some(o => o.id === 'pay') ? (pay ? 'pay' : 'no') : d.options?.find(o => [foe.instanceId, h.instanceId].includes(o.id))?.id);
    check(`Wolf ${pay ? 'pays: discard, 4 damage' : 'declines: nothing'}`, pay ? (zone(t, h) === 'graveyard' && foe.damageMarked === 4) : (zone(t, h) === 'hand' && !foe.damageMarked), `${zone(t, h)} ${foe.damageMarked} ${note()}`);
  }
  {
    const t = base(); main(t); const w = mk(t, 0, 'battlefield', WD); creature(t, 1, 'F', 9, 9); mana(t);
    fire(t, { type: 'attacks', sourceId: w.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1), attackers: [w.instanceId] });
    check('with no card in hand nothing is asked to be paid', !asked.some(d => d.options?.some(o => o.id === 'pay')), note());
  }
  const SZ = card('Seizures', 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature becomes tapped, this Aura deals 3 damage to that creature\u2019s controller unless that player pays {3}.');
  isOk('Seizures', SZ);
  for (const pay of [false, true]) {
    const t = base(); main(t); const foe = creature(t, 1, 'F'); const a = mk(t, 0, 'battlefield', SZ); a.attachedTo = foe.instanceId; mana(t, 1); const l0 = life(t), l1 = life(t, 1);
    fire(t, { type: 'tapped', sourceId: foe.instanceId, controllerId: pid(t, 1) }, d => d.options?.some(o => o.id === 'pay') ? (pay ? 'pay' : 'no') : undefined);
    check(`Seizures ${pay ? 'paid: no damage' : 'unpaid: 3 to the creature\u2019s controller'}`, life(t, 1) === l1 - (pay ? 0 : 3) && life(t) === l0, `${life(t, 1) - l1} ${note()}`);
  }
  const NW = card("Nature's Wrath", 'Enchantment', "At the beginning of your upkeep, sacrifice this enchantment unless you pay {G}.\nWhenever a player puts an Island or blue permanent onto the battlefield, that player sacrifices an Island or blue permanent of their choice.\nWhenever a player puts a Swamp or black permanent onto the battlefield, that player sacrifices a Swamp or black permanent of their choice.");
  {
    const t = base(); main(t); perm(t, 0, "Nature's Wrath", 'Enchantment', NW.oracle_text);
    const isle = perm(t, 1, 'Test Isle', 'Basic Land — Island', ''), blue = creature(t, 1, 'Blue', 2, 2, 'Creature — Bear', { colors: ['U'] }), red = creature(t, 1, 'Red', 2, 2, 'Creature — Bear', { colors: ['R'] });
    fire(t, { type: 'enters-battlefield', sourceId: blue.instanceId, controllerId: pid(t, 1), ownerId: pid(t, 1), typeLine: 'Creature — Bear', definitionId: blue.definitionId }, pick([isle]));
    check('a blue creature enters: its controller sacrifices an Island or blue permanent (their pick)', zone(t, isle) === 'graveyard' && zone(t, blue) === 'battlefield' && zone(t, red) === 'battlefield', `${zone(t, isle)} ${zone(t, blue)} ${note()}`);
    const before = bf(t, 1).length;
    fire(t, { type: 'enters-battlefield', sourceId: red.instanceId, controllerId: pid(t, 1), ownerId: pid(t, 1), typeLine: 'Creature — Bear', definitionId: red.definitionId });
    check('a red creature entering does nothing', bf(t, 1).length === before, note());
  }
}

section('Sandstalker Moloch, Historian\u2019s Wisdom, Dragon Grip');
{
  const SM = card('Sandstalker Moloch', 'Creature — Lizard', 'Flash\nWhen this creature enters, if an opponent cast a blue and/or black spell this turn, look at the top four cards of your library. You may reveal a permanent card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.', { p: '4', t: '3' });
  isOk('Sandstalker Moloch', SM);
  for (const cols of [['U'], ['R']]) {
    const t = base(); main(t); t.P(1).counters = { ...(t.P(1).counters || {}), castThisTurn: [{ typeLine: 'Instant', colors: cols }] }; const four = top(t, 0, [BEAR('p'), card('i', 'Instant'), card('j', 'Instant'), card('k', 'Instant')]);
    enter(t, mk(t, 0, 'battlefield', SM), pick([four[0]]));
    check(`Moloch after an opponent\u2019s ${cols} spell`, zone(t, four[0]) === (cols[0] === 'U' ? 'hand' : 'remainingLibrary'), `${zone(t, four[0])} ${note()}`);
  }
  const HW = card("Historian's Wisdom", 'Enchantment — Aura', 'Enchant artifact or creature\nWhen this Aura enters, if enchanted permanent is a creature with the greatest power among creatures on the battlefield, draw a card.\nAs long as enchanted permanent is a creature, it gets +2/+1.');
  isOk("Historian's Wisdom", HW);
  for (const big of [true, false]) {
    const t = base(); main(t); const mine = creature(t, 0, 'M', 3, 3); if (!big) creature(t, 1, 'B', 9, 9);
    const { c } = cast(t, HW, d => d.options?.find(o => o.id === mine.instanceId)?.id);
    check(`Wisdom: ${big ? 'greatest power draws' : 'not greatest: no draw'}; +2/+1 applies`, hand(t) === (big ? 1 : 0) && effectivePower(mine, definitionFor(t.game, mine), t.game) === 5 && effectiveToughness(mine, definitionFor(t.game, mine), t.game) === 4, `${hand(t)} ${effectivePower(mine, definitionFor(t.game, mine), t.game)} ${zone(t, c)} ${note()}`);
  }
  const DG = card('Dragon Grip', 'Enchantment — Aura', 'Ferocious — If you control a creature with power 4 or greater, you may cast this spell as though it had flash.\nEnchant creature\nEnchanted creature gets +2/+0 and has first strike.');
  isOk('Dragon Grip', DG);
  for (const big of [true, false]) {
    const t = base(); oppTurn(t); t.game.phase = 'precombat-main'; const m = creature(t, 0, 'M', big ? 4 : 3, 4); const c = mk(t, 0, 'hand', { ...DG, mana_cost: '{2}{R}' }); mana(t);
    t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    if (r.ok) settle(t, d => d.options?.find(o => o.id === m.instanceId)?.id);
    check(`Dragon Grip on the opponent\u2019s turn ${big ? 'with' : 'without'} ferocious`, r.ok === big && (!big || (effectivePower(m, definitionFor(t.game, m), t.game) === 6 && cardHasKeyword(m, definitionFor(t.game, m), 'first strike', t.game))), `${r.ok} ${r.error}`);
  }
}

section('Infectious Rage, Reins of the Vinesteed, Zealot il-Vec');
{
  const IR = card('Infectious Rage', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/-1.\nWhen enchanted creature dies, choose a creature at random this Aura can enchant. Return this card to the battlefield attached to that creature.');
  isOk('Infectious Rage', IR);
  const t = base(); main(t); const host = creature(t, 1, 'Host'), next = creature(t, 1, 'Next', 3, 3), pro = creature(t, 1, 'Pro', 3, 3, 'Creature — Bear', { text: 'Protection from red' });
  const a = mk(t, 0, 'battlefield', { ...IR, colors: ['R'] }); a.attachedTo = host.instanceId;
  die(t, host);
  check('returns attached to a creature it can enchant (not the pro-red one)', zone(t, a) === 'battlefield' && live(t, a).attachedTo === next.instanceId && zone(t, pro) === 'battlefield', `${zone(t, a)} ${live(t, a)?.attachedTo} ${note()}`);
  check('+2/-1 applies', effectivePower(next, definitionFor(t.game, next), t.game) === 5 && effectiveToughness(next, definitionFor(t.game, next), t.game) === 2, `${effectivePower(next, definitionFor(t.game, next), t.game)}`);
  const RV = card('Reins of the Vinesteed', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.\nWhen enchanted creature dies, you may return this card from your graveyard to the battlefield attached to a creature that shares a creature type with that creature.');
  isOk('Reins of the Vinesteed', RV);
  {
    const t = base(); main(t); const host = creature(t, 0, 'Host', 2, 2, 'Creature — Elf'), elf = creature(t, 0, 'Elf2', 1, 1, 'Creature — Elf Druid'), bear = creature(t, 0, 'Bear2');
    const a = mk(t, 0, 'battlefield', RV); a.attachedTo = host.instanceId;
    die(t, host, pick([elf]));
    check('returns onto the Elf; the Bear is not offered', zone(t, a) === 'battlefield' && live(t, a).attachedTo === elf.instanceId && effectivePower(elf, definitionFor(t.game, elf), t.game) === 3 && !asked.some(d => (d.options || []).some(o => o.id === bear.instanceId)), `${zone(t, a)} ${note()}`);
  }
  const ZV = card('Zealot il-Vec', 'Creature — Human Rebel', 'Shadow (This creature can block or be blocked by only creatures with shadow.)\nWhenever this creature attacks and isn\'t blocked, you may have it deal 1 damage to target creature. If you do, prevent all combat damage this creature would deal this turn.', { p: '1', t: '1' });
  isOk('Zealot il-Vec', ZV);
  for (const yes of [true, false]) {
    const t = base(); main(t); const z = mk(t, 0, 'battlefield', ZV), foe = creature(t, 1, 'F', 2, 3);
    fire(t, { type: 'unblocked', sourceId: z.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1), attackers: [z.instanceId] }, d => d.options?.some(o => o.id === 'yes') ? (yes ? 'yes' : 'no') : d.kind === 'confirm' ? yes : d.options?.find(o => o.id === foe.instanceId)?.id);
    check(`Zealot ${yes ? 'pings and its combat damage is prevented' : 'declines'}`, (foe.damageMarked || 0) === (yes ? 1 : 0) && new RegExp(`"${z.instanceId}"`).test(JSON.stringify(Object.entries(t.game).filter(([k]) => /prevent/i.test(k)))) === yes, `${foe.damageMarked} ${note()} ${Object.keys(t.game).filter(k => /prevent/i.test(k))}`);
  }
}

section('Ajani\u2019s Aid and Agency Outfitter');
{
  const AA = card('Ajani\u2019s Aid', 'Enchantment', 'When this enchantment enters, you may search your library and/or graveyard for a card named Ajani, Valiant Protector, reveal it, and put it into your hand. If you search your library this way, shuffle.\nSacrifice this enchantment: Prevent all combat damage a creature of your choice would deal this turn.');
  isOk('Ajani\u2019s Aid', AA);
  const t = base(); main(t); const aj = mk(t, 0, 'graveyard', card('Ajani, Valiant Protector', 'Legendary Planeswalker — Ajani')); const a = mk(t, 0, 'battlefield', AA);
  enter(t, a, pick([aj]));
  check('the named card comes to hand', zone(t, aj) === 'hand', `${zone(t, aj)} ${note()}`);
  const foe = creature(t, 1, 'F', 4, 4); const r = activate(t, a, /Prevent all combat damage/, pick([foe]));
  check('sacrificed: the chosen creature\u2019s combat damage is prevented', r.ok && zone(t, a) === 'graveyard' && JSON.stringify(Object.entries(t.game).filter(([k]) => /prevent/i.test(k))).includes(foe.instanceId), `${r.error} ${note()}`);
  const AO = card('Agency Outfitter', 'Creature — Sphinx Detective', 'Flying\nWhen this creature enters, you may search your graveyard, hand and/or library for a card named Magnifying Glass and/or a card named Thinking Cap and put them onto the battlefield. If you search your library this way, shuffle.', { p: '4', t: '3' });
  isOk('Agency Outfitter', AO);
  {
    const t = base(); main(t); const g = mk(t, 0, 'library', card('Magnifying Glass', 'Artifact — Equipment')), c = mk(t, 0, 'hand', card('Thinking Cap', 'Artifact — Equipment'));
    enter(t, mk(t, 0, 'battlefield', AO), pick([g, c]));
    check('both enter', zone(t, g) === 'battlefield' && zone(t, c) === 'battlefield', `${zone(t, g)} ${zone(t, c)} ${note()}`);
  }
}

done();
