// Phase 14 batch 16 (C): Prowl, Freerunning, Impending and trigger wordings that never fired (effects-b126C.js), played through
// castModes / the cast flow and queueTriggers + resolveTrigger with the engine's own bindings.
//   node tests/node/b151.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(151);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { tapManaAbilities } from '../../src/engine/rules.js';
import { castModes } from '../../src/game/casting.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { commit } from '../../src/game/ops.js';
import { log } from '../../src/game/helpers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b151-def-${++uid}`;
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
const clear = t => { t.game.pendingTriggers = []; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const ON = t => e => queueTriggers(t.game, e);
/** queue the event, then resolve every trigger it queued with the engine's own bindings; returns the triggers. */
function fire(t, event, { resolve = true } = {}) {
  clear(t);
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  if (resolve) for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }
  return resolve ? all : queued;
}
const fires = (type, text, x = { p: 2, t: 2 }, name = 'Test Card') => auditTriggers(scryfallToDefinition(SC(name, type, text, x))).map(a => a.fires);
const life = (t, i) => t.P(i).life;
const alive = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const handN = (t, i) => t.P(i).deck.hand.length;

const dmgOf = c => Number(c.damageMarked || 0);
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const TEPH = ['Whenever a creature deals damage to this creature, this creature deals that much damage to that creature.', "Whenever a spell deals damage to this creature, this creature deals that much damage to that spell's controller."].join('\n');
const GHY = 'Whenever another source you control deals exactly 1 damage to a permanent or player, Ghyrson Starn deals 2 damage to that permanent or player.';

section('wordings that fire (audit probe)');
for (const [type, s, x, name] of [
  ['Creature — Beast', TEPH.split('\n')[0], { p: 4, t: 5 }, 'Tephraderm'],
  ['Creature — Beast', TEPH.split('\n')[1], { p: 4, t: 5 }, 'Tephraderm'],
  ['Legendary Creature — Tyranid Human', GHY, { p: 3, t: 3 }, 'Ghyrson Starn, Kelermorph'],
  ['Legendary Creature — Hedgehog Warrior', 'Whenever a creature you control with flash or haste is dealt damage, create a tapped Treasure token.', { p: 3, t: 3 }, 'Sonic the Hedgehog'],
  ['Creature — Zombie', 'Whenever combat damage is dealt to you or a planeswalker you control, if this card is in your graveyard, destroy target attacking creature, then put this card on top of your library.'],
  ['Legendary Creature — Horror', 'Whenever a player mills one or more creature cards, you create a 1/1 black Horror creature token.'],
]) check(`fires: ${s.slice(0, 70)}`, fires(type, s, x, name).every(Boolean), JSON.stringify(fires(type, s, x, name)));

section('compile: the new clauses');
for (const s of ["this creature deals that much damage to that spell's controller.", 'Test Card deals 2 damage to that permanent or player.', 'put a +1/+1 counter on each creature you control with flash or haste.', 'put this card on top of your library.', 'if its prowl cost was paid, draw a card.'])
  check(`supported: ${s}`, compileEffectText(s, { sourceName: 'Test Card' }).supported, JSON.stringify(compileEffectText(s, { sourceName: 'Test Card' })));
check('another name does not read as this card', !compileEffectText('Some Other Card deals 2 damage to that permanent or player.', { sourceName: 'Test Card' }).supported);

