// Phase 14 batch 98 (agent B): wordings in effects-b208B.js, played through the real stack (casts, activations, triggers and the
// choices made as they resolve).   node tests/node/b398.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { castModes, modeCost } from '../../src/game/casting.js';
import { faceDownLessB204B, useFaceDownLessB204B } from '../../src/engine/effects-b204B.js';
import { effectivePower, pruneWhileTapped } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.ci || x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, loyalty: x.loyalty, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b398-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  return got;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const pid = (t, i) => t.P(i).playerId;
const faceDownCost = (t, c) => { const d = def(t, c); const m = castModes(t.game, t.P(0), c, d).find(x => x.faceDown); return m && modeCost(t.game, t.P(0), c, d, m).cost; };
/** The card object as it is now (a replayed operation swaps the objects). */
const now = (t, c) => t.game.players.flatMap(p => ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'].flatMap(z => p.deck[z] || [])).find(x => x.instanceId === c.instanceId);
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const def = (t, c) => withOverlay(c, t.game.cardDefinitions[c.definitionId]);
const at = (t, i, c, zone) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);
const BEAR = (x = {}) => SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', mv: 2, ...x });
/** Lets pending triggers go on the stack, then passes and answers until nothing is left. `answer(spec)` picks. */
function settle(t, answer = () => undefined, asks = []) {
  for (let n = 0; n < 40; n++) {
    const d = t.decision();
    if (d) {
      asks.push(d);
      let v = answer(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'yes-no' || d.kind === 'confirm' ? false : d.options?.[0]?.id;
      t.answer(v); continue;
    }
    if (t.game.flow.priority?.holderId) { if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break; t.passAll(); continue; }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return asks;
}
const upkeep = (t, i) => queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, i), controllerId: pid(t, i) });
const abilityOf = (t, c, re) => t.view(0).players[0].battlefield.find(x => x.id === c.instanceId)?.abilities?.find(a => re.test(`${a.cost || ''} ${a.text || ''} ${a.label || ''}`));
const pick = id => d => d.options?.some(o => o.id === id) ? id : undefined;

