// Phase 14 batch 37 (agent A): card wordings in effects-b147A.js. Each wording is played through the real engine (applyEffects /
// triggerBindings) with the result checked, including a case where it must not happen.   node tests/node/b212.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(37);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b212-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const CRE = (n, p, tt, x = {}, text = '', type = 'Creature — Bear') => SC(n, type, text, { p, t: tt, ...x });
const def = (t, c) => definitionFor(t.game, c);
const pw = (t, c) => effectivePower(c, def(t, c), t.game);
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const setBlocks = (t, attacker, blockers, defender) => {
  t.game.combatState = { attackers: [{ instanceId: attacker.instanceId, defenderId: defender, playerId: t.P(0).playerId }], defenders: [defender], blocks: { [defender]: { assignments: blockers.map(b => ({ attackerId: attacker.instanceId, blockerId: b.instanceId })) } }, damage: [], waitingFor: null, resolved: false };
};

section('compile: every new wording is supported');
for (const s of [
  'it deals 1 damage to each creature without flying defending player controls.',
  'this creature deals 1 damage to each creature defending player controls.',
  'Defending player discards all the cards in their hand, then draws that many cards.',
  'This creature gets +3/+3 and becomes a Bear Berserker until end of turn.',
  'Each creature without flanking blocking this creature gets -1/-1 until end of turn.',
  "Target creature can't be blocked this turn except by Walls.",
  'Target player loses 1 life and reveals their hand.',
  'This creature gains flying.',
  'Destroy all enchantments of the color of your choice.',
  'Untap all creatures of the creature type of your choice.',
  "If the top card of target player's graveyard is a creature card, put that card on top of that player's library.",
  'Sacrifice this creature unless you mill two cards.',
  'Destroy this creature unless you pay {3}{B}{B}{B}. If this creature is destroyed this way, it deals 7 damage to you.',
  'Defending player may pay {4}. If that player doesn\'t, this creature can\'t be blocked this turn.',
  'Destroy target creature an opponent controls. Each other creature that player controls gets -2/-0 until end of turn.',
  'Tap all creatures that blocked this creature this turn. They don\'t untap during their controller\'s next untap step.',
  'Reveal the top card of your library. If it has the same name as a card in your graveyard, put it into your graveyard. Otherwise, draw a card.',
  "Destroy target creature. If a white creature dies this way, Test Card deals damage to that creature's controller equal to the creature's power.",
  "Target player sacrifices an artifact or creature of their choice. Test Card deals damage to that player equal to that permanent's mana value.",
  "Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card's mana value. Put all other cards revealed this way into your graveyard.",
  'You may have it deal 2 damage to another creature you control. If you do, draw a card.',
  'Discard any number of creature cards. For each card discarded this way, put two +1/+1 counters on this creature.',
]) { const r = comp(s); check(`supported: ${s.slice(0, 70)}`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported)); }
section('compile: near misses stay by hand');
for (const s of [
  'it deals 1 damage to each creature without flying you control.',
  'Defending player discards all the cards in their hand.',
  'This creature gets +3/+3 and becomes a Frobnitz until end of turn.',
  "Target creature can't be blocked this turn except by Frobnitzs.",
  'Destroy all enchantments of the color of their choice.',
  'Destroy target creature. If a white creature dies this way, Test Card deals damage to you equal to the creature\'s power.',
  'Destroy this creature unless you pay {3}{B}{B}{B}. If this creature is destroyed this way, it deals 7 damage to target player.',
]) check(`by hand: ${s.slice(0, 70)}`, !comp(s).supported);