section('Tephraderm: damage dealt to it comes back');
{
  const t = base();
  const teph = mk(t, 0, 'battlefield', SC('Tephraderm', 'Creature — Beast', TEPH, { p: 4, t: 9 }));
  const hit = mk(t, 1, 'battlefield', SC('Hitter', 'Creature — Goblin', '', { p: 3, t: 6 }));
  const other = mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Elf', '', { p: 2, t: 6 }));
  const L0 = life(t, 0), L1 = life(t, 1);
  const bolt = mk(t, 1, 'graveyard', SC('Bolt', 'Instant', 'Bolt deals 3 damage to any target.', { colors: ['R'] }));
  const to = (c, srcId, defId, amount, controller, type = 'damage-permanent') => ({ type, sourceId: srcId, definitionId: defId, controllerId: controller, targetId: c.instanceId, amount });
  check('a creature deals 3 to Tephraderm: it deals 3 back to that creature', fire(t, to(teph, hit.instanceId, hit.definitionId, 3, t.P(1).playerId)).length === 1 && dmgOf(hit) === 3 && dmgOf(other) === 0, `${dmgOf(hit)}`);
  hit.damageMarked = 0;
  check('combat damage counts too', fire(t, to(teph, hit.instanceId, hit.definitionId, 2, t.P(1).playerId, 'combat-damage-creature')).length === 1 && dmgOf(hit) === 2);
  check('damage to another creature: nothing', fire(t, to(other, hit.instanceId, hit.definitionId, 2, t.P(1).playerId)).length === 0);
  check('a spell\'s damage does not use the creature wording (only the spell one fires)', (() => { const r = fire(t, to(teph, bolt.instanceId, bolt.definitionId, 3, t.P(1).playerId)); return r.length === 1 && life(t, 1) === L1 - 3 && dmgOf(hit) === 2; })(), `${life(t, 1)} ${dmgOf(hit)}`);
  check('the spell trigger hits that spell\'s controller for that much (3)', life(t, 1) === L1 - 3 && life(t, 0) === L0, `${life(t, 0)} ${life(t, 1)}`);
  // the damaging creature died before the trigger resolved
  const q = fire(t, to(teph, hit.instanceId, hit.definitionId, 2, t.P(1).playerId), { resolve: false });
  t.P(1).deck.battlefield = t.P(1).deck.battlefield.filter(c => c !== hit); t.P(1).deck.graveyard.push(hit);
  let err = null; try { for (const tr of [...t.game.pendingTriggers]) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); } catch (e) { err = e; }
  check('the creature already gone: the trigger does nothing, no error', !err && q.length === 1, String(err));
}

