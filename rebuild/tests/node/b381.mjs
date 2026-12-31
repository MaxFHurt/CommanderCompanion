// Phase 14 batch 92 (agent C): popular by-hand cards, played through the engine.   node tests/node/b381.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { gatherB202C } from '../../src/engine/effects-b202C.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b381-def-${++uid}`;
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
const cr = (name, sub, p = 2, tg = 2, x = {}) => SC(name, `Creature — ${sub}`, x.text || '', { p: String(p), t: String(tg), ...x });
const land = () => SC('Island', 'Basic Land — Island');
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const zone = (t, id) => locateCardInGame(t.game, id)?.zone;
const ctrl = (t, id) => { const h = locateCardInGame(t.game, id); return h.card.controllerId || h.player.playerId; };
const nHand = (t, i = 0) => t.P(i).deck.hand.length;
/** Compile a card's wording, make the resolution choices (answers in order), then apply it. */
function play(t, name, text, { bindings = {}, answers = [], who = 0 } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  check(`${name}: compiles`, r.supported, JSON.stringify(r.unsupported));
  const b = { sourceId: null, ...bindings }, asked = [];
  gatherB202C(t.game, { effects: r.effects, name }, t.P(who), b, (key, spec) => { const s = spec(); asked.push(s); return answers.length ? answers.shift()(s) : null; });
  applyEffects(t.game, t.P(who).playerId, r.effects, { ...b, onEvent: e => queueTriggers(t.game, e) });
  return { r, b, asked };
}
const pick = id => () => id;

section('cards read as automatic');
{
  const want = ['Hakbal of the Surging Soul', 'Depthshaker Titan', 'Fractured Identity', "Witch's Mark", 'Flood of Tears', "Polymorphist's Jest", 'Unctus, Grand Metatect', 'Tevesh Szat, Doom of Fools', 'Aminatou, the Fateshifter', 'Realmbreaker, the Invasion Tree', 'Calix, Guided by Fate', "Norn's Decree"];
  check('another card with the same words stays by hand', !compileEffectText('Each Merfolk creature you control explores.', { sourceName: 'Other' }).supported && want.length === 12);
}

section('Hakbal');
{
  const t = base();
  const a = mk(t, 0, 'battlefield', cr('Fish A', 'Merfolk')), b = mk(t, 0, 'battlefield', cr('Fish B', 'Merfolk')), o = mk(t, 0, 'battlefield', cr('Bear', 'Bear'));
  top(t, 0, [cr('Spell', 'Bear'), land()]);
  const h = nHand(t);
  const { asked } = play(t, 'Hakbal of the Surging Soul', 'each Merfolk creature you control explores.', { answers: [() => 'bin'] });
  check('first reveals a nonland (binned), second reveals the land', asked.length === 1 && a.counters?.['+1/+1'] === 1 && !b.counters?.['+1/+1'] && nHand(t) === h + 1, `${asked.length} ${a.counters?.['+1/+1']} ${b.counters?.['+1/+1']} ${nHand(t) - h}`);
  check('a non-Merfolk does not explore', !o.counters?.['+1/+1']);
  top(t, 0, [cr('Spell2', 'Bear')]);
  const again = play(t, 'Hakbal of the Surging Soul', 'each Merfolk creature you control explores.', { answers: [() => 'keep', () => 'keep'] });
  check('kept on top: the second explore sees the same card', again.asked.length === 2 && b.counters?.['+1/+1'] === 1 && again.asked[1].prompt.includes('Spell2'));
  const l = mk(t, 0, 'hand', land()), h2 = nHand(t);
  play(t, 'Hakbal of the Surging Soul', "you may put a land card from your hand onto the battlefield. If you don't, draw a card.", { answers: [pick(l.instanceId)] });
  check('land put onto the battlefield, no card drawn', zone(t, l.instanceId) === 'battlefield' && nHand(t) === h2 - 1);
  mk(t, 0, 'hand', land()); const h3 = nHand(t);
  play(t, 'Hakbal of the Surging Soul', "you may put a land card from your hand onto the battlefield. If you don't, draw a card.", { answers: [() => null] });
  check('declined: draws a card', nHand(t) === h3 + 1);
}