section('Scalding Salamander / Gouged Zealot: each creature the defending player controls');
{
  const t = base(), P1 = t.P(1).playerId;
  const sal = mk(t, 0, 'battlefield', CRE('Salamander', 2, 2)), mine = mk(t, 0, 'battlefield', CRE('Mine', 2, 2));
  const fl = mk(t, 1, 'battlefield', CRE('Flier', 2, 5, {}, 'Flying', 'Creature — Bird')), gr = mk(t, 1, 'battlefield', CRE('Grounded', 2, 5));
  const txt = 'You may have it deal 1 damage to each creature without flying defending player controls.';
  const r = comp(txt);
  const q = r.requirements.find(x => x.kind === 'yes-no');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sal.instanceId, defendingPlayer: P1, [q.bind]: false });
  check('declined: nothing is damaged', !Number(gr.damageMarked || 0) && !Number(fl.damageMarked || 0));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sal.instanceId, defendingPlayer: P1, [q.bind]: true });
  check('chosen: the creature without flying is dealt 1', Number(gr.damageMarked || 0) === 1);
  check('chosen: the flier, the attacker and its controller\'s creatures are not', !Number(fl.damageMarked || 0) && !Number(sal.damageMarked || 0) && !Number(mine.damageMarked || 0));
  const z = comp('If there are four or more card types among cards in your graveyard, this creature deals 1 damage to each creature defending player controls.');
  check('Gouged Zealot compiles', z.supported && !z.unsupported.length, JSON.stringify(z.unsupported));
  const gy = t.P(0).deck.graveyard;
  for (const [n, ty] of [['A', 'Creature — Bear'], ['B', 'Land'], ['C', 'Artifact']]) mk(t, 0, 'graveyard', SC(n, ty));
  applyEffects(t.game, t.P(0).playerId, z.effects, { sourceId: sal.instanceId, defendingPlayer: P1 });
  check('Zealot: three card types, no damage', Number(fl.damageMarked || 0) === 0 && Number(gr.damageMarked || 0) === 1);
  mk(t, 0, 'graveyard', SC('D', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, z.effects, { sourceId: sal.instanceId, defendingPlayer: P1 });
  check('Zealot: four card types, every creature of the defending player takes 1', Number(fl.damageMarked || 0) === 1 && Number(gr.damageMarked || 0) === 2 && !Number(mine.damageMarked || 0));
}

section('Robber Fly: the blocked creature\'s defending player discards their hand, then draws that many');
{
  const t = base(), P1 = t.P(1).playerId;
  const fly = mk(t, 0, 'battlefield', CRE('Fly', 2, 1, {}, 'Flying', 'Creature — Insect')), blk = mk(t, 1, 'battlefield', CRE('Blocker', 1, 1, {}, 'Reach'));
  for (let k = 0; k < 3; k++) mk(t, 1, 'hand', SC(`Card${k}`, 'Instant'));
  for (let k = 0; k < 2; k++) mk(t, 0, 'hand', SC(`Mine${k}`, 'Instant'));
  setBlocks(t, fly, [blk], P1);
  const b = triggerBindings(t.game, { sourceId: fly.instanceId, abilityText: 'Whenever this creature becomes blocked, defending player discards all the cards in their hand, then draws that many cards.', event: { type: 'blocks', attackerId: fly.instanceId, blockerId: blk.instanceId, sourceId: blk.instanceId, controllerId: P1 } });
  const r = comp('Defending player discards all the cards in their hand, then draws that many cards.');
  const oldIds = t.P(1).deck.hand.map(c => c.instanceId), gy0 = t.P(1).deck.graveyard.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, sourceId: fly.instanceId });
  check('the defender has three cards again', t.P(1).deck.hand.length === 3, String(t.P(1).deck.hand.length));
  check('the old cards are in the graveyard, new ones in hand', oldIds.every(id => t.P(1).deck.graveyard.some(c => c.instanceId === id)) && !t.P(1).deck.hand.some(c => oldIds.includes(c.instanceId)) && t.P(1).deck.graveyard.length === gy0 + 3);
  check('the attacker\'s controller is untouched', t.P(0).deck.hand.length === 2);
  const t2 = base(); const fly2 = mk(t2, 0, 'battlefield', CRE('Fly', 2, 1)); setBlocks(t2, fly2, [], t2.P(1).playerId);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: fly2.instanceId });
  check('an empty hand discards and draws nothing', t2.P(1).deck.hand.length === 0);
}

section('Ursine Champion: +3/+3 and becomes a Bear Berserker (types replaced) until end of turn');
{
  const t = base(); const u = mk(t, 0, 'battlefield', CRE('Ursine', 3, 3, {}, '', 'Creature — Human Berserker'));
  run(t, 'This creature gets +3/+3 and becomes a Bear Berserker until end of turn.', { sourceId: u.instanceId });
  const tl = def(t, u).typeLine;
  check('6 power, Bear Berserker, no longer Human', pw(t, u) === 6 && /Bear/.test(tl) && /Berserker/.test(tl) && !/Human/.test(tl), `${pw(t, u)} ${tl}`);
}