section('Ghyrson Starn, Kelermorph: exactly 1 damage from another source of mine');
{
  const t = base();
  const gh = mk(t, 0, 'battlefield', SC('Ghyrson Starn, Kelermorph', 'Legendary Creature — Tyranid Human', GHY, { p: 3, t: 3 }));
  const mine = mk(t, 0, 'battlefield', SC('My Pinger', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const foe = mk(t, 1, 'battlefield', SC('Their Wall', 'Creature — Wall', '', { p: 0, t: 6 }));
  const L1 = life(t, 1);
  const theirs = mk(t, 1, 'battlefield', SC('Their Pinger', 'Creature — Goblin', '', { p: 1, t: 1 }));
  const dm = (src, controller, target, amount, type = 'damage-permanent') => ({ type, sourceId: src.instanceId, definitionId: src.definitionId, controllerId: controller, targetId: target?.instanceId, amount });
  check('exactly 1 to a creature: 2 more damage to that creature', fire(t, dm(mine, t.P(0).playerId, foe, 1)).length === 1 && dmgOf(foe) === 2, `${dmgOf(foe)}`);
  foe.damageMarked = 0;
  check('exactly 1 combat damage to a creature counts', fire(t, dm(mine, t.P(0).playerId, foe, 1, 'combat-damage-creature')).length === 1 && dmgOf(foe) === 2);
  foe.damageMarked = 0;
  check('2 damage: nothing', fire(t, dm(mine, t.P(0).playerId, foe, 2)).length === 0 && dmgOf(foe) === 0);
  check('an opponent\'s source: nothing', fire(t, dm(theirs, t.P(1).playerId, mine, 1)).length === 0);
  check('Ghyrson itself: nothing ("another source")', fire(t, dm(gh, t.P(0).playerId, foe, 1)).length === 0 && dmgOf(foe) === 0);
  const pl = { type: 'damage-player', sourceId: mine.instanceId, definitionId: mine.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 };
  check('exactly 1 to a player: 2 damage to that player', fire(t, pl).length === 1 && life(t, 1) === L1 - 2, `${life(t, 1)}`);
  const pl2 = { ...pl, type: 'combat-damage-player' };
  check('combat damage to a player: 2 damage to that player', fire(t, pl2).length === 1 && life(t, 1) === L1 - 4, `${life(t, 1)}`);
  // the damaged permanent is Ghyrson himself: the 2 damage goes to him, not to the source
  check('damage dealt to Ghyrson: the 2 damage goes to Ghyrson', fire(t, dm(mine, t.P(0).playerId, gh, 1)).length === 1 && dmgOf(gh) === 2 && dmgOf(mine) === 0, `${dmgOf(gh)} ${dmgOf(mine)}`);
}

section('Sonic the Hedgehog: a creature of mine with flash or haste is dealt damage; counters on each');
{
  const t = base();
  const SON = 'Whenever Sonic the Hedgehog attacks, put a +1/+1 counter on each creature you control with flash or haste.\nWhenever a creature you control with flash or haste is dealt damage, create a tapped Treasure token.';
  const sonic = mk(t, 0, 'battlefield', SC('Sonic the Hedgehog', 'Legendary Creature — Hedgehog Warrior', `Haste\n${SON}`, { p: 3, t: 3, keywords: ['Haste'] }));
  const hasty = mk(t, 0, 'battlefield', SC('Hasty', 'Creature — Goblin', 'Haste', { p: 2, t: 2, keywords: ['Haste'] }));
  const flashy = mk(t, 0, 'battlefield', SC('Flashy', 'Creature — Faerie', 'Flash', { p: 2, t: 2, keywords: ['Flash'] }));
  const slow = mk(t, 0, 'battlefield', SC('Slow', 'Creature — Ent', '', { p: 2, t: 2 }));
  const foeHasty = mk(t, 1, 'battlefield', SC('Foe Hasty', 'Creature — Goblin', 'Haste', { p: 2, t: 2, keywords: ['Haste'] }));
  const dm = (target, amount = 1, type = 'damage-permanent') => ({ type, sourceId: foeHasty.instanceId, definitionId: foeHasty.definitionId, controllerId: t.P(1).playerId, targetId: target.instanceId, amount });
  const treasures = () => t.P(0).deck.battlefield.filter(c => c.token && /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;
  check('a hasty creature of mine is dealt damage: a Treasure', fire(t, dm(hasty)).length === 1 && treasures() === 1);
  check('a flash creature too', fire(t, dm(flashy)).length === 1 && treasures() === 2);
  check('a creature with neither: nothing', fire(t, dm(slow)).length === 0 && treasures() === 2);
  check('their haste creature: nothing', fire(t, dm(foeHasty)).length === 0 && treasures() === 2);
  check('Sonic himself (haste): a Treasure', fire(t, dm(sonic, 2, 'combat-damage-creature')).length === 1 && treasures() === 3);
  check('0 damage: nothing', fire(t, dm(hasty, 0)).length === 0);
  const atk = fire(t, { type: 'attacks', sourceId: sonic.instanceId, definitionId: sonic.definitionId, controllerId: t.P(0).playerId });
  check('Sonic attacks: +1/+1 counter on each creature of mine with flash or haste (Sonic, Hasty, Flashy), none on Slow', atk.length === 1 && ctr(sonic) === 1 && ctr(hasty) === 1 && ctr(flashy) === 1 && ctr(slow) === 0 && ctr(foeHasty) === 0, `${ctr(sonic)} ${ctr(hasty)} ${ctr(flashy)} ${ctr(slow)} ${ctr(foeHasty)}`);
}

section('Vengeful Pharaoh: combat damage to me or my planeswalker, from the graveyard');
{
  const t = base();
  const PH = 'Deathtouch\nWhenever combat damage is dealt to you or a planeswalker you control, if this card is in your graveyard, destroy target attacking creature, then put this card on top of your library.';
  const ph = mk(t, 0, 'graveyard', SC('Vengeful Pharaoh', 'Creature — Zombie', PH, { p: 5, t: 4, keywords: ['Deathtouch'] }));
  const atk = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Goblin', '', { p: 2, t: 2 }));
  const atk2 = mk(t, 1, 'battlefield', SC('Attacker Two', 'Creature — Goblin', '', { p: 2, t: 2 }));
  const pw = mk(t, 0, 'battlefield', SC('My Walker', 'Legendary Planeswalker — Jace', '', { cost: '{3}{U}' })); pw.counters = { loyalty: 4 };
  const pw2 = mk(t, 1, 'battlefield', SC('Their Walker', 'Legendary Planeswalker — Jace', '', {})); pw2.counters = { loyalty: 4 };
  t.game.combatState = { attackers: [atk, atk2].map(c => ({ instanceId: c.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId })), blocks: {} };
  const dmg = (c, extra = {}) => ({ type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2, ...extra });
  const q = fire(t, dmg(atk), { resolve: false });
  check('combat damage to me: it triggers from the graveyard', q.length === 1);
  const q2 = queueTriggers(t.game, dmg(atk2)) || [];
  check('a second source in the same damage step: still one trigger', q2.length === 0 && t.game.pendingTriggers.length === 1, `${q2.length} ${t.game.pendingTriggers.length}`);
  const tr = t.game.pendingTriggers[0];
  check('the trigger has a target (an attacking creature) to gather', (tr.compiled.requirements || []).some(r => r.kind === 'target' && /attacking/.test(r.scope)), JSON.stringify(tr.compiled.requirements));
  resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), target0: atk.instanceId, onEvent: ON(t) }); t.game.pendingTriggers = [];
  check('the attacker is destroyed and the Pharaoh goes on top of my library', inZone(t, 1, 'graveyard', atk) && !inZone(t, 0, 'graveyard', ph) && t.P(0).deck.remainingLibrary[0]?.instanceId === ph.instanceId, `${t.P(0).deck.remainingLibrary[0]?.instanceId} vs ${ph.instanceId}`);
  // not in the graveyard any more: no trigger and nothing happens
  check('on the battlefield / library: no trigger', fire(t, dmg(atk2), { resolve: false }).length === 0);
  // a planeswalker of mine
  t.P(0).deck.remainingLibrary = t.P(0).deck.remainingLibrary.filter(c => c !== ph); ph.zone = 'graveyard'; t.P(0).deck.graveyard.push(ph);
  check('combat damage to my planeswalker: it triggers', fire(t, { type: 'combat-damage-creature', sourceId: atk2.instanceId, definitionId: atk2.definitionId, controllerId: t.P(1).playerId, targetId: pw.instanceId, amount: 2 }, { resolve: false }).length === 1);
  clear(t);
  check('combat damage to their planeswalker: nothing', fire(t, { type: 'combat-damage-creature', sourceId: atk2.instanceId, definitionId: atk2.definitionId, controllerId: t.P(1).playerId, targetId: pw2.instanceId, amount: 2 }, { resolve: false }).length === 0);
  check('combat damage to a creature of mine: nothing', fire(t, { type: 'combat-damage-creature', sourceId: atk2.instanceId, definitionId: atk2.definitionId, controllerId: t.P(1).playerId, targetId: mk(t, 0, 'battlefield', SC('Guard', 'Creature — Human', '', { p: 1, t: 1 })).instanceId, amount: 2 }, { resolve: false }).length === 0);
  check('combat damage to the opponent (not me): nothing', fire(t, { ...dmg(atk), controllerId: t.P(0).playerId, playerId: t.P(1).playerId }, { resolve: false }).length === 0);
}

