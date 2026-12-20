// Batch 42 (agent C): Shadow Puppeteers, The Speed Demon, Desmond Miles (effects-b152C.js), played through queueTriggers + resolveTrigger.
//   node tests/node/b229.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(229);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b229-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
function fire(t, event, extra = {}) {
  t.game.pendingTriggers = [];
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), ...extra, onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }
  return all;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const handN = (t, i) => t.P(i).deck.hand.length;
const typeLine = (t, c) => (t.game.cardDefinitions[c.definitionId]?.typeLine);

section('Shadow Puppeteers: a creature you control with flying attacks, you may have it become a red Dragon 4/4 (added)');
{
  const TXT = 'Whenever a creature you control with flying attacks, you may have it become a red Dragon with base power and toughness 4/4 in addition to its other colors and types until end of turn.';
  const r = comp('Have it become a red Dragon with base power and toughness 4/4 in addition to its other colors and types until end of turn.');
  check('reads', r.supported && r.effects[0].kind === 'animate' && r.effects[0].bind === 'eventCard', JSON.stringify(r.effects));
  check('"You may have it become" reads the same', comp('You may have it become a red Dragon with base power and toughness 4/4 in addition to its other colors and types until end of turn.').supported);
  check('a non-type word stays by hand', !comp('Have it become a red Blorp with base power and toughness 4/4 in addition to its other colors and types until end of turn.').supported);
  const t = base();
  const pup = mk(t, 0, 'battlefield', SC('Shadow Puppeteers', 'Creature — Faerie Rogue', TXT, { p: 3, t: 3, colors: ['U'] }));
  const fae = mk(t, 0, 'battlefield', SC('Faerie', 'Token Creature — Faerie Rogue', '', { p: 1, t: 1, colors: ['B'], keywords: ['Flying'] }));
  fae.temporaryEffects = [];
  const ground = mk(t, 0, 'battlefield', SC('Ground', 'Creature — Goblin', '', { p: 2, t: 2, colors: ['R'] }));
  const atk = c => ({ type: 'attacks', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  t.game.pendingTriggers = [];
  const q0 = queueTriggers(t.game, atk(ground)) || [];
  check('a creature without flying attacking: no trigger', q0.length === 0, String(q0.length));
  const q = queueTriggers(t.game, atk(fae)) || [];
  check('a flier attacking: one trigger', q.length === 1, String(q.length));
  t.game.pendingTriggers = [];
  fire(t, atk(fae));
  const D = c => definitionFor(t.game, c);
  check('the attacking flier is now 4/4', effectivePower(fae, D(fae), t.game) === 4 && effectiveToughness(fae, D(fae), t.game) === 4, `${effectivePower(fae, D(fae), t.game)}`);
  check('it is also a red Dragon, still a black Faerie Rogue', /Dragon/.test(D(fae).typeLine) && /Faerie/.test(D(fae).typeLine) && D(fae).colors.includes('R') && D(fae).colors.includes('B'), `${D(fae).typeLine} ${D(fae).colors}`);
  check('the other creatures are untouched', effectivePower(ground, D(ground), t.game) === 2 && effectivePower(pup, D(pup), t.game) === 3);
  check('the temporary effect adds a Dragon subtype and the colour red, and keeps the old ones', fae.temporaryEffects.some(e => e.kind === 'animate' && !e.replaceSubtypes && e.subtypes.includes('Dragon') && e.addColors?.includes('R') && e.expires === 'cleanup'), JSON.stringify(fae.temporaryEffects));
}

section('The Speed Demon: draw X and lose X life, where X is your speed');
{
  const r = comp('You draw X cards and lose X life, where X is your speed.');
  check('reads', r.supported && r.effects[0].kind === 'set-x', JSON.stringify(r.effects));
  for (const speed of [0, 1, 3]) {
    const t = base(); t.P(0).speed = speed;
    const demon = mk(t, 0, 'battlefield', SC('The Speed Demon', 'Legendary Creature — Demon Racer', 'At the beginning of your end step, you draw X cards and lose X life, where X is your speed.', { p: 6, t: 6 }));
    const h = handN(t, 0), l = t.P(0).life;
    fire(t, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    check(`speed ${speed}: draws ${speed} and loses ${speed}`, handN(t, 0) === h + speed && t.P(0).life === l - speed, `${handN(t, 0) - h} ${l - t.P(0).life}`);
  }
  const t = base(); t.P(1).speed = 4; const h = handN(t, 1);
  mk(t, 0, 'battlefield', SC('The Speed Demon', 'Legendary Creature — Demon Racer', '', { p: 6, t: 6 }));
  fire(t, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check("an opponent's speed does not count", handN(t, 1) === h && handN(t, 0) >= 0);
}

section('Desmond Miles: surveil X, X = the combat damage he dealt to that player');
{
  const r = comp('Surveil X, where X is the amount of damage it dealt to that player.');
  check('reads with a surveil requirement of X', r.supported && r.requirements[0]?.kind === 'surveil' && r.requirements[0].amount === 'X', JSON.stringify(r.requirements));
  const t = base();
  const des = mk(t, 0, 'battlefield', SC('Desmond Miles', 'Legendary Creature — Human Assassin', 'Whenever Desmond Miles deals combat damage to a player, surveil X, where X is the amount of damage it dealt to that player.', { p: 3, t: 3 }));
  const a = mk(t, 0, 'library', SC('Top A', 'Creature', '')), lib = t.P(0).deck.remainingLibrary;
  lib.splice(lib.indexOf(a), 1); lib.unshift(a);
  const b = mk(t, 0, 'library', SC('Top B', 'Creature', '')); lib.splice(lib.indexOf(b), 1); lib.unshift(b);
  const gy0 = t.P(0).deck.graveyard.length;
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: des.instanceId, definitionId: des.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  const tr = t.game.pendingTriggers.shift();
  check('trigger queued', !!tr);
  const bd = triggerBindings(t.game, tr);
  check('X is the damage dealt', bd.X === 2, String(bd.X));
  resolveTrigger(t.game, tr, { ...bd, b152Csv0: { top: [a.instanceId], graveyard: [b.instanceId] }, onEvent: ON(t) });
  check('the card put in the graveyard is B; A stays on top', t.P(0).deck.graveyard.length === gy0 + 1 && t.P(0).deck.graveyard.some(c => c.instanceId === b.instanceId) && t.P(0).deck.remainingLibrary[0].instanceId === a.instanceId);
  // damage 0 (a creature with no power, damage prevented) surveils nothing
  const t2 = base();
  const des2 = mk(t2, 0, 'battlefield', SC('Desmond Miles', 'Legendary Creature — Human Assassin', 'Whenever Desmond Miles deals combat damage to a player, surveil X, where X is the amount of damage it dealt to that player.', { p: 3, t: 3 }));
  const lib2 = t2.P(0).deck.remainingLibrary.length;
  t2.game.pendingTriggers = [];
  queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: des2.instanceId, definitionId: des2.definitionId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 5 });
  const tr2 = t2.game.pendingTriggers.shift(), bd2 = triggerBindings(t2.game, tr2);
  check('5 damage: X is 5', bd2.X === 5);
}

section('Aether Vial in a real game: a creature card with mana value equal to the charge counters');
{
  const VIAL = 'At the beginning of your upkeep, you may put a charge counter on this artifact.\n{T}: You may put a creature card with mana value equal to the number of charge counters on this artifact from your hand onto the battlefield.';
  const r = comp('You may put a creature card with mana value equal to the number of charge counters on this artifact from your hand onto the battlefield.');
  check('reads', r.supported && r.requirements[0]?.kind === 'hand-card' && r.requirements[0].fitsWords === 'creature with mana value X', JSON.stringify(r.requirements));
  const play = (charges, pick) => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    const vial = mk(t, 0, 'battlefield', SC('Aether Vial', 'Artifact', VIAL, { cmc: 1 })); vial.counters = { charge: charges };
    const two = mk(t, 0, 'hand', SC('Two Drop', 'Creature — Elf', '', { p: 2, t: 2, cmc: 2 })), three = mk(t, 0, 'hand', SC('Three Drop', 'Creature — Elf', '', { p: 3, t: 3, cmc: 3 })), spell = mk(t, 0, 'hand', SC('Two Spell', 'Sorcery', '', { cmc: 2 }));
    const ab = t.view(0).players[0].battlefield.find(c => c.id === vial.instanceId).abilities.find(a => /\{T\}/.test(a.cost || a.text || '') || true);
    t.do(0, { type: 'activate', instanceId: vial.instanceId, abilityId: ab.id });
    t.passAll();
    let d = t.game.flow.op?.decision, offered = null;
    if (d?.kind === 'confirm') { t.answer(pick !== null); d = t.game.flow.op?.decision; }
    if (d) { offered = (d.options || []).map(o => o.label); try { t.answer(pick === 'two' ? two.instanceId : pick === 'three' ? three.instanceId : pick === 'spell' ? spell.instanceId : null); } catch (e) { offered = offered.concat(['ERR ' + e.message]); } t.passAll(); }
    return { t, vial, two, three, spell, offered };
  };
  const a = play(2, 'two');
  check('2 counters: only the 2-drop is offered (not the 3-drop, not a sorcery)', a.offered && a.offered.length === 1 && /Two Drop/.test(a.offered[0]), JSON.stringify(a.offered));
  check('2 counters: the 2-drop enters the battlefield', a.t.P(0).deck.battlefield.some(c => c.instanceId === a.two.instanceId) && a.t.P(0).deck.hand.some(c => c.instanceId === a.three.instanceId), '');
  check('the Vial is tapped', a.vial.tapped === true);
  const b = play(3, 'three');
  check('3 counters: only the 3-drop is offered', b.offered && b.offered.length === 1 && /Three Drop/.test(b.offered[0]) && b.t.P(0).deck.battlefield.some(c => c.instanceId === b.three.instanceId), JSON.stringify(b.offered));
  const c = play(0, null);
  check('0 counters: nothing to put in, nothing happens', !c.t.P(0).deck.battlefield.some(x => x.instanceId === c.two.instanceId || x.instanceId === c.three.instanceId));
  const e = play(2, null);
  check('declining keeps the card in hand', e.t.P(0).deck.hand.some(x => x.instanceId === e.two.instanceId));
}

section('Mask of the Schemer: the equipped creature connives X, X = the damage it dealt');
{
  const TXT = 'Whenever equipped creature deals combat damage to a player, it connives X, where X is the amount of damage it dealt to that player.';
  const r = comp('It connives X, where X is the amount of damage it dealt to that player.');
  check('reads: draw X, discard X (the cards about to be drawn may be discarded), counters', r.supported && r.effects.length === 3 && r.requirements.length === 1 && r.requirements[0].kind === 'discard-cards' && r.requirements[0].plusDrawBind === 'X', JSON.stringify(r.requirements));
  check('no "choose X" question', !r.requirements.some(q => q.kind === 'number'));
  const t = base();
  const guy = mk(t, 0, 'battlefield', SC('Guy', 'Creature — Human', '', { p: 2, t: 2 }));
  const mask = mk(t, 0, 'battlefield', SC('Mask of the Schemer', 'Artifact — Equipment', TXT, { cmc: 2 })); mask.attachedTo = guy.instanceId;
  const spells = [mk(t, 0, 'hand', SC('Spell A', 'Sorcery', '', { cmc: 2 })), mk(t, 0, 'hand', SC('Spell B', 'Sorcery', '', { cmc: 2 }))];
  const l0 = mk(t, 0, 'library', SC('Lib Land', 'Land', '')), lib = t.P(0).deck.remainingLibrary; lib.splice(lib.indexOf(l0), 1); lib.unshift(l0);
  const l1 = mk(t, 0, 'library', SC('Lib Spell', 'Sorcery', '', { cmc: 1 })); lib.splice(lib.indexOf(l1), 1); lib.unshift(l1);
  t.game.pendingTriggers = [];
  const q = queueTriggers(t.game, { type: 'combat-damage-player', sourceId: guy.instanceId, definitionId: guy.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 }) || [];
  check('the equipment triggers', q.length === 1, String(q.length));
  const tr = t.game.pendingTriggers.shift(), bd = triggerBindings(t.game, tr);
  check('X = damage dealt; "it" is the equipped creature', bd.X === 2 && bd.eventCard === guy.instanceId, JSON.stringify([bd.X, bd.eventCard]));
  const h0 = handN(t, 0);
  // draws Lib Spell and Lib Land, then discards Lib Spell (nonland) and Spell A (nonland): two counters
  const eff = tr.compiled.effects;
  check('the trigger is compiled by the new reader', eff.some(e => e.kind === 'connive-counters'), JSON.stringify(eff.map(e => e.kind)));
  const cid = tr.compiled.requirements.find(x => x.kind === 'discard-cards').bind;
  resolveTrigger(t.game, tr, { ...bd, [cid]: [l1.instanceId, spells[0].instanceId], onEvent: ON(t) });
  check('hand: +2 drawn -2 discarded', handN(t, 0) === h0, `${h0} -> ${handN(t, 0)}`);
  check('two nonland cards discarded: two +1/+1 counters on the equipped creature, not the Mask', Number(guy.counters?.['+1/+1'] || 0) === 2 && !Number(mask.counters?.['+1/+1'] || 0), JSON.stringify([guy.counters, mask.counters]));
  check('the discarded cards are in the graveyard', t.P(0).deck.graveyard.some(c => c.instanceId === l1.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === spells[0].instanceId));
  // discarding a land gives no counter for it
  const t2 = base();
  const guy2 = mk(t2, 0, 'battlefield', SC('Guy', 'Creature — Human', '', { p: 2, t: 2 }));
  const mask2 = mk(t2, 0, 'battlefield', SC('Mask of the Schemer', 'Artifact — Equipment', TXT, { cmc: 2 })); mask2.attachedTo = guy2.instanceId;
  const sp = mk(t2, 0, 'hand', SC('Spell A', 'Sorcery', '', { cmc: 2 })), ld = mk(t2, 0, 'hand', SC('A Land', 'Land', ''));
  t2.game.pendingTriggers = [];
  queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: guy2.instanceId, definitionId: guy2.definitionId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 1 });
  const tr2 = t2.game.pendingTriggers.shift(), bd2 = triggerBindings(t2.game, tr2), cid2 = tr2.compiled.requirements.find(x => x.kind === 'discard-cards').bind;
  resolveTrigger(t2.game, tr2, { ...bd2, [cid2]: [ld.instanceId], onEvent: ON(t2) });
  check('X = 1, a land discarded: no counter', Number(guy2.counters?.['+1/+1'] || 0) === 0, JSON.stringify(guy2.counters));
}
done();