section('Depthshaker Titan');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Depthshaker Titan', 'Artifact Creature — Robot', 'Each artifact creature you control has melee, trample, and haste.', { p: '5', t: '5' }));
  const a = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), z = mk(t, 0, 'battlefield', SC('Rock2', 'Artifact'));
  play(t, 'Depthshaker Titan', 'any number of target noncreature artifacts you control become 3/3 artifact creatures. Sacrifice them at the beginning of the next end step.', { bindings: { multi0: [a.instanceId] } });
  const d = definitionFor(t.game, a);
  check('the chosen artifact is a 3/3 creature', /Creature/.test(d.typeLine) && effectivePower(a, d, t.game) === 3, d.typeLine);
  check('it has trample, haste and melee from the static', ['trample', 'haste', 'melee'].every(k => hasKeyword(a, d, k, t.game)));
  check('the unchosen one is unchanged', !/Creature/.test(definitionFor(t.game, z).typeLine));
  const dl = (t.game.delayedTriggers || []).at(-1);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: {} };
  const q = () => [...(t.game.pendingTriggers || []), ...(t.game.stack || [])].filter(x => x.sourceId === a.instanceId).length;
  queueTriggers(t.game, { type: 'attacks', sourceId: a.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('attacking triggers melee', q() === 1, `${q()}`);
  delete t.game.combatState;
  applyEffects(t.game, t.P(0).playerId, dl.effects, { sourceId: null });
  check('sacrificed at the end step', zone(t, a.instanceId) === 'graveyard' && zone(t, z.instanceId) === 'battlefield');
}

section('Fractured Identity');
{
  const t = base();
  const bear = mk(t, 1, 'battlefield', cr('Grizzly', 'Bear'));
  play(t, 'Fractured Identity', "Exile target nonland permanent. Each player other than its controller creates a token that's a copy of it.", { bindings: { target0: bear.instanceId } });
  const copies = t.P(0).deck.battlefield.filter(x => x.token && definitionFor(t.game, x).name === 'Grizzly');
  check('exiled; the other player gets a copy, its controller does not', zone(t, bear.instanceId) === 'exile' && copies.length === 1 && !t.P(1).deck.battlefield.some(x => x.token));
}

section("Witch's Mark");
{
  const t = base(); const me = mk(t, 0, 'battlefield', cr('Ours', 'Bear'));
  const r = compileEffectText("You may discard a card. If you do, draw two cards.\nCreate a Wicked Role token attached to up to one target creature you control.", { sourceName: "Witch's Mark" });
  const yes = r.requirements.find(q => q.kind === 'yes-no');
  const h = nHand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [yes.bind]: false, target0: me.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const role = t.P(0).deck.battlefield.find(x => x.token && /Role/.test(definitionFor(t.game, x).typeLine));
  syncAttachments(t.game);
  check('no discard, no draw; the Role is attached and gives +1/+1', nHand(t) === h && role?.attachedTo === me.instanceId && effectivePower(me, definitionFor(t.game, me), t.game) === 3);
  moveCard(t.game, role.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('the Wicked Role triggers when it goes to the graveyard', JSON.stringify([t.game.pendingTriggers, t.game.stack]).includes('loses 1 life'));
}

section('Flood of Tears');
{
  const t = base(); const mineOnes = [0, 1, 2, 3].map(i => mk(t, 0, 'battlefield', cr(`C${i}`, 'Bear'))), theirs = mk(t, 1, 'battlefield', cr('Th', 'Bear'));
  const big = mineOnes[0];
  play(t, 'Flood of Tears', "Return all nonland permanents to their owners' hands. If you return four or more nontoken permanents you control this way, you may put a permanent card from your hand onto the battlefield.", { answers: [pick(big.instanceId)] });
  check('all returned, and the chosen one comes back', zone(t, theirs.instanceId) === 'hand' && zone(t, big.instanceId) === 'battlefield' && zone(t, mineOnes[1].instanceId) === 'hand');
  const t2 = base(); mk(t2, 0, 'battlefield', cr('Only', 'Bear'));
  const x = play(t2, 'Flood of Tears', "Return all nonland permanents to their owners' hands. If you return four or more nontoken permanents you control this way, you may put a permanent card from your hand onto the battlefield.");
  check('fewer than four: no offer', !x.asked.length);
}

section("Polymorphist's Jest and Unctus");
{
  const t = base(); const a = mk(t, 1, 'battlefield', cr('Flyer', 'Angel', 4, 4, { text: 'Flying', keywords: ['Flying'] })), mineC = mk(t, 0, 'battlefield', cr('Mine', 'Bear'));
  play(t, "Polymorphist's Jest", 'Until end of turn, each creature target player controls loses all abilities and becomes a blue Frog with base power and toughness 1/1.', { bindings: { player0: t.P(1).playerId } });
  const d = definitionFor(t.game, a);
  check('their creature is a 1/1 blue Frog without flying', effectivePower(a, d, t.game) === 1 && /Frog/.test(d.typeLine) && !hasKeyword(a, d, 'flying', t.game) && d.colors.join() === 'U', `${d.typeLine} ${d.colors}`);
  check('mine is untouched', effectivePower(mineC, definitionFor(t.game, mineC), t.game) === 2);
  const g = mk(t, 0, 'battlefield', cr('Green', 'Elf', 2, 2, { colors: ['G'] }));
  play(t, 'Unctus, Grand Metatect', 'Until end of turn, target creature you control becomes a blue artifact in addition to its other colors and types. Activate only as a sorcery.', { bindings: { target0: g.instanceId } });
  const gd = definitionFor(t.game, g);
  check('blue and green artifact creature', /Artifact/.test(gd.typeLine) && /Creature/.test(gd.typeLine) && /Elf/.test(gd.typeLine) && ['G', 'U'].every(c => gd.colors.includes(c)), `${gd.typeLine} ${gd.colors}`);
  mk(t, 0, 'battlefield', SC('Unctus, Grand Metatect', 'Legendary Artifact Creature — Phyrexian Vedalken', 'Other blue creatures you control have "Whenever this creature becomes tapped, draw a card, then discard a card."\nOther artifact creatures you control get +1/+1.', { p: '2', t: '4', colors: ['U'] }));
  check('Unctus: artifact creatures get +1/+1', effectivePower(g, definitionFor(t.game, g), t.game) === 3);
  syncAttachments(t.game);
  const before = (t.game.pendingTriggers || []).length + (t.game.stack || []).length;
  queueTriggers(t.game, { type: 'tapped', sourceId: g.instanceId, controllerId: t.P(0).playerId });
  check('Unctus: a blue creature becoming tapped triggers', (t.game.pendingTriggers || []).length + (t.game.stack || []).length > before);
}

section('Tevesh Szat');
{
  const t = base(); const x = mk(t, 0, 'battlefield', cr('Fodder', 'Bear')); const h = nHand(t);
  const txt = 'You may sacrifice another creature or planeswalker. If you do, draw two cards, then draw another card if the sacrificed permanent was a commander.';
  play(t, 'Tevesh Szat, Doom of Fools', txt, { answers: [pick(x.instanceId)] });
  check('sacrifices and draws two', zone(t, x.instanceId) === 'graveyard' && nHand(t) === h + 2);
  const c = mk(t, 0, 'battlefield', cr('Boss', 'Bear')); t.P(0).commanders = [...(t.P(0).commanders || []), { cardId: c.definitionId }]; const h2 = nHand(t);
  play(t, 'Tevesh Szat, Doom of Fools', txt, { answers: [pick(c.instanceId)] });
  check('a commander: three cards', nHand(t) === h2 + 3, `${nHand(t) - h2}`);
  const h3 = nHand(t); play(t, 'Tevesh Szat, Doom of Fools', txt, { answers: [() => null] });
  check('declined: nothing', nHand(t) === h3);
  const theirs = mk(t, 1, 'battlefield', cr('TheirBoss', 'Bear')); t.P(1).commanders = [{ cardId: theirs.definitionId }];
  const zoneCmd = (t.P(1).deck.commandZone || [])[0];
  if (zoneCmd) t.P(1).commanders.push({ cardId: zoneCmd.definitionId });
  play(t, 'Tevesh Szat, Doom of Fools', 'Gain control of all commanders. Put all commanders from the command zone onto the battlefield under your control.');
  check('their commander is mine now', ctrl(t, theirs.instanceId) === t.P(0).playerId);
  if (zoneCmd) check('the command zone commander is on the battlefield under my control', zone(t, zoneCmd.instanceId) === 'battlefield' && ctrl(t, zoneCmd.instanceId) === t.P(0).playerId);
}

section('Aminatou');
{
  const t = base(); const am = mk(t, 0, 'battlefield', SC('Aminatou, the Fateshifter', 'Legendary Planeswalker — Aminatou')), a = mk(t, 0, 'battlefield', cr('A', 'Bear')), b = mk(t, 1, 'battlefield', cr('B', 'Bear')), l = mk(t, 1, 'battlefield', land());
  play(t, 'Aminatou, the Fateshifter', 'Choose left or right. Each player gains control of all nonland permanents other than Aminatou controlled by the next player in the chosen direction.', { bindings: { sourceId: am.instanceId }, answers: [() => 'left'] });
  check('permanents swap; lands and Aminatou stay', ctrl(t, a.instanceId) === t.P(1).playerId && ctrl(t, b.instanceId) === t.P(0).playerId && ctrl(t, l.instanceId) === t.P(1).playerId && ctrl(t, am.instanceId) === t.P(0).playerId);
}

section('Realmbreaker');
{
  const t = base(); top(t, 1, [land(), cr('X', 'Bear'), cr('Y', 'Bear')]);
  const want = t.P(1).deck.remainingLibrary[0].instanceId;
  play(t, 'Realmbreaker, the Invasion Tree', 'Target opponent mills three cards. Put a land card from their graveyard onto the battlefield tapped under your control. It gains "If this land would leave the battlefield, exile it instead of putting it anywhere else."', { bindings: { player0: t.P(1).playerId }, answers: [pick(want)] });
  check('the milled land is mine, tapped', zone(t, want) === 'battlefield' && ctrl(t, want) === t.P(0).playerId && locateCardInGame(t.game, want).card.tapped && t.P(1).deck.graveyard.length === 2);
  moveCard(t.game, want, 'graveyard');
  check('leaving, it is exiled instead', zone(t, want) === 'exile');
}

section('Calix');
{
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Anthem', 'Enchantment', 'Creatures you control get +1/+1.'));
  play(t, 'Calix, Guided by Fate', "you may create a token that's a copy of a nonlegendary enchantment you control.", { answers: [pick(e.instanceId)] });
  check('a token copy of the enchantment', t.P(0).deck.battlefield.some(x => x.token && definitionFor(t.game, x).name === 'Anthem'));
  const n = t.P(0).deck.battlefield.length;
  play(t, 'Calix, Guided by Fate', "you may create a token that's a copy of a nonlegendary enchantment you control.", { answers: [() => null] });
  check('declined: nothing', t.P(0).deck.battlefield.length === n);
  const t2 = base();
  const calix = mk(t2, 0, 'battlefield', SC('Calix, Guided by Fate', 'Legendary Enchantment Creature — Human Druid', 'Constellation — Whenever Calix or another enchantment you control enters, put a +1/+1 counter on target creature.\nWhenever Calix or an enchanted creature you control deals combat damage to a player, you may create a token that\'s a copy of a nonlegendary enchantment you control. Do this only once each turn.', { p: '2', t: '2' }));
  const plain = mk(t2, 0, 'battlefield', cr('Plain', 'Bear'));
  const hits = id => collectTriggers(t2.game, { type: 'combat-damage-player', sourceId: id, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 2 }).filter(x => x.sourceId === calix.instanceId).length;
  check('triggers for Calix, not for an unenchanted creature', hits(calix.instanceId) === 1 && hits(plain.instanceId) === 0, `${hits(calix.instanceId)} ${hits(plain.instanceId)}`);
}

section("Norn's Decree");
{
  const t = base(); const decree = mk(t, 0, 'battlefield', SC("Norn's Decree", 'Enchantment', "Whenever one or more creatures an opponent controls deal combat damage to you, that opponent gets a poison counter.\nWhenever a player attacks, if one or more players being attacked are poisoned, the attacking player draws a card."));
  const a = mk(t, 1, 'battlefield', cr('Raider', 'Bear')), b = mk(t, 1, 'battlefield', cr('Raider2', 'Bear'));
  const hit = id => ({ type: 'combat-damage-player', sourceId: id, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, targetPlayerId: t.P(0).playerId, amount: 2, damageBatch: 'd1' });
  queueTriggers(t.game, hit(a.instanceId)); queueTriggers(t.game, hit(b.instanceId));
  const rows = [...(t.game.pendingTriggers || []), ...(t.game.stack || [])].filter(x => x.sourceId === decree.instanceId);
  check('one trigger for the batch', rows.length === 1, `${rows.length}`);
  if (rows[0]) {
    const bindings = triggerBindings(t.game, rows[0]);
    applyEffects(t.game, t.P(0).playerId, compileEffectText('that opponent gets a poison counter.', { sourceName: "Norn's Decree" }).effects, bindings);
    check('the attacking opponent gets the poison counter', Number(t.P(1).poison || t.P(1).counters?.poison || 0) === 1 && !Number(t.P(0).poison || 0), JSON.stringify([t.P(1).poison, t.P(1).counters]));
  }
  const rowsOf = ev => collectTriggers(t.game, ev).filter(x => x.sourceId === decree.instanceId).length;
  check('no poison trigger when my creature hits them', rowsOf({ ...hit(decree.instanceId), sourceId: mk(t, 0, 'battlefield', cr('Own', 'Bear')).instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, targetPlayerId: t.P(1).playerId, damageBatch: 'd2' }) === 0);
  t.game.activePlayerId = t.P(1).playerId;
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId }], blocks: {} };
  check('"Whenever a player attacks" fires once for the declaration', rowsOf({ type: 'attackers-declared', controllerId: t.P(1).playerId, attackers: [a.instanceId], defenders: [t.P(0).playerId], attacks: [{ id: a.instanceId, defenderId: t.P(0).playerId }] }) === 1);
  const h0 = nHand(t, 1); play(t, "Norn's Decree", 'if one or more players being attacked are poisoned, the attacking player draws a card.');
  check('not poisoned: no draw', nHand(t, 1) === h0);
  t.P(0).poison = 1; if (t.P(0).counters) t.P(0).counters.poison = 1;
  play(t, "Norn's Decree", 'if one or more players being attacked are poisoned, the attacking player draws a card.');
  check('poisoned: the attacker draws', nHand(t, 1) === h0 + 1);
  const h = nHand(t, 1);
  play(t, "Norn's Decree", 'the attacking player draws a card.');
  check('the attacking player draws', nHand(t, 1) === h + 1);
}
section('Nelly Borca');
{
  const t = base(); const nelly = mk(t, 0, 'battlefield', SC('Nelly Borca, Impulsive Accuser', 'Legendary Creature — Human Detective', 'Vigilance\nWhenever Nelly Borca attacks, suspect target creature. Then goad all suspected creatures.\nWhenever one or more creatures an opponent controls deal combat damage to one or more of your opponents, you and the controller of those creatures each draw a card.', { p: '2', t: '4' }));
  const a = mk(t, 1, 'battlefield', cr('One', 'Bear')), b = mk(t, 1, 'battlefield', cr('Two', 'Bear'));
  b.suspected = true;
  play(t, 'Nelly Borca, Impulsive Accuser', 'suspect target creature. Then goad all suspected creatures.', { bindings: { target0: a.instanceId } });
  check('target suspected; both suspected creatures goaded', a.suspected && JSON.stringify(a).includes('goad') && JSON.stringify(b).includes('goad'), JSON.stringify(b));
  const hit = (id, who) => ({ type: 'combat-damage-player', sourceId: id, controllerId: t.P(who === 0 ? 1 : 0).playerId, playerId: t.P(who).playerId, targetPlayerId: t.P(who).playerId, amount: 2 });
  const rows = ev => collectTriggers(t.game, ev).filter(x => x.sourceId === nelly.instanceId);
  check('damage to me does not trigger it', rows(hit(a.instanceId, 0)).length === 0);
  queueTriggers(t.game, { ...hit(a.instanceId, 0), playerId: 'third', targetPlayerId: 'third' }); queueTriggers(t.game, { ...hit(b.instanceId, 0), playerId: 'third', targetPlayerId: 'third' });
  const q = [...(t.game.pendingTriggers || []), ...(t.game.stack || [])].filter(x => x.sourceId === nelly.instanceId && x.event?.type === 'combat-damage-player');
  check('one trigger for two creatures', q.length === 1, `${q.length}`);
  if (q[0]) {
    const h0 = nHand(t, 0), h1 = nHand(t, 1);
    applyEffects(t.game, t.P(0).playerId, compileEffectText('you and the controller of those creatures each draw a card.', { sourceName: 'Nelly Borca, Impulsive Accuser' }).effects, triggerBindings(t.game, q[0]));
    check('both draw one', nHand(t, 0) === h0 + 1 && nHand(t, 1) === h1 + 1, `${nHand(t, 0) - h0} ${nHand(t, 1) - h1}`);
  }
}