const TEXT = {
  'Skilled Animator': ['Creature — Human Artificer', 'When this creature enters, target artifact you control becomes an artifact creature with base power and toughness 5/5 for as long as this creature remains on the battlefield.'],
  "Unctus's Retrofitter": ['Creature — Phyrexian Artificer', 'Toxic 1\nWhen this creature enters, up to one target artifact you control becomes an artifact creature with base power and toughness 4/4 for as long as this creature remains on the battlefield.'],
  'Haunted Plate Mail': ['Artifact — Equipment', 'Equipped creature gets +4/+4.\n{0}: Until end of turn, this permanent becomes a 4/4 Spirit artifact creature that\'s no longer an Equipment. Activate only if you control no creatures.\nEquip {4}'],
  'Quicksmith Spy': ['Creature — Human Artificer', 'When this creature enters, target artifact you control gains "{T}: Draw a card" for as long as you control this creature.'],
  'Shatter the Oath': ['Sorcery', 'Destroy target creature or enchantment. Create a Wicked Role token attached to up to one target creature you control.'],
  'Sacred Excavation': ['Sorcery', 'Return up to two target cards with cycling from your graveyard to your hand.'],
  'Due Respect': ['Instant', 'Permanents enter tapped this turn.\nDraw a card.'],
  'Trick Shot': ['Sorcery', 'Trick Shot deals 6 damage to target creature and 2 damage to up to one other target creature token.'],
  'Gossamer Chains': ['Enchantment', "Return this enchantment to its owner's hand: Prevent all combat damage that would be dealt by target unblocked creature this turn."],
  'Boros Battleshaper': ['Creature — Minotaur Soldier', "At the beginning of each combat, up to one target creature attacks or blocks this combat if able and up to one target creature can't attack or block this combat."],
  'Thrull Wizard': ['Creature — Thrull Wizard', "{1}{B}: Counter target black spell unless that spell's controller pays {B} or {3}."],
  'Phantasmagorian': ['Creature — Horror', 'When you cast this spell, any player may discard three cards. If a player does, counter Phantasmagorian.\nDiscard three cards: Return this card from your graveyard to your hand.'],
  'Mana Vortex': ['Enchantment', 'When you cast this spell, counter it unless you sacrifice a land.\nAt the beginning of each player\'s upkeep, that player sacrifices a land of their choice.\nWhen there are no lands on the battlefield, sacrifice this enchantment.'],
  'Devouring Sugarmaw': ['Creature — Horror', "Menace, trample\nAt the beginning of your upkeep, you may sacrifice an artifact, enchantment, or token. If you don't, tap this creature."],
  'Porphyry Nodes': ['Enchantment', "At the beginning of your upkeep, destroy the creature with the least power. It can't be regenerated. If two or more creatures are tied for least power, you choose one of them.\nWhen there are no creatures on the battlefield, sacrifice this enchantment."],
  'Bullseye, Death Dealer': ['Legendary Creature — Human Assassin', 'When Bullseye enters, you may sacrifice an artifact or discard a nonland card. When you do, Bullseye deals 2 damage to any target.'],
  'Strax, Sontaran Nurse': ['Legendary Creature — Alien Cleric', 'Vigilance, trample\nGrenades! — {2}, {T}, Sacrifice an artifact: Choose a player at random. When you do, Strax fights another target creature that player controls.\nGlory of Battle — Whenever Strax deals damage to a creature, put a +1/+1 counter on Strax.'],
  'Flame Discharge': ['Instant', 'Flame Discharge deals X damage to target creature or planeswalker. If you controlled a modified creature as you cast this spell, it deals X plus 2 damage instead.'],
  'Time Reaper': ['Creature — Alien Horror', 'Flying, haste\nConsume Anomaly — Whenever this creature deals combat damage to a player, put target face-up card they own in exile on the bottom of their library. If you do, you gain 3 life.'],
  'Goblin Maskmaker': ['Creature — Goblin Citizen', 'Whenever this creature attacks, face-down spells you cast this turn cost {1} less to cast.'],
  'Tezzeret, Cruel Machinist': ['Legendary Planeswalker — Tezzeret', "+1: Draw a card.\n0: Until your next turn, target artifact you control becomes a 5/5 creature in addition to its other types.\n−7: Put any number of cards from your hand onto the battlefield face down. They're 5/5 artifact creatures."]
};
const card = (t, i, zone, name, x = {}) => mk(t, i, zone, SC(name, TEXT[name][0], TEXT[name][1], { cost: '{0}', ...x }));

section('every card reads as automatic');
for (const [name, [type, text]] of Object.entries(TEXT)) {
  const d = scryfallToDefinition(SC(name, type, text, /Creature/.test(type) ? { p: '2', t: '2' } : /Planeswalker/.test(type) ? { loyalty: '5' } : {}));
  const s = analyzeDefinitionSupport(d);
  check(name, /Instant|Sorcery/.test(type) ? s.spell?.supported : [...s.activated, ...s.triggers].every(x => x.supported), JSON.stringify(s.unsupported));
}

