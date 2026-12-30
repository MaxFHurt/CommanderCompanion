// Card rules batch 81 (agent A): each card played through the real game (effects-b191A.js).
//   node tests/node/b347.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(347);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castModes } from '../../src/game/casting.js';
import { cleanupB189C } from '../../src/engine/effects-b189C.js';
import { markBlockB191A } from '../../src/engine/effects-b191A.js';
import { advanceTurn } from '../../src/engine/phase.js';

/** The real cards: name, mana cost, type line, Oracle text, colours, power, toughness. */
const CARDS = {
  "Flowstone Sculpture": ["{6}","Artifact Creature — Shapeshifter","{2}, Discard a card: Put a +1/+1 counter on this creature or this creature gains flying, first strike, or trample. (This effect lasts indefinitely.)",[],"4","4",6],
  "Phosphorescent Feast": ["{2}{G}{G}{G}","Sorcery","Chroma — Reveal any number of cards in your hand. You gain 2 life for each green mana symbol in those cards' mana costs.",["G"],null,null,5],
  "Gremlin Mine": ["{1}","Artifact","{1}, {T}, Sacrifice this artifact: It deals 4 damage to target artifact creature.\n{1}, {T}, Sacrifice this artifact: Remove up to four charge counters from target noncreature artifact.",[],null,null,1],
  "Feral Contest": ["{3}{G}","Sorcery","Put a +1/+1 counter on target creature you control. Another target creature blocks it this turn if able.",["G"],null,null,4],
  "Planar Overlay": ["{2}{U}","Sorcery","Each player chooses a land they control of each basic land type. Return those lands to their owners' hands.",["U"],null,null,3],
  "Haunting Echoes": ["{3}{B}{B}","Sorcery","Exile all cards from target player's graveyard other than basic land cards. For each card exiled this way, search that player's library for all cards with the same name as that card and exile them. Then that player shuffles.",["B"],null,null,5],
  "Venarian Glimmer": ["{X}{U}","Instant","Target player reveals their hand. You choose a nonland card with mana value X or less from it. That player discards that card.",["U"],null,null,1],
  "Glamer Spinners": ["{4}{W/U}","Creature — Faerie Wizard","Flash\nFlying\nWhen this creature enters, attach all Auras enchanting target permanent to another permanent with the same controller.",["U","W"],"2","4",5],
  "Keeper of the Flame": ["{R}{R}","Creature — Human Wizard","{R}, {T}: Choose target opponent who has more life than you do as you activate this ability. This creature deals 2 damage to that player.",["R"],"1","2",2],
  "Prying Questions": ["{2}{B}","Sorcery","Target opponent loses 3 life and puts a card from their hand on top of their library.",["B"],null,null,3],
  "Mistform Wakecaster": ["{4}{U}","Creature — Illusion","Flying\n{1}: This creature becomes the creature type of your choice until end of turn.\n{2}{U}{U}, {T}: Choose a creature type. Each creature you control becomes that type until end of turn.",["U"],"2","3",5],
  "Tainted Specter": ["{3}{B}","Creature — Specter","Flying\n{1}{B}{B}, {T}: Target player discards a card unless they put a card from their hand on top of their library. If that player discards a card this way, this creature deals 1 damage to each creature and each player. Activate only as a sorcery.",["B"],"2","2",4],
  "River's Grasp": ["{3}{U/B}","Sorcery","If {U} was spent to cast this spell, return up to one target creature to its owner's hand. If {B} was spent to cast this spell, target player reveals their hand, you choose a nonland card from it, then that player discards that card. (Do both if {U}{B} was spent.)",["B","U"],null,null,4],
  "Spirit Flare": ["{3}{W}","Instant","Tap target untapped creature you control. If you do, it deals damage equal to its power to target attacking or blocking creature an opponent controls.\nFlashback—{1}{W}, Pay 3 life. (You may cast this card from your graveyard for its flashback cost. Then exile it.)",["W"],null,null,4],
  "Prismatic Circle": ["{2}{W}","Enchantment","Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nAs this enchantment enters, choose a color.\n{1}: The next time a source of your choice of the chosen color would deal damage to you this turn, prevent that damage.",["W"],null,null,3],
  "Sowing Salt": ["{2}{R}{R}","Sorcery","Exile target nonbasic land. Search its controller's graveyard, hand, and library for all cards with the same name as that land and exile them. Then that player shuffles.",["R"],null,null,4],
  "Joint Assault": ["{G}","Instant","Target creature gets +2/+2 until end of turn. If it's paired with a creature, that creature also gets +2/+2 until end of turn.",["G"],null,null,1],
  "Graven Dominator": ["{4}{W}{W}","Creature — Gargoyle","Flying\nHaunt (When this creature dies, exile it haunting target creature.)\nWhen this creature enters or the creature it haunts dies, each other creature has base power and toughness 1/1 until end of turn.",["W"],"4","4",6],
  "Wiitigo": ["{3}{G}{G}{G}","Creature — Yeti","This creature enters with six +1/+1 counters on it.\nAt the beginning of your upkeep, put a +1/+1 counter on this creature if it has blocked or been blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.",["G"],"0","0",6],
  "Brass-Talon Chimera": ["{4}","Artifact Creature — Chimera","First strike\nSacrifice this creature: Put a +2/+2 counter on target Chimera creature. It gains first strike. (This effect lasts indefinitely.)",[],"2","2",4],
  "Balshan Beguiler": ["{2}{U}","Creature — Human Wizard","Whenever this creature deals combat damage to a player, that player reveals the top two cards of their library. You choose one of those cards and put it into their graveyard.",["U"],"1","1",3],
  "Self-Inflicted Wound": ["{1}{B}","Sorcery","Target opponent sacrifices a green or white creature of their choice. If that player does, they lose 2 life.",["B"],null,null,2],
  "Talara's Bane": ["{1}{B}","Sorcery","Target opponent reveals their hand. You choose a green or white creature card from it. You gain life equal to that creature card's toughness, then that player discards that card.",["B"],null,null,2],
  "Purging Scythe": ["{5}","Artifact","At the beginning of your upkeep, this artifact deals 2 damage to the creature with the least toughness. If two or more creatures are tied for least toughness, you choose one of them.",[],null,null,5],
  "Opal Acrolith": ["{2}{W}","Enchantment","Whenever an opponent casts a creature spell, if this permanent is an enchantment, it becomes a 2/4 Soldier creature.\n{0}: This permanent becomes an enchantment.",["W"],null,null,3],
  "Cruel Fate": ["{4}{U}","Sorcery","Look at the top five cards of target opponent's library. Put one of those cards into that player's graveyard and the rest on top of their library in any order.",["U"],null,null,5],
  "Earthlore": ["{G}","Enchantment — Aura","Enchant land you control\nTap enchanted land: Target blocking creature gets +1/+2 until end of turn. Activate only if enchanted land is untapped.",["G"],null,null,1],
  "Lost Hours": ["{1}{B}","Sorcery","Target player reveals their hand. You choose a nonland card from it. That player puts that card into their library third from the top.",["B"],null,null,2],
  "Cunning": ["{1}{U}","Enchantment — Aura","Enchant creature\nEnchanted creature gets +3/+3.\nWhen enchanted creature attacks or blocks, sacrifice this Aura at the beginning of the next cleanup step.",["U"],null,null,2],
  "Deep Analysis": ["{3}{U}","Sorcery","Target player draws two cards.\nFlashback—{1}{U}, Pay 3 life. (You may cast this card from your graveyard for its flashback cost. Then exile it.)",["U"],null,null,4],
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b191A-def-${++uid}`;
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
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) {   // hand priority to whoever has not passed yet
      const passed = t.game.flow.priority?.passed || [], next = t.game.players.find(p => !passed.includes(p.playerId));
      t.game.flow.priority = { holderId: (next || t.P(0)).playerId, passed: next ? passed : [] };
    }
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
/** A new card in a library (give(…, 'library') can hand back the same card twice). */
const lmk = (t, i, s) => { const c = mk(t, i, 'hand', s), h = t.P(i).deck.hand; h.splice(h.indexOf(c), 1); c.zone = 'library'; lib(t, i).push(c); return c; };
const real = (name) => { const [cost, type, text, colors, p, tough, cmc] = CARDS[name]; return { ...SC(name, type, text, { cost, colors, p, t: tough, cmc }), color_identity: [] }; };
const put = (t, i, name) => mk(t, i, 'battlefield', real(name));
const pt = (t, c) => `${effectivePower(c, definitionFor(t.game, c), t.game)}/${effectiveToughness(c, definitionFor(t.game, c), t.game)}`;
const kw = (t, c, k) => cardHasKeyword(c, definitionFor(t.game, c), k, t.game);
const byLabel = (d, label) => (d.options || []).find(o => o.label === label)?.id;
const idOf = c => c.instanceId;
/** Choose by label, in order of preference, else the default answer. */
const want = (...labels) => d => { if (d.kind === 'choose-one') for (const l of labels) { const v = byLabel(d, l); if (v) return v; } return undefined; };
const inHand = (t, i, c) => has(t.P(i).deck.hand, c);
const exiled = (t, i, c) => has(t.P(i).deck.exile, c);
const resetField = () => { const t = base(); main(t); return t; };

const cleanupTurn = t => { advanceTurn(t.game); main(t); };

section('every card is counted automatic');
for (const name of Object.keys(CARDS)) {
  if (name === 'Deep Analysis') continue;
  const s = analyzeDefinitionSupport(scryfallToDefinition(real(name)));
  const bad = [...(s.activated || []), ...(s.triggers || [])].filter(a => a.supported === false);
  check(`${name}: spell, abilities and triggers are read`, (!s.spell || s.spell.supported || /Flashback/.test(s.spell.reasons?.[0] || '')) && !bad.length, JSON.stringify({ spell: s.spell?.reasons, bad: bad.map(a => a.text) }));
}

section('Gremlin Mine');
{
  const t = resetField(); const mine = put(t, 0, 'Gremlin Mine'), rock = perm(t, 1, 'Battery', 'Artifact', '');
  rock.counters = { charge: 6 };
  mana(t);
  const r = activate(t, mine, /charge counters/, d => (d.kind === 'number' ? 3 : byLabel(d, 'Battery')));
  check('removes the number chosen, up to four', r.ok && rock.counters.charge === 3 && asked.some(d => d.kind === 'number' && d.max === 4), JSON.stringify([r.error, rock.counters]));
  check('the Mine was sacrificed', has(gy(t), mine));
}

section('Feral Contest');
{
  const t = resetField(); const a = creature(t, 0, 'Attacker'), b = creature(t, 1, 'Blocker');
  cast(t, real('Feral Contest'), want('Attacker', 'Blocker'));
  check('+1/+1 counter', a.counters['+1/+1'] === 1);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: {} };
  check('the other creature must block it', !validateForcedBlockAssignments({ game: t.game, defender: t.P(1), assignments: [] }).legal);
  check('blocking it satisfies that', validateForcedBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ blockerId: b.instanceId, attackerId: a.instanceId }] }).legal);
}

section('Planar Overlay');
{
  const t = resetField();
  const f1 = perm(t, 0, 'Woods A', 'Basic Land — Forest', ''), f2 = perm(t, 0, 'Woods B', 'Basic Land — Forest', ''), dual = perm(t, 0, 'Trop', 'Land — Forest Island', ''), plain = perm(t, 1, 'Flat', 'Basic Land — Plains', ''), waste = perm(t, 1, 'Waste', 'Land', '');
  cast(t, real('Planar Overlay'), want('Woods B', 'Trop'));
  check('one land of each basic type returns', inHand(t, 0, f2) && inHand(t, 0, dual) && inHand(t, 1, plain), JSON.stringify([...t.P(0).deck.hand, ...t.P(1).deck.hand].map(c => def(t, c))));
  check('the rest stay', has(bf(t, 0), f1) && has(bf(t, 1), waste));
}

section('Haunting Echoes and Sowing Salt');
{
  const t = resetField();
  const g = mk(t, 1, 'graveyard', card('Shock Imp', 'Creature — Imp', '', { p: '1', t: '1' })), basic = mk(t, 1, 'graveyard', card('Forest', 'Basic Land — Forest'));
  const copy = lmk(t, 1, card('Shock Imp', 'Creature — Imp', '', { p: '1', t: '1' })), other = lmk(t, 1, BEAR('Keeper Bear')), land = lmk(t, 1, card('Forest', 'Basic Land — Forest'));
  const inHandImp = mk(t, 1, 'hand', card('Shock Imp', 'Creature — Imp', '', { p: '1', t: '1' }));
  cast(t, real('Haunting Echoes'), d => byLabel(d, t.P(1).displayName));
  check('graveyard cards other than basics are exiled', exiled(t, 1, g) && has(gy(t, 1), basic), JSON.stringify(asked.map(d => d.options?.map(o => o.label))));
  check('library copies are exiled, others stay', exiled(t, 1, copy) && inLib(t, 1, other) && inLib(t, 1, land));
  check('the hand is not searched', inHand(t, 1, inHandImp));
}
{
  const t = resetField();
  const land = perm(t, 1, 'Grim Tower', 'Land', ''), a = mk(t, 1, 'graveyard', card('Grim Tower', 'Land')), b = mk(t, 1, 'hand', card('Grim Tower', 'Land')), c = lmk(t, 1, card('Grim Tower', 'Land')), d = lmk(t, 1, card('Other Tower', 'Land'));
  cast(t, real('Sowing Salt'), want('Grim Tower'));
  check('the land and every card with its name are exiled', [land, a, b, c].every(x => exiled(t, 1, x)) && inLib(t, 1, d));
}

section('hand picks');
{
  const t = resetField();
  const cheap = mk(t, 1, 'hand', card('Cheap', 'Instant', '', { cost: '{1}', cmc: 1 })), dear = mk(t, 1, 'hand', card('Dear', 'Sorcery', '', { cost: '{5}', cmc: 5 }));
  const c = mk(t, 0, 'hand', real('Venarian Glimmer')); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t, d => (d.kind === 'number' ? 2 : byLabel(d, t.P(1).displayName) || byLabel(d, 'Cheap')));
  const picker = asked.find(d => d.options?.some(o => o.label === 'Dear'));
  check('Venarian Glimmer: only mana value X or less can be chosen', r.ok && picker?.options.find(o => o.label === 'Dear').disabled === true && has(gy(t, 1), cheap) && inHand(t, 1, dear), JSON.stringify([r.error, picker?.options]));
}
{
  const t = resetField();
  const red = mk(t, 1, 'hand', card('Red Guy', 'Creature — Goblin', '', { colors: ['R'], p: '1', t: '1' })), green = mk(t, 1, 'hand', card('Green Guy', 'Creature — Elf', '', { colors: ['G'], p: '2', t: '7' }));
  const before = life(t);
  cast(t, real("Talara's Bane"), want(t.P(1).displayName, 'Green Guy'));
  check("Talara's Bane: gain its toughness, they discard it", life(t) === before + 7 && has(gy(t, 1), green) && inHand(t, 1, red), `${life(t) - before}`);
}
{
  const t = resetField();
  const spell = mk(t, 1, 'hand', card('Big Spell', 'Sorcery')), land = mk(t, 1, 'hand', card('Isle', 'Land'));
  const n = lib(t, 1).length;
  cast(t, real('Lost Hours'), want(t.P(1).displayName, 'Big Spell'));
  check('Lost Hours: third from the top', lib(t, 1)[2]?.instanceId === spell.instanceId && lib(t, 1).length === n + 1 && inHand(t, 1, land));
}
{
  const t = resetField();
  const x = mk(t, 1, 'hand', card('Keep', 'Sorcery')), y = mk(t, 1, 'hand', card('Back', 'Sorcery'));
  const before = life(t, 1);
  cast(t, real('Prying Questions'), want(t.P(1).displayName, 'Back'));
  check('Prying Questions: 3 life and they put a card on top', life(t, 1) === before - 3 && lib(t, 1)[0]?.instanceId === y.instanceId && inHand(t, 1, x));
  check('the opponent chose it', asked.some(d => d.playerId === pid(t, 1) && d.options?.some(o => o.label === 'Back')));
}
{
  const t = resetField();
  const elf = creature(t, 1, 'Elfy', 1, 1, 'Creature — Elf', { colors: ['G'] }), gob = creature(t, 1, 'Gobby', 1, 1, 'Creature — Goblin', { colors: ['R'] });
  const before = life(t, 1);
  cast(t, real('Self-Inflicted Wound'), want(t.P(1).displayName));
  check('Self-Inflicted Wound: the green one is sacrificed and 2 life lost', has(gy(t, 1), elf) && has(bf(t, 1), gob) && life(t, 1) === before - 2);
  const t2 = resetField(); creature(t2, 1, 'Gobby', 1, 1, 'Creature — Goblin', { colors: ['R'] }); const l2 = life(t2, 1);
  cast(t2, real('Self-Inflicted Wound'), want(t2.P(1).displayName));
  check('with no green or white creature nothing is lost', life(t2, 1) === l2);
}

section('library tops');
{
  const t = resetField(); const b = put(t, 0, 'Balshan Beguiler');
  const [a, c, d] = top(t, 1, [BEAR('One'), BEAR('Two'), BEAR('Three')]);
  fire(t, { type: 'combat-damage-player', sourceId: b.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 1 }, want('Two'));
  check('Balshan Beguiler: the chosen of the top two is put in the graveyard', has(gy(t, 1), c) && lib(t, 1)[0].instanceId === a.instanceId && lib(t, 1)[1].instanceId === d.instanceId, JSON.stringify(gy(t, 1).map(x => def(t, x))));
}
{
  const t = resetField();
  const cs = top(t, 1, ['A', 'B', 'C', 'D', 'E', 'F'].map(n => BEAR(n)));
  cast(t, real('Cruel Fate'), d => (d.kind === 'arrange' ? { top: [cs[4], cs[3], cs[0], cs[1]].map(idOf) } : want(t.P(1).displayName, 'C')(d)));
  check('Cruel Fate: one to the graveyard, the rest back in the chosen order', has(gy(t, 1), cs[2]) && lib(t, 1).slice(0, 5).map(x => def(t, x)).join('') === 'EDABF', lib(t, 1).slice(0, 5).map(x => def(t, x)).join(''));
}

section('Purging Scythe');
{
  const t = resetField(); put(t, 0, 'Purging Scythe');
  const small = creature(t, 0, 'Small', 1, 2), tie = creature(t, 1, 'Tie', 1, 2), big = creature(t, 1, 'Big', 5, 5);
  fire(t, { type: 'upkeep', controllerId: pid(t, 0), playerId: pid(t, 0) }, want('Tie'));
  check('2 damage to the chosen one of the tied least', has(gy(t, 1), tie) && has(bf(t, 0), small) && has(bf(t, 1), big) && !big.damageMarked, JSON.stringify(asked.map(d => d.prompt)));
}

section('Joint Assault and Spirit Flare');
{
  const t = resetField(); const a = creature(t, 0, 'Pairer'), b = creature(t, 0, 'Mate'), c = creature(t, 0, 'Loner');
  a.pairedWith = b.instanceId; b.pairedWith = a.instanceId;
  cast(t, real('Joint Assault'), want('Pairer'));
  check('both paired creatures get +2/+2', pt(t, a) === '4/4' && pt(t, b) === '4/4' && pt(t, c) === '2/2', [pt(t, a), pt(t, b), pt(t, c)].join(' '));
  cast(t, real('Joint Assault'), want('Loner'));
  check('an unpaired creature alone', pt(t, c) === '4/4' && pt(t, a) === '4/4');
}
{
  const t = resetField(); const mine = creature(t, 0, 'Mine', 3, 3), foe = creature(t, 1, 'Foe', 1, 3), idle = creature(t, 1, 'Idle', 1, 3);
  t.game.combatState = { attackers: [{ instanceId: foe.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: {} };
  cast(t, real('Spirit Flare'), want('Mine', 'Foe'));
  check('Spirit Flare: taps mine and it deals its power to the attacker', mine.tapped && has(gy(t, 1), foe) && has(bf(t, 1), idle) && !mine.damageMarked);
}
{
  for (const name of ['Spirit Flare', 'Deep Analysis']) {
    const t = resetField(); const c = mk(t, 0, 'graveyard', real(name));
    const fb = castModes(t.game, t.P(0), c, definitionFor(t.game, c)).find(m => m.id === 'flashback');
    check(`${name}: flashback also costs 3 life`, fb?.altLife === 3, JSON.stringify(fb));
  }
  const t = resetField(); const c = mk(t, 0, 'graveyard', real('Deep Analysis')); mana(t); const before = life(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId, fromZone: 'graveyard' }, t.as(0));
  settle(t, want(t.P(0).displayName));
  check('and the life is really paid', r.ok && life(t) === before - 3, JSON.stringify([r.error, before - life(t)]));
}

section('Graven Dominator');
{
  const t = resetField(); const big = creature(t, 1, 'Big', 5, 5), mine = creature(t, 0, 'Mine', 3, 3);
  const g = put(t, 0, 'Graven Dominator');
  enter(t, g);
  check('each other creature is 1/1, not itself', pt(t, big) === '1/1' && pt(t, mine) === '1/1' && pt(t, g) === '4/4', [pt(t, big), pt(t, mine), pt(t, g)].join(' '));
}

section('Wiitigo');
{
  const t = resetField(); const w = put(t, 0, 'Wiitigo'); w.counters = { '+1/+1': 6 };
  const up = () => fire(t, { type: 'upkeep', controllerId: pid(t, 0), playerId: pid(t, 0) });
  up();
  check('no block: a counter comes off', w.counters['+1/+1'] === 5, JSON.stringify(w.counters));
  markBlockB191A(t.game, w.instanceId, creature(t, 1, 'Foe').instanceId);
  up();
  check('after a block: one goes on', w.counters['+1/+1'] === 6, JSON.stringify(w.counters));
  up();
  check('and it is forgotten after that upkeep', w.counters['+1/+1'] === 5);
}

section('Brass-Talon Chimera, Flowstone Sculpture, Mistform Wakecaster');
{
  const t = resetField(); const b = put(t, 0, 'Brass-Talon Chimera'), other = creature(t, 0, 'Iron Chimera', 2, 2, 'Artifact Creature — Chimera'), no = creature(t, 0, 'Bear');
  const r = activate(t, b, /Chimera/, want('Iron Chimera'));
  check('+2/+2 counter on the other Chimera and first strike', r.ok && pt(t, other) === '4/4' && kw(t, other, 'first strike') && pt(t, no) === '2/2', JSON.stringify([r.error, pt(t, other)]));
  cleanupTurn(t);
  check('it lasts past the turn', kw(t, other, 'first strike') && pt(t, other) === '4/4');
}
{
  const t = resetField(); const f = put(t, 0, 'Flowstone Sculpture'); mana(t);
  mk(t, 0, 'hand', BEAR('Fodder')); mk(t, 0, 'hand', BEAR('Fodder2'));
  activate(t, f, /Discard/, want('Trample'));
  check('gains trample', kw(t, f, 'trample'), JSON.stringify(f.temporaryEffects));
  activate(t, f, /Discard/, want('+1/+1 counter'));
  check('or a +1/+1 counter', f.counters['+1/+1'] === 1 && t.P(0).deck.hand.length === 0);
  cleanupTurn(t);
  check('trample lasts indefinitely', kw(t, f, 'trample'));
}
{
  const t = resetField(); const w = put(t, 0, 'Mistform Wakecaster'), mine = creature(t, 0, 'Bear'), theirs = creature(t, 1, 'Cub'); mana(t);
  activate(t, w, /Each creature you control/, d => (d.kind === 'text' ? 'Goblin' : undefined));
  const types = c => definitionFor(t.game, c).typeLine;
  check('my creatures become Goblins only', /Goblin/.test(types(mine)) && /Goblin/.test(types(w)) && !/Bear/.test(types(mine)) && !/Goblin/.test(types(theirs)), [types(mine), types(theirs)].join(' | '));
  cleanupTurn(t);
  check('until end of turn', /Bear/.test(types(mine)) && !/Goblin/.test(types(mine)));
}

section('Opal Acrolith and Cunning');
{
  const t = resetField(); const o = put(t, 0, 'Opal Acrolith');
  const cast1 = () => fire(t, { type: 'spell-cast', sourceId: 'x', controllerId: pid(t, 1), typeLine: 'Creature — Bear', manaValue: 2 });
  cast1();
  const tl = () => definitionFor(t.game, o).typeLine;
  check('becomes a 2/4 Soldier creature and stops being an enchantment', /Creature/.test(tl()) && /Soldier/.test(tl()) && !/Enchantment/.test(tl()) && pt(t, o) === '2/4', tl());
  const r = activate(t, o, /becomes an enchantment/);
  check('{0} turns it back', r.ok && /Enchantment/.test(tl()) && !/Creature/.test(tl()), tl());
  cast1();
  check('and it can wake again', /Creature/.test(tl()));
}
{
  for (const role of ['attacks', 'blocks']) {
    const t = resetField(); const host = creature(t, 0, 'Host'), aura = put(t, 0, 'Cunning'); aura.attachedTo = host.instanceId; syncAttachments(t.game);
    check('enchanted creature gets +3/+3', pt(t, host) === '5/5', pt(t, host));
    fire(t, role === 'attacks' ? { type: 'attacks', sourceId: host.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) } : { type: 'blocks', blockerId: host.instanceId, sourceId: host.instanceId, attackerId: 'z', controllerId: pid(t, 0) });
    check(`${role}: not sacrificed yet`, has(bf(t, 0), aura));
    cleanupB189C(t.game, () => {}, () => {});
    check(`${role}: sacrificed at the cleanup step`, has(gy(t), aura), JSON.stringify(bf(t, 0).map(c => def(t, c))));
  }
}

section("River's Grasp");
for (const [colors, bounced, discarded] of [[['U'], true, false], [['B'], false, true], [['U', 'B'], true, true]]) {
  const t = resetField(); const foe = creature(t, 1, 'Foe'), spell = mk(t, 1, 'hand', card('Held', 'Sorcery'));
  const c = mk(t, 0, 'hand', real("River's Grasp"));
  for (const color of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, 0), color, delta: -99, amount: -99 });
  for (const color of colors) t.edit({ kind: 'mana', playerId: pid(t, 0), color, delta: colors.length === 1 ? 4 : 2, amount: colors.length === 1 ? 4 : 2 });
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t, want('Foe', t.P(1).displayName, 'Held'));
  check(`${colors.join('')} spent: bounce ${bounced}, discard ${discarded}`, r.ok && inHand(t, 1, foe) === bounced && has(gy(t, 1), spell) === discarded, JSON.stringify([r.error, inHand(t, 1, foe), has(gy(t, 1), spell)]));
}

section('Phosphorescent Feast, Keeper of the Flame');
{
  const t = resetField(); mk(t, 0, 'hand', card('Two', 'Sorcery', '', { cost: '{G}{G}' })); mk(t, 0, 'hand', card('Hybrid', 'Sorcery', '', { cost: '{1}{G/W}' })); mk(t, 0, 'hand', card('Red', 'Sorcery', '', { cost: '{R}' }));
  const before = life(t);
  cast(t, real('Phosphorescent Feast'));
  check('2 life for each green symbol revealed', life(t) === before + 6, `${life(t) - before}`);
}
{
  const t = resetField(); const k = put(t, 0, 'Keeper of the Flame'); mana(t);
  const r0 = activate(t, k, /more life/);
  check('no opponent with more life: cannot be activated', !r0.ok && !k.tapped, JSON.stringify(r0.error));
  t.edit({ kind: 'life', playerId: pid(t, 1), delta: 5, amount: 5 });
  const before = life(t, 1);
  const r = activate(t, k, /more life/, want(t.P(1).displayName));
  check('2 damage to the opponent with more life', r.ok && life(t, 1) === before - 2 && bf(t, 0).find(c => c.instanceId === k.instanceId)?.tapped, JSON.stringify([r.error, before - life(t, 1)]));
}

section('Glamer Spinners');
{
  const t = resetField(); const from = creature(t, 1, 'From'), to = creature(t, 1, 'To'), mineC = creature(t, 0, 'Mine');
  const a = perm(t, 0, 'Ward Aura', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'); a.attachedTo = from.instanceId; syncAttachments(t.game);
  const s = put(t, 0, 'Glamer Spinners');
  enter(t, s, want('From', 'To'));
  check('the Aura moves to a permanent of the same controller', a.attachedTo === to.instanceId && pt(t, to) === '3/3' && pt(t, mineC) === '2/2', JSON.stringify([asked.map(d => d.options?.map(o => o.label))]));
}

section('Prismatic Circle, Earthlore, Tainted Specter');
{
  const t = resetField(); const circle = put(t, 0, 'Prismatic Circle'); circle.chosenColor = 'R'; mana(t);
  const red = creature(t, 1, 'Red Guy', 3, 3, 'Creature — Goblin', { colors: ['R'] }); creature(t, 1, 'Green Guy', 3, 3, 'Creature — Elf', { colors: ['G'] });
  const r = activate(t, circle, /chosen color/);
  const rows = asked.find(d => d.options?.some(o => o.label === 'Red Guy'))?.options.map(o => o.label);
  check('only sources of the chosen color are offered, and it is shielded', r.ok && rows && !rows.includes('Green Guy') && (t.game.damagePrevention || []).some(x => x.sourceId === red.instanceId && x.targetId === pid(t, 0)), JSON.stringify([r.error, rows, t.game.damagePrevention]));
}
{
  const t = resetField(); const land = perm(t, 0, 'Isle', 'Basic Land — Island', ''), aura = put(t, 0, 'Earthlore'); aura.attachedTo = land.instanceId; syncAttachments(t.game);
  const blocker = creature(t, 0, 'Wall'), foe = creature(t, 1, 'Foe');
  t.game.combatState = { attackers: [{ instanceId: foe.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: { [pid(t, 0)]: { assignments: [{ blockerId: blocker.instanceId, attackerId: foe.instanceId }] } } };
  blocker.blocking = foe.instanceId;
  const r = activate(t, aura, /blocking/, want('Wall'));
  check('tapping the enchanted land pays the cost', r.ok && land.tapped && pt(t, blocker) === '3/4', JSON.stringify([r.error, land.tapped, pt(t, blocker)]));
  const r2 = activate(t, aura, /blocking/, want('Wall'));
  check('a tapped land cannot pay it', !r2.ok && pt(t, blocker) === '3/4', JSON.stringify(r2.error));
}
{
  for (const mode of ['Put a card on top of my library', 'Discard a card']) {
    const t = resetField(); const s = put(t, 0, 'Tainted Specter'); mana(t);
    const c = mk(t, 1, 'hand', card('Held', 'Sorcery')), small = creature(t, 1, 'Small', 1, 1);
    const l0 = life(t), l1 = life(t, 1);
    const r = activate(t, s, /discards a card/, want(t.P(1).displayName, mode));
    if (mode === 'Discard a card') check('discarding: 1 damage to each creature and player', r.ok && has(gy(t, 1), c) && has(gy(t, 1), small) && life(t) === l0 - 1 && life(t, 1) === l1 - 1 && s.damageMarked === 1, JSON.stringify([r.error, life(t) - l0]));
    else check('putting on top: no damage', r.ok && lib(t, 1)[0].instanceId === c.instanceId && has(bf(t, 1), small) && life(t, 1) === l1, JSON.stringify([r.error]));
  }
}
done();