section('Avatar Roku, Portent, Bandit\'s Talent');
{
  const t = base();
  play(t, 'Avatar Roku, Firebender', "add six {R}. Until end of combat, you don't lose this mana as steps end.");
  check('six red mana', Number(t.P(0).mana?.floating?.R || 0) === 6 && t.P(0).fireManaB192C?.n === 6, JSON.stringify(t.P(0).mana?.floating));
  const txt = "Look at the top three cards of target player's library, then put them back in any order. You may have that player shuffle.\nDraw a card at the beginning of the next turn's upkeep.";
  const r = compileEffectText(txt, { sourceName: 'Portent' });
  check('Portent compiles: look, choose to shuffle, later draw', r.supported && r.effects.map(e => e.kind).join() === 'dig,b202C-may-shuffle,delay', JSON.stringify(r));
  let events = 0;
  applyEffects(t.game, t.P(0).playerId, [r.effects[1]], { [r.effects[1].bind]: t.P(1).playerId, shuffleB202C: true, onEvent: e => { if (e.type === 'library-shuffled' && e.playerId === t.P(1).playerId) events++; } });
  check('that player shuffles', events === 1);
  { const cl = mk(t, 0, 'battlefield', SC("Bandit's Talent", 'Enchantment — Class', "(Gain the next level as a sorcery to add its ability.)\nWhen this Class enters, each opponent discards two cards unless they discard a nonland card.\n{B}: Level 2\nAt the beginning of each opponent's upkeep, if that player has one or fewer cards in hand, they lose 2 life.\n{3}{B}: Level 3\nAt the beginning of your draw step, draw an additional card for each opponent who has one or fewer cards in hand."));
    const n = () => collectTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId }).filter(x => x.sourceId === cl.instanceId).length;
    const at1 = n();
    cl.classLevel = 1; cl.level = 1; check('the level 2 trigger waits for level 2', at1 === 0 && n() === 0); cl.classLevel = 2; cl.level = 2; check('and fires at level 2', n() === 1); }
  const l = mk(t, 1, 'hand', land()), l2 = mk(t, 1, 'hand', land()), s = mk(t, 1, 'hand', cr('Card', 'Bear'));
  const bandit = 'each opponent discards two cards unless they discard a nonland card.';
  const x = play(t, "Bandit's Talent", bandit, { answers: [() => 'one', () => s.instanceId] });
  check('the opponent chooses; one nonland card', x.asked[0].playerId === t.P(1).playerId && zone(t, s.instanceId) === 'graveyard' && nHand(t, 1) === 2);
  play(t, "Bandit's Talent", bandit, { answers: [() => [l.instanceId, l2.instanceId]] });
  check('only lands: two of them', nHand(t, 1) === 0);
}
done();