section('Skilled Animator / Retrofitter: an artifact creature while the source stays');
for (const [name, size] of [['Skilled Animator', 5], ["Unctus's Retrofitter", 4]]) {
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const theirs = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact'));
  const src = card(t, 0, 'battlefield', name, { p: '1', t: '3' });
  const asks = settle(t, pick(rock.instanceId));
  check(`${name}: only your artifacts are offered`, !asks.some(d => d.options.some(o => o.id === theirs.instanceId)));
  check(`${name}: ${size}/${size} artifact creature`, /Creature/.test(def(t, rock).typeLine) && /Artifact/.test(def(t, rock).typeLine) && effectivePower(rock, def(t, rock), t.game) === size, def(t, rock).typeLine);
  applyEffects(t.game, pid(t, 0), [], {});
  t.edit({ kind: 'move', instanceId: src.instanceId, to: 'graveyard' }); pruneWhileTapped(t.game);
  check(`${name}: not a creature once the source leaves`, !/Creature/.test(def(t, rock).typeLine), def(t, rock).typeLine);
}
{ // the source left before the trigger resolved: nothing happens
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const src = card(t, 0, 'battlefield', 'Skilled Animator', { p: '1', t: '3' });
  t.game.pendingTriggers.length && t.game.pendingTriggers.forEach(() => 0);
  const i = t.P(0).deck.battlefield.indexOf(src); t.P(0).deck.battlefield.splice(i, 1); src.zone = 'graveyard'; t.P(0).deck.graveyard.push(src);
  settle(t, pick(rock.instanceId));
  check('source gone before resolving: the artifact stays as it is', !/Creature/.test(def(t, rock).typeLine));
}

section('The Blackstaff of Waterdeep stays by hand: the choice not to untap is never offered');
check('its ability is not read', !comp('Another target nontoken artifact you control becomes a 4/4 artifact creature for as long as The Blackstaff of Waterdeep remains tapped.', 'The Blackstaff of Waterdeep').supported);

section('Haunted Plate Mail');
{
  const t = base(); const mail = card(t, 0, 'battlefield', 'Haunted Plate Mail');
  const bear = mk(t, 0, 'battlefield', BEAR());
  check('not offered (or refused) with a creature', (() => { const ab = abilityOf(t, mail, /Spirit/); if (!ab) return true; return !t.ctl.dispatch({ type: 'activate', instanceId: mail.instanceId, abilityId: ab.id }, t.as(0)).ok; })());
  t.edit({ kind: 'move', instanceId: bear.instanceId, to: 'graveyard' });
  const ab = abilityOf(t, mail, /Spirit/); check('offered with no creature', !!ab);
  t.do(0, { type: 'activate', instanceId: mail.instanceId, abilityId: ab.id }); settle(t);
  const d = def(t, now(t, mail));
    check('4/4 Spirit artifact creature, not an Equipment', /Creature/.test(d.typeLine) && /Spirit/.test(d.typeLine) && !/Equipment/.test(d.typeLine) && effectivePower(now(t, mail), d, t.game) === 4, d.typeLine);
}

section('Quicksmith Spy');
{
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const spy = card(t, 0, 'battlefield', 'Quicksmith Spy', { p: '2', t: '3' }); settle(t, pick(rock.instanceId));
  const ab = abilityOf(t, rock, /Draw a card/); check('the artifact has the ability', !!ab);
  const h = t.P(0).deck.hand.length; t.do(0, { type: 'activate', instanceId: rock.instanceId, abilityId: ab.id }); settle(t);
  check('it draws', t.P(0).deck.hand.length === h + 1 && rock.tapped);
  t.edit({ kind: 'move', instanceId: spy.instanceId, to: 'graveyard' }); pruneWhileTapped(t.game);
  check('the ability goes with the Spy', !abilityOf(t, rock, /Draw a card/));
}

section('Shatter the Oath');
for (const role of [true, false]) {
  const t = base(); const foe = mk(t, 1, 'battlefield', BEAR()); const own = mk(t, 0, 'battlefield', SC('Friend', 'Creature — Human', '', { p: '1', t: '1' }));
  const sp = card(t, 0, 'hand', 'Shatter the Oath');
  t.do(0, { type: 'play', instanceId: sp.instanceId });
  settle(t, d => d.options?.some(o => o.id === foe.instanceId) && !/up to one|role/i.test(d.prompt) ? foe.instanceId : d.options?.some(o => o.id === own.instanceId) ? (role ? own.instanceId : '') : undefined);
  check(`role=${role}: destroyed`, at(t, 1, foe, 'graveyard'));
  const tok = t.P(0).deck.battlefield.filter(c => c.token && c.attachedTo === own.instanceId);
  check(`role=${role}: ${role ? 'a' : 'no'} Wicked Role`, tok.length === (role ? 1 : 0), `${tok.length}`);
}