section('Knight of Valor: each creature without flanking that blocks it gets -1/-1');
{
  const t = base(), P1 = t.P(1).playerId;
  const k = mk(t, 0, 'battlefield', CRE('Knight', 2, 2, {}, 'Flanking', 'Creature — Human Knight'));
  const b1 = mk(t, 1, 'battlefield', CRE('Plain', 3, 3)), b2 = mk(t, 1, 'battlefield', CRE('Flank', 3, 3, {}, 'Flanking', 'Creature — Knight')), other = mk(t, 1, 'battlefield', CRE('Bystander', 3, 3));
  setBlocks(t, k, [b1, b2], P1);
  run(t, 'Each creature without flanking blocking this creature gets -1/-1 until end of turn.', { sourceId: k.instanceId });
  check('the blocker without flanking is 2/2', pw(t, b1) === 2);
  check('the blocker with flanking and a non-blocker are unchanged', pw(t, b2) === 3 && pw(t, other) === 3);
}

section("Joven's Tools: can't be blocked except by Walls");
{
  const t = base(); const c = mk(t, 0, 'battlefield', CRE('Runner', 2, 2));
  const r = run(t, "Target creature can't be blocked this turn except by Walls.", { target0: c.instanceId });
  check('one target, the Wall restriction on it', r.requirements.length === 1 && r.effects[0].kind === 'b135B-except-subtype' && r.effects[0].subtype === 'Wall' && r.effects[0].bind === r.requirements[0].bind);
  check('the creature carries the restriction', JSON.stringify(c.temporaryEffects || []).includes('Wall'), JSON.stringify(c.temporaryEffects || []));
}