section('Zellix, Sanity Flayer: a player mills creature cards');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Zellix, Sanity Flayer', 'Legendary Creature — Horror', 'Hive Mind — Whenever a player mills one or more creature cards, you create a 1/1 black Horror creature token.', { p: 2, t: 3 }));
  const horrors = () => t.P(0).deck.battlefield.filter(c => c.token && /Horror/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;
  top(t, 1, [SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Rock', 'Artifact'), SC('Bear C', 'Creature — Bear', '', { p: 2, t: 2 })]);
  clear(t);
  applyEffects(t.game, t.P(0).playerId, compileEffectText('Target player mills three cards.', { sourceName: 'Test Card' }).effects, { sourceId: null, player0: t.P(1).playerId, onEvent: ON(t) });
  const n = t.game.pendingTriggers.length;
  for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
  check('two creature cards milled in one action: one Horror', n === 1 && horrors() === 1, `${n} ${horrors()}`);
  top(t, 0, [SC('Rock A', 'Artifact'), SC('Rock B', 'Land')]);
  clear(t);
  applyEffects(t.game, t.P(0).playerId, compileEffectText('Mill two cards.', { sourceName: 'Test Card' }).effects, { sourceId: null, onEvent: ON(t) });
  check('only noncreature cards milled: nothing', t.game.pendingTriggers.length === 0, `${t.game.pendingTriggers.length}`);
}

// ---- alternative costs: Prowl, Freerunning, Impending --------------------------------------------------------------------------------
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function setup() {
  const t = base();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const c of t.P(0).deck.battlefield) c.enteredTurn = 0;
  t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(0).playerId;
  return t;
}
const modeIds = (t, c) => castModes(t.game, t.P(0), c, t.game.cardDefinitions[c.definitionId]).map(m => m.id);
const hitBy = (t, i, c, amount = 2) => queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(i).playerId, playerId: t.P(1 - i).playerId, amount });
const defNow = (t, c) => definitionFor(t.game, c);
const lands = t => t.P(0).deck.battlefield.filter(c => !c.tapped && /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;

section('Prowl: cast for the prowl cost after one of the card\'s creature types dealt combat damage to a player');
{
  const FAE = SC('Latchkey Faerie', 'Creature — Faerie Rogue', 'Flying\nProwl {2}{U} (You may cast this for its prowl cost if you dealt combat damage to a player this turn with a Faerie or Rogue.)\nWhen this creature enters, if its prowl cost was paid, draw a card.', { cost: '{3}{U}', p: 3, t: 2, colors: ['U'] });
  const t = setup();
  const f = mk(t, 0, 'hand', FAE);
  const rogue = mk(t, 0, 'battlefield', SC('Cutpurse', 'Creature — Human Rogue', '', { p: 2, t: 2 }));
  const elf = mk(t, 0, 'battlefield', SC('Llanowar Scout', 'Creature — Elf Scout', '', { p: 1, t: 1 }));
  check('no combat damage yet: only the normal cast', modeIds(t, f).join() === 'normal', modeIds(t, f).join());
  hitBy(t, 0, elf);
  check('an Elf dealt damage: no prowl (not a Faerie or Rogue)', !modeIds(t, f).includes('prowl'));
  hitBy(t, 1, rogue);   // the opponent's Rogue does not count for me
  check('an opponent\'s damage does not count', !modeIds(t, f).includes('prowl'));
  hitBy(t, 0, rogue);
  check('a Rogue of mine dealt damage: prowl is offered at {2}{U}', modeIds(t, f).includes('prowl') && castModes(t.game, t.P(0), f, t.game.cardDefinitions[f.definitionId]).find(m => m.id === 'prowl').cost === '{2}{U}', modeIds(t, f).join());
  // cast it for prowl: 3 mana, and it draws on entering; cast normally it does not
  const h0 = handN(t, 0), l0 = lands(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: f.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, [['castMode', 'prowl']]);
  settle(t);
  check('cast for prowl: it is on the battlefield with castMode prowl, costing 3', inZone(t, 0, 'battlefield', f) && f.castMode === 'prowl' && l0 - lands(t) === 3, `${f.castMode} ${l0 - lands(t)} ${f.zone}`);
  check('"if its prowl cost was paid, draw a card": drew one', handN(t, 0) === h0 - 1 + 1, `${h0} -> ${handN(t, 0)}`);
  // normal cast: no draw
  const t2 = setup(); const f2 = mk(t2, 0, 'hand', FAE); const h2 = handN(t2, 0);
  const r2 = t2.ctl.dispatch({ type: 'play', instanceId: f2.instanceId }, t2.as(0)); if (!r2.ok) throw new Error(r2.error);
  settle(t2);
  check('cast normally: on the battlefield, no card drawn', inZone(t2, 0, 'battlefield', f2) && handN(t2, 0) === h2 - 1 && f2.castMode !== 'prowl', `${handN(t2, 0)} ${h2} ${f2.castMode}`);
  // the tally is per turn
  t.game.turnNumber += 1;
  check('next turn the damage no longer counts', !modeIds(t, mk(t, 0, 'hand', FAE)).includes('prowl'));
  // a Kindred Rogue sorcery with a rider
  const t3 = setup(); const th = mk(t3, 0, 'hand', SC('Morsel Theft', 'Kindred Sorcery — Rogue', 'Prowl {1}{B} (You may cast this for its prowl cost if you dealt combat damage to a player this turn with a Rogue.)\nTarget player loses 3 life and you gain 3 life. If this spell\'s prowl cost was paid, draw a card.', { cost: '{2}{B}{B}', colors: ['B'] }));
  check('a Rogue spell with no Rogue damage: no prowl', !modeIds(t3, th).includes('prowl'));
  hitBy(t3, 0, mk(t3, 0, 'battlefield', SC('Cutpurse', 'Creature — Human Rogue', '', { p: 2, t: 2 })));
  check('a Rogue dealt damage: the Kindred spell can prowl', modeIds(t3, th).includes('prowl'));
}

section('Freerunning: an Assassin or a commander dealt combat damage to a player');
{
  const HAR = SC('Merciless Harlequin', 'Creature — Human Assassin', 'Freerunning {1}{U} (You may cast this spell for its freerunning cost if you dealt combat damage to a player this turn with an Assassin or commander.)\nWhen this creature enters, you draw a card and you lose 1 life.', { cost: '{2}{U}', p: 2, t: 2, colors: ['U'] });
  const t = setup();
  const h = mk(t, 0, 'hand', HAR);
  const assassin = mk(t, 0, 'battlefield', SC('Cutthroat', 'Creature — Human Assassin', '', { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  hitBy(t, 0, bear);
  check('a Bear dealt damage: no freerunning', !modeIds(t, h).includes('freerunning'));
  hitBy(t, 1, assassin);
  check('the opponent\'s Assassin does not count', !modeIds(t, h).includes('freerunning'));
  hitBy(t, 0, assassin);
  check('an Assassin of mine dealt damage: freerunning at {1}{U}', castModes(t.game, t.P(0), h, t.game.cardDefinitions[h.definitionId]).find(m => m.id === 'freerunning')?.cost === '{1}{U}');
  const t2 = setup(); const h2 = mk(t2, 0, 'hand', HAR);
  const cmd = mk(t2, 0, 'battlefield', SC('My Commander', 'Legendary Creature — Bear', '', { p: 3, t: 3 }));
  hitBy(t2, 0, cmd);
  check('a creature that is not a commander: no freerunning', !modeIds(t2, h2).includes('freerunning'));
  t2.P(0).commanders = [{ cardId: cmd.definitionId, zone: 'battlefield' }];
  const t2b = t2; hitBy(t2b, 0, cmd);
  check('my commander dealt damage: freerunning is offered', modeIds(t2b, h2).includes('freerunning'));
  // cast it for the freerunning cost: 2 mana
  const l0 = lands(t2b);
  const r = t2b.ctl.dispatch({ type: 'play', instanceId: h2.instanceId }, t2b.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t2b, [['castMode', 'freerunning']]);
  check('cast for freerunning: 2 mana, on the battlefield, drew and lost 1 life', inZone(t2b, 0, 'battlefield', h2) && l0 - lands(t2b) === 2 && life(t2b, 0) === 39, `${l0 - lands(t2b)} ${life(t2b, 0)}`);
}

section('Impending: enters with time counters, not a creature, one counter off at my end step');
{
  const OVL = SC('Overlord of the Floodpits', 'Enchantment Creature — Avatar Horror', 'Impending 4—{1}{U}{U} (If you cast this spell for its impending cost, it enters with four time counters and isn\'t a creature until the last is removed. At the beginning of your end step, remove a time counter from it.)\nFlying\nWhenever this permanent enters or attacks, draw two cards, then discard a card.', { cost: '{3}{U}{U}', p: 5, t: 3, colors: ['U'], keywords: ['Flying'] });
  const t = setup();
  const o = mk(t, 0, 'hand', OVL);
  check('both the full cost and the impending cost are offered', modeIds(t, o).join() === 'normal,impending', modeIds(t, o).join());
  const l0 = lands(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: o.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, [['castMode', 'impending'], [d => /discard/i.test(d.key), d => [(d.options || [])[0]?.id]]]);
  check('cast for {1}{U}{U}: three mana, on the battlefield with four time counters', inZone(t, 0, 'battlefield', o) && l0 - lands(t) === 3 && ctr(o, 'time') === 4, `${l0 - lands(t)} ${ctr(o, 'time')} ${o.zone}`);
  check('it is not a creature while it has a time counter', !/\bCreature\b/.test(defNow(t, o).typeLine) && /Enchantment/.test(defNow(t, o).typeLine), defNow(t, o).typeLine);
  check('its enters trigger still happened (drew two, discarded one)', handN(t, 0) >= 1, `${handN(t, 0)}`);
  // end step of my turn: one counter off
  const q = queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }) || [];
  for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
  check('my end step: 4 -> 3 time counters', q.length === 1 && ctr(o, 'time') === 3, `${q.length} ${ctr(o, 'time')}`);
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(1).playerId });
  check('the opponent\'s end step: no change', t.game.pendingTriggers.length === 0 && ctr(o, 'time') === 3);
  for (let i = 0; i < 3; i++) { clear(t); queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); }
  check('after the last counter is removed it is a creature again', ctr(o, 'time') === 0 && /\bCreature\b/.test(defNow(t, o).typeLine) && !t.game.pendingTriggers.length, `${ctr(o, 'time')} ${defNow(t, o).typeLine}`);
  clear(t); queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
  check('with no counters left nothing more happens', t.game.pendingTriggers.length === 0);
  // cast normally: a creature with no time counters
  const t2 = setup(); const o2 = mk(t2, 0, 'hand', OVL);
  t2.give(0, 'Island', 'battlefield'); t2.give(0, 'Island', 'battlefield');
  const r2 = t2.ctl.dispatch({ type: 'play', instanceId: o2.instanceId }, t2.as(0)); if (!r2.ok) throw new Error(r2.error);
  settle(t2, [['castMode', 'normal']]);
  check('cast for its full cost: a creature, no time counters', inZone(t2, 0, 'battlefield', o2) && ctr(o2, 'time') === 0 && /\bCreature\b/.test(defNow(t2, o2).typeLine), `${o2.zone} ${ctr(o2, 'time')}`);
}

section('Overlord of the Hauntwoods: the Everywhere token');
{
  const t = setup();
  const r = compileEffectText('create a tapped colorless land token named Everywhere that is every basic land type.', { sourceName: 'Overlord of the Hauntwoods' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: ON(t) });
  const tok = t.P(0).deck.battlefield.find(c => c.token && t.game.cardDefinitions[c.definitionId]?.name === 'Everywhere');
  const d = tok && definitionFor(t.game, tok);
  check('a tapped land token named Everywhere with all five basic land types', !!tok && tok.tapped && /^Token Land/.test(d.typeLine) && ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].every(w => d.typeLine.includes(w)), d?.typeLine);
  const abil = tok ? tapManaAbilities(d) : [];
  const colors = new Set(abil.flatMap(a => a.options || []));
  check('it taps for each of the five colours', ['W', 'U', 'B', 'R', 'G'].every(c => [...colors].some(o => String(o).includes(c))), JSON.stringify(abil.map(a => a.options)));
}

done();