section('Sacred Excavation');
{
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Cycler', 'Creature — Beast', 'Cycling {2}', { keywords: ['Cycling'], p: '1', t: '1' }));
  const b = mk(t, 0, 'graveyard', SC('Land Cycler', 'Land', 'Swampcycling {2}', { keywords: ['Landcycling', 'Typecycling', 'Swampcycling'] }));
  const c = mk(t, 0, 'graveyard', SC('Plain', 'Creature — Beast', 'Whenever you cycle a card, draw a card.', { p: '1', t: '1' }));
  const sp = card(t, 0, 'hand', 'Sacred Excavation'); t.do(0, { type: 'play', instanceId: sp.instanceId });
  const asks = settle(t, d => d.kind === 'choose-many' ? d.options.map(o => o.id).slice(0, 2) : undefined);
  check('only cards with cycling are offered', asks.length && !asks.some(d => d.options.some(o => o.id === c.instanceId)), JSON.stringify(asks.map(d => d.options.map(o => o.label))));
  check('both come back', at(t, 0, a, 'hand') && at(t, 0, b, 'hand') && at(t, 0, c, 'graveyard'));
}

section('Due Respect');
{
  const t = base(); const sp = card(t, 0, 'hand', 'Due Respect'); const h = t.P(0).deck.hand.length;
  t.do(0, { type: 'play', instanceId: sp.instanceId }); settle(t);
  check('a card is drawn', t.P(0).deck.hand.length === h);
  const guy = mk(t, 1, 'library', BEAR()); moveCard(t.game, guy.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  check('a permanent entering is tapped', t.P(1).deck.battlefield.find(x => x.instanceId === guy.instanceId).tapped);
  const before = t.P(0).deck.battlefield.length; applyEffects(t.game, pid(t, 0), comp('Create a 1/1 white Soldier creature token.', 'T').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('a token is tapped too', t.P(0).deck.battlefield.length === before + 1 && t.P(0).deck.battlefield.at(-1).tapped);
  t.game.turnNumber += 1; const later = mk(t, 1, 'library', BEAR()); moveCard(t.game, later.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
  check('not on a later turn', !t.P(1).deck.battlefield.find(x => x.instanceId === later.instanceId).tapped);
}

section('Trick Shot');
for (const second of [true, false]) {
  const t = base(); const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Beast', '', { p: '6', t: '6' })); const tok = mk(t, 1, 'battlefield', BEAR()); tok.token = true; const plain = mk(t, 1, 'battlefield', BEAR());
  const sp = card(t, 0, 'hand', 'Trick Shot'); t.do(0, { type: 'play', instanceId: sp.instanceId });
  const asks = settle(t, d => /token/i.test(d.prompt) ? (second ? tok.instanceId : '') : pick(big.instanceId)(d));
  const q = asks.find(d => /token/i.test(d.prompt));
  check('second target offers only the token', q && q.options.every(o => o.id === tok.instanceId), JSON.stringify(q?.options?.map(o => o.label)));
  check(`second=${second}: big dies, token ${second ? 'dies' : 'lives'}`, at(t, 1, big, 'graveyard') && t.P(1).deck.battlefield.some(c => c.instanceId === tok.instanceId) === !second && at(t, 1, plain, 'battlefield'));
}

section('Gossamer Chains');
{
  const t = base(); const chains = card(t, 0, 'battlefield', 'Gossamer Chains'); const a = mk(t, 1, 'battlefield', BEAR());
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0), blocksConfirmed: true }], defenders: [pid(t, 0)], blocks: { [pid(t, 0)]: { confirmed: true, assignments: [] } }, damage: [] };
  const ab = abilityOf(t, chains, /Prevent/); check('offered', !!ab);
  t.do(0, { type: 'activate', instanceId: chains.instanceId, abilityId: ab.id }); settle(t, pick(a.instanceId));
  
  check('the cost returned it to hand', at(t, 0, chains, 'hand'), JSON.stringify([now(t, chains)?.zone, t.game.log.slice(0, 5).map(e => e.text)]));
  check('prevention is recorded for the attacker', JSON.stringify(t.game.damagePrevention || []).includes(a.instanceId) || JSON.stringify(t.game.combatPrevention || []).includes(a.instanceId) || JSON.stringify(a.temporaryEffects || []).includes('prevent'), JSON.stringify([t.game.damagePrevention, t.game.combatPrevention, a.temporaryEffects]));
}