section('Thoughtcutter Agent: the same player loses life and reveals their hand');
{
  const t = base(); t.P(1).life = 40;
  const r = comp('Target player loses 1 life and reveals their hand.');
  check('one player target; both effects use it', r.requirements.length === 1 && r.effects[0].bind === r.requirements[0].bind && r.effects[1].kind === 'reveal-hand' && r.effects[1].playerBind === r.requirements[0].bind, JSON.stringify(r.effects));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('that player loses 1 life, the other does not', t.P(1).life === 39 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
}

section('Mist Dragon: gains / loses flying with no end');
{
  const t = base(); const d = mk(t, 0, 'battlefield', CRE('Dragon', 5, 5, {}, '', 'Creature — Dragon'));
  check('starts without flying', !hasKeyword(d, def(t, d), 'flying', t.game));
  run(t, 'This creature gains flying.', { sourceId: d.instanceId });
  check('gains flying', hasKeyword(d, def(t, d), 'flying', t.game));
  d.temporaryEffects = (d.temporaryEffects || []).filter(e => e?.expires !== 'cleanup');   // end of turn cleanup (phase.js)
  check('still has flying after the turn ends', hasKeyword(d, def(t, d), 'flying', t.game));
  run(t, 'This creature loses flying.', { sourceId: d.instanceId });
  check('loses flying', !hasKeyword(d, def(t, d), 'flying', t.game));
  run(t, 'This creature gains flying.', { sourceId: d.instanceId });
  check('and gains it again', hasKeyword(d, def(t, d), 'flying', t.game));
  const f = mk(t, 0, 'battlefield', CRE('Native', 2, 2, {}, 'Flying', 'Creature — Bird'));
  run(t, 'This creature loses flying.', { sourceId: f.instanceId });
  check('a creature with printed flying loses it', !hasKeyword(f, def(t, f), 'flying', t.game));
}

section('Root Greevil: destroy all enchantments of the chosen color');
{
  const t = base();
  const g1 = mk(t, 0, 'battlefield', SC('Green Ench', 'Enchantment', '', { colors: ['G'] })), g2 = mk(t, 1, 'battlefield', SC('Green Ench 2', 'Enchantment', '', { colors: ['G'] }));
  const w = mk(t, 1, 'battlefield', SC('White Ench', 'Enchantment', '', { colors: ['W'] })), gc = mk(t, 0, 'battlefield', CRE('Green Bear', 2, 2, { colors: ['G'] }));
  const r = comp('Destroy all enchantments of the color of your choice.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'G' });
  check('both green enchantments are destroyed (any player\'s)', !onBf(t, 0, g1) && !onBf(t, 1, g2) && inGy(t, 0, g1) && inGy(t, 1, g2));
  check('the white enchantment and the green creature stay', onBf(t, 1, w) && onBf(t, 0, gc));
}

section('Riptide Chronologist: untap all creatures of the chosen type');
{
  const t = base();
  const e1 = mk(t, 0, 'battlefield', CRE('Elf A', 1, 1, {}, '', 'Creature — Elf')), e2 = mk(t, 1, 'battlefield', CRE('Elf B', 1, 1, {}, '', 'Creature — Elf Warrior')), b = mk(t, 1, 'battlefield', CRE('Bear', 2, 2));
  for (const c of [e1, e2, b]) c.tapped = true;
  const r = comp('Untap all creatures of the creature type of your choice.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'Elf' });
  check('every Elf untaps, other creatures stay tapped', !e1.tapped && !e2.tapped && b.tapped, `${e1.tapped} ${e2.tapped} ${b.tapped}`);
}

section("Guiding Spirit: a creature card on top of a graveyard goes on top of its owner's library");
{
  const t = base(); const r = comp("If the top card of target player's graveyard is a creature card, put that card on top of that player's library.");
  mk(t, 1, 'graveyard', SC('Old', 'Instant')); const cr = mk(t, 1, 'graveyard', CRE('Top Bear', 2, 2));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('the creature on top moves to the top of the library', t.P(1).deck.remainingLibrary[0]?.instanceId === cr.instanceId && !inGy(t, 1, cr));
  const gy1 = t.P(1).deck.graveyard.length; mk(t, 1, 'graveyard', SC('Top Spell', 'Sorcery'));
  const lib1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('a noncreature card on top: nothing moves', t.P(1).deck.graveyard.length === gy1 + 1 && t.P(1).deck.remainingLibrary.length === lib1);
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('an empty graveyard is fine', true);
}

section('Deep Spawn: sacrifice unless you mill two cards');
{
  const r = comp('Sacrifice this creature unless you mill two cards.');
  check('echo-style may-pay pair with a mill of 2', r.effects[0].kind === 'may-pay' && r.effects[0].invert && r.effects[0].doEffects?.[0]?.kind === 'mill' && r.effects[0].doEffects[0].amount === 2 && r.effects[1].kind === 'sacrifice', JSON.stringify(r.effects));
  const t = base(); const s = mk(t, 0, 'battlefield', CRE('Spawn', 6, 6)); const lib0 = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, mayPaid: true });
  check('milled: it stays and two cards were milled', onBf(t, 0, s) && t.P(0).deck.remainingLibrary.length === lib0 - 2, `${lib0} -> ${t.P(0).deck.remainingLibrary.length}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, mayPaid: false });
  check('not milled: it is sacrificed', !onBf(t, 0, s) && inGy(t, 0, s));
}

section('Cosmic Horror: destroy unless you pay; destroyed this way = 7 damage to you');
{
  const r = comp('Destroy this creature unless you pay {3}{B}{B}{B}. If this creature is destroyed this way, it deals 7 damage to you.');
  check('may-pay of the cost, then one effect', r.effects[0].kind === 'may-pay' && r.effects[0].cost === '{3}{B}{B}{B}' && r.effects[0].invert && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base(); const h = mk(t, 0, 'battlefield', CRE('Horror', 7, 7, {}, 'First strike', 'Creature — Horror')); t.P(0).life = 40;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId, mayPaid: true });
  check('paid: it stays, no damage', onBf(t, 0, h) && t.P(0).life === 40);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId, mayPaid: false });
  check('not paid: destroyed and 7 damage', !onBf(t, 0, h) && inGy(t, 0, h) && t.P(0).life === 33, String(t.P(0).life));
  const h2 = mk(t, 0, 'battlefield', CRE('Tough Horror', 7, 7, {}, 'Indestructible', 'Creature — Horror')); t.P(0).life = 40;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h2.instanceId, mayPaid: false });
  check('indestructible: not destroyed, so no damage', onBf(t, 0, h2) && t.P(0).life === 40, String(t.P(0).life));
}

section("Shrouded Serpent: the defending player may pay {4}; if not, it can't be blocked");
{
  const r = comp("Defending player may pay {4}. If that player doesn't, this creature can't be blocked this turn.");
  check('the defending player is the payer; skip covers the restriction', r.effects[0].kind === 'unless-pays' && r.effects[0].payerBind === 'defendingPlayer' && r.effects[0].cost === '{4}' && r.effects[0].skip === 1 && r.effects[1].kind === 'combat-restriction', JSON.stringify(r.effects));
  const t = base(); const s = mk(t, 0, 'battlefield', CRE('Serpent', 7, 7));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, defendingPlayer: t.P(1).playerId, unlessPaid: true });
  check('paid: no restriction', !JSON.stringify(s.temporaryEffects || []).includes('cant-be-blocked'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId, defendingPlayer: t.P(1).playerId, unlessPaid: false });
  check('not paid: cannot be blocked', JSON.stringify(s.temporaryEffects || []).includes('cant-be-blocked'));
}

section('Public Execution: destroy, then the other creatures of that creature\'s controller get -2/-0');
{
  const t = base();
  const x = mk(t, 1, 'battlefield', CRE('Victim', 3, 3)), y = mk(t, 1, 'battlefield', CRE('Neighbor', 4, 4)), z = mk(t, 1, 'battlefield', CRE('Neighbor 2', 2, 2)), mine = mk(t, 0, 'battlefield', CRE('Mine', 4, 4));
  const r = comp('Destroy target creature an opponent controls. Each other creature that player controls gets -2/-0 until end of turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: x.instanceId });
  check('the target is destroyed', !onBf(t, 1, x) && inGy(t, 1, x));
  check('the other creatures of that player get -2/-0', pw(t, y) === 2 && pw(t, z) === 0, `${pw(t, y)} ${pw(t, z)}`);
  check('your own creature does not', pw(t, mine) === 4);
}

section("Joven's Ferrets: at end of combat tap the creatures that blocked it; they stay tapped");
{
  const t = base(), P1 = t.P(1).playerId;
  const f = mk(t, 0, 'battlefield', CRE('Ferret', 1, 1)), b1 = mk(t, 1, 'battlefield', CRE('B1', 2, 2)), b2 = mk(t, 1, 'battlefield', CRE('B2', 2, 2)), idle = mk(t, 1, 'battlefield', CRE('Idle', 2, 2));
  setBlocks(t, f, [b1, b2], P1);
  const r = run(t, "Tap all creatures that blocked this creature this turn. They don't untap during their controller's next untap step.", { sourceId: f.instanceId });
  check('compiled as one part', r.supported);
  check('both blockers are tapped, the idle creature is not', b1.tapped && b2.tapped && !idle.tapped);
  check('both blockers skip their next untap', JSON.stringify(b1.temporaryEffects || []).includes('skip-next-untap') && JSON.stringify(b2.temporaryEffects || []).includes('skip-next-untap') && !JSON.stringify(idle.temporaryEffects || []).includes('skip-next-untap'), JSON.stringify(b1.temporaryEffects));
}

section('Candles of Leng: same name in the graveyard goes to the graveyard, otherwise draw');
{
  const t = base(); const r = comp('Reveal the top card of your library. If it has the same name as a card in your graveyard, put it into your graveyard. Otherwise, draw a card.');
  mk(t, 0, 'graveyard', SC('Twin', 'Instant')); top(t, 0, [SC('Twin', 'Instant')]);
  const h0 = t.P(0).deck.hand.length, g0 = t.P(0).deck.graveyard.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('same name: no draw, the card is in the graveyard', t.P(0).deck.hand.length === h0 && t.P(0).deck.graveyard.length === g0 + 1, `${h0}->${t.P(0).deck.hand.length} gy ${g0}->${t.P(0).deck.graveyard.length}`);
  top(t, 0, [SC('Different', 'Instant')]);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('different name: draws it', t.P(0).deck.hand.length === h0 + 1 && t.P(0).deck.graveyard.length === g0 + 1);
}
function top(t, i, cards) { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } }

section('Cinder Cloud: destroy; a white creature that dies hurts its controller for its power');
{
  const r = comp("Destroy target creature. If a white creature dies this way, Test Card deals damage to that creature's controller equal to the creature's power.");
  const t = base(); t.P(1).life = 40;
  const w = mk(t, 1, 'battlefield', CRE('Angel', 3, 3, { colors: ['W'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: w.instanceId });
  check('white creature: destroyed, controller takes 3', inGy(t, 1, w) && t.P(1).life === 37, String(t.P(1).life));
  const g = mk(t, 1, 'battlefield', CRE('Bear', 4, 4, { colors: ['G'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
  check('green creature: destroyed, no damage', inGy(t, 1, g) && t.P(1).life === 37);
  const ind = mk(t, 1, 'battlefield', CRE('Stone Angel', 3, 3, { colors: ['W'] }, 'Indestructible'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: ind.instanceId });
  check('white but indestructible: it does not die, no damage', onBf(t, 1, ind) && t.P(1).life === 37);
}

section('Hit // Run: the player sacrifices, then takes damage equal to its mana value');
{
  const r = comp("Target player sacrifices an artifact or creature of their choice. Test Card deals damage to that player equal to that permanent's mana value.");
  const t = base(); t.P(1).life = 40;
  const c = mk(t, 1, 'battlefield', CRE('Big', 4, 4, { cmc: 5 }));
  const [pq, cq] = r.requirements;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pq.bind]: t.P(1).playerId, [cq.bind]: [c.instanceId] });
  check('sacrificed, and 5 damage', inGy(t, 1, c) && t.P(1).life === 35, String(t.P(1).life));
  const t2 = base(); t2.P(1).life = 40;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [pq.bind]: t2.P(1).playerId, [cq.bind]: [] });
  check('nothing to sacrifice: no damage', t2.P(1).life === 40);
}

section('Reviving Vapors: one of the top three to hand, life = its mana value, the rest to the graveyard');
{
  const r = comp("Reveal the top three cards of your library and put one of them into your hand. You gain life equal to that card's mana value. Put all other cards revealed this way into your graveyard.");
  const t = base(); const a = mk(t, 0, 'library', SC('A', 'Instant', '', { cmc: 2 })), b = mk(t, 0, 'library', SC('B', 'Instant', '', { cmc: 4 })), c = mk(t, 0, 'library', SC('C', 'Instant', '', { cmc: 1 }));
  const lib = t.P(0).deck.remainingLibrary; for (const x of [c, b, a]) { lib.splice(lib.indexOf(x), 1); lib.unshift(x); }
  t.P(0).life = 40; const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[b.instanceId]], rest: [] } });
  check('B is in hand, life +4', t.P(0).deck.hand.some(x => x.instanceId === b.instanceId) && t.P(0).deck.hand.length === h0 + 1 && t.P(0).life === 44, `${t.P(0).life}`);
  check('A and C are in the graveyard', inGy(t, 0, a) && inGy(t, 0, c));
}

section('Wicked Guardian: may deal 2 to another creature you control; if you do, draw');
{
  const t = base(); const g = mk(t, 0, 'battlefield', CRE('Guardian', 2, 2)), o = mk(t, 0, 'battlefield', CRE('Other', 3, 3));
  const r = comp('You may have it deal 2 damage to another creature you control. If you do, draw a card.');
  const yn = r.requirements.find(q => q.kind === 'yes-no'), cs = r.requirements.find(q => q.kind === 'card-selection');
  check('not a target: a yes-no and a creature choice that excludes the source', !!yn && !!cs && cs.notSource && !r.requirements.some(q => q.kind === 'target'));
  let h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [yn.bind]: false, [cs.bind]: [] });
  check('declined: no damage, no draw', !Number(o.damageMarked || 0) && t.P(0).deck.hand.length === h0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [yn.bind]: true, [cs.bind]: [o.instanceId] });
  check('accepted: 2 damage to the other creature and a card drawn', Number(o.damageMarked || 0) === 2 && !Number(g.damageMarked || 0) && t.P(0).deck.hand.length === h0 + 1);
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', CRE('Alone', 2, 2)); h0 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: g2.instanceId, [yn.bind]: true, [cs.bind]: [] });
  check('no other creature: no draw', t2.P(0).deck.hand.length === h0 && !Number(g2.damageMarked || 0));
}

section('Mind Maggots: discard any number of creature cards, two +1/+1 counters for each');
{
  const t = base(); const m = mk(t, 0, 'battlefield', CRE('Maggots', 2, 2, {}, '', 'Creature — Insect'));
  const a = mk(t, 0, 'hand', CRE('H1', 1, 1)), b = mk(t, 0, 'hand', CRE('H2', 1, 1)); mk(t, 0, 'hand', SC('Spell', 'Instant'));
  const r = comp('Discard any number of creature cards. For each card discarded this way, put two +1/+1 counters on this creature.');
  check('the hand choice offers creature cards only', r.requirements[0].kind === 'b101-hand-cards' && r.requirements[0].filter === 'creature');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('two discarded: four +1/+1 counters', Number(m.counters?.['+1/+1'] || 0) === 4 && inGy(t, 0, a) && inGy(t, 0, b), JSON.stringify(m.counters));
  const m2 = mk(t, 0, 'battlefield', CRE('Maggots 2', 2, 2));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m2.instanceId, [r.requirements[0].bind]: [] });
  check('none discarded: no counters', !Number(m2.counters?.['+1/+1'] || 0));
}

done();
