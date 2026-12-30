// Phase 14 batch 83 (agent C): popular cards still by hand, played through the engine.   node tests/node/b355.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(355);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
import { castOptions, modeCost } from '../../src/game/casting.js';
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b193C-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    if (t.game.winner) break;
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const pickId = c => d => (d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && r.legal);
// fixtures (printed card data)
const REAL = {
  "Tombstone, Career Criminal": {"name": "Tombstone, Career Criminal", "mana_cost": "{2}{B}", "type_line": "Legendary Creature — Human Villain", "oracle_text": "When Tombstone enters, return target Villain card from your graveyard to your hand.\nVillain spells you cast cost {1} less to cast.", "colors": ["B"], "keywords": [], "power": "2", "toughness": "2", "cmc": 3.0, "layout": "normal"},
  "Howling Moon": {"name": "Howling Moon", "mana_cost": "{2}{G}", "type_line": "Enchantment", "oracle_text": "At the beginning of combat on your turn, target Wolf or Werewolf you control gets +2/+2 until end of turn.\nWhenever an opponent casts their second spell each turn, create a 2/2 green Wolf creature token.", "colors": ["G"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Jace, Memory Adept": {"name": "Jace, Memory Adept", "mana_cost": "{3}{U}{U}", "type_line": "Legendary Planeswalker — Jace", "oracle_text": "+1: Draw a card. Target player mills a card.\n0: Target player mills ten cards.\n−7: Any number of target players each draw twenty cards.", "colors": ["U"], "keywords": ["Mill"], "loyalty": "4", "cmc": 5.0, "layout": "normal"},
  "Wheel and Deal": {"name": "Wheel and Deal", "mana_cost": "{3}{U}", "type_line": "Instant", "oracle_text": "Any number of target opponents each discard their hands, then draw seven cards.\nDraw a card.", "colors": ["U"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Rush of Inspiration // Crackling Falls": {"name": "Rush of Inspiration // Crackling Falls", "type_line": "Instant // Land", "keywords": [], "cmc": 3.0, "layout": "modal_dfc", "card_faces": [{"object": "card_face", "name": "Rush of Inspiration", "mana_cost": "{1}{U/R}{U/R}", "type_line": "Instant", "oracle_text": "Draw two cards. Then discard a card at random unless you pay {E}{E} (two energy counters).", "colors": ["R", "U"], "flavor_text": "\"Insight is like a waterfall—near-limitless power, but only if properly harnessed.\"\n—Saheeli Rai", "artist": "Jorge Jacinto", "artist_id": "05a3ac12-b25d-48e2-af5e-8a299fd3da14", "illustration_id": "c6975e8c-abb7-4eca-9660-d8da6b5d7478", "image_uris": {"small": "https://cards.scryfall.io/small/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "normal": "https://cards.scryfall.io/normal/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "large": "https://cards.scryfall.io/large/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "png": "https://cards.scryfall.io/png/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.png?1783911226", "art_crop": "https://cards.scryfall.io/art_crop/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "border_crop": "https://cards.scryfall.io/border_crop/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "thumb": "https://cards.scryfall.io/thumb/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "grid": "https://cards.scryfall.io/grid/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "display": "https://cards.scryfall.io/display/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "art": "https://cards.scryfall.io/art/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "crop": "https://cards.scryfall.io/crop/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "jpeg": "https://cards.scryfall.io/normal/front/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226"}}, {"object": "card_face", "name": "Crackling Falls", "mana_cost": "", "type_line": "Land", "oracle_text": "This land enters tapped.\n{T}: Add {U} or {R}.", "colors": [], "flavor_text": "In the wilds beyond Ghirapur, raw magical energy permeates the landscape.", "artist": "Jorge Jacinto", "artist_id": "05a3ac12-b25d-48e2-af5e-8a299fd3da14", "illustration_id": "e8d9d81f-5602-4436-9cc5-5fd74a83d6a4", "image_uris": {"small": "https://cards.scryfall.io/small/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "normal": "https://cards.scryfall.io/normal/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "large": "https://cards.scryfall.io/large/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "png": "https://cards.scryfall.io/png/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.png?1783911226", "art_crop": "https://cards.scryfall.io/art_crop/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "border_crop": "https://cards.scryfall.io/border_crop/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226", "thumb": "https://cards.scryfall.io/thumb/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "grid": "https://cards.scryfall.io/grid/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "display": "https://cards.scryfall.io/display/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "art": "https://cards.scryfall.io/art/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "crop": "https://cards.scryfall.io/crop/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.webp?1783911226", "jpeg": "https://cards.scryfall.io/normal/back/7/0/70a25a3a-c12a-49d3-8a91-a108dfa9d3c5.jpg?1783911226"}}]},
  "Roar of Resistance": {"name": "Roar of Resistance", "mana_cost": "{1}{R}", "type_line": "Enchantment", "oracle_text": "Creature tokens you control have haste.\nWhenever one or more creatures attack, you may pay {1}{R}. If you do, creatures attacking your opponents and/or planeswalkers they control get +2/+0 until end of turn.", "colors": ["R"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Morningtide's Light": {"name": "Morningtide's Light", "mana_cost": "{3}{W}", "type_line": "Sorcery", "oracle_text": "Exile any number of target creatures. At the beginning of the next end step, return those cards to the battlefield tapped under their owners' control.\nUntil your next turn, prevent all damage that would be dealt to you.\nExile Morningtide's Light.", "colors": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Gaea's Blessing": {"name": "Gaea's Blessing", "mana_cost": "{1}{G}", "type_line": "Sorcery", "oracle_text": "Target player shuffles up to three target cards from their graveyard into their library.\nDraw a card.\nWhen this card is put into your graveyard from your library, shuffle your graveyard into your library.", "colors": ["G"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Horde of Notions": {"name": "Horde of Notions", "mana_cost": "{W}{U}{B}{R}{G}", "type_line": "Legendary Creature — Elemental", "oracle_text": "Vigilance, trample, haste\n{W}{U}{B}{R}{G}: You may play target Elemental card from your graveyard without paying its mana cost.", "colors": ["B", "G", "R", "U", "W"], "keywords": ["Vigilance", "Haste", "Trample"], "power": "5", "toughness": "5", "cmc": 5.0, "layout": "normal"},
  "Deep-Sea Kraken": {"name": "Deep-Sea Kraken", "mana_cost": "{7}{U}{U}{U}", "type_line": "Creature — Kraken", "oracle_text": "This creature can't be blocked.\nSuspend 9—{2}{U} (Rather than cast this card from your hand, you may pay {2}{U} and exile it with nine time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost. It has haste.)\nWhenever an opponent casts a spell, if this card is suspended, remove a time counter from it.", "colors": ["U"], "keywords": ["Suspend"], "power": "6", "toughness": "6", "cmc": 10.0, "layout": "normal"},
  "Ramses, Assassin Lord": {"name": "Ramses, Assassin Lord", "mana_cost": "{2}{U}{B}", "type_line": "Legendary Creature — Human Assassin", "oracle_text": "Deathtouch\nOther Assassins you control get +1/+1.\nWhenever a player loses the game, if they were attacked this turn by an Assassin you controlled, you win the game.", "colors": ["B", "U"], "keywords": ["Deathtouch"], "power": "4", "toughness": "4", "cmc": 4.0, "layout": "normal"},
  "Sadistic Shell Game": {"name": "Sadistic Shell Game", "mana_cost": "{4}{B}", "type_line": "Sorcery", "oracle_text": "Starting with the next opponent in turn order, each player chooses a creature you don't control. Destroy the chosen creatures.", "colors": ["B"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Make an Example": {"name": "Make an Example", "mana_cost": "{3}{B}", "type_line": "Sorcery", "oracle_text": "Each opponent separates the creatures they control into two piles. For each opponent, you choose one of their piles. Each opponent sacrifices the creatures in their chosen pile. (Piles can be empty.)", "colors": ["B"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Killing Wave": {"name": "Killing Wave", "mana_cost": "{X}{B}", "type_line": "Sorcery", "oracle_text": "For each creature, its controller sacrifices it unless they pay X life.", "colors": ["B"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "Mirrorform": {"name": "Mirrorform", "mana_cost": "{4}{U}{U}", "type_line": "Instant", "oracle_text": "Each nonland permanent you control becomes a copy of target non-Aura permanent.", "colors": ["U"], "keywords": [], "cmc": 6.0, "layout": "normal"},
  "Reconstruct History": {"name": "Reconstruct History", "mana_cost": "{2}{R}{W}", "type_line": "Sorcery", "oracle_text": "Return up to one target artifact card, up to one target enchantment card, up to one target instant card, up to one target sorcery card, and up to one target planeswalker card from your graveyard to your hand.\nExile Reconstruct History.", "colors": ["R", "W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Rush of Dread": {"name": "Rush of Dread", "mana_cost": "{1}{B}{B}", "type_line": "Sorcery", "oracle_text": "Spree (Choose one or more additional costs.)\n+ {1} — Target opponent sacrifices half the creatures they control of their choice, rounded up.\n+ {2} — Target opponent discards half the cards in their hand, rounded up.\n+ {2} — Target opponent loses half their life, rounded up.", "colors": ["B"], "keywords": ["Spree"], "cmc": 3.0, "layout": "normal"},
  "Green Sun's Twilight": {"name": "Green Sun's Twilight", "mana_cost": "{X}{G}", "type_line": "Sorcery", "oracle_text": "Reveal the top X plus one cards of your library. Choose a creature card and/or a land card from among them. Put those cards into your hand and the rest on the bottom of your library in a random order. If X is 5 or more, instead put the chosen cards onto the battlefield or into your hand and the rest on the bottom of your library in a random order.", "colors": ["G"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  "Liliana, Waker of the Dead": {"name": "Liliana, Waker of the Dead", "mana_cost": "{2}{B}{B}", "type_line": "Legendary Planeswalker — Liliana", "oracle_text": "+1: Each player discards a card. Each opponent who can't loses 3 life.\n−3: Target creature gets -X/-X until end of turn, where X is the number of cards in your graveyard.\n−7: You get an emblem with \"At the beginning of combat on your turn, put target creature card from a graveyard onto the battlefield under your control. It gains haste.\"", "colors": ["B"], "keywords": [], "loyalty": "4", "cmc": 4.0, "layout": "normal"},
  "Jace, Unraveler of Secrets": {"name": "Jace, Unraveler of Secrets", "mana_cost": "{3}{U}{U}", "type_line": "Legendary Planeswalker — Jace", "oracle_text": "+1: Scry 1, then draw a card.\n−2: Return target creature to its owner's hand.\n−8: You get an emblem with \"Whenever an opponent casts their first spell each turn, counter that spell.\"", "colors": ["U"], "keywords": ["Scry"], "loyalty": "5", "cmc": 5.0, "layout": "normal"},
};
// end fixtures
/** The printed card (oracle data), as a new object. */
const real = (name, x = {}) => ({ id: `y${++uid}`, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, ...structuredClone(REAL[name]), color_identity: [], ...x });
const put = (t, i, name, zone = 'battlefield') => mk(t, i, zone, real(name));
const auto = name => { const u = supported(real(name)).unsupported.filter(x => !(/^Static/.test(x) && (/Instant|Sorcery/.test(REAL[name].type_line || '') || /^Static: (?:Villain spells you cast|Other Assassins you control|This creature can't be blocked|Suspend )/.test(x)))); /* those static lines are played below */ check(`${name}: automatic`, !u.length, u.join(' | ')); };
const castC = (t, c, pick) => { mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else console.log(`cast: ${r.error}`); return r; };
const castReal = (t, name, pick) => { const c = put(t, 0, name, 'hand'); castC(t, c, pick); return c; };
const opt = (t, c) => d => (d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const libc = (t, i, ...specs) => top(t, i, specs);
const grave = (t, i, s) => mk(t, i, 'graveyard', s);

section('automatic in the audit');
for (const n of Object.keys(REAL)) auto(n);

section('Tombstone: only a Villain card comes back');
{
  const t = base(); main(t);
  const villain = grave(t, 0, card('Goon', 'Creature — Human Villain', '', { p: '1', t: '1' })), other = grave(t, 0, BEAR('Cub'));
  const c = put(t, 0, 'Tombstone, Career Criminal'); enter(t, c);
  check('the Villain returns', zoneOf(t, villain) === 'hand' && zoneOf(t, other) === 'graveyard');
  const q = asked.find(d => /Villain/.test(d.prompt || ''));
  check('the other card was never offered', !q || !q.options.some(o => o.id === other.instanceId));
}
section('Howling Moon: only a Wolf or Werewolf');
{
  const t = base(); main(t);
  const wolf = creature(t, 0, 'Pup', 2, 2, 'Creature — Wolf'), bear = creature(t, 0, 'Cub'), theirs = creature(t, 1, 'Howler', 2, 2, 'Creature — Werewolf');
  const moon = put(t, 0, 'Howling Moon');
  t.game.phase = 'begin-combat';
  fire(t, { type: 'begin-combat', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('the Wolf gets +2/+2', effectivePower(wolf, definitionFor(t.game, wolf), t.game) === 4, `${effectivePower(wolf, definitionFor(t.game, wolf), t.game)} ${moon && asked.length}`);
  check('the Bear and the opposing Werewolf do not', effectivePower(bear, definitionFor(t.game, bear), t.game) === 2 && effectivePower(theirs, definitionFor(t.game, theirs), t.game) === 2);
}
section('Jace, Memory Adept and Wheel and Deal: any number of players');
{
  const t = base(); main(t);
  const jace = put(t, 0, 'Jace, Memory Adept'); jace.counters = { loyalty: 9 };
  const h0 = hand(t, 0), h1 = hand(t, 1);
  const r = activate(t, jace, /twenty/, d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined));
  check('activated', r.ok, r.error);
  check('the chosen player draws twenty, the other none', hand(t, 1) === h1 + 20 && hand(t, 0) === h0, `${hand(t, 0)} ${hand(t, 1)}`);
}
{
  const t = base(); main(t);
  const junk = [mk(t, 1, 'hand', BEAR('J1')), mk(t, 1, 'hand', BEAR('J2'))], keep = mk(t, 0, 'hand', BEAR('Mine'));
  castReal(t, 'Wheel and Deal', d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined));
  check('their hand is replaced by seven', junk.every(c => zoneOf(t, c) === 'graveyard') && hand(t, 1) === 7, `${hand(t, 1)}`);
  check('you keep your hand and draw one', zoneOf(t, keep) === 'hand' && hand(t, 0) === 2, `${hand(t, 0)}`);
}
section('Rush of Inspiration: pay two energy or discard at random');
for (const pay of [true, false]) {
  const t = base(); main(t); t.P(0).counters = { energy: 2 };
  castReal(t, 'Rush of Inspiration // Crackling Falls', d => (d.kind === 'confirm' ? pay : d.options?.some(o => /pay/i.test(o.label || '')) ? d.options[pay ? 0 : 1].id : undefined));
  check(pay ? 'paid: both cards kept' : 'not paid: one card discarded at random', hand(t, 0) === (pay ? 2 : 1) && Number(t.P(0).counters.energy) === (pay ? 0 : 2), `hand ${hand(t, 0)} energy ${t.P(0).counters.energy} ${JSON.stringify(asked.map(d => [d.kind, d.prompt]))}`);
}
section('Roar of Resistance: attackers of your opponents get +2/+0');
{
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const a = creature(t, 1, 'Raider'), b = creature(t, 1, 'Turncoat');
  put(t, 0, 'Roar of Resistance'); mana(t);
  t.game.activePlayerId = pid(t, 1);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 2) }, { instanceId: b.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: {} };
  fire(t, { type: 'attackers-declared', controllerId: pid(t, 1), attackers: [a.instanceId, b.instanceId], defenders: [pid(t, 2), pid(t, 0)] });
  check('the one attacking your opponent gets +2/+0', effectivePower(a, definitionFor(t.game, a), t.game) === 4, `${effectivePower(a, definitionFor(t.game, a), t.game)} ${JSON.stringify(asked.map(d => [d.kind, d.prompt]))}`);
  check('the one attacking you does not', effectivePower(b, definitionFor(t.game, b), t.game) === 2);
}
section("Morningtide's Light: damage to you is prevented until your next turn");
{
  const t = base(); main(t);
  const theirs = creature(t, 1, 'Cub');
  const c = put(t, 0, "Morningtide's Light", 'hand'); castC(t, c, d => (d.kind === 'choose-many' ? [theirs.instanceId] : undefined));
  check('the creature is exiled, the spell exiles itself', zoneOf(t, theirs) === 'exile' && zoneOf(t, c) === 'exile', `${zoneOf(t, theirs)} ${zoneOf(t, c)}`);
  const l = life(t, 0), l1 = life(t, 1);
  applyEffects(t.game, pid(t, 1), comp('This creature deals 3 damage to each opponent.').effects, { sourceId: null });
  check('no damage to you', life(t, 0) === l, `${l} -> ${life(t, 0)} ${l1}`);
}
section("Gaea's Blessing: the spell, and the milled card shuffles the graveyard back");
{
  const t = base(); main(t);
  const old = grave(t, 0, BEAR('Old'));
  const [c] = libc(t, 0, real("Gaea's Blessing"));
  const r = comp('Mill a card.'); const events = [];
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, onEvent: e => { events.push(e); queueTriggers(t.game, e); } }); settle(t);
  check('the graveyard is shuffled into the library', inLib(t, 0, old) && inLib(t, 0, c), `${zoneOf(t, old)} ${zoneOf(t, c)} ${events.map(e => e.type)}`);
}
section('Horde of Notions: an Elemental card only');
{
  const t = base(); main(t);
  const el = grave(t, 0, card('Spark', 'Creature — Elemental', '', { p: '1', t: '1', cost: '{1}' })), bear = grave(t, 0, BEAR('Cub'));
  const h = put(t, 0, 'Horde of Notions'); mana(t);
  const r = activate(t, h, /Elemental/, opt(t, el));
  check('activated', r.ok, r.error);
  check('the Elemental was cast; the Bear was not offered', zoneOf(t, el) === 'battlefield' && zoneOf(t, bear) === 'graveyard' && !asked.some(d => d.options?.some(o => o.id === bear.instanceId)), `${zoneOf(t, el)}`);
}
section('Deep-Sea Kraken: a suspended Kraken loses a time counter when an opponent casts');
{
  const t = base(); main(t);
  const k = put(t, 0, 'Deep-Sea Kraken', 'exile'); k.suspended = true; k.counters = { time: 3 };
  fire(t, { type: 'spell-cast', controllerId: pid(t, 1), playerId: pid(t, 1), sourceId: 'x', typeLine: 'Instant' });
  check('one counter removed', live(t, k).counters.time === 2, `${live(t, k).counters.time}`);
  fire(t, { type: 'spell-cast', controllerId: pid(t, 0), playerId: pid(t, 0), sourceId: 'y', typeLine: 'Instant' });
  check('your own spell removes none', live(t, k).counters.time === 2);
}
section('Ramses: a player your Assassins attacked loses, you win');
for (const assassin of [true, false]) {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const a = creature(t, 0, 'Blade', 2, 2, assassin ? 'Creature — Human Assassin' : 'Creature — Human Rogue');
  put(t, 0, 'Ramses, Assassin Lord'); main(t);
  attack(t, [a]);
  t.P(1).eliminated = true;
  fire(t, { type: 'player-lost', playerId: pid(t, 1) });
  const won = t.game.winner === pid(t, 0);
  check(assassin ? 'an Assassin attacked them: you win' : 'no Assassin attacked them: no win', won === assassin, `${JSON.stringify([t.game.winnerId, t.game.winner, t.game.status, t.P(2).eliminated])}`);
}
section('Sadistic Shell Game: each player picks one you do not control');
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'Pup'), x = creature(t, 1, 'Cub'), y = creature(t, 1, 'Kit');
  const order = [];
  castReal(t, 'Sadistic Shell Game', d => { if (d.kind === 'choose-one') { order.push(d.playerId); return d.playerId === pid(t, 1) ? x.instanceId : y.instanceId; } return undefined; });
  check('the opponent chooses first', order[0] === pid(t, 1) && order[1] === pid(t, 0), JSON.stringify(order));
  check('both chosen are destroyed, yours lives', zoneOf(t, x) === 'graveyard' && zoneOf(t, y) === 'graveyard' && zoneOf(t, mine) === 'battlefield', `${zoneOf(t, x)} ${zoneOf(t, y)}`);
}
section('Make an Example: they split, you pick');
for (const pick of ['pile0', 'pile1']) {
  const t = base(); main(t);
  const mine = creature(t, 0, 'Pup'), x = creature(t, 1, 'Cub'), y = creature(t, 1, 'Kit'), z = creature(t, 1, 'Ox');
  castReal(t, 'Make an Example', d => (d.kind === 'choose-many' ? [x.instanceId] : pick));
  const gone = [x, y, z].filter(c => zoneOf(t, c) === 'graveyard').map(c => def(t, live(t, c))).join();
  check(`${pick} sacrificed`, gone === (pick === 'pile0' ? 'Cub' : 'Kit,Ox') && zoneOf(t, mine) === 'battlefield', gone);
}
section('Killing Wave: pay X life or lose the creature');
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'Pup'), x = creature(t, 1, 'Cub'), y = creature(t, 1, 'Kit');
  const l0 = life(t, 0), l1 = life(t, 1);
  castReal(t, 'Killing Wave', d => (d.kind === 'number' ? 3 : d.kind === 'choose-many' ? (d.playerId === pid(t, 1) ? [x.instanceId] : []) : undefined));
  check('kept by paying, the rest sacrificed', zoneOf(t, x) === 'battlefield' && zoneOf(t, y) === 'graveyard' && zoneOf(t, mine) === 'graveyard', `${zoneOf(t, x)} ${zoneOf(t, y)} ${zoneOf(t, mine)}`);
  check('only the payer pays', life(t, 1) === l1 - 3 && life(t, 0) === l0, `${life(t, 0)} ${life(t, 1)}`);
}
section('Mirrorform: your nonland permanents become copies');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Pup'), land = perm(t, 0, 'Isle', 'Land', ''), big = creature(t, 1, 'Titan', 7, 7, 'Creature — Giant');
  castReal(t, 'Mirrorform', opt(t, big));
  check('your creature is a copy', def(t, live(t, a)) === 'Titan', def(t, live(t, a)));
  check('the land is not', def(t, live(t, land)) === 'Isle');
  advanceTurn(t.game);
  check('it stays a copy', def(t, live(t, a)) === 'Titan');
}
section('Reconstruct History: one card of each type');
{
  const t = base(); main(t);
  const art = grave(t, 0, card('Orb', 'Artifact')), ench = grave(t, 0, card('Ward', 'Enchantment')), ins = grave(t, 0, card('Zap', 'Instant', 'Draw a card.')), bear = grave(t, 0, BEAR('Cub'));
  const c = castReal(t, 'Reconstruct History');
  check('artifact, enchantment and instant return; the creature stays', [art, ench, ins].every(x => zoneOf(t, x) === 'hand') && zoneOf(t, bear) === 'graveyard', [art, ench, ins, bear].map(x => zoneOf(t, x)).join());
  check('the spell is exiled', zoneOf(t, c) === 'exile', zoneOf(t, c));
}
section('Rush of Dread: half, rounded up');
{
  const t = base(); main(t);
  const x = [creature(t, 1, 'Cub'), creature(t, 1, 'Kit'), creature(t, 1, 'Ox')];
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', BEAR(`H${i}`));
  const l = life(t, 1);
  castReal(t, 'Rush of Dread', d => (/mode|cost/i.test(`${d.title} ${d.prompt}`) && d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined));
  const dead = x.filter(c => zoneOf(t, c) === 'graveyard').length;
  check('two of three creatures, two of three cards, half their life', dead === 2 && hand(t, 1) === 1 && life(t, 1) === l - Math.ceil(l / 2), `dead ${dead} hand ${hand(t, 1)} life ${life(t, 1)} ${JSON.stringify(asked.map(d => [d.kind, d.title, d.prompt]))}`);
}
{
  const t = newGame(['simic', 'simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; main(t);
  const x = [creature(t, 1, 'Cub'), creature(t, 1, 'Kit')];
  for (let i = 0; i < 4; i++) mk(t, 2, 'hand', BEAR(`H${i}`));
  const before = [1, 2, 3].map(i => life(t, i));
  let players = 0;
  castReal(t, 'Rush of Dread', d => (/mode|cost/i.test(`${d.title} ${d.prompt}`) && d.kind === 'choose-many' ? d.options.map(o => o.id) : d.options?.some(o => o.id === pid(t, 1) || o.id === pid(t, 3)) && d.kind !== 'choose-many' ? pid(t, ++players) : undefined));
  check('each mode has its own opponent', x.filter(c => zoneOf(t, c) === 'graveyard').length === 1 && hand(t, 2) === 2 && life(t, 3) === before[2] - Math.ceil(before[2] / 2) && life(t, 1) === before[0], `${players} dead ${x.filter(c => zoneOf(t, c) === 'graveyard').length} hand ${hand(t, 2)} life ${[1, 2, 3].map(i => life(t, i))}`);
}
section("Green Sun's Twilight");
for (const x of [2, 5]) {
  const t = base(); main(t);
  const cards = libc(t, 0, BEAR('Cub'), card('Isle', 'Land'), card('Zap', 'Instant', 'Draw a card.'), BEAR('A'), BEAR('B'), BEAR('C'), BEAR('Deep'));
  castReal(t, "Green Sun's Twilight", d => (d.kind === 'number' ? x : /go\?/.test(d.prompt || '') ? 'battlefield' : d.options.find(o => o.label === 'Cub')?.id || d.options.find(o => o.label === 'Isle')?.id));
  check(`X=${x}: chosen cards`, zoneOf(t, cards[0]) === (x >= 5 ? 'battlefield' : 'hand') && zoneOf(t, cards[1]) === (x >= 5 ? 'battlefield' : 'hand'), `${zoneOf(t, cards[0])} ${zoneOf(t, cards[1])}`);
  check(`X=${x}: the rest go under the deck`, inLib(t, 0, cards[2]) && lib(t, 0)[0].instanceId !== cards[2].instanceId);
}
section('Liliana and Jace emblems');
{
  const t = base(); main(t);
  const lil = put(t, 0, 'Liliana, Waker of the Dead'); lil.counters = { loyalty: 9 };
  const dead = grave(t, 1, BEAR('Cub'));
  const r = activate(t, lil, /emblem/); check('activated', r.ok && t.P(0).emblems?.length === 1, r.error);
  t.game.phase = 'begin-combat';
  fire(t, { type: 'begin-combat', controllerId: pid(t, 0), playerId: pid(t, 0) }, opt(t, dead));
  check('the creature returns under your control with haste', has(bf(t, 0), dead) && cardHasKeyword(live(t, dead), definitionFor(t.game, dead), 'Haste', t.game), zoneOf(t, dead));
}
{
  const t = base(); main(t);
  const jace = put(t, 0, 'Jace, Unraveler of Secrets'); jace.counters = { loyalty: 9 };
  const r = activate(t, jace, /emblem/); check('activated', r.ok && t.P(0).emblems?.length === 1, r.error);
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main';
  const zap = mk(t, 1, 'hand', card('Zap', 'Instant', 'Draw a card.', { cost: '{1}' })), zip = mk(t, 1, 'hand', card('Zip', 'Instant', 'Draw a card.', { cost: '{1}' })); mana(t, 1);
  const h = hand(t, 1);
  let p = t.ctl.dispatch({ type: 'play', instanceId: zap.instanceId }, t.as(1)); settle(t);
  check('the first spell is countered', p.ok && hand(t, 1) === h - 1, `${p.error} ${h} ${hand(t, 1)}`);
  p = t.ctl.dispatch({ type: 'play', instanceId: zip.instanceId }, t.as(1)); settle(t);
  check('the second resolves', p.ok && hand(t, 1) === h - 1, `${p.error} ${hand(t, 1)}`);
}
section('the static lines of these cards');
{
  const t = base(); main(t);
  const s = card('Goon', 'Creature — Human Villain', '', { p: '1', t: '1', cost: '{2}', cmc: 2 });
  const g = mk(t, 0, 'hand', s);
  const cost = () => JSON.stringify(modeCost(t.game, t.P(0), g, definitionFor(t.game, g), castModes(t.game, t.P(0), g, definitionFor(t.game, g))[0]));
  const before = cost(); put(t, 0, 'Tombstone, Career Criminal'); const after = cost();
  check('Villain spells cost {1} less', before !== after, `${before} ${after}`);
}
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Blade', 2, 2, 'Creature — Human Assassin'), r = put(t, 0, 'Ramses, Assassin Lord');
  check('other Assassins get +1/+1, Ramses does not', effectivePower(a, definitionFor(t.game, a), t.game) === 3 && effectivePower(r, definitionFor(t.game, r), t.game) === 4, `${effectivePower(a, definitionFor(t.game, a), t.game)} ${effectivePower(r, definitionFor(t.game, r), t.game)}`);
}
{
  const t = base(); main(t);
  const k = put(t, 0, 'Deep-Sea Kraken'), b = creature(t, 1, 'Wall');
  attack(t, [k]); t.game.phase = 'declare-blockers';
  const v = validateBlock({ game: t.game, attackerId: k.instanceId, blockerId: b.instanceId, defenderId: pid(t, 1), instance: b, definition: definitionFor(t.game, b) });
  let r; try { block(t, [[k, b]]); r = 'blocked'; } catch (e) { r = e.message; }
  check("the Kraken can't be blocked", r !== 'blocked', `${r} ${JSON.stringify(v)}`);
}
{
  const t = base(); main(t); mana(t);
  const k = put(t, 0, 'Deep-Sea Kraken', 'hand');
  const modes = castModes(t.game, t.P(0), k, definitionFor(t.game, k));
  check('it can be suspended', modes.some(m => /suspend/i.test(`${m.mode || m.id} ${m.label}`)) || abilityRows(t.game, t.P(0), k).some(x => /suspend/i.test(x.ability?.text || x.label || '')), JSON.stringify(modes));
}

done();