section('Boros Battleshaper');
{
  const t = base(); const a = mk(t, 0, 'battlefield', BEAR()); const b = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: '3', t: '3' }));
  card(t, 0, 'battlefield', 'Boros Battleshaper', { p: '5', t: '5' });
  queueTriggers(t.game, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  settle(t, d => /attacks or blocks/.test(d.prompt) ? a.instanceId : /can't/.test(d.prompt) ? b.instanceId : undefined);
  const fx = c => (c.temporaryEffects || []).map(e => e.restriction || e.kind);
  check('first: must attack and must block', fx(a).includes('must-attack') && fx(a).includes('must-block-any'), JSON.stringify([fx(a), t.game.pendingTriggers]));
  check("second: can't attack or block", fx(b).includes('cant-attack-or-block'), JSON.stringify(fx(b)));
}

section('Thrull Wizard');
for (const [choice, stays] of [['{3}', true], ['{B}', true], ['no', false]]) {
  const t = base(); t.game.rulesConfig.autoSkip = false; const wiz = card(t, 0, 'battlefield', 'Thrull Wizard', { p: '1', t: '1' });
  for (let i = 0; i < 6; i++) mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp', '{T}: Add {B}.'));
  for (let i = 0; i < 4; i++) mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp', '{T}: Add {B}.'));
  const dud = mk(t, 0, 'hand', SC('Dud', 'Instant', 'Draw a card.', { cost: '{0}' }));
  const rite = mk(t, 1, 'hand', SC('Dark Rite', 'Instant', 'Draw a card.', { cost: '{0}', colors: ['B'], ci: [] }));
  const h = t.P(1).deck.hand.length;
  t.do(0, { type: 'play', instanceId: dud.instanceId });
  t.do(1, { type: 'play', instanceId: rite.instanceId });
  check('the black spell is on the stack', t.game.stack.length === 2 && t.game.flow.priority?.holderId === pid(t, 0), JSON.stringify(t.game.flow.priority));
  const ab = abilityOf(t, wiz, /Counter/); check('offered', !!ab);
  t.do(0, { type: 'activate', instanceId: wiz.instanceId, abilityId: ab.id });
  let asked = null;
  for (let n = 0; n < 30; n++) { const d = t.decision(); if (d) { if (/Pay/.test(d.prompt)) { asked = d; t.answer(choice); } else t.answer(d.options[0].id); continue; } if (t.game.stack.length) { t.passAll(); continue; } break; }
  check(`pay ${choice}: the spell's controller is asked`, !!asked, JSON.stringify(t.game.log.slice(0, 4).map(e => e.text)));
  check(`pay ${choice}: Dark Rite ${stays ? 'resolves (draws)' : 'is countered'}`, t.P(1).deck.hand.length === h - 1 + (stays ? 1 : 0), `${t.P(1).deck.hand.length} ${h} ${JSON.stringify(t.game.log.slice(0, 6).map(e => e.text))}`);
  if (choice === '{3}') check('three lands were tapped', t.P(1).deck.battlefield.filter(c => c.tapped).length === 3);
}

section('Phantasmagorian');
for (const pays of [true, false]) {
  const t = base(); const sp = card(t, 0, 'hand', 'Phantasmagorian', { p: '6', t: '6' });
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', BEAR());
  t.do(0, { type: 'play', instanceId: sp.instanceId });
  const asks = settle(t, d => d.kind === 'choose-many' ? d.options.map(o => o.id).slice(0, 3) : d.options?.some(o => o.id === 'yes') ? (pays ? 'yes' : 'no') : undefined);
  check(`pays=${pays}: asked`, asks.some(d => d.playerId === pid(t, 1)));
  check(`pays=${pays}: ${pays ? 'countered, three discarded' : 'resolves'}`, pays ? at(t, 0, sp, 'graveyard') && t.P(1).deck.graveyard.length === 3 : at(t, 0, sp, 'battlefield') && t.P(1).deck.hand.length === 3, `${t.P(1).deck.graveyard.length} ${t.game.log.slice(0, 5).map(e => e.text).join(' / ')}`);
}

section('Mana Vortex');
for (const sac of [true, false]) {
  const t = base(); const land = mk(t, 0, 'battlefield', SC('Field', 'Land')); mk(t, 1, 'battlefield', SC('Field', 'Land'));
  const sp = card(t, 0, 'hand', 'Mana Vortex'); t.do(0, { type: 'play', instanceId: sp.instanceId });
  settle(t, d => d.options?.some(o => o.id === 'none') ? (sac ? land.instanceId : 'none') : undefined);
  check(`sac=${sac}: ${sac ? 'it resolves, the land is gone' : 'countered, the land stays'}`, sac ? at(t, 0, sp, 'battlefield') && at(t, 0, land, 'graveyard') : at(t, 0, sp, 'graveyard') && at(t, 0, land, 'battlefield'), t.game.log.slice(0, 5).map(e => e.text).join(' / '));
}

section("Mana Vortex's and Porphyry Nodes' other lines");
{
  const t = base(); const land = mk(t, 0, 'battlefield', SC('Field', 'Land')); const other = mk(t, 1, 'battlefield', SC('Field', 'Land')); const v = card(t, 0, 'battlefield', 'Mana Vortex');
  upkeep(t, 1); settle(t, pick(other.instanceId));
  check('the player whose upkeep it is sacrifices a land', at(t, 1, other, 'graveyard') && at(t, 0, land, 'battlefield'), t.game.log.slice(0, 4).map(e => e.text).join(' / '));
  upkeep(t, 0); settle(t, pick(land.instanceId));
  check('no lands left: Mana Vortex is sacrificed', at(t, 0, v, 'graveyard'), t.game.log.slice(0, 4).map(e => e.text).join(' / '));
}
{
  const t = base(); const only = mk(t, 1, 'battlefield', BEAR()); const n = card(t, 0, 'battlefield', 'Porphyry Nodes'); upkeep(t, 0); settle(t);
  check('no creatures left: Porphyry Nodes is sacrificed', at(t, 1, only, 'graveyard') && at(t, 0, n, 'graveyard'), t.game.log.slice(0, 4).map(e => e.text).join(' / '));
}

section('Devouring Sugarmaw');
for (const sac of [true, false]) {
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const bear = mk(t, 0, 'battlefield', BEAR()); const maw = card(t, 0, 'battlefield', 'Devouring Sugarmaw', { p: '6', t: '6' });
  upkeep(t, 0);
  const asks = settle(t, d => d.options?.some(o => o.id === 'none') ? (sac ? rock.instanceId : 'none') : d.kind === 'yes-no' ? true : undefined);
  check(`sac=${sac}: only the artifact is offered`, asks.some(d => d.options?.some(o => o.id === rock.instanceId)) && !asks.some(d => d.options?.some(o => o.id === bear.instanceId || o.id === maw.instanceId)), JSON.stringify(asks.map(d => d.prompt)));
  check(`sac=${sac}: ${sac ? 'sacrificed, untapped' : 'tapped'}`, sac ? at(t, 0, rock, 'graveyard') && !maw.tapped : maw.tapped && at(t, 0, rock, 'battlefield'));
}

section('Porphyry Nodes');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('One', 'Creature — Bear', '', { p: '1', t: '1' })); const b = mk(t, 1, 'battlefield', SC('Also One', 'Creature — Bear', '', { p: '1', t: '1' })); const c = mk(t, 1, 'battlefield', BEAR());
  card(t, 0, 'battlefield', 'Porphyry Nodes'); upkeep(t, 0); settle(t, pick(b.instanceId));
  check('the chosen one of the tied is destroyed', at(t, 1, b, 'graveyard') && at(t, 0, a, 'battlefield') && at(t, 1, c, 'battlefield'));
  upkeep(t, 0); const asks = settle(t);
  check('no tie: destroyed without asking', !asks.length && at(t, 0, a, 'graveyard') && at(t, 1, c, 'battlefield'));
}

section('Bullseye');
for (const what of ['sacrifice', 'discard', 'none']) {
  const t = base(); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); const spare = mk(t, 0, 'hand', BEAR()); const land = mk(t, 0, 'hand', SC('Field', 'Land'));
  const b = card(t, 0, 'battlefield', 'Bullseye, Death Dealer', { p: '2', t: '2' }); const life = t.P(1).life;
  const asks = settle(t, d => d.options?.some(o => o.id === 'none') ? (what === 'sacrifice' ? rock.instanceId : what === 'discard' ? spare.instanceId : 'none') : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.kind === 'yes-no' ? true : undefined);
  check(`${what}: the land is not offered`, !asks.some(d => d.options?.some(o => o.id === land.instanceId)));
  check(`${what}: damage ${what === 'none' ? 'not dealt' : 'dealt'}`, t.P(1).life === life - (what === 'none' ? 0 : 2), `${t.P(1).life} ${JSON.stringify(asks.map(d => d.prompt))}`);
  check(`${what}: cost paid`, (at(t, 0, rock, 'graveyard') === (what === 'sacrifice')) && (at(t, 0, spare, 'graveyard') === (what === 'discard')));
}

section('Strax');
{
  const t = base(); const strax = card(t, 0, 'battlefield', 'Strax, Sontaran Nurse', { p: '5', t: '5' }); const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const mine = mk(t, 0, 'battlefield', BEAR()); const theirs = mk(t, 1, 'battlefield', BEAR());
  for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '{T}: Add {G}.'));
  const ab = abilityOf(t, strax, /random|Grenades/i); check('offered', !!ab);
  t.do(0, { type: 'activate', instanceId: strax.instanceId, abilityId: ab.id });
  const asks = settle(t);
  const who = asks.find(d => /random/.test(d.prompt))?.options[0].id, victim = who === pid(t, 0) ? mine : theirs;
  check('a player is chosen at random, then a creature of theirs (never Strax)', !!who && !asks.some(d => d.options.some(o => o.id === strax.instanceId)), JSON.stringify(asks.map(d => d.prompt)));
  check('Glory of Battle still counts the fight', now(t, strax).counters?.['+1/+1'] === (who === pid(t, 0) ? 1 : 1), JSON.stringify(now(t, strax).counters));
  check('the chosen creature fought and died', at(t, who === pid(t, 0) ? 0 : 1, victim, 'graveyard') && strax.damageMarked === 2, `${strax.damageMarked} ${t.game.log.slice(0, 5).map(e => e.text).join(' / ')}`);
}

section('Flame Discharge');
for (const modified of [true, false]) {
  const t = base(); const mine = mk(t, 0, 'battlefield', BEAR()); if (modified) mine.counters = { '+1/+1': 1 };
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Beast', '', { p: '9', t: '9' }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain', '{T}: Add {R}.'));
  const sp = card(t, 0, 'hand', 'Flame Discharge', { cost: '{X}' }); t.do(0, { type: 'play', instanceId: sp.instanceId });
  settle(t, d => d.kind === 'number' ? 3 : pick(big.instanceId)(d));
  check(`modified=${modified}: ${modified ? 5 : 3} damage`, now(t, big).damageMarked === (modified ? 5 : 3), `${now(t, big).damageMarked}`);
}

section('Time Reaper');
{
  const t = base(); const r = card(t, 0, 'battlefield', 'Time Reaper', { p: '4', t: '4' }); const up = mk(t, 1, 'exile', BEAR()); const down = mk(t, 1, 'exile', BEAR()); down.faceDownExile = true; const own = mk(t, 0, 'exile', BEAR());
  const life = t.P(0).life;
  const hit = () => queueTriggers(t.game, { type: 'combat-damage-player', sourceId: r.instanceId, definitionId: r.definitionId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 4 });
  hit(); const asks = settle(t, pick(up.instanceId));
  check('only the damaged player\'s face-up card is offered', !asks.some(d => d.options.some(o => o.id === down.instanceId || o.id === own.instanceId)));
  check('it goes to the bottom of their library, you gain 3', t.P(1).deck.remainingLibrary.at(-1).instanceId === up.instanceId && t.P(0).life === life + 3, `${t.P(0).life} ${t.game.log.slice(0, 4).map(e => e.text).join(' / ')}`);
  hit(); settle(t);
  check('no face-up card: no life', t.P(0).life === life + 3);
}

section('Goblin Maskmaker');
{
  const t = base(); const g = card(t, 0, 'battlefield', 'Goblin Maskmaker', { p: '1', t: '2' });
  queueTriggers(t.game, { type: 'attacks', sourceId: g.instanceId, attackerId: g.instanceId, playerId: pid(t, 0), controllerId: pid(t, 0), defenderId: pid(t, 1) }); settle(t);
  const morph = mk(t, 0, 'hand', SC('Morpher', 'Creature — Beast', 'Morph {2}', { cost: '{5}', p: '4', t: '4', keywords: ['Morph'] }));
  check('a face-down spell costs {2}', faceDownLessB204B(t.P(0)) === 1 && faceDownCost(t, morph) === '{2}', `${faceDownCost(t, morph)}`);
  useFaceDownLessB204B(t.P(0));
  check('still {1} less after one face-down spell', faceDownLessB204B(t.P(0)) === 1);
}

section('Tezzeret, Cruel Machinist −7');
{
  const t = base(); const tz = card(t, 0, 'battlefield', 'Tezzeret, Cruel Machinist', { loyalty: '5' }); tz.counters = { loyalty: 8 };
  const one = mk(t, 0, 'hand', BEAR()); const two = mk(t, 0, 'hand', SC('Field', 'Land'));
  const ab = abilityOf(t, tz, /face down/); check('offered', !!ab, JSON.stringify(t.view(0).players[0].battlefield.map(x => x.abilities)));
  t.do(0, { type: 'activate', instanceId: tz.instanceId, abilityId: ab.id }); settle(t, d => d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined);
  for (const c of [one, two]) {
    const got = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId), d = got && def(t, got);
    check('face down as a 5/5 artifact creature', got && got.faceDownKind && /Artifact/.test(d.typeLine) && /Creature/.test(d.typeLine) && effectivePower(got, d, t.game) === 5 && !d.oracleText, JSON.stringify(d));
    check('it cannot be turned face up', !t.view(0).players[0].battlefield.find(x => x.id === c.instanceId)?.abilities?.some(a => /face up/i.test(`${a.label || ''} ${a.text || ''}`)) && !t.view(0).players[0].battlefield.find(x => x.id === c.instanceId)?.canTurnUp);
  }
  check('loyalty paid', tz.counters.loyalty === 1, JSON.stringify(tz.counters));
}

done();
